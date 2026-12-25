import datetime as dt
import gzip
import math
from pathlib import Path

import numpy as np

BELLS = Path(__file__).resolve().parents[1]
BIDAR = (17.914, 77.530)
WHEN = dt.datetime(2026, 12, 25, 18, 30)


def stars(limit=6.3, when=WHEN, place=BIDAR):
    out = []
    for q in gzip.open(BELLS / "sky/bsc5.dat.gz", "rt", encoding="latin-1"):
        try:
            ra = (int(q[75:77]) + int(q[77:79]) / 60 + float(q[79:83]) / 3600) * 15
            de = (int(q[84:86]) + int(q[86:88]) / 60 + int(q[88:90]) / 3600) * (-1 if q[83] == "-" else 1)
            v = float(q[102:107])
        except ValueError:
            continue
        try:
            bv = float(q[109:114])
        except ValueError:
            bv = 0.3
        if v <= limit:
            out.append((ra, de, v, bv, int(q[0:4])))
    a = np.array(out)
    az, alt = horizon(a[:, 0], a[:, 1], when, place)
    return np.column_stack([az, alt, a[:, 2:]])


def turnover(when):
    d = (when - dt.datetime(2000, 1, 1, 12)).total_seconds() / 86400
    return (18.697374558 + 24.06570982441908 * d) % 24 * 15


def horizon(ra, de, when=WHEN, place=BIDAR):
    lat = math.radians(place[0])
    h = np.radians(turnover(when) + place[1] - np.asarray(ra, float))
    d = np.radians(np.asarray(de, float))
    alt = np.arcsin(np.sin(lat) * np.sin(d) + np.cos(lat) * np.cos(d) * np.cos(h))
    az = np.arctan2(-np.cos(d) * np.sin(h), np.sin(d) * np.cos(lat) - np.cos(d) * np.sin(lat) * np.cos(h))
    return np.degrees(az) % 360, np.degrees(alt)


def galactic(l, b):
    l, b = np.radians(np.asarray(l, float)), np.radians(np.asarray(b, float))
    gp, gl, l0 = math.radians(192.85948), math.radians(27.12825), math.radians(122.93192)
    de = np.arcsin(np.sin(b) * math.sin(gl) + np.cos(b) * math.cos(gl) * np.cos(l0 - l))
    ra = gp + np.arctan2(np.cos(b) * np.sin(l0 - l), np.sin(b) * math.cos(gl) - np.cos(b) * math.sin(gl) * np.cos(l0 - l))
    return np.degrees(ra) % 360, np.degrees(de)


def ecliptic(lon):
    e, l = math.radians(23.4393), np.radians(np.asarray(lon, float))
    return np.degrees(np.arctan2(np.sin(l) * math.cos(e), np.cos(l))) % 360, np.degrees(np.arcsin(math.sin(e) * np.sin(l)))


if __name__ == "__main__":
    a = stars()
    up = a[a[:, 1] > 0]
    print(len(a), "stars", len(up), "over the horizon; hour of the sky", round((turnover(WHEN) + BIDAR[1]) % 360 / 15, 2))
    for name, hr in (("Betelgeuse", 2061), ("Rigel", 1713), ("Sirius", 2491), ("Aldebaran", 1457), ("Capella", 1708), ("Procyon", 2943), ("Pollux", 2990), ("Polaris", 424), ("Canopus", 2326), ("Regulus", 3982), ("Alcyone", 1165)):
        q = a[a[:, 4] == hr][0]
        print(f"{name:11s} azimuth {q[0]:6.1f} height {q[1]:5.1f} brightness {q[2]:5.2f} colour {q[3]:5.2f}")
