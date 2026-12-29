use std::f32::consts::TAU;

mod samples;

pub const SCALE: [i8; 8] = [0, 2, 4, 5, 7, 9, 11, 12];

const SINE_SIZE: usize = 2048;
const MIN_LEVEL: f32 = 0.0005;
const MIDDLE_C: f32 = 261.625_55;

/// How long a held note keeps its attack timbre before blooming into the
/// brighter sustain spectrum (measured from the Delta Force harmonica clips:
/// held notes swell 2-10 dB over roughly 1.5-2 s, short notes stay near the
/// early spectrum).
const BLOOM_START: f32 = 0.55;
const BLOOM_SPAN: f32 = 1.7;
const OUTPUT_GAIN: f32 = 0.30;

/// Fallback for transpositions outside the recorded range. One profile per
/// pitch class, measured on the middle register. `cents` is the reed's own tuning
/// offset from 12-TET; `early` and `late` are sine-harmonic amplitudes (sum of
/// squares = power) right after the attack and at full bloom.
struct NoteProfile {
    cents: f32,
    early: &'static [f32],
    late: &'static [f32],
}

/// Ordered by pitch class, C to B. The four sharps the recordings did not
/// cover on the middle register (D#, F#, G#, A#) are interpolated from their
/// neighbouring octaves.
static NOTE_PROFILES: [NoteProfile; 12] = [
    // C: -7.3 cents, swell +6.3 dB, 40 harmonics
    NoteProfile {
        cents: -7.3,
        early: &[
        0.4019, 0.0902, 0.0482, 0.0131, 0.0795, 0.1240, 0.0362, 0.1018, 0.1234, 0.0343, 0.0381, 0.0652,
        0.0335, 0.0300, 0.0295, 0.0323, 0.0097, 0.0127, 0.0094, 0.0028, 0.0142, 0.0036, 0.0065, 0.0011,
        0.0009, 0.0047, 0.0037, 0.0016, 0.0045, 0.0031, 0.0006, 0.0029, 0.0005, 0.0016, 0.0008, 0.0015,
        0.0012, 0.0006, 0.0007, 0.0013,
        ],
        late: &[
        0.5209, 0.5124, 0.1129, 0.0315, 0.3469, 0.2008, 0.0542, 0.1415, 0.4462, 0.0382, 0.1128, 0.1363,
        0.0925, 0.0356, 0.0920, 0.0638, 0.0861, 0.0532, 0.0191, 0.0161, 0.0224, 0.0381, 0.0076, 0.0167,
        0.0017, 0.0248, 0.0052, 0.0120, 0.0173, 0.0065, 0.0043, 0.0037, 0.0052, 0.0081, 0.0044, 0.0037,
        0.0049, 0.0028, 0.0016, 0.0052,
        ],
    },
    // C#: +6.1 cents, swell +6.5 dB, 37 harmonics
    NoteProfile {
        cents: 6.1,
        early: &[
        0.3109, 0.0840, 0.1695, 0.0603, 0.2453, 0.0225, 0.1003, 0.1170, 0.0594, 0.0292, 0.0222, 0.0112,
        0.0083, 0.0113, 0.0077, 0.0100, 0.0076, 0.0111, 0.0039, 0.0064, 0.0041, 0.0051, 0.0041, 0.0023,
        0.0020, 0.0015, 0.0013, 0.0024, 0.0013, 0.0023, 0.0069, 0.0050, 0.0029, 0.0030, 0.0011, 0.0018,
        0.0013,
        ],
        late: &[
        0.5492, 0.2950, 0.3180, 0.0923, 0.4405, 0.0496, 0.2888, 0.1344, 0.2544, 0.0560, 0.1799, 0.2264,
        0.1295, 0.0787, 0.1264, 0.0608, 0.0134, 0.0636, 0.0461, 0.0390, 0.0224, 0.0188, 0.0123, 0.0077,
        0.0031, 0.0066, 0.0075, 0.0036, 0.0033, 0.0052, 0.0092, 0.0094, 0.0086, 0.0080, 0.0104, 0.0110,
        0.0060,
        ],
    },
    // D: +2.2 cents, swell +1.9 dB, 35 harmonics
    NoteProfile {
        cents: 2.2,
        early: &[
        0.4966, 0.2729, 0.1139, 0.0173, 0.1981, 0.0258, 0.1804, 0.0883, 0.2670, 0.1102, 0.0579, 0.0452,
        0.1642, 0.1507, 0.1272, 0.2020, 0.1530, 0.0710, 0.0309, 0.0189, 0.0121, 0.0479, 0.0094, 0.0079,
        0.0056, 0.0100, 0.0014, 0.0057, 0.0050, 0.0158, 0.0085, 0.0054, 0.0068, 0.0101, 0.0284,
        ],
        late: &[
        0.5087, 0.3400, 0.1492, 0.0469, 0.2082, 0.0458, 0.1967, 0.1306, 0.3173, 0.1523, 0.1379, 0.0928,
        0.2501, 0.1134, 0.2850, 0.3216, 0.1931, 0.1334, 0.0638, 0.0173, 0.0166, 0.0993, 0.0218, 0.0121,
        0.0152, 0.0294, 0.0078, 0.0116, 0.0178, 0.0532, 0.0360, 0.0182, 0.0451, 0.0446, 0.0900,
        ],
    },
    // D# (interpolated): +15.9 cents, swell +1.7 dB, 32 harmonics
    NoteProfile {
        cents: 15.9,
        early: &[
        0.1905, 0.3655, 0.0600, 0.1142, 0.2910, 0.0937, 0.0761, 0.1125, 0.1183, 0.0754, 0.1477, 0.1135,
        0.2726, 0.3702, 0.2264, 0.1110, 0.0716, 0.0861, 0.1044, 0.0582, 0.0640, 0.0648, 0.0419, 0.0722,
        0.0480, 0.0166, 0.0135, 0.0330, 0.0318, 0.0256, 0.0146, 0.0431,
        ],
        late: &[
        0.2315, 0.4441, 0.0728, 0.1388, 0.3536, 0.1139, 0.0924, 0.1367, 0.1437, 0.0916, 0.1794, 0.1379,
        0.3312, 0.4498, 0.2751, 0.1348, 0.0870, 0.1046, 0.1269, 0.0708, 0.0778, 0.0787, 0.0509, 0.0877,
        0.0583, 0.0202, 0.0164, 0.0401, 0.0386, 0.0311, 0.0177, 0.0524,
        ],
    },
    // E: -2.2 cents, swell +2.5 dB, 31 harmonics
    NoteProfile {
        cents: -2.2,
        early: &[
        0.5211, 0.0440, 0.1059, 0.0715, 0.1389, 0.0746, 0.4402, 0.0506, 0.0275, 0.0102, 0.1385, 0.1390,
        0.0592, 0.0180, 0.0174, 0.0343, 0.0109, 0.0217, 0.0015, 0.0044, 0.0121, 0.0506, 0.0072, 0.0244,
        0.0031, 0.0119, 0.0113, 0.0144, 0.0062, 0.0033, 0.0140,
        ],
        late: &[
        0.5979, 0.0549, 0.1729, 0.0680, 0.0893, 0.0686, 0.3373, 0.2267, 0.1756, 0.0937, 0.4848, 0.1506,
        0.1006, 0.2838, 0.0558, 0.1236, 0.0092, 0.0568, 0.0607, 0.0363, 0.0622, 0.0762, 0.0135, 0.0111,
        0.0093, 0.0175, 0.0213, 0.0140, 0.0268, 0.0131, 0.0237,
        ],
    },
    // F: +5.2 cents, swell +9.3 dB, 29 harmonics
    NoteProfile {
        cents: 5.2,
        early: &[
        0.2925, 0.0116, 0.0273, 0.1006, 0.0204, 0.0762, 0.0668, 0.0104, 0.0965, 0.0137, 0.0370, 0.0076,
        0.0158, 0.0043, 0.0134, 0.0022, 0.0011, 0.0016, 0.0008, 0.0014, 0.0008, 0.0008, 0.0003, 0.0005,
        0.0006, 0.0004, 0.0004, 0.0008, 0.0007,
        ],
        late: &[
        0.4375, 0.0374, 0.0799, 0.2786, 0.0112, 0.1249, 0.2964, 0.0008, 0.4650, 0.1934, 0.1587, 0.1878,
        0.2998, 0.2592, 0.3501, 0.0163, 0.0535, 0.0297, 0.0309, 0.0237, 0.0565, 0.0179, 0.0322, 0.0120,
        0.0161, 0.0161, 0.0452, 0.1101, 0.0304,
        ],
    },
    // F# (interpolated): +7.4 cents, swell +4.8 dB, 28 harmonics
    NoteProfile {
        cents: 7.4,
        early: &[
        0.1916, 0.0688, 0.3120, 0.3949, 0.0527, 0.0570, 0.0694, 0.0128, 0.0557, 0.1140, 0.0767, 0.0263,
        0.0148, 0.0105, 0.0063, 0.0021, 0.0033, 0.0070, 0.0041, 0.0025, 0.0042, 0.0059, 0.0055, 0.0050,
        0.0044, 0.0039, 0.0027, 0.0022,
        ],
        late: &[
        0.3341, 0.1199, 0.5439, 0.6885, 0.0918, 0.0994, 0.1210, 0.0224, 0.0971, 0.1988, 0.1337, 0.0459,
        0.0258, 0.0183, 0.0110, 0.0036, 0.0057, 0.0121, 0.0071, 0.0043, 0.0074, 0.0102, 0.0095, 0.0087,
        0.0076, 0.0068, 0.0048, 0.0038,
        ],
    },
    // G: +15.1 cents, swell +3.2 dB, 26 harmonics
    NoteProfile {
        cents: 15.1,
        early: &[
        0.5907, 0.0742, 0.0413, 0.0315, 0.0583, 0.1920, 0.0863, 0.0768, 0.1539, 0.1245, 0.0565, 0.0865,
        0.0922, 0.0473, 0.0263, 0.0116, 0.0046, 0.0795, 0.0123, 0.0393, 0.0069, 0.0171, 0.0095, 0.0100,
        0.0078, 0.0266,
        ],
        late: &[
        0.7616, 0.1762, 0.3446, 0.0113, 0.1563, 0.3524, 0.0890, 0.0707, 0.2104, 0.0575, 0.1378, 0.0780,
        0.1712, 0.0740, 0.0020, 0.0076, 0.0103, 0.0248, 0.0106, 0.0049, 0.0031, 0.0049, 0.0020, 0.0035,
        0.0022, 0.0044,
        ],
    },
    // G# (interpolated): +4.1 cents, swell +8.7 dB, 24 harmonics
    NoteProfile {
        cents: 4.1,
        early: &[
        0.1323, 0.0285, 0.0834, 0.0558, 0.0655, 0.1955, 0.1062, 0.1265, 0.0807, 0.0927, 0.0650, 0.0588,
        0.0647, 0.0677, 0.0398, 0.0330, 0.0213, 0.0100, 0.0146, 0.0162, 0.0129, 0.0182, 0.0123, 0.0163,
        ],
        late: &[
        0.3610, 0.0778, 0.2275, 0.1522, 0.1788, 0.5334, 0.2896, 0.3450, 0.2203, 0.2529, 0.1774, 0.1603,
        0.1765, 0.1846, 0.1085, 0.0901, 0.0581, 0.0272, 0.0398, 0.0442, 0.0352, 0.0497, 0.0336, 0.0445,
        ],
    },
    // A: +7.5 cents, swell +5.7 dB, 23 harmonics
    NoteProfile {
        cents: 7.5,
        early: &[
        0.3855, 0.0383, 0.1999, 0.0213, 0.0935, 0.1830, 0.0371, 0.0634, 0.1235, 0.0413, 0.0308, 0.0305,
        0.0373, 0.0382, 0.0189, 0.0716, 0.0557, 0.0328, 0.0199, 0.0141, 0.0139, 0.0096, 0.0073,
        ],
        late: &[
        0.4965, 0.1287, 0.6489, 0.0054, 0.3737, 0.2136, 0.0785, 0.1973, 0.0857, 0.0338, 0.1097, 0.0259,
        0.1448, 0.0511, 0.0498, 0.1553, 0.1006, 0.0107, 0.0490, 0.0070, 0.0344, 0.0070, 0.0134,
        ],
    },
    // A# (interpolated): +7.3 cents, swell +3.3 dB, 22 harmonics
    NoteProfile {
        cents: 7.3,
        early: &[
        0.5272, 0.1334, 0.1816, 0.0658, 0.1229, 0.1617, 0.1961, 0.2226, 0.0428, 0.0347, 0.0384, 0.0469,
        0.0179, 0.0056, 0.0095, 0.0159, 0.0124, 0.0180, 0.0107, 0.0076, 0.0086, 0.0092,
        ],
        late: &[
        0.7686, 0.1945, 0.2647, 0.0959, 0.1791, 0.2357, 0.2859, 0.3245, 0.0623, 0.0505, 0.0559, 0.0684,
        0.0260, 0.0081, 0.0139, 0.0232, 0.0181, 0.0262, 0.0155, 0.0111, 0.0126, 0.0134,
        ],
    },
    // B: +11.6 cents, swell +8.3 dB, 21 harmonics
    NoteProfile {
        cents: 11.6,
        early: &[
        0.2554, 0.0367, 0.1203, 0.0183, 0.2400, 0.0259, 0.0731, 0.0359, 0.0397, 0.0196, 0.0095, 0.0070,
        0.0024, 0.0036, 0.0012, 0.0016, 0.0014, 0.0012, 0.0004, 0.0013, 0.0007,
        ],
        late: &[
        0.3453, 0.1952, 0.7136, 0.0364, 0.4817, 0.0771, 0.1486, 0.0997, 0.1923, 0.0514, 0.1009, 0.0278,
        0.0088, 0.0299, 0.0405, 0.0253, 0.0466, 0.0360, 0.0390, 0.0574, 0.0094,
        ],
    },
];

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
    note: usize,
    playback: Option<samples::Playback>,
    elapsed: u32,
    release_at: Option<u32>,
    phase: f32,
    increment: f32,
    level: f32,
}

