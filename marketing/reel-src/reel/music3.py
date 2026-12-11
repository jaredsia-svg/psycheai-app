"""An original, high-energy track for the Psyche Party reel v3 (synthesized from scratch, no samples).
128 BPM in A minor (Am - F - C - G), stereo supersaw chords pumping on the kick, a rolling bass, claps and hats,
a filtered build under the hook, the drop at 6.0 s (the Instagram reveal), risers and crashes on each reveal, and the
music ducked under the narration."""
import numpy as np, wave, sys, soundfile as sf

SR, DUR, BPM = 44100, 33.817, 128
B = 60 / BPM
N = int(SR * DUR)
L = np.zeros(N); R = np.zeros(N)
KB = np.zeros(N)   # the kick, kept apart so the narration doesn't bury the beat
rng = np.random.default_rng(11)
DROP, REV, VOTE, SHARE, END = 7.0, [14.4, 18.6, 27.063], 22.6, 25.2, 30.617
WHOOSH = 11.6
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

def put(x, t0, pan=0.0):
    i0 = int(t0 * SR)
    if i0 >= N: return
    x = x[:N - i0]
    L[i0:i0 + len(x)] += x * (1 - pan) ; R[i0:i0 + len(x)] += x * (1 + pan)

def env(n, att, rel, d):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(att, 1e-4)) * np.clip((d - t) / max(rel, 1e-4), 0, 1)

def saw(f, n, detune=0.0, ph=0.0):
    t = np.arange(n) / SR
    x = ((f * (1 + detune)) * t + ph) % 1.0
    return 2 * x - 1

def lp(x, a):            # one-pole low-pass, a in (0,1): smaller = darker
    y = np.empty_like(x); s = 0.0
    for i in range(len(x)):
        s += a * (x[i] - s); y[i] = s
    return y

def supersaw(m, t0, d, amp, cutoff=.25):
    n = int(d * SR)
    for k, dt in enumerate([-.012, -.006, 0, .006, .012]):
        x = lp(saw(hz(m), n, dt, rng.random()), cutoff) * env(n, .01, .08, d) * amp / 5
        put(x, t0, pan=[-.6, -.3, 0, .3, .6][k])

def kick(t0, amp=.9):
    n = int(.32 * SR); t = np.arange(n) / SR
    f = 45 + 140 * np.exp(-t * 32)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 8) * amp
    i0 = int(t0 * SR)
    if i0 < N: x = x[:N - i0]; KB[i0:i0 + len(x)] += x

def hat(t0, amp, d=.04, open_=False):
    n = int((.18 if open_ else d) * SR); t = np.arange(n) / SR
    x = np.diff(np.concatenate([[0], rng.standard_normal(n)]))
    put(x * np.exp(-t * (18 if open_ else 80)) * amp, t0, pan=.25)

def clap(t0, amp=.45):
    for k, a in enumerate([1, .7, .5]):
        n = int(.2 * SR); t = np.arange(n) / SR
        put(rng.standard_normal(n) * np.exp(-t * 20) * amp * a, t0 + k * .012, pan=-.1)

def bass(m, t0, d, amp=.32):
    n = int(d * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * hz(m) * t) + .35 * np.sign(np.sin(2 * np.pi * hz(m) * t))
    put(lp(x, .08) * env(n, .005, .05, d) * amp, t0)

def bell(m, t0, d, amp):
    n = int(d * SR); t = np.arange(n) / SR
    x = (np.sin(2 * np.pi * hz(m) * t) + .4 * np.sin(2 * np.pi * hz(m) * 2.01 * t)) * np.exp(-t * 5)
    put(x * amp, t0, pan=.2)

