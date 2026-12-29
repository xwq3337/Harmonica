// tools/build_samples.py writes one record per semitone from C3 to C#6.
// Each has two LE u32 frame indices (length, loop start), then mono i16 PCM.
const BANK: &[u8] = include_bytes!("../../samples/reeds.bin");
const RATE: f64 = 44_100.0;
const LOW: i8 = -12;
const COUNT: usize = 38;

#[derive(Clone, Copy)]
struct Clip {
    pcm: &'static [u8],
    repeat: usize,
}

impl Clip {
    fn frame(self, index: usize) -> f32 {
        let offset = 2 * index;
        i16::from_le_bytes([self.pcm[offset], self.pcm[offset + 1]]) as f32 / 32768.0
    }
}

pub(super) struct Bank([Option<Clip>; COUNT]);

impl Bank {
    pub fn new() -> Self {
        // Build the index once, before starting the audio stream.
        let mut bytes = BANK;
        let clips = std::array::from_fn(|_| {
            let len = u32::from_le_bytes(bytes[..4].try_into().unwrap()) as usize;
            let repeat = u32::from_le_bytes(bytes[4..8].try_into().unwrap()) as usize;
            let (pcm, rest) = bytes[8..].split_at(len * 2);
            bytes = rest;
            if len == 0 {
                return None;
            }
            assert!(repeat < len);
            Some(Clip { pcm, repeat })
        });
        assert!(bytes.is_empty());
        Self(clips)
    }

    pub fn play(&self, pitch: i8, output_rate: f32) -> Option<Playback> {
        // Use an adjacent recording for missing sharps and the two notes just
        // outside the recorded range (B2 and D6).
        let index = i16::from(pitch) - i16::from(LOW);
        let clip_at = |i: i16| self.0.get(usize::try_from(i).ok()?).copied().flatten();
        let (clip, ratio) = match clip_at(index) {
            Some(clip) => (clip, 1.0),
            None if index == -1 => (self.0[0]?, 2.0_f64.powf(-1.0 / 12.0)),
            None => (clip_at(index - 1)?, 2.0_f64.powf(1.0 / 12.0)),
        };
        Some(Playback {
            clip,
            position: 0.0,
            step: RATE * ratio / f64::from(output_rate),
        })
    }
}

#[derive(Clone, Copy)]
pub(super) struct Playback {
    clip: Clip,
    position: f64,
    step: f64,
}

impl Playback {
    pub fn next(&mut self) -> f32 {
        let len = self.clip.pcm.len() / 2;
        let index = self.position as usize;
        let next = if index + 1 == len {
            self.clip.repeat
        } else {
            index + 1
        };
        let left = self.clip.frame(index);
        let value = left + (self.clip.frame(next) - left) * self.position.fract() as f32;
        self.position += self.step;
        if self.position >= len as f64 {
            // The crossfade is already in the PCM. Preserve the fractional frame.
            self.position -= (len - self.clip.repeat) as f64;
        }
        value
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn full_keyboard_and_mouse_range_uses_recordings() {
        let bank = Bank::new();
        for shift in [-12, -11, 0, 1, 12, 13] {
            for key in super::super::SCALE {
                let pitch = key + shift;
                let mut voice = bank.play(pitch, 44100.0).unwrap();
                let shifted = matches!(pitch, 3 | 6 | 8 | 10);
                assert_eq!(voice.step != 1.0, shifted);
                let peak = (0..4410).map(|_| voice.next().abs()).fold(0.0, f32::max);
                assert!(peak > 0.02, "quiet attack at {pitch}");
            }
        }
        assert!(bank.play(-14, 44100.0).is_none());
        for (pitch, shift) in [(-13, -1.0), (26, 1.0)] {
            let step = bank.play(pitch, 44100.0).unwrap().step;
            assert!((step - 2.0_f64.powf(shift / 12.0)).abs() < 1e-9);
        }
        assert!(bank.play(27, 44100.0).is_none());
    }

    #[test]
    fn long_holds_wrap_into_the_sustain_at_device_rate() {
        let bank = Bank::new();
        for pitch in -13..=26 {
            let mut voice = bank.play(pitch, 48000.0).unwrap();
            let len = voice.clip.pcm.len() / 2;
            voice.position = len as f64 - 0.5;
            let expected = (voice.clip.frame(len - 1) + voice.clip.frame(voice.clip.repeat)) / 2.0;
            assert!((voice.next() - expected).abs() < 1e-6);
            assert!((voice.position - voice.clip.repeat as f64 + 0.5 - voice.step).abs() < 1e-8);
            assert!(voice.next().is_finite());
        }
    }
}