impl Voice {
    fn advance(
        &mut self,
        sine: &[f32; SINE_SIZE],
        sample_rate: f32,
        attack: f32,
        release: f32,
    ) -> f32 {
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
            if self.playback.is_none() {
                self.level += (1.0 - self.level) * attack;
            }
            self.elapsed = self.elapsed.saturating_add(1);
        }

        if let Some(playback) = &mut self.playback {
            return playback.next() * self.level;
        }

        let profile = &NOTE_PROFILES[self.note];
        // Keep every harmonic below 45 % of the sample rate so high notes stay
        // free of aliasing no matter how the reed is tuned.
        let harmonics = profile
            .late
            .len()
            .min((0.45 / self.increment) as usize)
            .max(1);

        // Smooth swell from the attack spectrum to the full-bloom spectrum.
        let seconds = self.elapsed as f32 / sample_rate;
        let mut bloom = ((seconds - BLOOM_START) / BLOOM_SPAN).clamp(0.0, 1.0);
        bloom = bloom * bloom * (3.0 - 2.0 * bloom);

        // Steady pitch from the very first cycle: the recordings show no scoop
        // or drift once a note speaks.
        let phase = self.phase;
        self.phase = (phase + self.increment).fract();
        // One phase-locked harmonic series: the recordings show single sharp
        // partials with no detuned chorus partner.
        let mut raw = 0.0_f32;
        for index in 0..harmonics {
            let amplitude = profile.early[index] + (profile.late[index] - profile.early[index]) * bloom;
            raw += amplitude * lookup(sine, phase * (index + 1) as f32);
        }
        raw * self.level * OUTPUT_GAIN
    }
}

