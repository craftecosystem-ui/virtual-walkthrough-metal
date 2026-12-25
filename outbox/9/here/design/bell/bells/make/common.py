import json
import math

import numpy as np

from form import BELLS, PLAN, Form
from solid import Outline, Parts, around, ball, box, curve, faces, normals, soft, tube, turned

WORKS = {}
f = BELLS.parent / "works.json"
if f.exists():
    for q in json.loads(f.read_text(encoding="utf-8"))["works"]:
        WORKS.setdefault(q["room"], {})[q["spot"]] = q


def pedestal(parts, x, y0, z, R, H, body="stand", ring="ring", n=72, form=0):
    f, s = max(R + .022, .165), max(R - .05, R * .74)
    foot = [(f, 0), (f, .018), (f - .004, .030), (f - .016, .040)]
    foot += [(s + .012 + (f - .024 - s - .012) * (1 - np.sin(q)), .044 + .075 * (1 - np.cos(q))) for q in np.linspace(0, np.pi / 2, 10)]
    bead = lambda y, r, b: [(r + b * np.cos(q), y + b * np.sin(q)) for q in np.radians(np.linspace(-80, 80, 9))]
    at = (x, y0, z)
    lobes, skin = 0, body
    if form == 0:
        y = np.linspace(.150, H - .150, 16)
        w = .030 * min(1, R / .22)
        mid = [[(s - w * np.sin(np.pi * (v - .15) / (H - .30)) ** .8 if 0 < i < len(y) - 1 else s, v) for i, v in enumerate(y)]]
        beads = [(.133, s + .004, .012), (H - .133, s + .004, .012)]
    elif form == 1:
        k = (H - .283) / .737
        g = s - .045
        v = lambda q: .150 + (q - .150) * k
        mid = [curve([(s, .150), (s - .030, v(.172)), (g - .020, v(.215)), (g - .022, v(.245))], 5), curve([(g - .014, v(.268)), (g + .030, v(.315)), (s + .044, v(.395)), (s + .054, v(.470)), (s + .036, v(.560)), (g + .012, v(.660)), (g - .030, v(.735))], 7), curve([(g - .030, v(.762)), (g - .022, v(.800)), (g + .012, v(.848)), (s, H - .150)], 5)]
        beads = [(.133, s + .004, .012), (v(.256), g - .010, .013), (v(.748), g - .022, .015), (H - .133, s + .004, .012)]
        skin = body + "b"
    else:
        y = np.linspace(.150, H * .5 - .016, 8)
        r = lambda v: s + .006 - .030 * np.sin(np.pi * (v - .15) / (H - .30))
        mid = [[(r(v), v) for v in y], [(r(v), v) for v in np.linspace(H * .5 + .016, H - .150, 8)]]
        beads = [(.133, s + .004, .012), (H * .5, s - .014, .017), (H - .133, s + .004, .012)]
        lobes, skin = 8, body + "c"
    neck = [(s + .010 + (R - .014 - s - .010) * (1 - np.cos(q)), H - .116 + .066 * np.sin(q)) for q in np.linspace(0, np.pi / 2, 10)]
    top = [(R - .010, H - .046), (R - .002, H - .040), (R, H - .032), (R, H - .012), (R - .003, H - .004), (R - .011, H)]
    turned(parts, "stands", ring, foot[:4], at, n)
    turned(parts, "stands", body, foot[3:], at, n)
    for b in beads:
        turned(parts, "stands", ring, bead(*b), at, n)
    for q in mid:
        turned(parts, "stands", skin, q, at, n if not lobes else 96, lobes=lobes, depth=.075 if lobes else 0, a0=math.pi / 8 if lobes else 0)
    turned(parts, "stands", body, neck, at, n)
    turned(parts, "stands", ring, [neck[-1]] + top, at, n)
    turned(parts, "stands", body, [top[-1], (R * .5, H), (0, H)], at, n)


def fitted(F, moved=None):
    out = {}
    for q in F.stands:
        spot = int(q["id"].split("-")[-1])
        w = dict(WORKS.get(F.id, {}).get(spot) or {})
        for other in WORKS.values():
            for v in other.values():
                if (moved or {}).get(v["id"]) == spot:
                    w = dict(v)
        if w.get("id") in (moved or {}) and moved[w["id"]] != spot:
            w = {}
        out[spot] = w if w.get("height") else None
    return out


