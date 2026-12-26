use std::f32::consts::TAU;

pub const SCALE: [i8; 8] = [0, 2, 4, 5, 7, 9, 11, 12];

const VOICE_COUNT: usize = 48;
const TABLE_SIZE: usize = 1024;
const MIN_LEVEL: f32 = 0.0005;
const MIDDLE_C: f32 = 261.625_55;

pub enum Command {
    Start { slot: u8, semitones: i8 },
    Release(u8),
    ReleaseManual,
    Tune(i8),
}

#[derive(Clone, Copy, Default)]
struct Voice {
    slot: u8,
    active: bool,
    releasing: bool,
    semitones: i8,
    elapsed: u32,
    release_at: Option<u32>,
    phase: f32,
    second_phase: f32,
    increment: f32,
    level: f32,
    last_sample: f32,
}

impl Voice {
    fn advance(&mut self, waves: &[[f32; TABLE_SIZE]; 7], attack: f32, release: f32) -> f32 {
        if self.release_at == Some(self.elapsed) {
            self.releasing = true;
        }
        if self.releasing {
            self.level *= release;
            if self.level < MIN_LEVEL {
                self.active = false;
                return 0.0;
            }
        } else {
            self.level += (1.0 - self.level) * attack;
            self.elapsed = self.elapsed.saturating_add(1);
        }

        // Limit the reed harmonics to frequencies the output device can reproduce.
        let harmonics = (0.48 / (self.increment * 1.006)) as usize;
        let wave = &waves[harmonics.clamp(1, waves.len()) - 1];
        let mixed = 0.76 * lookup(wave, self.phase) + 0.24 * lookup(wave, self.second_phase);
        self.phase = (self.phase + self.increment).fract();
        self.second_phase = (self.second_phase + self.increment * 1.006).fract();
        self.last_sample = mixed * self.level;
        self.last_sample
    }
}

pub struct Synth {
    voices: [Voice; VOICE_COUNT],
    waves: [[f32; TABLE_SIZE]; 7],
    sample_rate: f32,
    attack: f32,
    release: f32,
    stolen_decay: f32,
    stolen_sample: f32,
    tuning: i8,
}

impl Synth {
    pub fn new(sample_rate: u32) -> Self {
        let sample_rate = sample_rate as f32;
        let decay = |seconds: f32| (-1.0 / (sample_rate * seconds)).exp();
        let harmonics = [0.66, 0.24, 0.17, 0.115, 0.072, 0.047, 0.032];
        let waves = std::array::from_fn(|band| {
            std::array::from_fn(|sample| {
                let phase = TAU * sample as f32 / TABLE_SIZE as f32;
                harmonics[..=band]
                    .iter()
                    .enumerate()
                    .map(|(index, gain)| gain * ((index + 1) as f32 * phase).sin())
                    .sum()
            })
        });
        Self {
            voices: [Voice::default(); VOICE_COUNT],
            waves,
            sample_rate,
            attack: 1.0 - decay(0.012),
            release: decay(0.18),
            stolen_decay: decay(0.003),
            stolen_sample: 0.0,
            tuning: 0,
        }
    }

    pub fn apply(&mut self, command: Command) {
        match command {
            Command::Start { slot, semitones } => self.start(slot, semitones),
            Command::Release(slot) => {
                self.release_matching(|voice| voice.slot == slot, true);
            }
            Command::ReleaseManual => self.release_matching(|_| true, false),
            Command::Tune(tuning) => {
                self.tuning = tuning;
                for voice in &mut self.voices {
                    if voice.active && !voice.releasing {
                        voice.increment = increment(voice.semitones, tuning, self.sample_rate);
                    }
                }
            }
        }
    }

    pub fn next_sample(&mut self) -> f32 {
        let mut mixed = self.stolen_sample;
        self.stolen_sample *= self.stolen_decay;
        for voice in &mut self.voices {
            if voice.active {
                mixed += voice.advance(&self.waves, self.attack, self.release);
            }
        }
        let mixed = mixed * 0.25;
        mixed / (1.0 + mixed.abs())
    }

