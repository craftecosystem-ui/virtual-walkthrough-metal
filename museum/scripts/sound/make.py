import json
import sys
import wave
from pathlib import Path

import numpy as np
from scipy import ndimage, signal

IN, OUT = Path(sys.argv[1]), Path(sys.argv[2])
R, RO = 48000, 24000
SA = 132.0
RATIO = dict(copper=1, bronze=9 / 8, brass=5 / 4, thread=4 / 3, iron=3 / 2, bidri=5 / 3, silver=15 / 8, gold=2)
rnd = np.random.default_rng(1224)

BELLS = {
    "copper": ("rrcu8n__bell_298_Ovilava", 3.752, 4.17, 1661),
    "bronze": ("rrcu8n__bell_226.136_Ovilava", 4.342, 5.34, 1870),
    "brass": ("rrcu8n__bell_322_Ovilava", 8.785, 9.5, 1691),
    "thread": ("8nbz78__bell_Vistuk_AP76204", 2.895, 4.05, 2744),
    "iron": ("8nbz78__bell_Komarno_AP13771", 5.94, 6.92, 1855),
    "bidri": ("ra3vc9__bell_RK_MV9.950_4_Triesterstrasse_Phillipswerk", 6.54, 6.95, 2004),
    "silver": ("rrcu8n__bell_240_Ovilava", 11.495, 11.98, 2596),
    "gold": ("rrcu8n__bell_247_Ovilava", 9.53, 10.17, 3655),
}
GREAT = ("r2xhb3__sound_object_20", 0.878, 1.435, 778)
GHANTA = ("8nbz78__bell_Zidovska_ulica_Bratislava_HF23165", 10.25, 10.9, 1754)
SMALL = [
    ("3v92sa__pellet_bell_grave_107_A5813b", 5.15, 5.75, 3309, 24),
    ("ra3vc9__pellet_bell_MV41.660_8_Csokorgasse_Grab_660", 6.25, 6.62, 3326, 24),
    ("hkqxxz__Pellet_bell_1_Kaposvar_33_grave_43", 4.72, 5.42, 2771, 20),
    ("hkqxxz__Pellet_bell_Kaposvar_33_grave_18", 9.6, 10.24, 4047, 80 / 3),
    ("ra3vc9__pellet_bell_MV16.262_3_Liesing_Grab_8", 6.15, 6.6, 3879, 80 / 3),
    ("8nbz78__bell_Bratislava_Rusovce_AP9445", 4.89, 5.7, 2805, 20),
    ("jgyabs__Bell_Savaria_RK5438013", 4.18, 4.73, 4084, 32),
    ("jgyabs__Bell_Savaria_RK543806", 3.95, 4.9, 3860, 80 / 3),
]
CYMBALS, RINGS = "r2xhb3__sound_object_5", "r2xhb3__sound_object_14"
LINKS = ["r2xhb3__sound_object_15", "r2xhb3__sound_object_12", "r2xhb3__sound_object_16"]


def read(name):
    w = wave.open(str(next(IN.glob(f"*{name}.wav"))))
    a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float64) / 32768
    assert w.getframerate() == R
    return a.reshape(-1, w.getnchannels()).mean(1)


def cut(x, r, lo=None, hi=None, order=4):
    if lo:
        x = signal.sosfiltfilt(signal.butter(order, lo, "highpass", fs=r, output="sos"), x)
    if hi:
        x = signal.sosfiltfilt(signal.butter(order, hi, "lowpass", fs=r, output="sos"), x)
    return x


def clean(x, lo=500, over=2.6, n=2048, hop=256):
    x = cut(x, R, lo)
    _, _, S = signal.stft(x, R, nperseg=n, noverlap=n - hop, padded=True)
    m = np.abs(S)
    floor = signal.medfilt(np.percentile(m, 12, axis=1), 61) / 0.505
    g = np.sqrt(np.maximum(0, 1 - (over * floor[:, None] / (m + 1e-12)) ** 2))
    g = np.maximum(g, signal.medfilt2d(g, (1, 5)) * 0.8)
    _, y = signal.istft(S * g, R, nperseg=n, noverlap=n - hop)
    return y[: len(x)]


