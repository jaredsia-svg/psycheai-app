"""The reel's soundtrack: original music, sound effects and the narration, mixed to reel.html's timeline.

python3 audio.py  ->  audio/mix.wav (48 kHz stereo). Needs numpy only. The narration lines are audio/vo1..9.wav
(made with tts.py); NARRATION below says when each one starts, and reel.html's captions use the same times.
The music is synthesised here (no samples, nothing licensed): a soft pad, a piano-like arpeggio and a bass on
D - A - Bm - G at 80 bpm, building when the stat lands and lifting again for the end card.
"""
import wave
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
SR = 48000
LENGTH = 51.03
N = int(SR * LENGTH)

NARRATION = [0.24, 2.45, 8.64, 15.14, 16.99, 23.99, 35.94, 42.49, 46.82]     # start of vo1..vo9, in seconds
POPS = [0.48, 1.28, 2.88, 3.84, 5.44, 6.32]                                # chat bubbles arrive
TICKS, CROSS, STAMP = [1.76, 4.32], 6.8, 33.84                          # responded, missed, blind spot
WHOOSH = [8.34, 14.84, 16.79, 35.64, 42.29, 46.42]                        # scene changes
LIST_ITEMS = [19.19, 20.49, 21.59, 26.99, 29.1, 32.89, 37.54, 38.38, 39.21, 40.05, 40.89, 43.09, 43.93, 44.77]      # sources, then chapters, slide in

t_all = np.arange(N) / SR


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def place(buf, sig, at, gain=1.0):
    i = int(at * SR)
    if i < 0:                                              # starts before the reel: keep only what's inside
        sig, i = sig[-i:], 0
    j = min(N, i + len(sig))
    if j > i:
        buf[i:j] += sig[: j - i] * gain


def env(n, attack, decay_tau, release=0.0):
    t = np.arange(n) / SR
    e = np.minimum(1.0, t / max(attack, 1e-4)) * np.exp(-t / decay_tau)
    if release:
        r = int(release * SR)
        e[-r:] *= np.linspace(1, 0, r)
    return e


def piano(freq, dur, tau=0.9):
    n = int(dur * SR)
    t = np.arange(n) / SR
    tone = (np.sin(2 * np.pi * freq * t) + 0.35 * np.sin(2 * np.pi * 2 * freq * t) * np.exp(-t / 0.4)
            + 0.12 * np.sin(2 * np.pi * 3 * freq * t) * np.exp(-t / 0.2))
    return tone * env(n, 0.006, tau, release=0.05)


def pad(freqs, dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = np.zeros(n)
    for f in freqs:
        for det in (0.9985, 1.0015):
            s += np.sin(2 * np.pi * f * det * t + np.random.rand() * 6.28)
            s += 0.18 * np.sin(2 * np.pi * 2 * f * det * t)
    a = int(0.9 * SR)
    e = np.ones(n)
    e[:a] = np.linspace(0, 1, a) ** 2
    e[-a:] *= np.linspace(1, 0, a) ** 2
    return s * e / (len(freqs) * 2)


def kick():
    n = int(0.35 * SR)
    t = np.arange(n) / SR
    f = 50 + 70 * np.exp(-t / 0.04)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.12)


def reverb(x, seconds=2.2, mix=0.28):
    n = int(seconds * SR)
    ir = np.random.default_rng(1).standard_normal(n) * np.exp(-np.arange(n) / SR / (seconds / 5))
    ir /= np.sqrt((ir ** 2).sum())
    size = 1 << int(np.ceil(np.log2(len(x) + n)))
    wet = np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(ir, size), size)[: len(x)]
    return (1 - mix) * x + mix * wet