    fn start(&mut self, slot: u8, semitones: i8) {
        // Preserve the old voice in its release phase while the new voice attacks.
        self.release_matching(|voice| voice.slot == slot, false);
        let voice = self
            .voices
            .iter_mut()
            .min_by(|a, b| {
                let priority = |voice: &Voice| match (voice.active, voice.releasing) {
                    (false, _) => 0,
                    (true, true) => 1,
                    (true, false) => 2,
                };
                priority(a)
                    .cmp(&priority(b))
                    .then_with(|| a.level.total_cmp(&b.level))
            })
            .unwrap();

        if voice.active {
            self.stolen_sample += voice.last_sample;
        }
        *voice = Voice {
            slot,
            active: true,
            semitones,
            increment: increment(semitones, self.tuning, self.sample_rate),
            ..Voice::default()
        };
    }

    fn release_matching(&mut self, matches: impl Fn(&Voice) -> bool, preserve_attack: bool) {
        let min_samples = (self.sample_rate * 0.028) as u32;
        for voice in &mut self.voices {
            if voice.active && !voice.releasing && matches(voice) {
                // The press and release of a short tap may arrive in the same callback.
                if preserve_attack && voice.elapsed < min_samples {
                    voice.release_at = Some(min_samples);
                } else {
                    voice.releasing = true;
                }
            }
        }
    }
}

fn increment(semitones: i8, tuning: i8, sample_rate: f32) -> f32 {
    let frequency = MIDDLE_C * 2.0_f32.powf(f32::from(semitones + tuning) / 12.0);
    (frequency / sample_rate).min(0.45)
}

fn lookup(wave: &[f32; TABLE_SIZE], phase: f32) -> f32 {
    let position = phase * TABLE_SIZE as f32;
    let index = position as usize;
    let left = wave[index % TABLE_SIZE];
    let right = wave[(index + 1) % TABLE_SIZE];
    left + (right - left) * position.fract()
}

#[cfg(test)]
mod tests {
    use super::*;

    const RATE: u32 = 48_000;

    fn start(synth: &mut Synth, slot: u8) {
        synth.apply(Command::Start { slot, semitones: 0 });
    }

    fn peak(synth: &mut Synth, samples: u32) -> f32 {
        (0..samples)
            .map(|_| synth.next_sample().abs())
            .fold(0.0, f32::max)
    }

    #[test]
    fn short_tap_sounds_with_a_tail_then_goes_silent() {
        let mut synth = Synth::new(RATE);
        start(&mut synth, 0);
        synth.apply(Command::Release(0));
        assert!(peak(&mut synth, RATE / 20) > 0.08);
        assert!(peak(&mut synth, RATE / 2) > 0.05);
        peak(&mut synth, RATE * 2);
        assert_eq!(synth.next_sample(), 0.0);
    }

    #[test]
    fn releasing_one_key_preserves_another_and_the_old_tail() {
        let mut synth = Synth::new(RATE);
        start(&mut synth, 0);
        start(&mut synth, 1);
        peak(&mut synth, RATE / 10);
        start(&mut synth, 0);
        synth.apply(Command::Release(1));
        assert!(synth
            .voices
            .iter()
            .any(|v| v.slot == 0 && v.releasing && v.level > 0.5));
        assert!(synth
            .voices
            .iter()
            .any(|v| v.slot == 0 && v.active && !v.releasing));
        assert!(synth.voices.iter().any(|v| v.slot == 1 && v.releasing));
        assert!(peak(&mut synth, RATE / 10) < 1.0);
    }

    #[test]
    fn held_key_sustains_until_explicit_release() {
        let mut synth = Synth::new(RATE);
        start(&mut synth, 0);
        peak(&mut synth, RATE);
        assert!(!synth.voices[0].releasing);
        synth.apply(Command::Release(0));
        assert!(synth.voices[0].releasing);
    }
}
