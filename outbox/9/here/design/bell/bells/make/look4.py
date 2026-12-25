import json
import math
import sys
import time

import numpy as np
from PIL import Image

from form import BELLS

Image.MAX_IMAGE_PIXELS = None


class Scene:
    def __init__(self, me, only=()):
        z = np.load(BELLS / "shapes" / me / "room.web")
        table = json.loads((BELLS / "skins" / me / "table.json").read_text())
        self.info = json.loads((BELLS / "shapes" / me / "info.json").read_text())
        self.skins, tri = [], []
        for n, s in enumerate(str(v) for v in z["names"]):
            P, N, T, I = (z[f"{s}/{k}"].astype(np.float32) if k != "I" else z[f"{s}/I"] for k in "PNTI")
            q = table[s]
            pic = lambda k: np.asarray(Image.open(BELLS / "skins" / me / "low" / q[k]).transpose(Image.FLIP_TOP_BOTTOM))
            self.skins.append(dict(name=s, metres=q["metres"], colour=pic("colour"), rough=pic("rough"), normal=pic("normal"), scale=q["normalScale"], metal=pic("metal") if isinstance(q["metal"], str) else None, flat=q["metal"], cut=q.get("cut")))
            a = np.concatenate([P[I], N[I], T[I]], 2)
            while True:
                e = np.linalg.norm(a[:, [1, 2, 0], :3] - a[:, :, :3], axis=2)
                big = e.max(1) > 1.6
                if not big.any():
                    break
                k = e[big].argmax(1)
                r = np.arange(len(k))
                v = a[big]
                A, B, C = v[r, k], v[r, (k + 1) % 3], v[r, (k + 2) % 3]
                M = (A + B) / 2
                a = np.concatenate([a[~big], np.stack([A, M, C], 1), np.stack([M, B, C], 1)])
            tri.append((a, np.full(len(a), n)))
        for w in self.info["works"]:
            if str(w["spot"]) not in only:
                continue
            d = BELLS / "works" / w["id"]
            a = math.radians(w.get("turn", 0))
            R = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
            if "tilt" in w:
                b = math.radians(w["tilt"]["by"])
                R = R @ np.array([[1, 0, 0], [0, math.cos(b), -math.sin(b)], [0, math.sin(b), math.cos(b)]])
            for i, q in enumerate(json.loads((d / "info.json").read_text())):
                P, N, T = (np.fromfile(d / f"{i}.{x}", np.float32).reshape(-1, c) for x, c in (("P", 3), ("N", 3), ("T", 2)))
                I = np.fromfile(d / f"{i}.I", np.uint32).reshape(-1, 3)
                N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
                c = np.asarray(Image.open(d / q["colour"]).convert("RGB").resize((1024, 1024)))
                g = np.zeros((2, 2), np.uint8)
                self.skins.append(dict(name="work", metres=(1, 1), colour=c, rough=g + 110, normal=np.dstack([g + 128, g + 128, g + 255]), scale=1, metal=None, flat=.55, cut=None))
                P = P @ R.T + [w["x"], w["y"], w["z"]]
                tri.append((np.concatenate([P[I], (N @ R.T)[I], T[I]], 2).astype(np.float32), np.full(len(I), len(self.skins) - 1)))
        self.V = np.concatenate([t[0] for t in tri])
        self.S = np.concatenate([t[1] for t in tri])

    def tex(self, s, k, uv):
        t = s[k]
        h, w = t.shape[:2]
        x, y = (uv[:, 0] / s["metres"][0] % 1 * w).astype(int) % w, (uv[:, 1] / s["metres"][1] % 1 * h).astype(int) % h
        return t[y, x]

    def draw(self, X, W, w, h):
        depth, who, B = np.full(w * h, np.inf, np.float32), np.full(w * h, -1, np.int32), np.zeros((w * h, 3), np.float32)
        ok = (W > .02).all(1)
        lo, hi = np.floor(X.min(1) - .5), np.ceil(X.max(1) - .5)
        lo, hi = np.maximum(lo, 0), np.minimum(hi, [w - 1, h - 1])
        size = np.maximum(hi - lo + 1, 0).prod(1) * ok
        ids = np.flatnonzero(size > 0)
        c = np.cumsum(size[ids])
        for part in np.split(ids, np.searchsorted(c, np.arange(1.5e6, c[-1], 1.5e6))):
            if not len(part):
                continue
            n = size[part].astype(int)
            t = np.repeat(part, n)
            at = np.arange(n.sum()) - np.repeat(np.cumsum(n) - n, n)
            wide = (hi[t, 0] - lo[t, 0] + 1).astype(int)
            x, y = lo[t, 0] + at % wide, lo[t, 1] + at // wide
            a, b, d = X[t, 0], X[t, 1], X[t, 2]
            det = (b[:, 0] - a[:, 0]) * (d[:, 1] - a[:, 1]) - (d[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1])
            det = np.where(np.abs(det) < 1e-9, 1e-9, det)
            px, py = x + .5, y + .5
            u = ((b[:, 0] - px) * (d[:, 1] - py) - (d[:, 0] - px) * (b[:, 1] - py)) / det
            v = ((d[:, 0] - px) * (a[:, 1] - py) - (a[:, 0] - px) * (d[:, 1] - py)) / det
            k = (u >= 0) & (v >= 0) & (u + v <= 1)
            t, u, v = t[k], u[k], v[k]
            p = (y[k] * w + x[k]).astype(int)
            q = np.stack([u, v, 1 - u - v], 1) / W[t]
            z = 1 / q.sum(1)
            q = q * z[:, None]
            keep = z < depth[p] + 1e-4
            t, p, q, z = t[keep], p[keep], q[keep], z[keep]
            for n_, s in enumerate(self.skins):
                if s["cut"]:
                    m = np.flatnonzero(self.S[t] == n_)
                    if len(m):
                        uv = np.einsum("ij,ijk->ik", q[m], self.V[t[m], :, 6:8])
                        z[m[self.tex(s, "colour", uv)[:, 3] < 128]] = np.inf
            o = np.argsort(-z, kind="stable")
            o = o[np.isfinite(z[o])]
            t, p, q, z = t[o], p[o], q[o], z[o]
            best = np.full(w * h, -1, np.int64)
            best[p] = np.arange(len(p))
            g = np.flatnonzero(best >= 0)
            j = best[g]
            win = z[j] < depth[g]
            g, j = g[win], j[win]
            depth[g], who[g], B[g] = z[j], t[j], q[j]
        return depth, who, B


