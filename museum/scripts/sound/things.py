"""The sounds of the things in the rings, the gong and the horns, cut from recordings under free licences (src/metal/sound/credits.ts says whose).
python scripts/sound/things.py <folder of recordings> <folder for wav>   then mp3.ps1, then: node scripts/sound/shelve.mjs <mp3 folder> <wav folder> add"""
import json
import sys
import wave
from pathlib import Path

import numpy as np
from scipy import ndimage, signal
from scipy.io import wavfile

IN, OUT = Path(sys.argv[1]), Path(sys.argv[2])
R, RO, SA = 48000, 24000, 132.0
index = {}


def read(name, a=0.0, b=None):
    r, x = wavfile.read(next(IN.glob(f"{name}*.wav")))
    x = x.astype(float) / (2**31 if x.dtype == np.int32 else 2**15)
    x = x.mean(1) if x.ndim > 1 else x
    x = signal.resample_poly(x, R, r) if r != R else x
    return x[int(a * R) : int(b * R) if b else None]


def cut(x, r, lo=None, hi=None, order=4):
    for f, kind in ((lo, "highpass"), (hi, "lowpass")):
        if f:
            x = signal.sosfiltfilt(signal.butter(order, f, kind, fs=r, output="sos"), x)
    return x


def clean(x, over=2.2, n=2048, hop=256, floor=None):
    """Takes away the even noise of the room, as it is where the recording is quietest."""
    _, _, S = signal.stft(x, R, nperseg=n, noverlap=n - hop)
    m = np.abs(S)
    low = signal.medfilt(np.percentile(m, 15, axis=1), 41) / 0.55
    g = np.sqrt(np.maximum(0, 1 - (over * low[:, None] / (m + 1e-12)) ** 2))
    g = ndimage.gaussian_filter(np.maximum(g, 0.06), (1, 1.5))
    return signal.istft(S * g, R, nperseg=n, noverlap=n - hop)[1][: len(x)]


def slow(x, k):
    """k times as long, and so much lower; at the rate of the files."""
    p = np.concatenate([np.zeros(4800), x, np.zeros(4800)])
    y = signal.resample(p, int(round(len(p) * k * RO / R)))
    a = int(round(4800 * k * RO / R))
    return y[a : a + int(round(len(x) * k * RO / R))]