def slow(x, k):
    pad = int(len(x) * 0.12) + 64
    p = np.concatenate([np.zeros(pad), x, np.zeros(pad)])
    y = signal.resample(p, int(round(len(p) * k * RO / R)))
    a = int(round(pad * k * RO / R))
    return y[a : a + int(round(len(x) * k * RO / R))]


def onset(x):
    e = np.abs(x)
    i = int(np.argmax(e > e.max() * 0.06))
    return x[max(0, i - int(0.0012 * R)) :]


def poles(z, fs, q):
    H = np.lib.stride_tricks.sliding_window_view(z, len(z) // 2).T
    U = np.linalg.svd(H, full_matrices=False)[0][:, :q]
    w = np.linalg.eigvals(np.linalg.pinv(U[:-1]) @ U[1:])
    n = np.arange(len(z))
    V = np.stack([p**n for p in w], 1)
    c = np.linalg.lstsq(V, z, rcond=None)[0]
    return w, np.abs(c), float((np.abs(z - V @ c) ** 2).sum() / (np.abs(z) ** 2).sum())


def partials(x, skip, most=34, wide=26.0):
    n = 1 << 18
    s = x[int(skip * R) :]
    W = np.abs(np.fft.rfft(s * np.hanning(len(s)), n))
    df = R / n
    pk, _ = signal.find_peaks(W, height=W.max() * 10 ** (-50 / 20), distance=int(12 / df))
    pk = [p for p in pk[np.argsort(-W[pk])] if 450 < p * df < 15000][:most]
    t = np.arange(len(s)) / R
    D = int(R / (8 * wide))
    lp = signal.firwin(2 * int(1.65 * R / wide / 2) + 1, wide, fs=R)
    got = []
    for p in pk:
        f0 = p * df
        z = signal.fftconvolve(s * np.exp(-2j * np.pi * f0 * t), lp, mode="valid")[::D]
        if len(z) < 14:
            continue
        for q in (1, 2, 3):
            w, c, bad = poles(z, R / D, q)
            if bad < 0.02:
                break
        for i in np.argsort(-c):
            f, a = f0 + np.angle(w[i]) * R / D / (2 * np.pi), -np.log(abs(w[i]) + 1e-12) * R / D
            if abs(f - f0) < wide * 0.7 and c[i] > c.max() * 0.05 and -0.5 < a < 90 and all(abs(f - g[0]) > 3.0 for g in got):
                got.append((f, float(np.clip(a, 2.6, 90))))
    got = got[:48]
    u, k = t[::2], len(got)
    A = np.stack([np.exp(-a * u) * np.cos(2 * np.pi * f * u) for f, a in got] + [-np.exp(-a * u) * np.sin(2 * np.pi * f * u) for f, a in got], 1)
    lam = 2e-3 * np.sqrt((A**2).sum(0).mean())
    c = np.linalg.lstsq(np.vstack([A, lam * np.eye(2 * k)]), np.concatenate([s[::2], np.zeros(2 * k)]), rcond=None)[0]
    left = float(((s[::2] - A @ c) ** 2).sum() / (s**2).sum() * 2)
    out = []
    for i, (f, a) in enumerate(got):
        g, ph = np.hypot(c[i], c[k + i]), np.arctan2(c[k + i], c[i])
        out.append((f, a, float(g * min(np.exp(a * skip), 3.2)), float(ph - 2 * np.pi * f * skip)))
    top = max(m[2] for m in out)
    return sorted((m for m in out if m[2] > top * 0.003), key=lambda m: -m[2]), left


def rung(ms, k, secs, longer=1.0):
    t = np.arange(int(secs * RO)) / RO
    y = np.zeros(len(t))
    for f, a, g, ph in ms:
        if f / k < 10500:
            y += g * np.exp(-a * t / k / longer) * np.cos(2 * np.pi * f / k * t + ph)
    return y


class Struck:
    def __init__(self, src, a, b, f0, skip=0.045, lo=450):
        x = onset(cut(read(src), R, lo)[int(a * R) : int(b * R)])
        ms, self.left = partials(x, skip)
        self.f0, self.ms = f0, [m for m in ms if m[0] > 0.74 * f0]
        n = int(0.05 * R)
        t = np.arange(n) / R
        m = sum(g * np.exp(-d * t) * np.cos(2 * np.pi * f * t + ph) for f, d, g, ph in self.ms)
        self.rest = (x[:n] - m) * np.exp(-np.maximum(0, t - 0.005) / 0.006) * np.minimum(1, (n - np.arange(n)) / (0.01 * R))

    def at(self, target, secs, layers=((1, 1.0), (2, 0.42), (4, 0.2)), ring=8.5, knock=0.8):
        k, y = self.f0 / target, np.zeros(int(secs * RO))
        own = next((m for m in self.ms if abs(m[0] / self.f0 - 1) < 0.03), self.ms[0])
        longer = float(np.clip(ring / (6.91 / own[1] * k), 1, 2.4))
        ms = [(f, a, own[2] * (g / own[2]) ** 0.72, ph) for f, a, g, ph in self.ms]
        for m, g in layers:
            p = norm(rung(ms, k / m, secs, longer))
            s = norm(slow(self.rest, k / m)[: len(p)])
            p[: len(s)] += s * knock
            y += p * g
        return tame(cut(fade(y, secs), RO, 38, 7800, 2))


def tame(y, hold=(0.16, 0.6), over=1.35, power=0.8):
    e = ndimage.maximum_filter1d(np.abs(y), int(0.02 * RO))
    top = over * np.percentile(e[int(hold[0] * RO) : int(hold[1] * RO)], 80)
    g = np.where(e > top, (top / np.maximum(e, 1e-12)) ** power, 1.0)
    return y * ndimage.gaussian_filter1d(g, 0.003 * RO)


def fade(y, secs, last=0.35, first=0.002):
    y = y[: int(secs * RO)].copy()
    n, a = int(min(len(y), last * len(y))), int(first * RO)
    y[-n:] *= np.cos(np.linspace(0, np.pi / 2, n)) ** 2
    y[:a] *= np.linspace(0, 1, a)
    return y


def mix(*parts):
    y = np.zeros(max(len(p) for p, _ in parts))
    for p, a in parts:
        y[: len(p)] += p * a
    return y


def norm(x):
    return x / (np.abs(x).max() + 1e-12)


def loud(y, secs=1.5, skip=0.0):
    s = y[int(skip * RO) : int(secs * RO)]
    f2 = np.fft.rfftfreq(len(s), 1 / RO) ** 2
    a = 12194**2 * f2**2 / ((f2 + 20.6**2) * np.sqrt((f2 + 107.7**2) * (f2 + 737.9**2)) * (f2 + 12194**2) + 1e-9)
    return np.sqrt((np.abs(np.fft.rfft(s)) ** 2 * a**2).sum() * 2) / len(s)


def level(y, want, top=0.92, secs=1.5, skip=0.0):
    y = y * want / (loud(y, secs, skip) + 1e-12)
    p = np.abs(y).max()
    if p > top:
        k = p / top
        y = np.tanh(y / top * 0.9) / np.tanh(0.9 * k) * top if k < 1.6 else y / k
    return y


def drone(ms, k, secs, seed, most=16, breath=0.11):
    L = int(secs * RO)
    g = np.random.default_rng(seed)
    t = np.arange(L) / RO
    y = np.zeros(L)
    for f, a, amp, _ in ms[:most]:
        n = round(f / k * secs)
        if 45 < n / secs < 3000:
            w = 1 + sum(breath * np.cos(2 * np.pi * j * t / secs + g.uniform(0, 6.28)) for j in (1, 2, 3, 5))
            y += amp * (min(1, 14 / a) ** 0.5) * w * np.cos(2 * np.pi * n / secs * t + g.uniform(0, 6.28))
    return y / np.sqrt((y**2).mean())


def swell(L, centre, width):
    d = np.abs((np.arange(L) / L - centre + 0.5) % 1 - 0.5)
    return np.where(d < width / 2, np.cos(np.pi * d / width) ** 2, 0.0)


def events(x, most, long, gap=0.09, rise=6):
    h = int(0.004 * R)
    n = len(x) // h
    db = 20 * np.log10(np.sqrt((x[: n * h].reshape(n, h) ** 2).mean(1)) + 1e-9)
    on = []
    for i in range(4, n - 4):
        if db[i] - db[i - 4 : i].mean() > rise and (not on or (i - on[-1][1]) * 0.004 > gap):
            on.append((db[i : i + 6].max(), i))
    on.sort(reverse=True)
    return [x[max(0, i * h - int(0.004 * R)) : i * h + int(long * R)] for _, i in on[:most]]


def takes(parts, gap=0.16):
    out, at, mark = [], 0.0, []
    for p in parts:
        mark.append([round(at, 4), round(at + len(p) / RO, 4)])
        out += [p, np.zeros(int(gap * RO))]
        at += (len(p) + int(gap * RO)) / RO
    return np.concatenate(out), mark


def step(kind):
    secs = dict(plate=0.42, link=0.75, gong=1.7)[kind]
    n = int(secs * RO)
    t = np.arange(n) / RO
    sole = cut(rnd.standard_normal(n), RO, 260, 2600, 2)
    y = np.zeros(n)
    for at, a in ((0.004, 1.0), (rnd.uniform(0.085, 0.12), 0.42)):
        u = np.maximum(0, t - at)
        on = (t >= at) * np.minimum(1, u / 0.0016)
        y += on * a * (0.40 * np.sin(2 * np.pi * rnd.uniform(88, 112) * u * (1 - 0.7 * u)) * np.exp(-u * 42) + 0.15 * sole * np.exp(-u * (95 if a == 1 else 60)))
        if kind == "plate":
            f, d = np.sort(rnd.uniform(190, 3100, 18)), rnd.uniform(0.12, 0.34, 18)
            g = 0.11 * (300 / f) ** 0.4 * rnd.uniform(0.4, 1, 18)
        elif kind == "link":
            f = np.sort(np.concatenate([rnd.uniform(74, 240, 5), rnd.uniform(260, 1900, 11)]))
            d, g = np.where(f < 250, 0.5, 0.28), 0.13 * (200 / f) ** 0.5 * rnd.uniform(0.4, 1, 16)
        else:
            f = SA * np.array([0.5, 0.503, 1, 1.004, 1.5, 2.02, 2.62, 3.18, 4.3, 5.9])
            d = np.array([1.7, 1.7, 1.4, 1.4, 1.1, 0.9, 0.7, 0.55, 0.4, 0.3])
            g = np.array([0.13, 0.12, 0.10, 0.09, 0.05, 0.05, 0.035, 0.03, 0.02, 0.015]) * rnd.uniform(0.7, 1.1, 10)
        for F, T, G in zip(f, d, g):
            y += on * a * G * np.sin(2 * np.pi * F * u + rnd.uniform(0, 6.28)) * 10 ** (-3 * u / T)
    return fade(y, secs, 0.3, 0.001)


def read_out(name):
    w = wave.open(str(OUT / f"{name}.wav"))
    return np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16) / 32768