pub struct Synth {
    bank: samples::Bank,
    voice: Voice,
    sine: [f32; SINE_SIZE],
    sample_rate: f32,
    attack: f32,
    release: f32,
    last_output: f32,
    transition: f32,
    transition_step: f32,
    tuning: i8,
}

impl Synth {
    pub fn new(sample_rate: u32) -> Self {
        let sample_rate = sample_rate as f32;
        let decay = |seconds: f32| (-1.0 / (sample_rate * seconds)).exp();
        let sine = std::array::from_fn(|sample| {
            (TAU * sample as f32 / SINE_SIZE as f32).sin()
        });
        Self {
            bank: samples::Bank::new(),
            voice: Voice::default(),
            sine,
            sample_rate,
            // Soft reed attack (about 60-90 ms to reach full level) and a quick
            // release once the key is lifted.
            attack: 1.0 - decay(0.022),
            release: decay(0.028),
            last_output: 0.0,
            transition: 0.0,
            transition_step: 1.0 / (0.002 * sample_rate),
            tuning: 0,
        }
    }

    pub fn apply(&mut self, command: Command) {
        match command {
            Command::Start { slot, semitones } => self.start(slot, semitones),
            Command::Release(slot) => {
                if self.voice.slot == slot {
                    self.release(true);
                }
            }
            Command::ReleaseManual => self.release(false),
            // The game samples the mouse modifiers when a key goes down: a
            // modifier pressed after the key is already sounding leaves that
            // note alone, so tuning only affects notes started from now on.
            Command::Tune(tuning) => self.tuning = tuning,
        }
    }