def music():
    np.random.seed(7)
    beat = 60 / 80
    bar = 4 * beat
    # D, A, Bm, G (root midi, chord tones)
    chords = [(50, [62, 66, 69]), (45, [61, 64, 69]), (47, [62, 66, 71]), (43, [62, 67, 71])]
    padbus, keys, bass, drums = np.zeros(N), np.zeros(N), np.zeros(N), np.zeros(N)
    nbars = int(np.ceil(LENGTH / bar)) + 1
    for b in range(nbars):
        root, tones = chords[b % 4]
        start = b * bar
        place(padbus, pad([midi(m) for m in tones], bar + 0.9), start - 0.45)
        # arpeggio in eighths: up the chord and back, an octave higher
        arp = [tones[0], tones[1], tones[2], tones[0] + 12, tones[2], tones[1], tones[2], tones[0] + 12]
        for k, m in enumerate(arp):
            place(keys, piano(midi(m + 12), 1.6, tau=0.7), start + k * beat / 2, 0.55 if k % 2 == 0 else 0.4)
        if start >= 8.3:                                   # bass and a soft heartbeat kick once the stat lands
            place(bass, piano(midi(root - 12), bar, tau=1.6), start, 0.9)
            for k in (0, 2):
                place(drums, kick(), start + k * beat, 0.5)
    # keys drop back under the triangle, return for the chapters and the end
    keys_gain = np.interp(t_all, [0, 16.69, 17.69, 34.95, 35.95, LENGTH], [0.8, 0.8, 0.45, 0.45, 1.0, 1.0])
    mix = 0.55 * padbus + 0.30 * keys * keys_gain + 0.35 * bass + 0.30 * drums
    mix = reverb(mix)
    fade = np.interp(t_all, [0, 0.6, LENGTH - 2.2, LENGTH], [0, 1, 1, 0])
    return mix * fade


def sfx():
    s = np.zeros(N)
    for at in POPS:                                        # bubble pop: a quick rising blip
        n = int(0.09 * SR)
        t = np.arange(n) / SR
        f = 700 + 900 * t / 0.09
        place(s, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.03), at, 0.35)
    for at in TICKS:                                       # responded: two bright notes
        place(s, piano(midi(84), 0.8, 0.3) * 0.5, at)
        place(s, piano(midi(88), 0.8, 0.3) * 0.5, at + 0.09)
    n = int(0.5 * SR)                                      # missed: a soft falling "bonk"
    t = np.arange(n) / SR
    f = 330 * np.exp(-t / 0.25)
    place(s, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.12), CROSS, 0.5)
    place(s, kick() * 1.2, STAMP)                          # blind spot stamp
    place(s, piano(midi(81), 1.2, 0.5) * 0.4, STAMP + 0.02)
    rng = np.random.default_rng(3)
    for at in WHOOSH:                                      # scene change: filtered noise swell
        n = int(0.5 * SR)
        noise = np.convolve(rng.standard_normal(n), np.ones(40) / 40, 'same')
        e = np.sin(np.linspace(0, np.pi, n)) ** 2
        place(s, noise * e, at - 0.25, 0.25)
    for at in LIST_ITEMS:
        place(s, piano(midi(86), 0.4, 0.15) * 0.25, at)
    return reverb(s, 1.2, 0.2)


def read_wav(p):
    with wave.open(str(p)) as w:
        assert w.getframerate() == SR and w.getnchannels() == 1
        return np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float64) / 32768


def main():
    voice = np.zeros(N)
    for i, at in enumerate(NARRATION, 1):
        place(voice, read_wav(HERE / 'audio' / f'vo{i}.wav'), at)
    # duck the music under the voice (smoothed envelope)
    active = (np.abs(voice) > 0.01).astype(float)
    k = int(0.25 * SR)
    active = np.convolve(active, np.ones(k) / k, 'same') > 0.02
    duck = np.convolve(active.astype(float), np.ones(k) / k, 'same')
    m = music() * (1 - 0.45 * duck)
    fx = sfx()
    voice = voice / max(1e-9, np.abs(voice).max()) * 0.9
    m = m / max(1e-9, np.abs(m).max()) * 0.33
    fx = fx / max(1e-9, np.abs(fx).max()) * 0.3
    left = voice + m + fx
    right = voice + np.roll(m, 180) + fx                    # a touch of width on the music
    out = np.stack([left, right], 1)
    out /= max(1.0, np.abs(out).max() / 0.98)
    with wave.open(str(HERE / 'audio' / 'mix.wav'), 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((out * 32767).astype(np.int16).tobytes())
    print('wrote audio/mix.wav', round(len(out) / SR, 2), 's')


if __name__ == '__main__':
    main()