def write(name, y):
    w = wave.open(str(OUT / f"{name}.wav"), "wb")
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(RO)
    w.writeframes((np.clip(y, -1, 1) * 32767).astype("<i2").tobytes())
    w.close()
    return round(len(y) / RO, 3)


OUT.mkdir(parents=True, exist_ok=True)
index, bells = {}, {}
for name, (src, a, b, f0) in BELLS.items():
    s = bells[name] = Struck(src, a, b, f0)
    index["bell-" + name] = dict(kind="one", long=write("bell-" + name, level(s.at(SA * RATIO[name], 9 if RATIO[name] < 1.5 else 8), 0.058, skip=0.12)))

deep = Struck(*GREAT)
index["great"] = dict(kind="one", long=write("great", level(deep.at(SA / 2, 14, ((1, 1.0), (2, 0.6), (3, 0.3), (4, 0.16)), ring=70), 0.1, secs=2.5, skip=0.12)))

wash = norm(slow(clean(read(RINGS), 900)[int(0.2 * R) : int(2.6 * R)], 7.4))
t = np.arange(len(wash)) / RO
bloom = wash * (1 - np.exp(-t / 0.35)) * np.exp(-t / 1.7)
gong = mix((norm(deep.at(SA / 2, 9, ((1, 1.0), (2, 0.5)))), 0.8), (norm(bells["copper"].at(SA, 9, ((1, 1.0), (1.5, 0.4)), knock=0.5)), 0.55), (norm(bloom), 0.30))
index["gong"] = dict(kind="one", long=write("gong", level(tame(fade(gong, 8.5)), 0.11, secs=2, skip=0.1)))