    pub fn next_sample(&mut self) -> f32 {
        let sample = if self.voice.active {
            self.voice.advance(&self.sine, self.sample_rate, self.attack, self.release)
        } else {
            0.0
        };
        let limited = if sample.abs() <= 0.8 {
            sample
        } else {
            sample.signum() * (0.8 + 0.2 * ((sample.abs() - 0.8) * 5.0).tanh())
        };
        // Smooth just the discontinuity at a switch. The old oscillator has
        // already stopped, including any pending short-tap sustain or tail.
        self.last_output = if self.transition > 0.0 {
            let output = self.last_output * self.transition + limited * (1.0 - self.transition);
            self.transition -= self.transition_step;
            output
        } else {
            limited
        };
        self.last_output
    }

    fn start(&mut self, slot: u8, semitones: i8) {
        self.transition = if self.voice.active { 1.0 } else { 0.0 };
        let note = profile_index(semitones + self.tuning);
        let cents = NOTE_PROFILES[note].cents;
        let playback = self.bank.play(semitones + self.tuning, self.sample_rate);
        self.voice = Voice {
            slot,
            active: true,
            note,
            playback,
            // Recorded notes already contain the natural attack and swell.
            level: if playback.is_some() { 1.0 } else { 0.0 },
            increment: increment(semitones, self.tuning, cents, self.sample_rate),
            ..Voice::default()
        };
    }

