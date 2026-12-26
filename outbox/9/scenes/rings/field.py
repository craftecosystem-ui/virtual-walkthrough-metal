"""Field: arms laid down in a field of iron grain, before walls of tempered steel that turn from straw to night blue like the sky at dawn."""
import swing
import lib
from lib import *
from rooms import grid, moved, ring

ID = "field"
lib.AWAY = lambda p: _away(p)  # the seams of what is turned lie on the side away from the walk
N, STEP = 8, (A1 - A0) / 8
EDGE = PLAN["lay"][ID]["edge"]
R0, R1 = 19.6, 25.4
PLINTH = [(.07, -.02), (.07, .20), (.045, .24), (-.02, .25)]
LOOK = dict(floor="floor", wall="dusk", foot="worn", reveal="tin", trim="edge", plinth="iron")


def runs_of(on):
    """Where a row of yes and no says yes: first and one past the last."""
    e = np.flatnonzero(np.diff(np.r_[0, on.astype(int), 0]))
    return list(zip(e[::2], e[1::2]))


def vault(r):
    return 3 + 5.1 * (1 - np.abs((np.asarray(r, float) - 18.45) / 7.15) ** 1.5)


HERE_ = {k: v["work"] for k, v in json.loads((HERE / "field-works.json").read_text(encoding="utf-8")).items() if v.get("here")}
BRIGHT = {"field-east-24": 0.85, "field-herald-north": 1.6, "field-west-2": 0.8, "field-west-4": 2.0, "field-west-6": 0.7, "field-east-6": 0.1, "field-east-7": 2.0, "field-east-2": 0.1, "field-west-1": 1.6, "field-west-5": 0.5, "field-east-5": 0.4, "field-herald-south": 1.3, "field-east-3": 1.4, "field-east-4": 1.2, "field-west-13": 1.4, "field-west-15": 0.7, "field-east-23": 0.75, "field-west-9": 0.75, "field-west-22": 0.8, "field-west-20": 0.8, "field-east-19": 0.85, "field-east-15": 2.0, "field-west-17": 1.4, "field-east-13": 1.5, "field-west-16": 1.5, "field-west-11": 1.3}  # dark steel wants more light than wood or bronze
POST = {"c4bd0761": (.25, .055, 0), "58b2ee67": (.115, .045, 0), "3056e857": (.33, .020, .11), "c1d459a7": (.16, .050, 0), "47bd6028": (.20, .050, 0),
        "5f95983e": (.200, .045, 0), "ed68431d": (.190, .045, 0), "ad883c25": (.243, .045, 0), "773b460c": (.150, .030, 0), "b9766d88": (.265, .030, 0), "030abbcd": (.139, .011, 0), "ef4011ea": (.149, .011, 0),
        "f9d5423d": (.26, .020, .11), "2a38228e": (.262, .045, 0)}  # holders from inside: height, round head, half a bar for the shoulders
AHEAD = {"5f95983e": -.01, "ed68431d": .01, "ad883c25": -.01, "b9766d88": -.01, "030abbcd": -.03, "ef4011ea": -.03, "2a38228e": .01}  # the post stands so far before the middle, where the bowl is highest or the helmet would tip
LIFT = {"47bd6028": .030}  # carried by its post alone, the rim free
# upright before a dark rod: how the length of the file turns (1: its point, lying to the left, looks down, at rest; -1: the head of the axe comes up), how high it stands, and two hooks: where along it, from and to across it, its back and its front
UP = {
    "80f66f2d": (1, .456, ((-.296, -.030, .030, .006, .012), (.244, -.030, .030, .006, .012))),
    "e18defa7": (-1, .456, ((.296, -.030, .030, .006, .012), (-.244, -.030, .030, .006, .012))),
    "e8c4a700": (1, .447, ((-.250, -.012, .016, .001, .005), (.222, -.010, .023, .008, .014))),
    "7c0316ff": (1, .375, ((-.200, -.022, .022, .004, .011), (.205, -.018, .018, .016, .027))),
    "1a1dd0ef": (1, .323, ((-.200, -.029, .022, .001, .008), (.105, -.030, .027, .006, .015))),
    "be56fa25": (-1, .363, ((.250, -.006, .011, .000, .012), (-.160, -.009, .012, .000, .015))),
    "f701fd9c": (1, .488, ((-.292, .004, .020, .007, .014), (.214, -.008, .015, .030, .040))),
    "4c7b26c8": (1, .458, ((-.275, -.007, -.001, .005, .009), (.238, -.009, .002, .023, .031))),
    "b52dd3d8": (1, .433, ((-.225, -.015, .022, .001, .019), (.086, -.007, .031, .016, .035))),
    "5ac9bfc3": (1, .269, ((-.140, -.013, .013, .002, .007), (.118, -.015, .018, .006, .013))),
}
# laid on a small dark desk that leans to the visitor: half its width, half its height, how steep, and two pins under the lower edge: where along the work, how low its edge lies there, how thick it is
DESK = {
    "42c25921": (.095, .082, 58, ((-.045, .0625, .020), (.045, .0625, .020))),
    "b30df99f": (.305, .052, 56, ((-.200, .037, .024), (.100, .036, .024))),
    "a991ac44": (.190, .056, 58, ((-.110, .011, .014), (.0965, .006, .016))),
    "f29de046": (.246, .050, 58, ((-.100, .019, .016), (.085, .031, .022))),
    "24943783": (.166, .034, 58, ((-.008, .016, .012), (.099, .018, .020))),
    "e35f1b04": (.062, .084, 40, ((-.022, .049, .044), (.022, .027, .026))),
    "83653ded": (.262, .094, 56, ((-.170, .019, .043), (.070, -.019, .030))),
    "788f7de1": (.188, .092, 56, ((-.105, -.035, .036), (.105, .011, .040))),
    "9ee22268": (.128, .068, 52, ((-.078, .020, .014), (.014, .007, .019))),
    "2e3160e8": (.090, .034, 58, ((-.033, .013, .005), (.027, .022, .006))),
    "b1a48313": (.090, .038, 46, ((-.050, .010, .024), (.050, .018, .024))),
    "420f3f0e": (.102, .042, 50, ((-.052, .027, .022), (.052, .025, .020))),
    "db804e94": (.090, .030, 50, ((-.0375, .0108, .025), (.0375, .0124, .027))),
    "96015e3f": (.125, .050, 50, ((-.055, .0314, .022), (.055, .0313, .022))),
    "c6e47822": (.186, .049, 58, ((-.0858, .0137, .013), (.0858, .0052, .017))),
    "2ed56445": (.148, .050, 50, ((-.0662, .0234, .045), (.0662, .0119, .046))),
    "b8724346": (.116, .038, 56, ((-.0503, .0107, .009), (.0503, .0067, .014))),
    "7e52d0f8": (.148, .040, 56, ((-.0665, .0139, .009), (.0665, .0176, .010))),
    "979a4bfd": (.074, .062, 50, ((-.0298, .0401, .012), (.0298, .0473, .014))),
    "63ccedae": (.088, .036, 56, ((-.0362, .0071, .010), (.0362, .0140, .014))),
}
SHIELD = "ef735474"  # it stands on its rim before a rod with three small claws, its spike towards the walk
LOW = {k: .78 for k in UP} | {SHIELD: .82}  # tall works stand on lower sheaves
PLATE = {"8e42185b": .24, "3056e857": .20, "c1d459a7": .21, "47bd6028": .18, "42c25921": .15, "b30df99f": .17, "a991ac44": .15, "f29de046": .16, "24943783": .14, "e35f1b04": .12, SHIELD: .20, "83653ded": .17, "788f7de1": .16} | {k: .19 for k in POST if k in ("ed68431d", "ad883c25", "f9d5423d", "2a38228e")} | {k: .13 for k in ("9ee22268", "2e3160e8", "b1a48313", "420f3f0e", "db804e94", "96015e3f", "b8724346", "979a4bfd", "63ccedae")} | {k: .13 for k in UP}
HORSEMAN, FACES, PLINTH_H = "faca2ad5", 350, .12  # the armour for man and horse looks almost along the ring: from the walk one meets it at three quarters, then passes its whole flank
RUN = 1.9  # so much of the picture of the heat lies in a metre of a plate
WALK = lambda t: 15.2 + 3.7 * t  # the middle of the way through the grain, by the tooth of the folds: as in the plan