def stands(parts, F, sizes=None, high=1.02, centre=(.46, .92, .30), forms=None, works=None, middle=1.34, arms=False, riser=0.0):
    out = []
    for q in F.stands:
        spot = int(q["id"].split("-")[-1])
        w = (works or {}).get(spot)
        if spot == 1:
            R, H, y0 = centre
        elif works is not None:
            wide = max(w["width"], w["depth"]) if w else .20
            R, H, y0 = min(.27, max(.165, wide / 2 + .070)), min(1.24, max(1.05, middle - (w["height"] if w else .16) / 2)), 0.0
        else:
            R, H, y0 = sizes.get(spot, .23), high, 0.0
        pedestal(parts, q["x"], y0, q["z"], R, H, form=(forms or {}).get(spot, 0))
        top = y0 + H
        if spot == 1 and riser:
            r = max(w["width"], w["depth"]) / 2 + .030 if w else .12
            turned(parts, "stands", "ring", soft([(r + .035, top), (r + .035, top + .010), (r + .022, top + .022), (r + .004, top + .026), (r + .004, top + riser - .022), (r + .014, top + riser - .012), (r + .014, top + riser - .003), (r + .010, top + riser)], .004), (q["x"], 0, q["z"]), 64)
            turned(parts, "stands", "polish", [(r + .010, top + riser), (0, top + riser)], (q["x"], 0, q["z"]), 64)
            top += riser
        s = dict(spot=spot, x=q["x"], y=top, z=q["z"], r=R)
        if arms and w and not w.get("sacred"):
            s["arm"] = arm(parts, F, s, w, spot, y0 + H)
        out.append(s)
    return out