    fn release(&mut self, preserve_attack: bool) {
        let voice = &mut self.voice;
        if !voice.active || voice.releasing {
            return;
        }
        // A tap can start and end in one callback. A newer attack always
        // replaces this voice, even before the minimum tap time has elapsed.
        let min_samples = (self.sample_rate * 0.080) as u32;
        if preserve_attack && voice.elapsed < min_samples {
            voice.release_at = Some(min_samples);
        } else {
            voice.releasing = true;
        }
    }
}

/// Select the synthetic fallback by pitch class.
fn profile_index(semitones: i8) -> usize {
    i32::from(semitones).rem_euclid(12) as usize
}

fn increment(semitones: i8, tuning: i8, cents: f32, sample_rate: f32) -> f32 {
    let pitch = f32::from(semitones + tuning) + cents / 100.0;
    let frequency = MIDDLE_C * 2.0_f32.powf(pitch / 12.0);
    (frequency / sample_rate).min(0.45)
}

fn lookup(table: &[f32; SINE_SIZE], cycles: f32) -> f32 {
    let position = cycles.fract() * SINE_SIZE as f32;
    let index = position as usize;
    let left = table[index & (SINE_SIZE - 1)];
    let right = table[(index + 1) & (SINE_SIZE - 1)];
    left + (right - left) * (position - index as f32)
}

#[cfg(test)]
mod tests {
    use super::*;

    const RATE: u32 = 48_000;

    fn start(synth: &mut Synth, slot: u8) {
        synth.apply(Command::Start { slot, semitones: 0 });
    }

    fn start_at(synth: &mut Synth, slot: u8, semitones: i8) {
        synth.apply(Command::Start { slot, semitones });
    }

    fn peak(synth: &mut Synth, samples: u32) -> f32 {
        (0..samples)
            .map(|_| synth.next_sample().abs())
            .fold(0.0, f32::max)
    }