x = clean(read(CYMBALS), 900, over=1.6)
hit = slow(events(x, 1, 0.5)[0], 4)
hit = norm(hit * np.exp(-np.arange(len(hit)) / RO / 0.45))
shim = x[int(0.1 * R) : int(2.9 * R)]
n = int(9.5 * RO)
t = np.arange(n) / RO


def part(y):
    return np.pad(norm(y), (0, max(0, n - len(y))))[:n]


ring = part(slow(clean(read(RINGS), 900)[int(0.3 * R) : int(2.6 * R)], 5.2))
sing = ring * (1 - np.exp(-t / 0.5)) * np.exp(-t / 2.9) * 0.8 + part(slow(shim, 4.6)) * np.exp(-t / 1.1) * 0.75 + part(slow(shim[::-1], 6.3)) * (1 - np.exp(-t / 0.25)) * np.exp(-t / 2.1) * 0.5
index["cymbals"] = dict(kind="one", long=write("cymbals", level(cut(fade(sing + part(hit) * 0.7, 9.5, 0.4), RO, 90, 9500, 2), 0.10, secs=2)))

parts = []
for q, k in zip(LINKS, (5.2, 4.4, 4.8)):
    for e in events(clean(read(q), 900, over=2.0), 3, 0.26):
        y = mix((norm(slow(e, k)), 1.0), (norm(slow(e, k / 2)), 0.35))
        y = fade(y * np.exp(-np.arange(len(y)) / RO / 0.42), 1.15, 0.5, 0.012)
        parts.append(level(cut(y, RO, 140, 6500, 2), 0.05, secs=0.6))