prog = [(45, [57, 60, 64]), (41, [57, 60, 65]), (48, [55, 60, 64]), (43, [55, 59, 62])]   # Am F C G
lead = [76, 79, 81, 79, 76, 74, 72, 74, 72, 76, 77, 76, 72, 71, 72, 74]
bar = 4 * B
for b in range(int(DUR / bar) + 1):
    root, ch = prog[b % 4]; tb = b * bar
    for s in range(16):                       # sixteenths
        t = tb + s * B / 4
        if t >= DUR: break
        full = DROP <= t
        build = t < DROP
        if build:
            prog_ = t / DROP
            if s % 4 == 0: kick(t, .35 + .4 * prog_)
            if s % 2 == 0: hat(t, .04 + .05 * prog_)
            if s % 8 == 4: clap(t, .12 + .2 * prog_)
            if s % 4 == 2:
                for m in ch: supersaw(m + 12, t, B * .45, .10 + .12 * prog_, cutoff=.05 + .2 * prog_)
            if t > DROP - 1.0 and s % 1 == 0:     # snare roll into the drop
                clap(t, .1 + .25 * (1 - (DROP - t)))
            continue
        if not full:
            continue
        if s % 4 == 0: kick(t)
        if s % 8 == 4: clap(t)
        hat(t, .05 if s % 2 else .03)
        if s % 4 == 2: hat(t, .06, open_=True)
        if s % 2 == 0: bass(root if s % 4 == 0 else root + 12, t, B / 2 * .9)
        if s % 4 == 0:                          # chords pump: hit just after the kick
            for m in ch: supersaw(m + 12, t + B * .12, B * .8, .22, cutoff=.22)
        if t >= DROP + 2 * bar and s % 2 == 0:  # lead from bar 3 of the drop
            put(lp(saw(hz(lead[(b * 8 + s // 2) % 16]), int(B / 2 * .8 * SR), .003), .18) * env(int(B / 2 * .8 * SR), .005, .05, B / 2 * .8) * .07, t, pan=-.15)

def riser(at, d=1.3):
    n = int(d * SR); t = np.arange(n) / SR
    sw = np.sin(2 * np.pi * np.cumsum(250 + 1600 * (t / d) ** 2) / SR) * (t / d) ** 2 * .07
    put(sw + lp(rng.standard_normal(n), .3) * (t / d) ** 3 * .08, at - d)

def crash(at, amp=.16):
    n = int(1.6 * SR); t = np.arange(n) / SR
    put(np.diff(np.concatenate([[0], rng.standard_normal(n)])) * np.exp(-t * 3) * amp, at)

riser(DROP, 1.6); crash(DROP, .2); kick(DROP, 1.0)
for at in REV + [VOTE]:
    riser(at); crash(at)
    for k, m in enumerate([81, 84, 88, 93]): bell(m, at + k * .06, .7, .09)

for k, m in enumerate([69, 72, 76, 81]): bell(m, END + k * .1, 2.2, .055)
# A last big hit on the end card's "Free"
crash(END, .07)
riser(WHOOSH, .6); crash(WHOOSH, .1)

mix = np.stack([L, R], 1)
t = np.arange(N) / SR
fade = np.minimum(1, t / .3) * np.clip((DUR - t) / 1.2, 0, 1)
mix *= fade[:, None]

# Narration, ducking the music under it
vo_at = {0: 0.4, 1: 3.05, 2: 7.35, 3: 16.6, 5: 20.7, 6: 25.613, 7: 30.718}
vo = np.zeros(N)
for i, at in vo_at.items():
    a, sr = sf.read(f'../tts/vo{i}.wav')
    if a.ndim > 1: a = a.mean(1)
    a = np.interp(np.arange(int(len(a) * SR / sr)) * sr / SR, np.arange(len(a)), a)  # 24k -> 44.1k
    i0 = int(at * SR); a = a[:N - i0]; vo[i0:i0 + len(a)] += a
envv = np.convolve(np.abs(vo) > .01, np.ones(int(.25 * SR)) / int(.25 * SR), mode='same')
duck = 1 - .72 * np.clip(envv * 4, 0, 1)
mix *= duck[:, None]
endk = np.clip((t - 29.2) / .3, 0, 1)   # the kick ducks with the music as before, and pumps full on the end card
mix += (KB * fade * ((1 - endk) * duck + endk * (1 - .3 * np.clip(envv * 4, 0, 1)) * 1.15))[:, None]
mix = np.tanh(mix * 1.3) * .8
mix += (np.tanh(vo * 2.4) * .9)[:, None]
mix = np.clip(mix, -1, 1) * .97
out = (mix * 32767).astype(np.int16)
with wave.open(sys.argv[1] if len(sys.argv) > 1 else 'audio.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(out.tobytes())
print('ok', DUR, 'peak', float(np.abs(mix).max()))