    fn render(synth: &mut Synth, seconds: f32) -> Vec<f32> {
        (0..(seconds * RATE as f32) as u32).map(|_| synth.next_sample()).collect()
    }

    /// Cosine/sine projection amplitude of `samples` at `frequency`.
    fn amplitude_at(samples: &[f32], frequency: f32) -> f32 {
        let (mut re, mut im) = (0.0_f32, 0.0_f32);
        for (index, sample) in samples.iter().enumerate() {
            let angle = TAU * frequency * index as f32 / RATE as f32;
            re += sample * angle.cos();
            im += sample * angle.sin();
        }
        2.0 * (re * re + im * im).sqrt() / samples.len() as f32
    }

    fn db(ratio: f32) -> f32 {
        20.0 * ratio.max(1e-9).log10()
    }

    #[test]
    fn short_tap_sounds_with_a_tail_then_goes_silent() {
        let mut synth = Synth::new(RATE);
        start(&mut synth, 0);
        synth.apply(Command::Release(0));
        assert!(peak(&mut synth, RATE / 20) > 0.05);
        assert!(peak(&mut synth, RATE / 10) > 0.02);
        peak(&mut synth, RATE * 2);
        assert_eq!(synth.next_sample(), 0.0);
    }

    #[test]
    fn newest_key_replaces_held_notes_short_taps_and_release_tails() {
        for (hold_ms, release) in [(100, false), (10, true), (100, true)] {
            let mut synth = Synth::new(RATE);
            start(&mut synth, 0);
            peak(&mut synth, RATE * hold_ms / 1000);
            if release {
                synth.apply(Command::Release(0));
                peak(&mut synth, RATE / 200);
            }

            let previous = synth.next_sample();
            start_at(&mut synth, 1, 2);
            synth.apply(Command::Release(0));
            let mut solo = Synth::new(RATE);
            start_at(&mut solo, 1, 2);
            let actual = render(&mut synth, 0.2);
            let expected = render(&mut solo, 0.2);
            assert_eq!(actual[0], previous);
            assert_eq!(actual[100..], expected[100..]);

            synth.apply(Command::Release(1));
            peak(&mut synth, RATE);
            assert_eq!(synth.next_sample(), 0.0);
        }
    }

    #[test]
    fn held_key_sustains_until_explicit_release() {
        let mut synth = Synth::new(RATE);
        start(&mut synth, 0);
        peak(&mut synth, RATE);
        assert!(!synth.voice.releasing);
        synth.apply(Command::Release(0));
        assert!(synth.voice.releasing);
    }

    #[test]
    fn held_note_blooms_and_keeps_the_reed_harmonics() {
        // C4 (semitone 0): the measured reed has a strong 5th and 9th harmonic
        // and its third partial is around 19 dB below the fundamental, which
        // a simple decaying harmonic stack does not reproduce.
        let mut synth = Synth::new(RATE);
        start(&mut synth, 0);
        let samples = render(&mut synth, 2.6);
        let f0 = MIDDLE_C * 2.0_f32.powf(NOTE_PROFILES[profile_index(0)].cents / 1200.0);
        let early = &samples[(RATE as f32 * 0.2) as usize..(RATE as f32 * 0.5) as usize];
        let late = &samples[(RATE as f32 * 2.2) as usize..(RATE as f32 * 2.55) as usize];

        let early_h1 = amplitude_at(early, f0);
        let early_h5 = amplitude_at(early, f0 * 5.0);
        let late_h1 = amplitude_at(late, f0);
        let late_h3 = amplitude_at(late, f0 * 3.0);
        let late_h5 = amplitude_at(late, f0 * 5.0);
        let late_h9 = amplitude_at(late, f0 * 9.0);

        // Bloom: upper partials catch up with the fundamental over the note.
        assert!(db(late_h5 / late_h1) > db(early_h5 / early_h1) + 5.0);
        assert!(db(late_h3 / late_h1) < -12.0);
        assert!(db(late_h5 / late_h1) > -8.0);
        assert!(db(late_h9 / late_h1) > -6.0);
        // Overall level also swells by a few decibels.
        let early_rms = (early.iter().map(|v| v * v).sum::<f32>() / early.len() as f32).sqrt();
        let late_rms = (late.iter().map(|v| v * v).sum::<f32>() / late.len() as f32).sqrt();
        assert!(db(late_rms / early_rms) > 3.0);
        assert!(late_rms < 0.5);
    }