def _away(p):
    """The bearing that leads from the walk to this place and on; the walk goes to and fro with the folds."""
    m = math.atan2(p[0], -p[2])
    t = 1 - abs((((abs(math.degrees(m)) - A0) / STEP) % 1) * 2 - 1)
    return m + (0 if math.hypot(p[0], p[2]) > WALK(t) else math.pi)




PARTS, NEAR, MIDDLE, MOST = 8, 12.0, 21.0, 150000


def views(folder, steps, hold=.8):
    """The most triangles in any one picture 90 degrees wide, every half metre along the walk, before every work and at the doors: a mesh counts whole when its box is in the picture, and walls hide nothing."""
    import struct
    M = []
    for k in ("room", "middle", "far"):
        b = (folder / f"{k}.glb").read_bytes()
        g = json.loads(b[20:20 + struct.unpack("<I", b[12:16])[0]])
        for m in g["meshes"]:
            q = m["primitives"][0]
            v = g["accessors"][q["attributes"]["POSITION"]]
            part = m["name"].split("@")[1] if "@" in m["name"] else None
            M.append((k, part, np.array(v["min"]), np.array(v["max"]), g["accessors"][q["indices"]]["count"] // 3))
    C, H, T = np.array([(m[2] + m[3]) / 2 for m in M]), np.array([(m[3] - m[2]) / 2 for m in M]), np.array([m[4] for m in M])
    eyes = [q["p"] for q in PLAN["doors"] if q["level"] == ID]
    for l in PLAN["routes"][ID]:
        for a, b in zip(l, l[1:]):
            n = max(1, math.ceil(math.dist(a, b) / .5))
            eyes += [np.array(a) + (np.array(b) - a) * t / n for t in range(n)]
    for q in stands(ID):
        eyes += [np.array([q["x"], q["z"]]) * k for k in (.93, 1.07)]
    sums, worst = [], (0, "")
    for x, z in eyes:
        for more in (0, hold):
            use = {}
            for s in steps:
                a, b, r0, r1 = s["sector"]
                g, r = np.meshgrid(np.radians(np.linspace(a, b if b > a else b + 360, 32)), np.linspace(r0, r1, 15))
                d = np.hypot(r * np.sin(g) - x, -r * np.cos(g) - z).min()
                use[s["part"]] = "room" if d < s["near"] + more else "middle" if d < s["middle"] + more else "far"
            on = np.array([m[0] == (use[m[1]] if m[1] else "room") for m in M])
            e = np.array([x, PLAN["floors"][ID] + 1.62, z])
            for t in range(0, 360, 15):
                f = np.array([math.sin(rad(t)), 0, -math.cos(rad(t))])
                o = np.array([-f[2], 0, f[0]])
                planes = np.array([f, f + o, f - o])
                n = int(T[on & (((C - e) @ planes.T + H @ np.abs(planes).T) > 0).all(1)].sum())
                sums.append(n)
                worst = max(worst, (n, f"x {x:.1f}, z {z:.1f}, looking to {t}"))
    return *worst, float(np.median(sums))


def lifted(r):
    """In the halls the ceiling keeps clear of the shaft's gate, which is open to 3.50 m."""
    return np.maximum(vault(r), 3.80)


class Field(Ring):
    end = R0
    COARSE = .25
    SMALL = (*Ring.SMALL, "stalks", "ears of the sheaves", "scale rims", "tufts", "ground of the grain", "kerb of the grain", "worn borders", "inner frames", "holders")
    stop = 1.0  # drawn at exposure 0

    # broad light of the evening against dark iron and polished plates; the works' own lamps stay as they are
    BROAD = {"horizon": 7, "sky": 5, "band": 6, "inner": 6, "crest": 5, "vault": 4, "ceiling": 4, "hall": 3, "halls": 2}

    def __init__(self):
        super().__init__(ID)

    def light(self, name, kind, at, power, *a, **k):
        super().light(name, kind, at, power * self.BROAD.get(name, 1), *a, **k)

    def finish(self, hull, captures, works=()):
        """Each side is cut into eight parts by its bearing, one for each fold. The part one stands in and its neighbours are drawn in full, the next ones a little plainer, those behind the shaft as from afar: so no view holds more than MOST triangles. The light picture and the bake know nothing of it."""
        wide = (A1 - A0) / PARTS
        for i, row in enumerate(self.room.rows):
            x, z = (row[3][:, 0].min() + row[3][:, 0].max()) / 2, (row[3][:, 2].min() + row[3][:, 2].max()) / 2
            g = abs(math.degrees(math.atan2(x, -z)))
            side = "e" if x > 0 else "w"
            if np.ptp(row[3][:, [0, 2]], 0).max() > 13:  # floor, ground and ceiling run through a whole side
                part = f"side-{side}" if np.ptp(row[3][:, 0]) < 28 else None
            else:
                part = f"{side}{int((g - A0) / wide)}" if A0 <= g < A1 else "hall-n" if g < A0 else "hall-s"
            if part:
                self.room.rows[i] = (f"{row[0]}@{part}", *row[1:])
        steps = [{"part": f"side-{s}", "sector": [round(v, 2) for v in ((A0, A1) if s == "e" else (360 - A1, 360 - A0))] + [11.4, 25.4], "near": 2.0, "middle": 12.0} for s in "ew"]
        steps += [{"part": f"hall-{s}", "sector": [round(v, 2) for v in ((360 - A0, A0) if s == "n" else (A1, 360 - A1))] + [11.4, 28.0], "near": NEAR, "middle": 14.0} for s in "ns"]
        for s in "ew":
            for k in range(PARTS):
                a, b = A0 + k * wide, A0 + (k + 1) * wide
                steps.append({"part": f"{s}{k}", "sector": [round(v, 2) for v in ((a, b) if s == "e" else (360 - b, 360 - a))] + [11.4, 25.4], "near": NEAR, "middle": MIDDLE})
        self.more |= {"middle": "middle.glb", "steps": "steps.json"}
        super().finish(hull, captures, works)
        d = self.room.dir
        self.far("middle.glb", ("kerb of the grain", "plinth", "line of the crest"), .030, .022, False)
        (d / "steps.json").write_text(json.dumps(steps, indent=1), encoding="utf-8")
        f = OUT / "shapes" / ID / "room.web"  # the bake sees one mesh for each skin
        with np.load(f) as z:
            sets = {}
            for n in map(str, z["names"]):
                sets.setdefault(n.split("@")[0], []).append(n)
            new = {}
            for k, ns in sets.items():
                at = np.cumsum([0] + [len(z[f"{n}/P"]) for n in ns])
                new |= {f"{k}/{q}": np.concatenate([z[f"{n}/{q}"] for n in ns]) for q in "PNTL"}
                new[f"{k}/I"] = np.concatenate([z[f"{n}/I"] + j for n, j in zip(ns, at)])
        with open(f, "wb") as g:
            np.savez(g, names=list(sets), **new)
        most, where, mean = views(d, steps)
        print(f"  most drawn at once: {most:,} at {where}; in the middle {mean:,.0f}")
        if most > MOST:
            raise SystemExit(f"{most} triangles in one view, {MOST} are allowed")

    def roof(self, a, r0, r1, high=lifted):
        r = np.linspace(r0, r1, 19)
        P, M, T = ring(np.stack([r, high(r)], 1)[::-1], len(a) - 1, a[0], a[-1], 18.0)
        M = np.where(M[..., 1:2] > 0, -M, M)
        self.add("roof", grid(P, M, T), "ceiling")
        # a line of day along the crest, let into the roof between two edges of tin
        for skin, q in (("line", [(18.56, 8.06), (18.34, 8.06)]), ("iron", [(18.72, 8.12), (18.70, 7.98), (18.60, 7.96), (18.56, 8.07)]), ("iron", [(18.34, 8.07), (18.30, 7.96), (18.20, 7.98), (18.18, 8.12)])):
            P, M, T = ring(np.array(q), len(a) - 1, a[0], a[-1], 18.4)
            for i in range(len(q) - 1):
                rr = np.hypot(P[i:i + 2, :, 0], P[i:i + 2, :, 2])
                u = np.stack([P[i:i + 2, :, 0], 0 * rr, P[i:i + 2, :, 2]], -1) / rr[..., None]
                dr, dy = np.array(q[i + 1]) - np.array(q[i])
                flat_ = abs(dr) > abs(dy)
                n = (0, -1) if flat_ else (np.sign(q[i][0] + q[i + 1][0] - q[0][0] - q[-1][0]), 0)
                self.add(skin, grid(P[i:i + 2], u * n[0] + np.array([0, n[1], 0]), T[i:i + 2]), "line of the crest", .5)

    def wall(self, s, k, half):
        """One side of a fold, a flat sheet from the ridge at r 19.6 to the hollow at r 25.4."""
        a = [A0 + k * STEP, A0 + (k + .5) * STEP] if half == 0 else [A0 + (k + .5) * STEP, A0 + (k + 1) * STEP]
        r = [R0, R1] if half == 0 else [R1, R0]
        p, q = polar(r[0], s * rad(a[0])), polar(r[1], s * rad(a[1]))
        t = np.linspace(-.006, 1.006, 25)[:, None]
        line = Line(p + (q - p) * t, polar(20.5, s * rad(A0 + (k + .5) * STEP)))
        rr = np.hypot(*line.P.T)
        L, u = line.L, line.s
        top = np.minimum(vault(rr) + .06, 8.2)
        loop = np.concatenate([[[0, -.02], [L, -.02]], np.stack([u, top], 1)[::-1]])
        for z in runs(PLINTH):
            self.add("iron", swept(line, z, np.linspace(0, L, 5)), "plinth", .7)
        self.add("iron", flat(line, [loop], step=.8), "folds", .6)
        self.scales(line, np.interp(np.linspace(0, L, 80), u, top), 100 * k + 10 * half + (s > 0))
        # the last sun, low behind the grain: a long soft band at the foot, up along the plates
        p, q = line.at(L / 2, .62), line.at(L / 2, .0)
        self.light("horizon", "AREA", [p[0], .42, p[1]], 175, (1, .60, .25), [L * .92, .22], [q[0], 3.0, q[1]], 125)  # narrow enough to pass over the foot of the wall, which would glare through the stalks
        # the sunset lights the grain from behind: low along the wall, towards the walk
        p, q = line.at(L / 2, .30), line.at(L / 2, 6.0)
        self.light("behind", "AREA", [p[0], 1.05, p[1]], 260, (1, .50, .17), [L * .92, .5], [q[0], 1.25, q[1]], 175)
        # and the pale sky opposite, broad, for the plates above
        p, q = line.at(L / 2, 5.2), line.at(L / 2, .0)
        self.light("sky", "AREA", [p[0], 3.4, p[1]], 210, (.92, .90, .96), [L * .8, 1.2], [q[0], 4.6, q[1]], 150)

    def scales(self, line, top_, seed, H=.62, step=.78):
        """Plates of steel lapped like the scales of a coat of mail, each tempered a little hotter than the one below."""
        rng = np.random.default_rng(seed)
        L, W = line.L, .90
        row = 0
        while True:
            y0 = .30 + row * H
            if y0 > top_.max() - .15:
                break
            n = int(round(L / W))
            w = L / n
            for i in range(-(row % 2), n):
                x0, x1 = max(0, (i + .5 * (row % 2)) * w), min(L, (i + 1 + .5 * (row % 2)) * w)
                gap = .013
                if x1 - x0 < .12:
                    continue
                roof = np.interp([x0, (x0 + x1) / 2, x1], np.linspace(0, L, len(top_)), top_)
                if roof.max() < y0 + .10:
                    continue
                e = np.linspace(0, 1, 6 if y0 < 5.2 else 4)
                x = x0 + (x1 - x0) * e
                full = (x - (i + .5 * (row % 2)) * w) / w * 2 - 1
                low = y0 - .16 * (1 - np.abs(np.clip(full, -1, 1)) ** 2.2)
                high = np.minimum(y0 + H + .02, np.interp(x, np.linspace(0, L, len(top_)), top_))
                high = np.maximum(high, low + .01)
                v = np.array([0, .5, 1])[:, None]
                Y = low + (high - low) * v
                tilt = rng.uniform(.040, .060)
                swell = (1 - full ** 2) * np.sin(np.pi * np.minimum(1, .12 + v * .82))
                D = .016 + tilt * (1 - v) + .034 * swell
                X_ = np.repeat((x0 + gap + (x1 - x0 - 2 * gap) * e)[None], 3, 0)
                P = line.put(X_, Y, D)
                f = line.face((x0 + x1) / 2)
                c = P.mean((0, 1)) + np.array([f[0], 0, f[1]]) * 30
                # the heat rose in every plate from its foot: the lines of colour lie in it like bowls; along the ring they rise and sink like a horizon
                q = line.at((x0 + x1) / 2)
                g = math.atan2(q[0], -q[1])
                y_ = (y0 + H / 2) * (step / .78) + .52 * math.sin(3.7 * g + .6) + .30 * math.sin(9.1 * g + 2.0) + rng.normal(0, .13)
                y_ = min(max(y_, .1), 8.2) + .70
                T = np.stack([(X_ - x0) * RUN + rng.uniform(0, 1.2), np.clip(y_ + (Y - y0 - H / 2) * RUN - .20 * full ** 2, .02, 9.58)], -1)
                T = T / RUN
                M = smooth_grid(P, T, c)
                # it catches the light as a plate beaten rounder than these few corners can say
                n = smooth_grid(line.put(X_, Y, D + .040 * swell), T, c)[1]
                self.add("temper", (M[0], n, *M[2:]), "scales", .5)
                if y0 > 4.4:
                    continue
                E = np.stack([line.put(X_[0], Y[0], D[0] - .030), P[0]])
                self.add("edge", smooth_grid(E, np.stack([np.stack([X_[0], 0 * e], -1), np.stack([X_[0], 0 * e + .030], -1)]), P[0].mean(0) - [0, 30, 0]), "scale rims", .3)
            row += 1

    def grain(self, s):
        """Iron stalks with bronze ears, shoulder-high, on both sides of the walk; a narrow way is mown to each work that lies in it."""
        rng = np.random.default_rng(21 + s)
        tooth_ = lambda g: 1 - np.abs((((np.asarray(g, float) - A0) / STEP) % 1) * 2 - 1)
        outer, inner_ = lambda t: 19.6 + 5.8 * t, lambda t: 11.4 + 2.6 * t
        places = [(math.hypot(q["x"], q["z"]), s * math.degrees(math.atan2(q["x"], -q["z"])), max(0, q["r"] - .5)) for q in stands(ID) if q["id"] in HERE_ and "herald" not in q["id"] and s * q["x"] > 0]
        # the walk, the ways from it to all the stands, the places one looks from and the doors, as the plan has them
        walk = [np.array(l, float) for l in PLAN["routes"][ID] if np.mean(np.array(l)[:, 0]) * s > 0]
        legs = np.concatenate([np.stack([l[:-1], l[1:]], 1) for l in walk])
        lines = [(legs, .84)]
        for q in stands(ID):
            p = np.array([q["x"], q["z"]], float)
            t = np.clip(((p - legs[:, 0]) * (legs[:, 1] - legs[:, 0])).sum(1) / np.maximum(((legs[:, 1] - legs[:, 0]) ** 2).sum(1), 1e-9), 0, 1)
            w = legs[:, 0] + (legs[:, 1] - legs[:, 0]) * t[:, None]
            w = w[np.argmin(np.hypot(*(w - p).T))]
            d = np.hypot(*(w - p))
            at = p + (w - p) * min(1, (q["r"] + 1.2) / d)
            lines += [(np.array([[w, at]]), .87), (np.array([[at, p]]), .62 if q["id"] in HERE_ else .50)]
            if q["r"] > 1:  # a clearing round the horseman
                lines.append((np.array([[p, p]]), q["r"] + .16))
        lines += [(np.array([[d["p"], d["q"]]], float), d["w"] / 2 + .16) for d in PLAN["doors"] if d["level"] == ID]

        from_, wide_ = np.concatenate([L[:, 0] for L, _ in lines]), np.concatenate([np.full(len(L), w) for L, w in lines])
        to_ = np.concatenate([L[:, 1] - L[:, 0] for L, _ in lines])
        long_ = np.maximum((to_ ** 2).sum(-1), 1e-9)

        lone = []

        def open_(r, g):
            """How far a point lies from everything that is kept mown."""
            r, g = np.broadcast_arrays(np.asarray(r, float), np.asarray(g, float))
            P = np.stack([r * np.sin(s * np.radians(g)), -r * np.cos(s * np.radians(g))], -1)
            v = P[..., None, :] - from_
            v = v - np.clip((v * to_).sum(-1) / long_, 0, 1)[..., None] * to_
            d = np.minimum(9.0, (np.hypot(v[..., 0], v[..., 1]) - wide_).min(-1))
            if lone:  # a patch too small to be a field stays mown
                i = np.clip(np.rint((r - 11.3) / .1).astype(int), 0, lone[0].shape[0] - 1)
                j = np.clip(np.rint((g - A0) / .3).astype(int), 0, lone[0].shape[1] - 1)
                d = np.where(lone[0][i, j], np.minimum(d, -.10), d)
            return d

        def free(r, g):
            """How far a point lies within the grain: from what is mown and from the walls."""
            t = tooth_(g)
            return np.minimum(open_(r, g), np.minimum(outer(t) - .62 - r, np.asarray(r) - inner_(t) - .20))

        def low(r, g):
            """Round a work, and most before it towards the walk, the grain is no higher than the knee, and rises from there."""
            k = 1.0
            for R, G, wide in places:
                off, ahead = (g - G) * rad(1) * r, (r - R) * np.sign(WALK(tooth_(G)) - R)
                d = math.hypot(off, ahead / (1.9 if ahead > 0 else 1)) - wide
                k = min(k, float(np.interp(d, [.9, 2.1], [.40, 1.0])))
            return k
        # where grain stands nobody walks: told to the engine and to the check as planting
        from scipy.ndimage import binary_dilation, label
        rg, gg = np.meshgrid(np.arange(11.3, 25.7, .1), np.arange(A0, A1 + .15, .3), indexing="ij")
        whole = (open_(rg, gg) > -.05) & (rg < outer(tooth_(gg))) & (rg > inner_(tooth_(gg)))
        parts, n = label(whole)
        size = np.bincount(parts.ravel(), (rg * .1 * rad(.3)).ravel(), n + 1)
        lone.append(binary_dilation((size < 2.0)[parts] & whole, iterations=2) & ~((size >= 2.0)[parts] & whole))
        # outlines of a degree each, their ends slanted as the edge of the grain runs
        r_ = np.arange(11.4, 25.6, .02)
        G_ = np.clip(np.arange(A0, A1 + .01, 1.0), A0 + .1, A1 - .1)
        spans = [[(r_[i], r_[j - 1]) for i, j in runs_of(free(r_, g) > 0) if j - i > 12] for g in G_]
        for g0, g1, p, q in zip(G_[:-1], G_[1:], spans[:-1], spans[1:]):
            for a0, b0 in p:
                for a1, b1 in q:
                    if min(b0, b1) - max(a0, a1) > .15:
                        poly = [polar(r, s * rad(g)) for r, g in ((a0, g0), (b0, g0), (b1, g1), (a1, g1))]
                        self.more.setdefault("planted", []).append({"what": "grain of iron", "floor": self.Y, "high": 1.3, "poly": [[round(float(v), 3) for v in w] for w in poly]})
        self.soil(s, open_, inner_, outer, tooth_)
        far, near = [], []
        r = 11.7
        while r < 25.2:
            for g in np.arange(A0 + .2, A1 - .2, math.degrees(.26 / r)):
                q, a = r + rng.uniform(-.09, .09), g + rng.uniform(-.35, .35)
                d = free(q, a)
                o = open_(q, a)
                if d < .10 or rng.random() < (.42 if o < .85 else .22 if o < 1.10 else .42):  # few and strong beside the walk, dense behind, a little thinner from the fifth row on
                    continue
                far.append((*polar(q, s * rad(a)), min(d, 1.0), o < .85, low(q, a) * (1.18 + .10 * min(d, 1)) * float(rng.choice([.76, .94, 1.12])) * rng.uniform(.95, 1.05)))
            r += .26
        # single stalks along the edge of the grain
        while r > 11.6:
            r -= .16
            for g in np.arange(A0 + .2, A1 - .2, math.degrees(.17 / r)):
                q, w = r + rng.uniform(-.05, .05), g + rng.uniform(-.2, .2)
                if .05 < free(q, w) < .15 and open_(q, w) < .16 and rng.random() < .50:
                    near.append((q, w))
        near = [(*polar(q, s * rad(g)), low(q, g) * float(rng.choice([.92, 1.10, 1.28])) * rng.uniform(.96, 1.04)) for q, g in near]
        up = np.array([0, 1.0, 0])
        blow = lambda x, z: np.array([-z, x]) / math.hypot(x, z)  # one wind goes round the museum
        for i, (x, z, d, beside, h) in enumerate(far):
            g = rng.uniform(0, np.pi)
            half = min(.31, max(.13, d + .02))  # at the edge the tufts are narrow and stand straight, so that nothing leans into the walk
            for j in range(2):
                m = g + j * np.pi / 2 + rng.uniform(-.3, .3)
                e, n = np.array([math.cos(m), 0, math.sin(m)]), np.array([-math.sin(m), 0, math.cos(m)])
                gust = blow(x, z) * (.15 + .05 * math.sin(1.7 * x + .9 * z)) + rng.normal(0, .025, 2)
                gust = gust * min(1, d / .40)
                lean = [gust @ e[[0, 2]], gust @ n[[0, 2]]]
                for side in (1, -1):
                    b = np.array([x, 0, z]) + n * .0007 * side
                    P = np.stack([b + e * w * half + up * y + (e * lean[0] + n * lean[1]) * y for y in (0, h) for w in (-1, 1)]).reshape(2, 2, 3)
                    T = np.array([[[0, max(0, 1.2 - h)], [2 * half, max(0, 1.2 - h)]], [[0, 1.2], [2 * half, 1.2]]]) + [(.31 - half), 0]
                    M = smooth_grid(P, T, b + n * 30 * side)
                    self.add("bold" if beside else "grain", (M[0], np.broadcast_to(unit(n * side + up * .6), M[1].shape).copy(), *M[2:]), "tufts of grain", .33)
        for x, z, h in near:
            w = blow(x, z)
            self.stalk(np.array([x, 0, z]), h, math.atan2(w[1], w[0]) + rng.normal(0, .35), rng.uniform(.10, .22), rng.uniform(.4, 1.1))

    def soil(self, s, open_, inner_, outer, tooth_):
        """The ground of the grain: dark ploughed earth, a hand's breadth wider than the stalks, with a low kerb of iron to the mown ways."""
        M_, H = 48, .035
        G = np.linspace(A0, A1, 481)
        t = tooth_(G)
        V_ = np.linspace(0, 1, M_)[:, None]
        R = (inner_(t) - .02) * (1 - V_) + (outer(t) + .02) * V_
        F = open_(R, np.repeat(G[None], M_, 0)) + .045
        xz = polar(R, s * np.radians(np.repeat(G[None], M_, 0)))
        P = np.stack([xz[..., 0], xz[..., 1]], -1).reshape(-1, 2)
        F = F.ravel()
        tri, kerb = [], []
        # whole blocks of cells where everything is grain, single cells cut by the edge
        step = 6
        J, I = np.meshgrid(np.arange(0, 480, step), np.arange(0, M_ - 1), indexing="ij")
        n = 481
        cells = []
        for j0 in range(0, 480, step):
            block = F.reshape(M_, n)[:, j0:j0 + step + 1]
            on, off = (block > 0).all(1), (block <= 0).all(1)
            i = 0
            while i < M_ - 1:
                if on[i] and on[i + 1]:
                    k = i + 1
                    while k < M_ - 1 and on[k + 1]:
                        k += 1
                    cells.append(([i * n + j0, i * n + j0 + step, k * n + j0 + step, k * n + j0], True))
                    i = k
                else:
                    if not (off[i] and off[i + 1]):
                        for j in range(j0, j0 + step, 2):
                            cells.append(([i * n + j, i * n + j + 2, (i + 1) * n + j + 2, (i + 1) * n + j], False))
                    i += 1
        for q, whole in cells:
            for a in ((q[0], q[1], q[2]), (q[0], q[2], q[3])):
                f, p = F[list(a)], P[list(a)]
                if whole or (f > 0).all():
                    tri.append(p)
                    continue
                if (f <= 0).all():
                    continue
                out, cut = [], []
                for i in range(3):
                    k = (i + 1) % 3
                    if f[i] > 0:
                        out.append(p[i])
                    if (f[i] > 0) != (f[k] > 0):
                        c = p[i] + (p[k] - p[i]) * f[i] / (f[i] - f[k])
                        out.append(c)
                        cut.append(c)
                for i in range(1, len(out) - 1):
                    tri.append(np.array([out[0], out[i], out[i + 1]]))
                kerb.append((np.array(cut), p[np.argmax(f)]))
        T = np.array(tri)
        T = T[np.abs(np.cross(np.c_[T[:, 1] - T[:, 0], np.zeros(len(T))], np.c_[T[:, 2] - T[:, 0], np.zeros(len(T))])[:, 2]) > 2e-5]
        side = np.cross(np.c_[T[:, 1] - T[:, 0], np.zeros(len(T))], np.c_[T[:, 2] - T[:, 0], np.zeros(len(T))])[:, 2]
        T[side > 0] = T[side > 0][:, ::-1]
        v = T.reshape(-1, 2)
        p = np.stack([v[:, 0], np.full(len(v), H), v[:, 1]], -1)
        uv = np.stack([v[:, 0], -v[:, 1]], -1)
        self.add("earth", (p, np.broadcast_to([0, 1.0, 0], p.shape).copy(), uv, np.arange(len(v)).reshape(-1, 3)), "ground of the grain", .3, chart=f"earth-{s}", L=uv)
        for c, inside in kerb:
            if np.hypot(*(c[1] - c[0])) < .004:
                continue
            m = c.mean(0)
            q = np.stack([np.stack([c[:, 0], np.full(2, y), c[:, 1]], -1) for y in (-.01, H)])
            l = np.hypot(*(c[1] - c[0]))
            self.add("iron", smooth_grid(q, np.array([[[0, 0], [l, 0]], [[0, .045], [l, .045]]]), [inside[0], 0, inside[1]] if False else [2 * m[0] - inside[0] + (m[0] - inside[0]) * 40, 0, 2 * m[1] - inside[1] + (m[1] - inside[1]) * 40]), "kerb of the grain", .3)

    def stalk(self, foot, h, m, bow, nod, name="stalks"):
        """One stalk with its ear, the ear nodding."""
        up, e = np.array([0, 1.0, 0]), np.array([math.cos(m), 0, math.sin(m)])
        t = np.array([0, .50, .84, 1.0])
        L = foot + (t * h)[:, None] * up + (bow * h * t ** 2.6)[:, None] * e
        self.add("stem", swing.tube(L, np.array([.0100, .0088, .0072, .0056]), 4), name, .33)
        K, d = [L[-1]], unit(L[-1] - L[-2])
        a = math.atan2(d @ e, d[1])
        for step, turn in ((.042, .25), (.062, .45), (.070, .55)):
            a += nod * turn
            K.append(K[-1] + step * (math.cos(a) * up + math.sin(a) * e))
        self.add("ear", swing.tube(np.array(K), np.array([.0125, .0175, .0165, .0105]), 5), name, .33)

    def ridge(self, s, k):
        """The edge between two folds: a blade of tin standing on the floor, light behind it on both sides."""
        a = s * rad(A0 + k * STEP)
        h = float(vault(R0 - .3)) + .06
        out = np.array([math.sin(a), -math.cos(a)])
        side = np.array([math.cos(a), math.sin(a)])
        c = polar(R0, a)
        sec = [(-.34, .10), (-.07, .115), (.0, .0)]
        for x in (-1, 1):
            if (k == 0 and x * s < 0) or (k == N and x * s > 0):
                continue
            p0, p1, p2 = c + out * -.40, c + out * -.03 + side * x * .125, c + out * .30 + side * x * .06
            for (p, q, skin, n) in ((p0, p1, "iron", 3), (p1, p2, "iron", 2)):
                l = Line(np.stack([p + (q - p) * t for t in np.linspace(0, 1, n)]), c + side * x * 6 + out * (-2 if n == 3 else 3))
                y = np.array([-.02, 1.1, 2.6, 4.4, 6.2, h])
                self.add(skin, swept(l, np.stack([np.zeros(6), y], 1), l.s), "ridges", 1)

    def inner(self, s):
        """The wall towards the shaft follows the plan's inner folds, low ones, with the shaft's screens on them."""
        for k in range(N):
            for half in (0, 1):
                a = np.array([A0 + (k + half / 2) * STEP, A0 + (k + half / 2 + .5) * STEP])
                r = [11.4, 14.0] if half == 0 else [14.0, 11.4]
                p, q = polar(r[0], s * rad(a[0])), polar(r[1], s * rad(a[1]))
                t = np.linspace(-.008, 1.008, 13)[:, None]
                line = Line(p + (q - p) * t, polar(17, s * rad(a.mean())))
                rr = np.hypot(*line.P.T)
                top = vault(np.maximum(rr, 11.3)) + .06
                L, u = line.L, line.s
                self.add("iron", flat(line, [np.concatenate([[[0, -.02], [L, -.02]], np.stack([u, top], 1)[::-1]])], step=.8), "inner folds", .4)
                w = np.linspace(0, L, 60)
                self.scales(line, np.interp(w, u, top), 900 + 10 * k + half + (s > 0) * 300, .58, 1.0)
                p, q = line.at(L / 2, .30), line.at(L / 2, 3.0)
                dusk = .40 if any(q_["r"] > 1 and math.hypot(p[0] - q_["x"], p[1] - q_["z"]) < 2.2 for q_ in stands(ID)) else 1  # the wall behind the horseman is lower, so that his steel is the brightest
                self.light("band", "AREA", [p[0], 2.75, p[1]], 60 * dusk, (1, .84, .60), [L * .9, .2], [q[0], 2.2, q[1]], 170)
                p, q = line.at(L / 2, .50), line.at(L / 2, .0)
                self.light("horizon", "AREA", [p[0], .40, p[1]], 60 * dusk, (1, .60, .25), [L * .9, .18], [q[0], 2.0, q[1]], 170)
                for z in runs(PLINTH):
                    self.add("iron", swept(line, z, np.linspace(0, L, 3)), "plinth", .6)
            c = polar(14.0, s * rad(A0 + (k + .5) * STEP))
            for v in turned([(.075, -.02), (.075, float(vault(14.0)) + .04)], 4, (c[0], 0, c[1]), size=.075, turn=s * rad(A0 + (k + .5) * STEP)):
                self.add("edge", v, "inner ridges", .8)

    def ribs(self, s):
        """Tin seams under the ceiling, from the inner fold to the ridge, and from each ridge down into the hollows."""
        for k in range(N + 1):
            for a1, r0, r1 in ((A0 + k * STEP, 11.4, R0), (A0 + (k + .5) * STEP, 14.0, R1)):
                if a1 > A1:
                    continue
                a = s * rad(a1)
                r = np.linspace(r0, r1, 15)
                d = np.array([(-.07, .02), (0, -.11), (.07, .02)])
                side = np.array([math.cos(a), math.sin(a)])
                for i in range(2):
                    xz = polar(r, np.full(15, a))
                    P = np.stack([np.stack([xz[:, 0] + side[0] * d[j, 0], vault(r) + d[j, 1], xz[:, 1] + side[1] * d[j, 0]], -1) for j in (i, i + 1)])
                    # the picture lies on the seam as it slopes with the roof
                    up = np.gradient(vault(r), r)
                    lean, ease = up / np.hypot(1, up), 1 / np.hypot(1, up)
                    s_ = np.r_[0, np.cumsum(np.hypot(np.diff(r), np.diff(vault(r))))]
                    T = np.stack([np.stack([s_ + d[j, 1] * lean for j in (i, i + 1)]), np.stack([0 * r, np.hypot(.07, .13 * ease)])], -1)
                    c = P.mean((0, 1)) + np.array([side[0], 0, side[1]]) * (-4 if i == 0 else 4) + [0, -3, 0]
                    self.add("iron", smooth_grid(P, T, c), "seams of the roof", .5)

    def floor(self, s):
        n = 6
        t = np.linspace(0, N, N * 2 * n + 1)
        a = np.radians(A0 + t * STEP)
        fold = 1 - np.abs((t % 1) * 2 - 1)
        ri, ro = 11.4 + 2.6 * fold - .08, 19.6 + 5.8 * fold + .08
        r2 = 16.0 + 1.0 * fold
        for skin, b, e in (("floor", ri, r2), ("strip", r2, r2 + .09), ("floor", r2 + .09, ro)):
            m = 5 if skin == "floor" else 2
            r = b + (e - b) * np.linspace(0, 1, m)[:, None]
            xz = polar(r, s * a[None])
            P = np.stack([xz[..., 0], np.zeros(r.shape), xz[..., 1]], -1)
            g = grid(P, np.broadcast_to([0, 1.0, 0], P.shape), np.stack([np.repeat(a[None] * 16.5 * s, m, 0), r], -1) if skin == "strip" else np.stack([P[..., 0], -P[..., 2]], -1))
            self.add("edge" if skin == "strip" else skin, g, "floor", chart="plan", L=np.stack([g[0][:, 0], -g[0][:, 2]], 1))

    def lay(self):
        """Sheaves of the same grain, bound with one band of iron. Above it the stalks part and their ears spread; among them a small plate of dark iron bears the work."""
        self.turns, self.poses = {}, {}
        for n, q in enumerate(stands(ID)):
            r = math.hypot(q["x"], q["z"])
            work = HERE_.get(q["id"])
            m = math.atan2(q["x"], -q["z"])
            if r < 17 and "herald" not in q["id"]:  # it looks to the walk, which passes outside of it
                self.turns[q["id"]] = m + math.pi
            h = LOW.get(work, 1.12)
            self.tops[q["id"]] = {"top": h}
            if not work:  # grain grows there until its work has come
                continue
            c = np.array([q["x"], 0, q["z"]])
            if work == HORSEMAN:
                self.horseman(q, c)
                continue
            rng = np.random.default_rng(600 + n)
            up = np.array([0, 1.0, 0])
            tie = .47 * h
            # the bundle: pressed together at the band, open at the foot, a dark heart above it
            a = np.linspace(0, TAU, 25)
            y = np.array([-.01, .12 * h, .28 * h, tie - .035, tie + .035, .60 * h, .725 * h])
            b = np.array([.285, .245, .190, .150, .150, .180, .205])
            wave = .05 * np.sin(5 * a + rng.uniform(0, 6)) + .035 * np.sin(9 * a + rng.uniform(0, 6))
            wave[-1] = wave[0]
            g = a[None] + (rng.uniform(-.5, .5) * y / h)[:, None]
            R = b[:, None] * (1 + wave[None] * np.array([1.4, 1.1, .8, .3, .3, .8, 1.2])[:, None])
            P = np.stack([R * np.sin(g), np.repeat(y[:, None], 25, 1), -R * np.cos(g)], -1) + c
            M = smooth_grid(P, np.stack([np.repeat((a * .20)[None], 7, 0), np.repeat(y[:, None], 25, 1)], -1), c + [0, .5, 0])
            if ((M[0] - c) * M[1])[:, [0, 2]].sum() < 0:
                M = (M[0], -M[1], *M[2:])
            self.add("sheaf", M, "sheaves", .8)
            self.add("iron", top(.20, .72 * h, tuple(c), 24), "sheaves", .5)
            # one band of iron, its end turned through itself
            for v in turned([(.150, tie - .026), (.163, tie - .024), (.163, tie + .024), (.150, tie + .026)], 28, tuple(c), size=.16):
                self.add("iron", v, "sheaves", 1)
            # ears by the handful, leaning out in two rings
            for count, r0, out, lift, tall in ((13, .20, .34, .62, .54), (10, .14, .20, .64, .50), (7, .07, .11, .70, .34)):
                for i in range(count):
                    v = TAU * (i + rng.uniform(-.25, .25)) / count
                    e, t = np.array([math.sin(v), 0, -math.cos(v)]), np.array([math.cos(v), 0, math.sin(v)])
                    lean = out * rng.uniform(.85, 1.15)
                    high = tall * rng.uniform(.84, 1.0) * h / 1.12
                    w = .19
                    k = np.array([0, .55, 1.0])
                    L = c + e * r0 + up * (lift * h - .10) + e * (lean * k ** 1.7)[:, None] + up * (high * (k - .16 * k ** 3))[:, None]
                    G = np.stack([L - t * w * (.55 + .45 * k)[:, None], L + t * w * (.55 + .45 * k)[:, None]], 1)
                    u0 = rng.uniform(0, .62)
                    T = np.stack([np.stack([u0 + 0 * k, 1.2 - .56 * (1 - k)], -1), np.stack([u0 + .38 + 0 * k, 1.2 - .56 * (1 - k)], -1)], 1)
                    for side in (1, -1):
                        M = smooth_grid(G + e * .0007 * side, T, G.mean((0, 1)) + (e + up * .5) * 30 * side)
                        self.add("grain", (M[0], unit(M[1] + up * .5), *M[2:]), "ears of the sheaves", .33)
            for i in range(6):  # and single ones that nod over the edge
                v = TAU * (i + rng.uniform(-.3, .3)) / 6
                e = np.array([math.sin(v), 0, -math.cos(v)])
                k = np.array([0, .4, .75, 1.0])
                L = c + e * .15 + up * tie + e * (.22 * k ** 1.8)[:, None] + up * ((h * .56) * (k - .10 * k ** 3))[:, None]
                self.add("stem", swing.tube(L, np.array([.0085, .0075, .0065, .0052]), 5), "sheaves", .33)
                K, d, ang = [L[-1]], unit(L[-1] - L[-2]), 0
                ang = math.atan2(d @ e, d[1])
                for step, turn in ((.038, .3), (.055, .5), (.060, .6)):
                    ang += turn
                    K.append(K[-1] + step * (math.cos(ang) * up + math.sin(ang) * e))
                self.add("ear", swing.tube(np.array(K), np.array([.0125, .0170, .0160, .0105]), 6), "ears of the sheaves", .33)
            # the plate on its stem
            Rp = PLATE.get(work, .19)
            for v in turned([(.022, .71 * h), (.022, h - .030), (Rp * .55, h - .022), (Rp, h - .014), (Rp, h - .003), (Rp - .003, h), (0, h)], 40, tuple(c), size=Rp):
                self.add("iron", v, "plates", 2.4)
            f = np.array([math.sin(m), -math.cos(m)]) * (1 if q["id"] not in self.turns else -1)
            sd = np.array([math.cos(m), math.sin(m)]) * (1 if m > 0 else -1)
            front = np.array([-f[0], 0, -f[1]])
            self.held(work, q["id"], c + [0, h, 0], front)
            for way, off, P_, w in ((1.5, -1.0, 640, 17), (1.1, 1.3, 230, 17)):
                P_ *= BRIGHT.get(q["id"], 1)
                p = np.array([q["x"], q["z"]]) - f * way + sd * off
                mid = h + (UP[work][1] if work in UP else .12)
                self.light("each", "SPOT", [p[0], min(4.4, float(lifted(math.hypot(*p))) - .25), p[1]], P_, (1, .92, .80), .04, [q["x"], mid, q["z"]], wide=w, blend=.7)

    def horseman(self, q, c):
        """The armour for man and horse stands low in a clearing of the grain, on one round plate of dark steel with a tyre of iron; light from the side, not strong."""
        R, h, m = q["r"], PLINTH_H, rad(FACES + 180)
        self.turns[q["id"]] = m
        self.tops[q["id"]].update(top=h)
        for v in turned([(R - .05, -.01), (R - .05, .030), (R, .034), (R, h - .012), (R - .012, h)], 72, tuple(c), size=R):
            self.add("iron", v, "stand of the horseman", 1.2)
        self.add("floor", top(R - .012, h, tuple(c), 72), "stand of the horseman", 1.2)
        for i in range(16):  # bolts of the tyre
            a = TAU * (i + .5) / 16
            e = np.array([math.sin(a), 0, -math.cos(a)])
            for v in swing.spun(np.array([(.016, 0), (.014, .007), (0, .011)]), c + e * R + [0, .072, 0], e, 10):
                self.add("iron", v, "stand of the horseman", .5)
        for bearing, away, high, power, warm, wide in ((30, 3.6, 4.6, 1500, (1, .93, .84), 34), (95, 3.4, 4.4, 1150, (1, .88, .72), 36), (320, 2.3, 4.0, 420, (.70, .80, 1.0), 48)):
            a = rad(bearing)
            p = c + np.array([math.sin(a), 0, -math.cos(a)]) * away
            high = min(high, float(lifted(math.hypot(p[0], p[2]))) - .25)
            self.light("each", "SPOT", [p[0], high, p[2]], power * BRIGHT.get(q["id"], 1), warm, .10, [c[0], 1.5, c[2]], wide=wide, blend=.8)
        # two wide round lamps towards the walk: polished steel shows what it mirrors, and flat sheets of light are kept out of every mirror
        for bearing in (52, 78):
            a = rad(bearing)
            p = c + np.array([math.sin(a), 0, -math.cos(a)]) * 3.0
            self.light("each", "SPOT", [p[0], float(lifted(math.hypot(p[0], p[2]))) - .45, p[2]], 750 * BRIGHT.get(q["id"], 1), (.94, .96, 1.0), .34, [c[0], 1.5, c[2]], wide=38, blend=.8)

    def held(self, work, name, c, front):
        """What does not stand by itself is held from inside: a dark post with a round head, for the breastplate a bar at the shoulders."""
        e = np.array([front[2], 0, -front[0]])
        up = np.array([0, 1.0, 0])
        if work in UP:  # upright: a dark rod behind it with two forked hooks
            way, mid, hooks = UP[work]
            self.poses[name] = dict(pose=[[0, 0, way], [way, 0, 0], [0, 1, 0]], shift=[0, mid, 0])
            self.tops[name].update(self.poses[name])
            back = c - front * .022
            ys = [mid + way * h[0] for h in hooks]
            # a leaf of dry black iron behind the rod: a narrow dark blade is found before it, not before gleaming stalks
            w, tall, d = .070, 2 * mid + .025, back - front * .012
            z = np.array([.0, .06, .5, .86, .95, 1.0]) * tall
            half = np.array([.030, .048, w, w, .048, .012])
            for off, face in ((0, 1), (-.006, -1)):
                q = np.stack([np.stack([d + front * off + up * y + e * (k * b) for k in (-1, 0, 1)]) for y, b in zip(z, half)])
                self.add("dull", smooth_grid(q, np.stack([np.stack([[k * b + w, y] for k in (-1, 0, 1)]) for y, b in zip(z, half)]), d + front * 5 * face), "holders", 1)
            self.add("dull", swing.tube(np.array([back, back + up * (max(ys) + .012)]), .007, 8), "holders", 1)
            for y, (_, z0, z1, b0, b1) in zip(ys, hooks):
                o = c + up * y + front * (b0 - .005)
                for z in (z0 * way, z1 * way):
                    x = z + math.copysign(.004, z)
                    self.add("dull", swing.tube(np.array([back + up * y, o, o + e * x, o + e * x + front * (b1 - b0 + .009) + up * .003]), .0028, 6), "holders", 1)
            return
        if work in DESK:  # small works lean on a dark desk, so that one sees them whole from the walk
            w, d, steep, pins = DESK[work]
            t = rad(steep)
            n, b = up * math.cos(t) + front * math.sin(t), up * math.sin(t) - front * math.cos(t)
            mid = d * math.sin(t) + .006
            self.poses[name] = dict(pose=[[1, 0, 0], [0, math.cos(t), -math.sin(t)], [0, math.sin(t), math.cos(t)]], shift=[0, mid, 0])
            self.tops[name].update(self.poses[name])
            o = c + up * mid
            P = lambda x, y, h: o + e * x + b * y + n * h
            for h, face in ((-.002, 1), (-.010, -1)):
                q = np.stack([np.stack([P(x, y, h) for x in (-w, w)]) for y in (-d, d)])
                self.add("dull", smooth_grid(q, np.array([[[0, 0], [2 * w, 0]], [[0, 2 * d], [2 * w, 2 * d]]]), o + n * 5 * face), "holders", 1)
            for u, v, L in ((e * w, b * d, 2 * d), (-e * w, b * d, 2 * d), (b * d, e * w, 2 * w), (-b * d, e * w, 2 * w)):  # its narrow edge
                q = np.stack([np.stack([o + u + v * k + n * h for k in (-1, 1)]) for h in (-.010, -.002)])
                self.add("dull", smooth_grid(q, np.array([[[0, 0], [L, 0]], [[0, .008], [L, .008]]]), o + u * 40), "holders", .5)
            for x, z, h in pins:
                self.add("dull", swing.tube(np.array([P(x, -z - .003, -.003), P(x, -z - .003, h + .004)]), .0030, 6), "holders", 1)
            foot = c - front * .02
            self.add("dull", swing.tube(np.array([foot, P(0, 0, -.010)]), .009, 8), "holders", 1)
            return
        if work == "8e42185b":  # the hoe lies along a bar
            for x in (-.13, .13):
                self.add("dull", swing.tube(np.array([c + e * x - [0, .02, 0], c + e * x + [0, .001, 0]]), .010, 8), "holders", 1)
            return
        if work == SHIELD:
            y0, z = .016, -.128
            self.poses[name] = dict(pose=[[1, 0, 0], [0, 1, 0], [0, 0, 1]], shift=[0, y0, 0])
            self.tops[name].update(self.poses[name])
            P = lambda x, y, d: c + e * x + up * (y0 + y) + front * d
            self.add("dull", swing.tube(np.array([P(0, -y0, z), P(0, .5865, z)]), .009, 8), "holders", 1)
            self.add("dull", swing.tube(np.array([P(-.13, .022, z), P(.13, .022, z)]), .006, 8), "holders", 1)
            for x, y, lip in ((-.13, .022, .014), (.13, .022, .014), (0, .5865, -.012)):
                self.add("dull", swing.tube(np.array([P(x, y, z), P(x, y, -.074), P(x, y + lip, -.072)]), .0045, 8), "holders", 1)
            return
        if work not in POST:
            return
        y, R, bar = POST[work]
        if work in LIFT:
            self.poses[name] = dict(pose=[[1, 0, 0], [0, 1, 0], [0, 0, 1]], shift=[0, LIFT[work], 0])
            self.tops[name].update(self.poses[name])
        p = c + front * (-.03 if bar else AHEAD.get(work, 0))
        for v in turned([(.055, 0), (.055, .006), (.012, .012), (.010, y - R * .9)], 20, tuple(p), size=.05):
            self.add("dull", v, "holders", 1)
        t = np.linspace(-.5, .5, 9) * np.pi
        for v in turned(np.stack([R * np.cos(t), y + R * np.sin(t)], 1), 20, tuple(p), size=R):
            self.add("dull", v, "holders", 1)
        if bar:
            self.add("dull", swing.tube(p + [0, y, 0] + np.linspace(-bar, bar, 7)[:, None] * e, .010, 10), "holders", 1)

    def build(self):
        for s in (1, -1):
            for k in range(N):
                self.wall(s, k, 0)
                self.wall(s, k, 1)
            for k in range(N + 1):
                self.ridge(s, k)
            self.inner(s)
            self.ribs(s)
            self.floor(s)
            self.grain(s)
            self.roof(s * np.radians(np.linspace(A0 - .3, A1 + .3, 97)), 11.24, R1 + .05, vault)
            for k in range(N):
                q = polar(18.45, s * rad(A0 + (k + .5) * STEP))
                self.light("crest", "AREA", [q[0], 7.9, q[1]], 45, (.82, .88, 1.0), [.9, .9], [q[0], 0, q[1]], 175)
                self.light("vault", "AREA", [q[0], 3.2, q[1]], 55, (.62, .74, 1.0), [3.2, 3.2], [q[0], 9, q[1]], 165)
            # soft light on the inner folds and just inside the doors
            for k in range(N):
                a = s * rad(A0 + (k + .5) * STEP)
                p, q = polar(17.2, a), polar(14.0, a)
                self.light("inner", "AREA", [p[0], 4.6, p[1]], 60, (1, .90, .78), [2.4, .3], [q[0], 1.4, q[1]], 165)
            for a, b in ((A0 + 5, A0), (A1 - 5, A1)):
                p, q = polar(15.8, s * rad(a)), polar(14.6, s * rad(b))
                self.light("inner", "AREA", [p[0], 4.2, p[1]], 30, (1, .90, .78), [.3, 1.6], [q[0], 1.4, q[1]], 165)
        for south in (0, 1):
            hall(self, south, lifted, EDGE, OUT_AT[ID], LOOK, PLINTH, spring=(2.60, 3.60), cuts=(*np.linspace(11.32, 16.0, 5), *np.linspace(16.09, 19.68, 5)))
            for r, e in ((14.5, 700), (20.5, 900)):
                p = polar(r, np.pi * south)
                self.light("halls", "SPOT", [p[0], float(lifted(r)) - .15, p[1]], e, (1, .80, .58), .08, [p[0], 0, p[1]], wide=74, blend=.8)
            for r in (15.0, 18.6, 22.4):  # soft light upwards, so that the ceiling is seen
                p = polar(r, np.pi * south)
                self.light("ceiling", "AREA", [p[0], 3.55, p[1]], 55, (1, .97, .92), [3.4, 2.2], [p[0], 9, p[1]], 165)
            for r in (14.6, 19.0, 23.0):
                p = polar(r, np.pi * south)
                self.light("hall", "AREA", [p[0], min(5.0, float(lifted(r)) - .3), p[1]], 150, (1, .97, .92), [2.6, 1.4], [p[0], 0, p[1]], 175)
        self.lay()
        hull = {"axis": [0, 0], "profile": [[25.4, 0], [25.4, 3.2], [22.4, 6.6], [18.4, 8.1], [11.4, 3.1]]}
        Y = self.Y
        caps = [{"file": f"cap-{i + 1}.npy", "at": at} for i, at in enumerate(([15.97, Y + 2.1, .6], [-15.97, Y + 2.1, .6], [0, Y + 1.9, -17.5]))]
        self.more["expose"] = 0
        return self.finish(hull, caps, self.plain())


def build():
    return Field().build()


if __name__ == "__main__":
    build()
