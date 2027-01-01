"""The tune that the Mender hums (docs/guide/music.md). Made in code, so there is no source to name.
Run: python3 scripts/mender-hum.py OUT.wav, then ffmpeg -y -i OUT.wav -ac 1 -b:a 56k public/sounds/mender-hum.mp3 (needs numpy)."""
import sys, wave
import numpy as np
RATE = 32000
BEAT = 0.8
# (MIDI note, beats, breath after it). Three beats to a bar, like rocking, in F and sung a fifth lower.
TUNE = [(60,1,0),(65,2,0),(67,1,0),(69,1.5,0),(67,.5,0),(65,1,0),(62,1,0),(60,3,1),
        (60,1,0),(65,2,0),(67,1,0),(69,1,0),(67,1,0),(65,1,0),(67,3,1),
        (69,1.5,0),(67,.5,0),(65,1,0),(62,2,0),(65,1,0),(60,1.5,0),(62,.5,0),(65,1,0),(67,3,1),
        (60,1,0),(65,2,0),(67,1,0),(69,1,0),(67,1,0),(64,1,0),(65,4,1)]
REST = 5.5  # seconds of quiet sewing before it begins again
rng = np.random.default_rng(4)
def filt(x, gain):
    size = len(x) + RATE // 2; return np.fft.irfft(np.fft.rfft(x, size) * gain(np.fft.rfftfreq(size, 1 / RATE)), size)[:len(x)]
def smooth(x, seconds):
    n = max(2, int(seconds * RATE)); k = np.hanning(n + 2)[1:-1]; size = len(x) + n; return np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(k / k.sum(), size), size)[(n - 1) // 2:][:len(x)]
def drift(n, every): at = np.arange(0, n / RATE + every * 2, every); return np.interp(np.arange(n) / RATE, at, rng.normal(0, 1, len(at)))
pitch, loud, vib, sniff, first = [], [], [], [], True
for note, beats, breath in TUNE:
    n = int(beats * BEAT * RATE * (1 + rng.uniform(-.04, .06))); s = np.arange(n) / RATE; long = n / RATE
    p = np.full(n, note - 7 + rng.uniform(-.1, .1)); e = np.ones(n)
    if first: p -= .45 * np.exp(-s / .07); e *= np.clip(s / .16, 0, 1) ** .8          # scoops up into a line
    else: e *= 1 - .42 * np.exp(-(s / .07) ** 2)                                      # a soft m on each note
    e *= .8 + .2 * np.sin(np.pi * np.clip(s / long, 0, 1) ** .7)
    air = np.zeros(n)
    if breath:                                                                        # lets go, then breathes in through the nose
        off = long - .95; e *= np.where(s > off, np.exp(-np.clip(s - off, 0, None) / .13), 1); p -= .25 * np.clip((s - off) / .4, 0, 1)
        air = np.where((s > long - .46) & (s < long - .06), np.sin(np.pi * np.clip((s - long + .46) / .4, 0, 1)) ** 2, 0)
    pitch.append(p); loud.append(e); sniff.append(air); vib.append(np.clip((s - .38) / .5, 0, 1) * (long > .9)); first = bool(breath)
pitch, loud, vib, sniff = map(np.concatenate, (pitch, loud, vib, sniff)); n = len(pitch)
pitch = smooth(pitch, .075) + .1 * smooth(drift(n, .5), .3) + .03 * smooth(drift(n, .05), .03)
rate = np.cumsum(4.9 + .3 * smooth(drift(n, .6), .4)) / RATE
pitch += .2 * smooth(vib, .2) * np.sin(2 * np.pi * rate)
loud = smooth(loud, .05) * (1 + .07 * vib * np.sin(2 * np.pi * rate + .8)) * (1 + .05 * smooth(drift(n, .12), .1))
freq = 440 * 2 ** ((pitch - 69) / 12); phase = 2 * np.pi * np.cumsum(freq * (1 + .006 * smooth(drift(n, .004), .004))) / RATE
# The voice itself, soft and a little breathy, then a closed mouth: a low murmur, a hole near 900 Hz, and hardly anything above.
voice = sum(np.sin(k * phase) / k ** (1.05 + .5 * (1 - np.clip(loud, 0, 1))) for k in range(1, 20))
puffs = filt(rng.normal(0, 1, n), lambda f: np.exp(-((f - 800) / 450) ** 2)); puffs /= np.abs(puffs).max()
voice = voice * loud + puffs * loud * (.5 + .5 * np.sin(phase)) * .22
peak = lambda f, at, wide: 1 / (1 + ((f - at) / (wide / 2)) ** 2)
mouth = lambda f: (.5 * peak(f, 270, 200) + .5 / (1 + (f / 480) ** 4) + .16 * peak(f, 1150, 260) + .04 * peak(f, 2300, 400)) * (1 - .7 * peak(f, 800, 220))
out = filt(voice, mouth); out /= np.abs(out).max()
nose = filt(rng.normal(0, 1, n), lambda f: np.exp(-((f - 700) / 350) ** 2) + .4 * np.exp(-((f - 1800) / 500) ** 2)); out += nose / np.abs(nose).max() * sniff * .012
out = np.concatenate([out, np.zeros(int(REST * RATE))])
# The dark, soft space between the mushrooms.
m = int(1.6 * RATE); tail = filt(rng.normal(0, 1, m) * 10 ** (-3 * np.arange(m) / RATE / 1.5), lambda f: 1 / (1 + (f / 1500) ** 2)); tail[:int(.018 * RATE)] = 0; tail /= np.sqrt((tail ** 2).sum())
size = len(out) + m; wet = np.fft.irfft(np.fft.rfft(out, size) * np.fft.rfft(tail, size), size)[:len(out)]
out = out + .2 * wet; out[:400] *= np.linspace(0, 1, 400); out *= .7 / np.abs(out).max()
with wave.open(sys.argv[1], 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE); w.writeframes((out * 32767).astype('<i2').tobytes())
print(f'{len(out) / RATE:.2f} seconds')
