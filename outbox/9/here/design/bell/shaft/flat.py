import numpy as np
from scipy.spatial import Delaunay


def inside(P, loops):
    c = np.zeros(len(P), bool)
    x, y = P.T
    for q in loops:
        a, b = q, np.roll(q, -1, 0)
        for (x0, y0), (x1, y1) in zip(a, b):
            if y0 != y1:
                k = (y0 > y) != (y1 > y)
                c ^= k & (x < (x1 - x0) * (y - y0) / (y1 - y0) + x0)
    return c


def tidy(q, eps=1e-6):
    q = np.asarray(q, float)
    q = q[np.linalg.norm(q - np.roll(q, 1, 0), axis=1) > eps]
    return q


def cutdown(q, tol):
    q = np.asarray(q, float)
    keep = np.zeros(len(q), bool)
    keep[[0, -1]] = True
    todo = [(0, len(q) - 1)]
    while todo:
        a, b = todo.pop()
        if b - a < 2:
            continue
        d = q[b] - q[a]
        L = np.hypot(*d)
        p = q[a + 1:b] - q[a]
        e = np.abs(p[:, 0] * d[1] - p[:, 1] * d[0]) / L if L > 1e-9 else np.hypot(*p.T)
        i = int(e.argmax())
        if e[i] > tol:
            keep[a + 1 + i] = True
            todo += [(a, a + 1 + i), (a + 1 + i, b)]
    return q[keep]


def fill(loops, step=None, more=None, rounds=14):
    loops = [tidy(q) for q in loops]
    if step:
        out = []
        for q in loops:
            r = []
            for a, b in zip(q, np.roll(q, -1, 0)):
                n = max(1, int(np.ceil(abs(b[0] - a[0]) / step - 1e-6)))
                r += [a + (b - a) * t for t in np.linspace(0, 1, n, endpoint=False)]
            out.append(np.array(r))
        loops = out
    extra = np.zeros((0, 2)) if more is None else np.asarray(more, float).reshape(-1, 2)
    if len(extra):
        edge = np.concatenate(loops)
        far = np.array([np.min(np.hypot(*(edge - e).T)) for e in extra])
        extra = extra[inside(extra, loops) & (far > .03)]
    for _ in range(rounds):
        P = np.concatenate(loops + [extra])
        t = Delaunay(P, qhull_options="QJ Pp").simplices
        have = {tuple(sorted((int(a), int(b)))) for s in t for a, b in ((s[0], s[1]), (s[1], s[2]), (s[2], s[0]))}
        miss, at, new = 0, 0, []
        for q in loops:
            r = []
            n = len(q)
            for i in range(n):
                r.append(q[i])
                if tuple(sorted((at + i, at + (i + 1) % n))) not in have:
                    r.append((q[i] + q[(i + 1) % n]) / 2)
                    miss += 1
            new.append(np.array(r))
            at += n
        if not miss:
            break
        loops = new
    else:
        raise ValueError(f"{miss} edges of the outline not met")
    c = P[t].mean(1)
    a = P[t]
    area = np.abs((a[:, 1, 0] - a[:, 0, 0]) * (a[:, 2, 1] - a[:, 0, 1]) - (a[:, 2, 0] - a[:, 0, 0]) * (a[:, 1, 1] - a[:, 0, 1])) / 2
    t = t[inside(c, loops) & (area > 1e-8)]
    return P, t