    #[test]
    #[ignore]
    fn dump_reference_wavs() {
        fn write_wav(path: &str, samples: &[f32], rate: u32) {
            let mut bytes = Vec::with_capacity(44 + samples.len() * 2);
            let data_len = (samples.len() * 2) as u32;
            bytes.extend_from_slice(b"RIFF");
            bytes.extend_from_slice(&(36 + data_len).to_le_bytes());
            bytes.extend_from_slice(b"WAVEfmt ");
            bytes.extend_from_slice(&16u32.to_le_bytes());
            bytes.extend_from_slice(&1u16.to_le_bytes());
            bytes.extend_from_slice(&1u16.to_le_bytes());
            bytes.extend_from_slice(&rate.to_le_bytes());
            bytes.extend_from_slice(&(rate * 2).to_le_bytes());
            bytes.extend_from_slice(&2u16.to_le_bytes());
            bytes.extend_from_slice(&16u16.to_le_bytes());
            bytes.extend_from_slice(b"data");
            bytes.extend_from_slice(&data_len.to_le_bytes());
            for &v in samples {
                let q = (v.clamp(-1.0, 1.0) * 32767.0) as i16;
                bytes.extend_from_slice(&q.to_le_bytes());
            }
            std::fs::create_dir_all("../.tmp-delta").unwrap();
            std::fs::write(path, bytes).unwrap();
        }
        for (name, semitones) in [("C4", 0i8), ("G4", 7), ("C5", 12), ("E5", 16), ("A5", 21), ("C6", 24)] {
            let mut synth = Synth::new(RATE);
            start_at(&mut synth, 0, semitones);
            let mut out = render(&mut synth, 2.6);
            synth.apply(Command::Release(0));
            out.extend(render(&mut synth, 1.4));
            write_wav(&format!("../.tmp-delta/synth_{name}.wav"), &out, RATE);
        }
    }

    #[test]
    fn mouse_combinations_play_the_measured_registers() {
        // Z in each register, measured 0.5-1.0 seconds after the attack.
        // Recorded reeds have small independent tuning deviations.
        for (shift, hz) in [
            (-12, 131.8), (-11, 139.1), (0, 260.9),
            (1, 279.0), (12, 530.1), (13, 559.0),
        ] {
            let mut synth = Synth::new(RATE);
            synth.apply(Command::Tune(shift));
            start(&mut synth, 0);
            let samples = render(&mut synth, 1.0);
            let window = &samples[RATE as usize / 2..];
            let at_pitch = amplitude_at(window, hz);
            assert!(at_pitch > 0.007, "missing {hz} Hz for shift {shift}");
            for offset in [-1.0_f32, 1.0] {
                let adjacent = hz * 2.0_f32.powf(offset / 12.0);
                assert!(at_pitch > 4.0 * amplitude_at(window, adjacent));
            }
        }
    }

    #[test]
    fn transposing_beyond_the_recordings_keeps_the_synthetic_reeds() {
        for pitch in [-24, 36] {
            let mut synth = Synth::new(RATE);
            start_at(&mut synth, 0, pitch);
            assert!(synth.voice.playback.is_none());
            let samples = render(&mut synth, 0.5);
            let hz = MIDDLE_C * 2.0_f32.powf((pitch as f32 - 0.073) / 12.0);
            assert!(amplitude_at(&samples, hz) > 0.05);
        }
    }

    #[test]
    fn modifiers_only_affect_new_attacks() {
        let mut reference = Synth::new(RATE);
        let mut actual = Synth::new(RATE);
        for synth in [&mut reference, &mut actual] {
            synth.apply(Command::Tune(-11));
            start(synth, 0);
        }
        assert_eq!(render(&mut reference, 0.1), render(&mut actual, 0.1));
        actual.apply(Command::Tune(13));
        assert_eq!(render(&mut reference, 0.2), render(&mut actual, 0.2));
        start(&mut actual, 1);
        start(&mut reference, 1);
        assert_ne!(render(&mut reference, 0.1), render(&mut actual, 0.1));
    }
}