def fade(y, first=0.003, last=0.3):
    y, a, n = y.copy(), max(1, int(first * RO)), max(1, int(last * RO))
    y[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    y[-n:] *= np.cos(np.linspace(0, np.pi / 2, n)) ** 2
    return y


def loud(y, secs=1.5, skip=0.0):
    s = y[int(skip * RO) : int(secs * RO)]
    f2 = np.fft.rfftfreq(len(s), 1 / RO) ** 2
    a = 12194**2 * f2**2 / ((f2 + 20.6**2) * np.sqrt((f2 + 107.7**2) * (f2 + 737.9**2)) * (f2 + 12194**2) + 1e-9)
    return np.sqrt((np.abs(np.fft.rfft(s)) ** 2 * a**2).sum() * 2) / len(s)


def level(y, want, top=0.92, **k):
    y = y * want / (loud(y, **k) + 1e-12)
    return y * min(1, top / np.abs(y).max())


def hits(x, rise=9, gap=0.35):
    """Where something is struck: seconds."""
    h = int(0.004 * R)
    n = len(x) // h
    e = 20 * np.log10(np.sqrt((x[: n * h].reshape(n, h) ** 2).mean(1)) + 1e-6)
    on = []
    for i in range(3, n):
        if e[i] - e[max(0, i - 6) : i].mean() > rise and e[i] > e.max() - 30 and (not on or (i - on[-1]) * 0.004 > gap):
            on.append(i)
    return [i * 0.004 for i in on]


def write(name, y, **say):
    w = wave.open(str(OUT / f"{name}.wav"), "wb")
    w.setnchannels(1), w.setsampwidth(2), w.setframerate(RO)
    w.writeframes((np.clip(y, -1, 1) * 32767).astype("<i2").tobytes())
    w.close()
    index[name] = dict(kind="one", long=round(len(y) / RO, 3)) | say | dict(first=round(float(np.argmax(np.abs(y) > 0.05 * np.abs(y).max())) / RO, 4))
    print(f"{name:12} {len(y) / RO:6.2f} s, loudest {np.abs(y).max():.2f}, {20 * np.log10(loud(y, len(y) / RO) + 1e-9):.1f} dB(A)", len(say.get("at", [0])), "takes")


def takes(name, parts, gap=0.16):
    out, at, mark = [], 0.0, []
    for p in parts:
        mark.append([round(at, 4), round(at + len(p) / RO, 4)])
        out += [p, np.zeros(int(gap * RO))]
        at += (len(p) + int(gap * RO)) / RO
    write(name, np.concatenate(out), kind="cut", at=mark)


def comb(x, f0, n=8192, hop=512):
    """Only what belongs to one steady tone: the drum and the people of the feast fall between its harmonics."""
    f, _, S = signal.stft(x, R, nperseg=n, noverlap=n - hop)
    k = np.maximum(1, np.round(f / f0))
    g = np.exp(-(((f - k * f0) / (6 + 0.9 * k)) ** 2)) * (f > 0.6 * f0) * (f < 3600)
    return signal.istft(S * g[:, None], R, nperseg=n, noverlap=n - hop)[1][: len(x)]


def pitch(x, near):
    F = np.abs(np.fft.rfft(x * np.hanning(len(x)), 1 << 20))
    c = np.linspace(near * 0.97, near * 1.03, 400)
    return float(c[np.argmax([sum(F[int(round(f * j * (1 << 20) / R))] for j in range(1, 9)) for f in c])])


OUT.mkdir(parents=True, exist_ok=True)

# the gong: the last of four strokes, which rings out alone; its lowest great tone is put on the Sa of the house
x = read("gong")
a = [t for t in hits(cut(x, R, 2500), 9, 1) if 12.5 < t < 14.5][0]
write("gong", level(cut(fade(slow(clean(x)[int((a - 0.004) * R) : int((a + 9.2) * R)], 158.0 / SA), 0.004, 5.0), RO, 45), 0.11, secs=2, skip=0.1))

# the great horns of the feast in Bhutan
for name, a, b, tone, first, last in (("horn-great", 139.80, 142.98, SA / 2, 0.05, 0.6), ("horn-soft", 93.40, 97.45, SA, 0.12, 1.0)):
    x = read("192680", a - 0.3, b + 0.3)
    f = pitch(x[int(0.5 * R) : int(-0.6 * R)], 86.4)
    y = fade(slow(comb(x, f)[int(0.3 * R) : int(-0.3 * R)], f / tone), first, last)
    print(name, "sounded", round(f, 2), "Hz, now", tone)
    write(name, y * 0.5 / np.abs(y).max())

# house: a lid is struck, a saucepan is tapped
lid = read("0379")
takes("lid", [level(fade(slow(lid[: int(1.05 * R)], k), 0.001, 0.4), 0.05, secs=0.5) for k in (1.0, 1.17, 1.32)])
x = read("2960")
h = hits(x, 9, 0.25)
takes("ladle", [level(fade(slow(x[int((h[i] - 0.004) * R) : int((h[i + 1] - 0.012) * R)] if i + 1 < len(h) else x[int((h[i] - 0.004) * R) :], 1.0), 0.001, 0.12), 0.04, secs=0.3) for i in (2, 5, 7, 9, 12, len(h) - 1)])

# market: coins fall
x = read("0193")
h = [t + hits(x[int(t * R) : int((t + 0.8) * R)], 12)[0] for t in (0.0, 1.7, 3.7, 5.3, 7.0, 9.9, 11.8, 18.2)]      # eight of the thirteen
takes("coins", [level(fade(slow(x[int((h[i] - 0.004) * R) : int((h[i] + 1.35) * R)], 1.0), 0.001, 0.5), 0.045, secs=0.6) for i in range(8)])

# body: a dancer's anklets, some steps at a time
x = clean(cut(read("257914"), R, 900), 1.6)
takes("anklets", [level(fade(slow(x[int(a * R) : int(b * R)], 1.0), 0.15, 0.5), 0.045, secs=9) for a, b in ((0.55, 4.05), (3.9, 7.1), (7.0, 10.3), (10.55, 14.7))])

# sky: a tall clock ticks; another gathers itself and strikes nothing
x = clean(cut(read("1567"), R, 180), 2.6)
tick = [level(fade(slow(x[int(a * R) : int(b * R)], 1.0), 1.2, 2.0), 0.05, secs=9) for a, b in ((0.0, 8.5), (8.55, 17.0))]
y = clean(cut(read("3359"), R, 250), 1.6)
takes("clockwork", [*tick, level(fade(slow(y[int(0.08 * R) : int(3.0 * R)], 1.0), 0.004, 0.8), 0.045, secs=3)])

# the lip: voices of a market in India, far off
x = cut(read("861934"), R, 260, 2600)
takes("market", [level(fade(slow(x[int(a * R) : int(b * R)], 1.0), 2.8, 3.4), 0.05, secs=9) for a, b in ((22, 32.5), (141, 151.5), (187, 197.5))])

# the fire: a hammer on an anvil
takes("hammer", [level(fade(slow(x[int((hits(x, 9)[0] - 0.003) * R) :][: int(1.35 * R)], 1.0), 0.001, 0.5), 0.055, secs=0.6) for x in (read(n) for n in ("103629", "103630", "103631", "103632"))])

(OUT / "index.json").write_text(json.dumps(index, indent=1), encoding="utf-8")