y, mark = takes(parts)
index["links"] = dict(kind="cut", long=write("links", y), at=mark)

parts = []
for src, a, b, f0, m in SMALL:
    e = onset(clean(read(src), 900)[int(a * R) : int(b * R)])
    parts.append(level(cut(fade(slow(e, f0 / (SA * m)), 0.75, 0.6), RO, 700, None, 2), 0.05, secs=0.3))
y, mark = takes(parts)
index["small"] = dict(kind="cut", long=write("small", y), at=mark)

one = Struck(*GHANTA, skip=0.03, lo=900)
index["ghanta"] = dict(kind="one", long=write("ghanta", level(one.at(SA * 8, 4.5, ((1, 1.0),), ring=4.5, knock=0.5), 0.05, secs=1.0, skip=0.05)))

for kind, many in (("plate", 7), ("link", 5), ("gong", 4)):
    y, mark = takes([level(step(kind), 0.05, secs=0.3) for _ in range(many)], 0.08)
    index["step-" + kind] = dict(kind="cut", long=write("step-" + kind, y), at=mark)

EDGE = 0.25


def loop(name, y, secs):
    index[name] = dict(kind="loop", long=write(name, np.concatenate([y, y[: int(2 * EDGE * RO)]])), loop=[EDGE, EDGE + secs])


H = 24
L = H * RO
turn = dict(copper=(0, 1.0, 0.50), iron=(0.02, 1.0, 0.26), bronze=(0.16, 0.40, 0.24), brass=(0.34, 0.40, 0.20), silver=(0.38, 0.34, 0.08), thread=(0.58, 0.42, 0.22), bidri=(0.64, 0.38, 0.17), gold=(0.84, 0.46, 0.17))
hum = np.zeros(L)
for i, (name, (c, wide, a)) in enumerate(turn.items()):
    s = bells[name]
    hum += drone(s.ms, s.f0 / (SA * RATIO[name]), H, 40 + i, 8) * ((0.45 + 0.55 * swell(L, c, 1.0)) if wide == 1.0 else swell(L, c, wide)) * a
loop("hum", np.tanh(hum / np.sqrt((hum**2).mean()) * 0.15) / 1.02, H)

N = 11
own = [(deep, SA / 2, 0.26), (bells["copper"], SA, 0.62), (bells["bronze"], SA, 0.34), (bells["thread"], SA * 2, 0.24), (bells["gold"], SA * 3, 0.08)]
note = sum(drone(s.ms, s.f0 / f, N, 60 + i, 12, 0.07) * a for i, (s, f, a) in enumerate(own))
loop("note", np.tanh(note / np.sqrt((note**2).mean()) * 0.17), N)

for name, q in index.items():
    y = read_out(name)
    q["first"] = round(float(np.argmax(np.abs(y) > 0.05 * np.abs(y).max())) / RO, 4)
(OUT / "index.json").write_text(json.dumps(index, indent=1))
print(json.dumps({k: v["long"] for k, v in index.items()}))
