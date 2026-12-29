"""Rebuild the embedded mono bank from the supplied isolated-note MP4s.

Run python tools/build_samples.py [Videos directory] with numpy and
imageio-ffmpeg installed. No Python or media files are needed at runtime.
"""
import struct
import subprocess
import sys
from pathlib import Path

import imageio_ffmpeg
import numpy as np

RATE = 44100
OUTPUT = Path(__file__).resolve().parents[1] / "src-tauri" / "samples" / "reeds.bin"

# Offset from C4, attack, end of sustained sound (before key-up), measured Hz.
# Overlapping keys use the take with the cleaner onset and longer sustain.
TAKES = {
    "低音": [
        (-12, 1.35, 2.43, 131.76), (-10, 3.79, 5.36, 147.46),
        (-8, 6.72, 8.49, 165.70), (-5, 12.60, 15.05, 197.71),
        (-3, 15.73, 18.00, 220.60), (-1, 18.98, 21.58, 245.96),
    ],
    "低+中": [
        (-11, 0.00, 2.45, 139.18), (-9, 2.59, 6.04, 156.50),
        (-7, 6.20, 9.80, 174.97), (-6, 9.99, 12.93, 186.19),
        (-4, 13.08, 17.34, 206.98), (-2, 17.48, 21.85, 234.81),
        (0, 21.99, 26.14, 260.39), (1, 26.26, 29.61, 278.13),
    ],
    "鼠标不按": [
        (2, 2.69, 5.00, 294.02), (4, 5.59, 8.12, 329.21),
        (5, 8.65, 11.39, 350.26), (7, 11.845, 14.80, 395.43),
        (9, 15.09, 18.04, 441.88), (11, 18.265, 21.21, 497.20),
        (12, 21.46, 24.07, 529.45),
    ],
    "高音": [
        (14, 2.26, 4.87, 592.24), (16, 5.01, 7.90, 663.69),
        (17, 8.035, 11.10, 703.64), (19, 11.23, 14.30, 790.04),
        (21, 14.405, 17.74, 882.85), (23, 17.85, 21.09, 995.10),
    ],
    "中+右": [
        (13, 0.60, 2.82, 559.00), (15, 2.915, 5.17, 629.99),
        (18, 7.835, 10.46, 741.66), (20, 10.57, 13.47, 836.97),
        (22, 13.60, 16.52, 933.41), (24, 16.62, 19.89, 1049.95),
        (25, 20.01, 22.84, 1112.00),
    ],
}


def isolate(audio, fundamental):
    # Preserve phase, pitch drift and swell. Reject off-harmonic ambience
    # and attenuate bins near the local noise floor (wind and birds).
    size = 4096
    hop = size // 4
    padded = np.pad(audio, size)
    window = np.hanning(size)
    frames = np.lib.stride_tricks.sliding_window_view(padded, size)[::hop]
    spectrum = np.fft.rfft(frames * window)
    hz = np.fft.rfftfreq(size, 1 / RATE)
    harmonic = np.maximum(1, np.round(hz / fundamental))
    width = np.minimum(fundamental * 0.34, 19 + hz * 0.007)
    distance = (hz - harmonic * fundamental) / width
    mask = np.exp(-0.25 * distance**4)
    power = abs(spectrum) ** 2
    floor = np.quantile(power, 0.15, axis=0)
    noise = np.minimum(floor * 3, (0.045 + 0.55 * np.exp(-hz / 240)) ** 2)
    filtered = spectrum * mask * power / (power + noise + 1e-12)
    out = np.zeros_like(padded, dtype=float)
    for i, frame in enumerate(np.fft.irfft(filtered)):
        out[i * hop:i * hop + size] += frame * window / 1.5
    out = out[size:size + len(audio)]
    out[:441] *= np.sin(np.linspace(0, np.pi / 2, 441))**2
    return out


def loop(audio):
    # Match the phase and level of two windows in the sustained portion.
    # Bake in the crossfade, leaving a single wrap point in the audio callback.
    n = int(0.09 * RATE)
    span = min(len(audio) // 2, RATE)
    tail = audio[-n:]
    candidates = audio[-span - n:-int(0.31 * RATE)]
    energy = np.cumsum(np.r_[0, candidates**2])
    similarity = 2 * np.correlate(candidates, tail, "valid") / (
        energy[n:] - energy[:-n] + tail @ tail
    )
    start = len(audio) - span - n + int(similarity.argmax())
    fade = np.sin(np.linspace(0, np.pi / 2, n))**2
    tail += fade * (audio[start:start+n] - tail)
    return start + n


def build(directory):
    samples = {}
    for name, takes in TAKES.items():
        path = directory / name / f"{name}-1.mp4"
        raw = subprocess.check_output([
            imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-i", str(path),
            "-vn", "-ar", str(RATE), "-ac", "2", "-f", "f32le", "-",
        ])
        mono = np.frombuffer(raw, "<f4").reshape(-1, 2).mean(axis=1)
        for pitch, start, end, hz in takes:
            assert end * RATE <= len(mono) and pitch not in samples
            signal = isolate(mono[round(start * RATE):round(end * RATE)], hz)
            repeat = loop(signal)
            assert 0 < np.max(abs(signal)) * 12 < 1
            pcm = np.rint(signal * 12 * 32767).astype("<i2")
            samples[pitch] = struct.pack("<II", len(pcm), repeat) + pcm.tobytes()
    assert set(range(-12, 26)) - samples.keys() == {3, 6, 8, 10}
    OUTPUT.parent.mkdir(exist_ok=True)
    OUTPUT.write_bytes(b"".join(samples.get(i, bytes(8)) for i in range(-12, 26)))


if __name__ == "__main__":
    build(Path(sys.argv[1]) if len(sys.argv) > 1 else Path.home() / "Videos")