def arm(parts, F, s, w, spot, foot, front=None):
    d = np.array([s["x"] - F.c[0], s["z"] - F.c[1]])
    d = d / max(np.linalg.norm(d), 1e-9) if spot > 1 else np.array([0.0, 1.0])
    e = np.array([-d[1], d[0]]) * (1 if spot % 2 else -1)
    if front is not None:
        d = np.array([math.sin(math.radians(front)), math.cos(math.radians(front))])
        e = np.array([-d[1], d[0]]) * (1 if spot % 2 else -1)
    g = e * .94 + d * .34
    g /= np.linalg.norm(g)
    c = np.array([s["x"], s["z"]])
    R = s["r"] - .026
    up = s["y"] - foot + w["height"] + max(.20, w["height"] * .55)
    p = [(R, 0), (R + .006, up * .30), (R + .010, up * .62), (R - .004, up * .86), (R * .74, up * .985), (R * .46, up * .990), (R * .30, up * .945)]
    p = curve(p, 6)
    C = np.stack([c[0] + g[0] * p[:, 0], foot + p[:, 1], c[1] + g[1] * p[:, 0]], 1)
    tube(parts, "arms", "black", C, np.linspace(.0056, .0036, len(C)), 8, up=np.array([-g[1], 0, g[0]]))
    at = (c[0] + g[0] * R, foot, c[1] + g[1] * R)
    turned(parts, "arms", "ring", curve([(.020, 0), (.020, .004), (.012, .009), (.010, .016), (.013, .021), (.008, .027), (.0056, .030)], 3), at, 16)
    for k in (.40, .80):
        j = int(k * (len(C) - 1) * .62)
        turned(parts, "arms", "ring", curve([(.0052, -.010), (.0085, -.007), (.0115, 0), (.0085, .007), (.0052, .010)], 3), tuple(C[j]), 12)
    tip = C[-1]
    aim = np.array([s["x"], s["y"] + w["height"] * .45, s["z"]]) - tip
    aim /= np.linalg.norm(aim)
    a = np.cross(aim, [0, 1, 0])
    a /= np.linalg.norm(a)
    b = np.cross(a, aim)
    prof = curve([(.004, -.034), (.010, -.030), (.013, -.020), (.017, -.006), (.024, .012), (.027, .026), (.0255, .0275), (.0225, .014), (.018, .004), (0, .002)], 3)
    n = 20
    q = np.linspace(0, 2 * np.pi, n + 1)
    lobe = 1 + .06 * np.abs(np.cos(4 * q)) * np.clip((prof[:, 1:2] + .010) / .03, 0, 1)
    P = tip + (prof[:, :1] * lobe)[..., None] * (np.cos(q)[None, :, None] * a + np.sin(q)[None, :, None] * b) + prof[:, 1][:, None, None] * aim
    N = normals(P)
    if np.einsum("ij,ij->i", N[2], (P - tip)[2]).mean() < 0:
        N = -N
    T = np.stack([np.repeat((q * .02)[None], len(prof), 0), np.repeat(np.r_[0, np.cumsum(np.hypot(*np.diff(prof, axis=0).T))][:, None], n + 1, 1)], -1)
    parts.add("arms", "ring", P, N, T, faces(len(prof), n + 1))
    k = np.linspace(0, np.pi / 2, 5)
    B = tip + aim * .006 + (.0145 * np.cos(k))[:, None, None] * (np.cos(q[::2])[None, :, None] * a + np.sin(q[::2])[None, :, None] * b) + (.0125 * np.sin(k))[:, None, None] * aim
    M = B - (tip + aim * .002)
    parts.add("arms", "pearl", B, M / np.linalg.norm(M, axis=2, keepdims=True), np.stack([np.repeat((q[::2] * .014)[None], 5, 0), np.repeat((k * .014)[:, None], n // 2 + 1, 1)], -1), faces(5, n // 2 + 1))
    return dict(at=(tip + aim * .024).tolist(), to=[s["x"], s["y"] + w["height"] * .45, s["z"]])


def rail(parts, F, O, r, name="rail", post="ring", bar="black", panel="jali", step=1.2, high=.98, open_=1.25, finial=None):
    ends = [np.array([F.c[0] + 60 * math.sin(math.radians(b)), F.c[1] - 60 * math.cos(math.radians(b))]) for b in F.entrances()]
    P = O.line(r)
    P = np.concatenate([P, P[:1]])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    at = lambda t: np.stack([np.interp(t % s[-1], s, P[:, i]) for i in (0, 2)], -1)
    corner = []
    k = 0
    for side in O.sides:
        corner.append(s[k])
        k += len(side) - 1
    t = np.linspace(0, s[-1], 4001)
    q = at(t)
    bar_ = np.zeros(len(t), bool)
    for e in ends:
        u = (e - F.c) / np.linalg.norm(e - F.c)
        d = q - F.c
        along, off = d @ u, np.abs(d @ np.array([-u[1], u[0]]))
        bar_ |= (along > 0) & (off < open_)
    stops = []
    for i in range(len(t) - 1):
        if bar_[i] != bar_[i + 1]:
            stops.append((t[i] + t[i + 1]) / 2)
    marks = sorted(set(np.round(corner + stops, 5))) if len(O.sides) > 1 else sorted(np.round(stops, 5))
    posts, spans = [], []
    for i, a in enumerate(marks):
        b = marks[(i + 1) % len(marks)] + (s[-1] if i == len(marks) - 1 else 0)
        m = (a + b) / 2 % s[-1]
        if bar_[int(round(m / s[-1] * 4000))]:
            continue
        n = max(1, int(round((b - a) / step)))
        g = np.linspace(a, b, n + 1)
        posts += [tuple(np.round(at(v), 4)) for v in g]
        spans += [(at(g[j]), at(g[j + 1])) for j in range(n)]
    posts = sorted(set(posts))
    for a, b in spans:
        box(parts, name, bar, a, b, .085, .045, high - .045, .012)
        box(parts, name, post, a, b, .030, .010, high, .004)
        box(parts, name, bar, a, b, .050, .040, .055, .008)
        d = (b - a) / np.linalg.norm(b - a)
        L = np.linalg.norm(b - a) - .07
        nn = np.array([-d[1], d[0]])
        k = max(1, round(L / .40))
        for o in (-.012, .012):
            c = [a + d * .035 + nn * o, b - d * .035 + nn * o]
            Q = np.array([[(c[0][0], .095, c[0][1]), (c[1][0], .095, c[1][1])], [(c[0][0], high - .045, c[0][1]), (c[1][0], high - .045, c[1][1])]])
            parts.add(f"{name}-panel", panel, Q, np.broadcast_to([nn[0] * np.sign(o), 0, nn[1] * np.sign(o)], (4, 3)), np.array([[(0, 0), (k * .40, 0)], [(0, .80), (k * .40, .80)]]), faces(2, 2))
    prof = soft([(.075, 0), (.075, .03), (.052, .05), (.034, .10), (.030, .48), (.034, .84), (.052, .90), (.058, .96), (.058, 1.03), (.030, 1.05)], .008)
    cap = finial or curve([(.030, 1.05), (.050, 1.08), (.060, 1.12), (.044, 1.165), (.014, 1.20), (.010, 1.225), (0, 1.24)], 4)
    for x, z in posts:
        turned(parts, name, bar, prof, (x, 0, z), 16)
        turned(parts, name, post, cap, (x, 0, z), 14)
    return posts


def disc_below(parts, O, F, skin="black", trim="trim", y=0.0):
    R = F.floor_r
    O.sweep(parts, "edge", trim, [(R, y - .18), (R, y - .02)])
    O.sweep(parts, "edge2", skin, curve([(R, y - .02), (R - .006, y - .006), (R - .02, y)], 3))
    O.sweep(parts, "edge2", skin, curve([(R - .5, y - .46), (R - .02, y - .30), (R + .03, y - .22), (R, y - .18)], 5))


def works_on(F, spots, works=None):
    out = []
    for q in spots:
        w = works[q["spot"]] if works is not None else WORKS.get(F.id, {}).get(q["spot"])
        if w and w.get("height"):
            out.append({**q, "id": w["id"], "size": [w["width"], w["height"], w["depth"]], "sacred": w["sacred"], "title": w["title"]})
    return out


def bent(points, fine=5):
    from scipy.interpolate import PchipInterpolator
    p = np.array(points, float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    return PchipInterpolator(s, p)(np.interp(np.arange((len(p) - 1) * fine + 1) / fine, np.arange(len(p)), s))


def holder(q, s, w, turn, wire, lift, part, high):
    d = BELLS / "works" / w["id"]
    n = len(json.loads((d / "info.json").read_text()))
    P = np.concatenate([np.fromfile(d / f"{i}.P", np.float32).reshape(-1, 3) for i in range(n)]).astype(float)
    a = math.radians(turn)
    R = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
    at = np.array([s["x"], s["y"] + lift, s["z"]])
    H, W = w["height"], w["width"]
    gap = .0003
    strip = P[(np.abs(P[:, 0]) < wire * 2.5) & (P[:, 1] < H * high + wire * 3)]
    back = strip[:, 2].min() - wire - gap
    lines = [bent([(0, -lift - .004, back), (0, H * high * .5, back), (0, H * high, back)], 4)]
    low = -lift * .45
    for e in (-1, 1):
        x = e * part * W
        g = P[np.abs(P[:, 0] - x) < wire * 1.6]
        under = g[:, 1].min()
        foot = g[g[:, 1] < under + H * .10]
        front, y = foot[:, 2].max() + wire + gap, under - wire - gap
        rear = min(back, foot[:, 2].min() - wire * 2)
        lines.append(bent([(0, low, back), (x * .55, min(low, y), (back + rear) / 2), (x, y, rear), (x, y, front - wire), (x, y + wire * .7, front + wire * .4), (x, y + H * .07 + wire, front + wire * .9)], 5))
    worst = 1.0
    from scipy.spatial import cKDTree
    tree = cKDTree(P)
    for c in lines:
        worst = min(worst, float(tree.query(c)[0].min()) - wire)
        k = np.linspace(0, 1, len(c))
        tube(q, "holders", "ring", c @ R.T + at, wire * np.where(k > .97, .75, 1), 6 if wire > .0015 else 8, up=R @ np.array([1.0, 0, 0] if c is lines[0] else [0, 1.0, .35]))
    turned(q, "holders", "ring", curve([(wire * 3.6, 0), (wire * 3.6, wire * .8), (wire * 2.2, wire * 1.7), (wire * .9, wire * 2.2)], 3), tuple(R @ np.array([0, -lift, back]) + at), 16)
    print("holder", s["spot"], w["id"], "nearest", round(worst * 1000, 2), "mm")
    s["y"] += lift
    return back - wire


def facing(F, s):
    d = np.array([s["x"] - F.c[0], s["z"] - F.c[1]])
    r, out = float(np.hypot(*d)), math.degrees(math.atan2(d[0], -d[1]))
    look = F.az + 180 if r < 1 else out if r < 6.8 else out + 180
    return round((180 - look) % 360, 2)
