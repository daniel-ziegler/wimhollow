"""The tune that the Mender hums (docs/guide/music.md). Made in code, so there is no source to name.
Run: python3 scripts/mender-hum.py OUT.wav, then ffmpeg -y -i OUT.wav -ac 1 -b:a 64k public/sounds/mender-hum.mp3 (needs numpy)."""
import sys, wave
import numpy as np
RATE = 44100
BEAT = 0.82
# (MIDI note, beats, breath after it). Three beats to a bar, like rocking.
TUNE = [(57,1,0),(62,2,0),(64,1,0),(65,1.5,0),(64,.5,0),(62,1,0),(60,1,0),(57,3,1),
        (57,1,0),(62,2,0),(64,1,0),(65,1,0),(67,1,0),(69,1,0),(67,3,1),
        (69,1.5,0),(67,.5,0),(65,1,0),(67,1,0),(65,1,0),(64,1,0),(62,1,0),(64,1,0),(60,1,0),(57,3,1),
        (60,1,0),(62,1,0),(64,1,0),(65,1.5,0),(64,.5,0),(60,1,0),(62,4,1)]
REST = 5.0  # seconds of quiet sewing before it begins again
rng = np.random.default_rng(4)
def smooth(x, seconds):
    n = max(1, int(seconds * RATE)); k = np.hanning(n + 2)[1:-1]; size = len(x) + len(k); return np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(k / k.sum(), size), size)[(len(k) - 1) // 2:][:len(x)]
pitch, loud, at = [], [], 0.0
for i, (note, beats, breath) in enumerate(TUNE):
    n = int(beats * BEAT * RATE * (1 + rng.uniform(-.03, .05))); gap = int(.34 * RATE) if breath else int(.035 * RATE)
    shape = np.ones(n); shape[-gap:] = 0 if breath else .55   # an m between notes, a breath after a line
    swell = .72 + .28 * np.sin(np.linspace(.25, np.pi * .95, n)); pitch.append(np.full(n, note + rng.uniform(-.06, .06))); loud.append(shape * swell)
pitch, loud = np.concatenate(pitch), np.concatenate(loud)
t = np.arange(len(pitch)) / RATE
pitch = smooth(pitch, .15)                                   # an old voice slides from note to note
held = smooth((np.abs(np.gradient(pitch)) < 1e-6).astype(float), .5)
wobble = np.interp(t, np.arange(0, t[-1] + 1, .09), rng.normal(0, 1, len(np.arange(0, t[-1] + 1, .09))))
pitch += .16 * held * np.sin(2 * np.pi * np.cumsum(4.7 + .25 * smooth(wobble, .4)) / RATE) + .05 * smooth(wobble, .2)
loud = smooth(loud, .09) * (1 + .05 * held * np.sin(2 * np.pi * 4.7 * t + 1))
freq = 440 * 2 ** ((pitch - 69) / 12); phase = 2 * np.pi * np.cumsum(freq) / RATE
# A closed mouth: most of it is low, with a soft nose around 1000 Hz and nothing bright.
def mouth(f): return 1.0 / (1 + (f / 330) ** 2.6) + .05 * np.exp(-((f - 1050) / 260) ** 2) + .02 * np.exp(-((f - 2200) / 350) ** 2)
voice = sum(mouth(freq * k) * np.sin(k * phase + .7 * k * k) for k in range(1, 15))
air = rng.normal(0, 1, len(t)); spec = np.fft.rfft(air); f = np.fft.rfftfreq(len(t), 1 / RATE); air = np.fft.irfft(spec * np.exp(-((f - 900) / 600) ** 2), len(t)); air /= np.abs(air).max()
out = voice * loud + air * loud * .05
out = np.concatenate([out, np.zeros(int(REST * RATE))])
# The Glowing Deeps answer a little, as a hollow place does.
for delay, much in ((.031, .18), (.047, .14), (.083, .11), (.127, .08), (.191, .05), (.29, .03)):
    n = int(delay * RATE); out[n:] += much * smooth(out, .0006)[:-n]
out[:400] *= np.linspace(0, 1, 400); out *= .5 / np.abs(out).max()
with wave.open(sys.argv[1], 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE); w.writeframes((out * 32767).astype('<i2').tobytes())
print(f'{len(out) / RATE:.2f} seconds')