def look(S, eye, az, pitch, fov, w, h, sun, name, shadow):
    a, b = math.radians(az), math.radians(pitch)
    f = np.array([math.sin(a) * math.cos(b), math.sin(b), -math.cos(a) * math.cos(b)])
    r = np.array([math.cos(a), 0, math.sin(a)])
    u = np.cross(r, f)
    R = np.stack([r, u, f], 1).astype(np.float32)
    Q = (S.V[:, :, :3] - np.array(eye, np.float32)) @ R
    k = w / 2 / math.tan(math.radians(fov) / 2)
    W = Q[:, :, 2]
    X = np.stack([Q[:, :, 0] / np.maximum(W, .02) * k + w / 2, Q[:, :, 1] / np.maximum(W, .02) * k + h / 2], -1)
    depth, who, B = S.draw(X, W, w, h)
    y, x = np.divmod(np.arange(w * h), w)
    ray = np.stack([(x + .5 - w / 2) / k, (y + .5 - h / 2) / k, np.ones(w * h)], 1) @ R.T
    ray /= np.linalg.norm(ray, axis=1, keepdims=True)
    D, to, size, near, dm = shadow

    def sky(d, rough=0.0):
        e = d[:, 1]
        side = .5 + .5 * (d[:, 0] * sun[0] + d[:, 2] * sun[2])
        s = (1 / (.02 + np.asarray(rough))) ** 1.5
        c = np.array([1.5, .72, .30]) * (.25 + .9 * side[:, None]) * np.exp(-np.maximum(e, 0) * 5)[:, None] + np.array([.10, .10, .20])
        floor = np.array([.30, .20, .12]) * (.7 + .5 * side[:, None])
        t = np.clip(e * 6 + .5, 0, 1)[:, None]
        lamps = np.clip(1 - np.abs(np.hypot(d[:, 0], d[:, 2]) - .55) * 3, 0, 1) * (e > .1)
        return floor * (1 - t) + c * t + lamps[:, None] * np.array([.5, .30, .13]) + np.clip(d @ sun, 0, 1)[:, None] ** np.minimum(s, 90)[:, None] * np.array([5, 3.1, 1.5]) if np.ndim(rough) else floor * (1 - t) + c * t

    out = sky(ray)
    for n, s in enumerate(S.skins):
        m = np.flatnonzero((who >= 0) & (np.where(who >= 0, S.S[who], -1) == n))
        if not len(m):
            continue
        t = who[m]
        g = np.einsum("ij,ijk->ik", B[m], S.V[t])
        P, N, uv = g[:, :3], g[:, 3:6], g[:, 6:8]
        N /= np.linalg.norm(N, axis=1, keepdims=True)
        e1, e2 = S.V[t, 1, :3] - S.V[t, 0, :3], S.V[t, 2, :3] - S.V[t, 0, :3]
        d1, d2 = S.V[t, 1, 6:8] - S.V[t, 0, 6:8], S.V[t, 2, 6:8] - S.V[t, 0, 6:8]
        T = e1 * d2[:, 1:] - e2 * d1[:, 1:]
        T *= np.sign(d1[:, :1] * d2[:, 1:] - d2[:, :1] * d1[:, 1:])
        T -= N * np.einsum("ij,ij->i", T, N)[:, None]
        T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
        nm = S.tex(s, "normal", uv).astype(np.float32) / 127.5 - 1
        G = T * nm[:, :1] * s["scale"] + np.cross(N, T) * nm[:, 1:2] * s["scale"] + N * nm[:, 2:3]
        G /= np.linalg.norm(G, axis=1, keepdims=True)
        c = (S.tex(s, "colour", uv)[:, :3] / 255.) ** 2.2
        ro = S.tex(s, "rough", uv) / 255.
        me = S.tex(s, "metal", uv) / 255. if s["metal"] is not None else np.full(len(m), float(s["flat"]))
        q = ((P + N * .04) - D) @ to
        i, j = (q[:, 0] * dm / size + dm / 2), (q[:, 1] * dm / size + dm / 2)
        lit = np.zeros(len(m))
        for o in ((-.6, -.6), (.6, -.6), (-.6, .6), (.6, .6), (0, 0)):
            I, J = np.clip((i + o[0]).astype(int), 0, dm - 1), np.clip((j + o[1]).astype(int), 0, dm - 1)
            lit += near[J * dm + I] > q[:, 2] - .03
        lit = (lit / 5)[:, None]
        v = ray[m]
        if s["name"] == "pearl":
            out[m] = [4, 3, 2]
            continue
        ref = v - 2 * np.einsum("ij,ij->i", v, G)[:, None] * G
        env = sky(ref, ro)
        env = env * (.55 + .45 * lit)
        fres = c + (1 - c) * (1 - np.clip(-np.einsum("ij,ij->i", v, G), 0, 1))[:, None] ** 5
        dif = c * (np.clip(G @ sun, 0, 1)[:, None] * lit * np.array([7.5, 4.6, 2.5]) + np.array([.42, .36, .36]) * (.6 + .4 * G[:, 1:2]))
        out[m] = env * fres * me[:, None] + (1 - me[:, None]) * (dif + .04 * env)
    out = out.reshape(h, w, 3)[::-1]
    out = out / (1 + out * .75) * 1.25
    out = np.clip(out, 0, 1)
    out = out.reshape(h // 2, 2, w // 2, 2, 3).mean((1, 3)) ** (1 / 2.2)
    Image.fromarray((out * 255).astype(np.uint8)).save(BELLS / "see" / name)


if __name__ == "__main__":
    me, elevation, width = sys.argv[1], float(sys.argv[2]), int(sys.argv[3])
    t0 = time.time()
    only = [v[1:].split("+") for v in sys.argv[4:] if v[0] == "="]
    S = Scene(me, only[0] if only else ())
    c = np.array([S.info["centre"][0], 0, S.info["centre"][1]], np.float32)
    a, b = math.radians(285), math.radians(elevation)
    sun = np.array([math.sin(a) * math.cos(b), math.sin(b), -math.cos(a) * math.cos(b)])
    r = np.cross([0, 1, 0], sun)
    r /= np.linalg.norm(r)
    to = np.stack([r, np.cross(sun, r), -sun], 1)
    size, dm = 34.0, 2600
    D = c + sun * 60
    Q = (S.V[:, :, :3] - D) @ to
    depth, _, _ = S.draw(np.stack([Q[:, :, 0] * dm / size + dm / 2, Q[:, :, 1] * dm / size + dm / 2], -1), Q[:, :, 2] * 0 + 1, dm, dm) if False else (None, None, None)
    X = np.stack([Q[:, :, 0] * dm / size + dm / 2, Q[:, :, 1] * dm / size + dm / 2], -1)
    near = S.draw(X, Q[:, :, 2], dm, dm)[0]
    print("shadow", round(time.time() - t0, 1), flush=True)
    for q in sys.argv[4:]:
        if q[0] == "=":
            continue
        if q[0] == ":":
            name, spot_, off, up, dist, fov = q[1:].split(",")
            w = next(v for v in S.info["works"] if str(v["spot"]) == spot_)
            a = math.radians(180 - w["turn"] + float(off))
            b = math.radians(float(up))
            mid = np.array([w["x"], w["y"] + w["size"][1] * .42, w["z"]])
            e = mid + float(dist) * np.array([math.sin(a) * math.cos(b), math.sin(b), -math.cos(a) * math.cos(b)])
            look(S, e, 180 + math.degrees(a), -float(up), float(fov), width, width * 9 // 16, sun, name + ".png", (D, to, size, near, dm))
            print(name, round(time.time() - t0, 1), flush=True)
            continue
        name, az0, far, az, pitch, fov = q.split(",")
        e = c + float(far) * np.array([math.sin(math.radians(float(az0))), 0, -math.cos(math.radians(float(az0)))]) + [0, 1.62, 0]
        look(S, e, float(az), float(pitch), float(fov), width, width * 9 // 16, sun, name + ".png", (D, to, size, near, dm))
        print(name, round(time.time() - t0, 1), flush=True)
