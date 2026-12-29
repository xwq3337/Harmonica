use crate::synth::{Command, SCALE};
use serde::Deserialize;

pub fn note(key: u8, accidental: i8, octave: i8, tonic: i8) -> Result<Command, String> {
    let base = SCALE.get(usize::from(key)).ok_or("键位无效")?;
    if !(-1..=1).contains(&accidental)
        || !(-1..=2).contains(&octave)
        || !(-12..=11).contains(&tonic)
    {
        return Err("曲谱音高无效".into());
    }
    Ok(Command::Start {
        slot: key,
        semitones: base + accidental + 12 * octave + tonic,
    })
}

pub fn release(key: u8) -> Result<Command, String> {
    if usize::from(key) >= SCALE.len() {
        return Err("键位无效".into());
    }
    Ok(Command::Release(key))
}

pub fn tune(transpose: i8, half_step: bool) -> Command {
    Command::Tune(transpose.clamp(-24, 24) + i8::from(half_step))
}

// The bridge accepts the same timestamped commands as saved recordings.
#[derive(Deserialize)]
pub struct Event {
    at: f64,
    #[serde(flatten)]
    action: Action,
}

#[derive(Deserialize)]
#[serde(tag = "name", content = "payload", rename_all = "snake_case")]
enum Action {
    StartNote {
        key: u8,
        #[serde(default)]
        accidental: i8,
        #[serde(default)]
        octave: i8,
        #[serde(default)]
        tonic: i8,
    },
    ReleaseNote {
        key: u8,
    },
    SetTuning {
        transpose: i8,
        #[serde(rename = "halfStep")]
        half_step: bool,
    },
}

#[derive(Default)]
pub struct Timeline {
    events: std::vec::IntoIter<(f64, Command)>,
    frame: u64,
}

impl Timeline {
    // Validate and allocate before passing ownership to the audio thread.
    pub fn new(events: Vec<Event>) -> Result<Self, String> {
        let mut commands = Vec::with_capacity(events.len());
        let mut last = 0.0;
        for Event { at, action } in events {
            if !at.is_finite() || at < last {
                return Err("演奏时间无效".into());
            }
            last = at;
            let command = match action {
                Action::StartNote {
                    key,
                    accidental,
                    octave,
                    tonic,
                } => note(key, accidental, octave, tonic)?,
                Action::ReleaseNote { key } => release(key)?,
                Action::SetTuning {
                    transpose,
                    half_step,
                } => tune(transpose, half_step),
            };
            commands.push((at, command));
        }
        Ok(Self {
            events: commands.into_iter(),
            frame: 0,
        })
    }

    // Timestamps are absolute, so fractional beats never accumulate rounding errors.
    pub fn tick(&mut self, frames_per_ms: f64, mut apply: impl FnMut(Command)) {
        if self.events.len() == 0 {
            return;
        }
        while let Some((at, _)) = self.events.as_slice().first() {
            if (at * frames_per_ms).round() as u64 > self.frame {
                break;
            }
            apply(self.events.next().unwrap().1);
        }
        self.frame += 1;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sequence(json: &str) -> Result<Timeline, String> {
        Timeline::new(serde_json::from_str(json).unwrap())
    }

    #[test]
    fn audio_frames_drive_playback_without_window_updates() {
        let mut timeline = sequence(
            r#"[
            {"at":0,"name":"set_tuning","payload":{"transpose":-12,"halfStep":true}},
            {"at":0,"name":"start_note","payload":{"key":2,"octave":1,"tonic":-5,"accidental":1}},
            {"at":125.5,"name":"release_note","payload":{"key":2}},
            {"at":125.5,"name":"start_note","payload":{"key":0}},
            {"at":500,"name":"release_note","payload":{"key":0}}
        ]"#,
        )
        .unwrap();
        let mut events = Vec::new();
        for frame in 0..44100 {
            timeline.tick(44.1, |command| events.push((frame, command)));
        }
        assert!(matches!(
            events.as_slice(),
            [
                (0, Command::Tune(-11)),
                (
                    0,
                    Command::Start {
                        slot: 2,
                        semitones: 12
                    }
                ),
                (5535, Command::Release(2)),
                (
                    5535,
                    Command::Start {
                        slot: 0,
                        semitones: 0
                    }
                ),
                (22050, Command::Release(0)),
            ]
        ));
    }

    #[test]
    fn invalid_events_cannot_partially_start() {
        assert!(sequence(r#"[{"at":0,"name":"start_note","payload":{"key":8}}]"#).is_err());
        assert!(sequence(
            r#"[
            {"at":100,"name":"start_note","payload":{"key":0}},
            {"at":99,"name":"release_note","payload":{"key":0}}
        ]"#
        )
        .is_err());
    }
}
