import fnmatch
import json
import math
import sys
import time
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
HALL = HERE.parent.parent / "hall"
ARG = json.loads(Path(sys.argv[sys.argv.index("--") + 1]).read_text(encoding="utf-8"))
PLAN = json.loads((HERE.parent / "plan.json").read_text(encoding="utf-8"))
WEB = HERE.parents[2] / "web"
S = bpy.context.scene
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
up = lambda P: np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1)
IMAGES = {}
T0 = time.time()


def picture(path, data=True):
    if (path, data) not in IMAGES:
        im = bpy.data.images.load(str(path), check_existing=False)
        im.colorspace_settings.name = "Non-Color" if data else "sRGB"
        IMAGES[path, data] = im
    return IMAGES[path, data]


class Nodes:
    def __init__(self, name):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.t = self.m.node_tree
        self.t.nodes.clear()
        self.out = self.t.nodes.new("ShaderNodeOutputMaterial")

    def new(self, kind):
        return self.t.nodes.new(kind)

    def link(self, a, b):
        self.t.links.new(a, b)

    def put(self, sock, v):
        if v is None:
            return
        if isinstance(v, bpy.types.NodeSocket):
            self.link(v, sock)
        elif hasattr(sock.default_value, "__len__"):
            k = len(sock.default_value)
            v = list(v) if hasattr(v, "__len__") else [v] * 3
            sock.default_value = (v + [1])[:k]
        else:
            sock.default_value = v

    def math(self, op, a, b=None, c=None, clamp=False):
        n = self.new("ShaderNodeMath")
        n.operation, n.use_clamp = op, clamp
        for s, v in zip(n.inputs, (a, b, c)):
            self.put(s, v)
        return n.outputs[0]

    add = lambda s, a, b: s.math("ADD", a, b)
    sub = lambda s, a, b: s.math("SUBTRACT", a, b)
    mul = lambda s, a, b: s.math("MULTIPLY", a, b)

    def vec(self, op, a, b=None, scale=None):
        n = self.new("ShaderNodeVectorMath")
        n.operation = op
        self.put(n.inputs[0], a)
        if b is not None:
            self.put(n.inputs[1], b)
        if scale is not None:
            self.put(n.inputs["Scale"], scale)
        return n.outputs["Value"] if op in ("LENGTH", "DOT_PRODUCT", "DISTANCE") else n.outputs[0]

    def mix(self, f, a, b, kind="RGBA"):
        n = self.new("ShaderNodeMix")
        n.data_type = kind
        n.clamp_factor = True
        i = {"RGBA": (6, 7, 2), "FLOAT": (2, 3, 0), "VECTOR": (4, 5, 1)}[kind]
        self.put(n.inputs[0], f)
        self.put(n.inputs[i[0]], a)
        self.put(n.inputs[i[1]], b)
        return n.outputs[i[2]]

    def ramp(self, v, a, b, lo=0.0, hi=1.0):
        n = self.new("ShaderNodeMapRange")
        n.interpolation_type = "SMOOTHSTEP"
        for s, q in zip(n.inputs, (v, a, b, lo, hi)):
            self.put(s, q)
        return n.outputs[0]

    def attr(self, name, vector=False):
        n = self.new("ShaderNodeAttribute")
        n.attribute_name = name
        return n.outputs["Vector" if vector else "Fac"]

    def tex(self, path, v, data=True, interp="Linear", ext="REPEAT"):
        n = self.new("ShaderNodeTexImage")
        n.image = picture(path, data)
        n.extension, n.interpolation = ext, interp
        self.put(n.inputs[0], v)
        return n.outputs[0]

    def split(self, c):
        n = self.new("ShaderNodeSeparateColor")
        self.put(n.inputs[0], c)
        return n.outputs

    def xyz(self, v):
        n = self.new("ShaderNodeSeparateXYZ")
        self.put(n.inputs[0], v)
        return n.outputs

    def join(self, x, y, z=0.0):
        n = self.new("ShaderNodeCombineXYZ")
        for s, v in zip(n.inputs, (x, y, z)):
            self.put(s, v)
        return n.outputs[0]

    def place(self, v, size, turn=0.0, move=(0, 0)):
        n = self.new("ShaderNodeMapping")
        self.put(n.inputs[0], v)
        n.inputs["Scale"].default_value = (1 / size, 1 / size, 1)
        n.inputs["Rotation"].default_value = (0, 0, turn)
        n.inputs["Location"].default_value = (*move, 0)
        return n.outputs[0]

    def slope(self, name, uv, tile, amp=1.0, turn=0.0):
        c = self.split(self.tex(HERE / f"skins/{name}.png", self.place(uv, tile, turn)))
        a, b = (self.mul(self.sub(c[i], .5), amp) for i in (0, 1))
        if turn:
            ct, st = math.cos(turn), math.sin(turn)
            a, b = self.add(self.mul(a, ct), self.mul(b, st)), self.sub(self.mul(b, ct), self.mul(a, st))
        return a, b, c[2]

    def bump(self, sx, sy, frame):
        g = self.new("ShaderNodeNewGeometry")
        N = g.outputs["Normal"]
        if frame == "wall":
            U = self.vec("NORMALIZE", self.vec("ADD", self.vec("CROSS_PRODUCT", (0, 0, 1), N), (1e-4, 0, 0)))
        elif frame == "flat":
            U = self.vec("NORMALIZE", self.vec("SUBTRACT", (1, 0, 0), self.vec("SCALE", N, scale=self.vec("DOT_PRODUCT", N, (1, 0, 0)))))
        else:
            p = self.xyz(g.outputs["Position"])
            k = 1 if frame == "over" else -1
            U = self.vec("NORMALIZE", self.join(self.mul(p[1], k), self.mul(p[0], -k), 0))
        V = self.vec("CROSS_PRODUCT", N, U)
        d = self.vec("ADD", self.vec("SCALE", U, scale=sx), self.vec("SCALE", V, scale=sy))
        return self.vec("NORMALIZE", self.vec("SUBTRACT", N, d))

    def bsdf(self, base, metal, rough, normal=None, spec=.5):
        n = self.new("ShaderNodeBsdfPrincipled")
        self.put(n.inputs["Base Color"], base)
        self.put(n.inputs["Metallic"], metal)
        self.put(n.inputs["Roughness"], rough)
        self.put(n.inputs["Normal"], normal)
        n.inputs["Specular IOR Level"].default_value = spec
        self.link(n.outputs[0], self.out.inputs[0])
        return n


F0 = {"copper": (.955, .638, .538), "brass": (.910, .720, .400), "bronze": (.820, .590, .350), "bell": (.850, .660, .400), "silver": (.930, .890, .820), "gold": (1.0, .740, .320), "steel": (.560, .565, .570)}
tint = lambda c, k: tuple(q * k for q in c)
FLAME = tuple(ARG.get("flameColour", (1, .80, .56)))


def metal(kind, base, tarnish, dark, rough=(.18, .40, .55), pattern=("beat", 2.4, .5), frame="wall", age=(.45, 1.0), cave=(.28, .52), gild=False, worn=.72, rub=1.0, deep=.0):
    n = Nodes(kind)
    E = n.attr("E")
    r = n.new("ShaderNodeObjectInfo").outputs["Random"]
    uv = n.vec("ADD", n.attr("T", True), n.join(n.mul(r, 17.31), n.mul(r, 9.77)))
    big = n.split(n.tex(HERE / "skins/stain.png", n.place(uv, 5.9, .3, (.13, .41))))
    mid = n.split(n.tex(HERE / "skins/stain.png", n.place(uv, 1.27, 1.1, (.53, .07))))
    fine = n.split(n.tex(HERE / "skins/stain.png", n.place(uv, .33, .6, (.21, .77))))
    kind_ = n.math("FLOOR", n.mul(n.add(E, .5), .5))
    w = n.math("MINIMUM", n.math("MAXIMUM", n.sub(E, n.mul(kind_, 2.0)), 0.0), 1.0)
    rx, ry, _ = n.slope("rub", uv, .5, .10 * rub, .7)
    sx, sy, sh = n.slope(pattern[0], uv, pattern[1], pattern[2])
    keep = n.ramp(w, .80, .60)
    sx, sy = n.add(n.mul(sx, keep), rx), n.add(n.mul(sy, keep), ry)
    grime = n.add(n.mul(n.sub(mid[1], .5), .30), n.add(n.mul(n.sub(big[0], .5), .20), n.mul(n.sub(fine[1], .5), .16)))
    pit = n.math("SUBTRACT", 1.0, n.ramp(n.add(w, grime), cave[0], cave[1]))
    if deep:
        pit = n.math("MAXIMUM", pit, n.mul(n.ramp(n.add(mid[0], n.mul(n.sub(big[1], .5), .6)), .35, .95), deep))
    old = n.ramp(n.add(n.add(n.mul(big[1], .55), n.mul(mid[0], .45)), n.mul(n.sub(sh, .5), .35)), age[0], age[1])
    old = n.mul(old, n.sub(1.0, n.mul(n.ramp(w, .56, worn), .85)))
    c = n.mix(old, base, tarnish)
    q = n.mix(old, rough[0], rough[1], "FLOAT")
    q = n.add(q, n.mul(n.sub(mid[2], .5), .07))
    c = n.mix(pit, c, dark)
    q = n.mix(pit, q, rough[2], "FLOAT")
    m = n.sub(1.0, n.mul(pit, .86))
    if gild:
        gx, gy, gh = n.slope("beat", uv, 1.1, .38)
        go = n.ramp(n.add(n.add(n.mul(mid[1], .7), n.mul(fine[0], .3)), n.mul(n.sub(gh, .5), .4)), .42, 1.02)
        go = n.mul(go, n.sub(1.0, n.mul(n.ramp(w, .58, .74), .8)))
        rim_ = n.mul(n.sub(1.0, n.ramp(n.add(w, n.mul(grime, .6)), .24, .46)), .92)
        for k, (lit, dull, r0, r1) in enumerate((((.99, .73, .33), (.46, .27, .10), .17, .36), ((.93, .91, .87), (.34, .31, .28), .16, .38), ((.93, .52, .38), (.33, .12, .075), .19, .40), (gild, tint(gild, .42), .24, .44))):
            on = n.math("COMPARE", kind_, float(k + 1), .1)
            cc, qq = n.mix(go, lit, dull), n.mix(go, r0, r1, "FLOAT")
            cc, qq = n.mix(rim_, cc, dark), n.mix(rim_, qq, rough[2], "FLOAT")
            c, q = n.mix(on, c, cc), n.mix(on, q, n.add(qq, n.mul(n.sub(mid[2], .5), .06)), "FLOAT")
            m = n.mix(on, m, n.sub(1.0, n.mul(rim_, .86)), "FLOAT")
            sx, sy = n.mix(on, sx, n.mul(n.add(gx, rx), keep), "FLOAT"), n.mix(on, sy, n.mul(n.add(gy, ry), keep), "FLOAT")
    n.bsdf(c, m, q, n.bump(sx, sy, frame))
    return n.m


GLOW = {"house": (1.0, .50, .20), "market": (1.0, .74, .46), "field": (.50, .68, 1.0), "voice": (1.0, .60, .20), "body": (1.0, .22, .14), "sky": (.16, .32, 1.0), "lamp": (1.0, .46, .13)}


def skin(kind):
    B = F0
    if kind == "post":
        return metal(kind, (.36, .235, .150), (.085, .052, .034), (.014, .010, .008), (.21, .36, .50), ("beat", 1.6, .35), gild=(.36, .235, .15), age=(.30, .90), cave=(.26, .50))
    if kind == "polish":
        return metal(kind, B["brass"], (.42, .26, .11), (.045, .028, .016), (.10, .26, .45), ("beat", 2.4, .06), age=(.55, 1.15), cave=(.0, .2), rub=.8)
    if kind == "gong":
        return metal(kind, (.80, .665, .565), (.38, .285, .225), (.050, .036, .028), (.14, .30, .44), ("beat", 2.4, .62), "over", age=(.40, 1.02), cave=(.18, .44), rub=1.6)
    if kind == "sun":
        return metal(kind, B["gold"], (.46, .27, .11), (.050, .030, .016), (.20, .36, .50), ("beat", 2.4, .22), "under", age=(.50, 1.10), cave=(.26, .50))
    if kind == "vault":
        return metal(kind, (.66, .36, .235), (.17, .075, .045), (.020, .012, .009), (.24, .42, .54), ("beat", 2.4, .45), "under", age=(.26, .86), cave=(.28, .54), gild=(.5, .3, .2))
    if kind == "rack":
        return metal(kind, (.30, .188, .098), (.068, .041, .025), (.013, .009, .007), (.30, .44, .56), ("beat", 2.4, .60), age=(.22, .84), cave=(.26, .52), gild=(.4, .25, .15))
    if kind == "wallplain":
        return metal(kind, (.72, .48, .29), (.20, .105, .06), (.030, .019, .013), (.24, .46, .55), ("beat", 2.4, .70), age=(.25, .85), cave=(-.2, -.1), deep=.35)
    looks = {"brass": (B["brass"], (.36, .21, .09), ("beat", 1.6, .45)), "pale": (B["silver"], (.40, .33, .25), ("beat", 1.6, .35)), "steel": (B["steel"], (.16, .165, .185), ("forge", 2.4, .55)), "gold": (B["gold"], (.44, .26, .10), ("beat", 1.6, .40)), "copper": (B["copper"], (.33, .13, .08), ("beat", 1.6, .55)), "night": ((.60, .60, .63), (.055, .060, .080), ("beat", 1.6, .35)), "flamed": ((.66, .54, .40), (.074, .055, .042), ("beat", 1.6, .40)), "coppered": ((.42, .280, .172), (.150, .094, .058), ("beat", 1.0, .16)), "iron": (B["steel"], (.13, .13, .145), ("forge", 2.4, .60))}
    if kind in looks:
        a, b, p = looks[kind]
        return metal(kind, a, b, (.026, .018, .014) if kind not in ("steel", "iron", "night") else (.016, .018, .024), (.18, .38, .50) if kind != "coppered" else (.40, .50, .60), p, age={"night": (.10, .55), "flamed": (-.35, .15), "coppered": (.1, 1.3)}.get(kind, (.42, 1.0)), cave=(.22, .48) if kind != "coppered" else (-.10, .16), gild=(.20, .135, .095) if kind != "flamed" else (.105, .074, .052), worn=.86 if kind == "flamed" else .72)
    n = Nodes(kind)
    if kind == "floor":
        g = n.new("ShaderNodeNewGeometry")
        p = n.xyz(g.outputs["Position"])
        uv = n.join(p[0], p[1])
        mid = n.split(n.tex(HERE / "skins/stain.png", n.place(uv, 1.7, .4)))
        fine = n.split(n.tex(HERE / "skins/stain.png", n.place(uv, .31, 1.4)))
        rx, ry, _ = n.slope("rub", uv, .5, .09, .2)
        sx, sy, _ = n.slope("beat", uv, 5.2, .030)
        r, a = n.vec("LENGTH", uv), n.math("ARCTAN2", p[0], p[1])
        near = lambda v, st: n.math("ABSOLUTE", n.sub(n.math("FRACT", n.add(n.math("DIVIDE", v, st), .5)), .5))
        ray = lambda k, off=0.0: n.mul(n.mul(near(n.add(a, off), 2 * math.pi / k), 2 * math.pi / k), r)
        ring = lambda R: n.math("ABSOLUTE", n.sub(r, R))
        lo = lambda *q: q[0] if len(q) == 1 else n.math("MINIMUM", q[0], lo(*q[1:]))
        inlay = n.math("LESS_THAN", lo(n.sub(ring(13.35), .014), n.sub(ring(13.45), .005), n.sub(ring(16.6), .006), n.sub(ring(19.0), .014), n.sub(ring(19.1), .005), n.sub(ray(44), .0045)), 0)
        joint = n.math("LESS_THAN", lo(ray(88, math.pi / 88), ring(14.9), ring(17.8), ring(12.2)), .0014)
        c = n.mix(n.mul(mid[1], fine[0]), (.013, .010, .009), (.034, .026, .021))
        q = n.add(.085, n.mul(mid[0], .10))
        c, q = n.mix(joint, c, (.002, .002, .002)), n.mix(joint, q, .8, "FLOAT")
        n.bsdf(n.mix(inlay, c, (.86, .62, .30)), inlay, n.mix(inlay, q, .20, "FLOAT"), n.bump(n.add(rx, sx), n.add(ry, sy), "flat"), spec=.62)
    elif kind == "plate":
        uv = n.attr("T", True)
        wide = n.split(n.tex(HERE / "skins/stain.png", n.place(uv, .83, .2)))
        fine = n.split(n.tex(HERE / "skins/stain.png", n.place(uv, .23, .9)))
        bx, by, bh = n.slope("beat", uv, 2.4, .30)
        rx, ry, _ = n.slope("rub", uv, .5, .16)
        old = n.ramp(n.add(n.add(n.mul(wide[1], .7), n.mul(fine[0], .3)), n.mul(n.sub(bh, .5), .4)), .30, .95)
        n.bsdf(n.mix(old, (.60, .475, .385), (.15, .105, .080)), 1.0, n.add(.16, n.mul(old, .20)), n.bump(n.add(bx, rx), n.add(by, ry), "flat"))
    elif kind == "sand":
        uv = n.attr("T", True)
        def grain(scale, seed):
            v = n.new("ShaderNodeTexNoise")
            v.inputs["Scale"].default_value, v.inputs["Detail"].default_value = scale, 2
            n.put(v.inputs["Vector"], n.vec("ADD", uv, (seed, seed * .7, 0)))
            return n.split(v.outputs["Color"])
        g1, g2 = grain(620, 1.3), grain(130, 4.1)
        sx = n.add(n.mul(n.sub(g1[0], .5), 1.3), n.mul(n.sub(g2[0], .5), .7))
        sy = n.add(n.mul(n.sub(g1[1], .5), 1.3), n.mul(n.sub(g2[1], .5), .7))
        s = n.mix(n.ramp(g1[2], .32, .68), (.36, .235, .118), (.78, .575, .335))
        s = n.mix(n.mul(n.ramp(g2[2], .52, .78), .45), s, (.27, .165, .078))
        n.bsdf(s, 0.0, .95, n.bump(sx, sy, "flat"), spec=.35)
    elif kind == "flame":
        t = n.attr("E")
        r = n.new("ShaderNodeValToRGB")
        n.link(t, r.inputs[0])
        e = r.color_ramp.elements
        for p, c in ((0, (.004, .008, .045)), (.10, (.035, .022, .050)), (.22, (.30, .105, .022)), (.40, (.95, .50, .13)), (.62, (1, .60, .19)), (.84, (.80, .34, .07)), (1, (.40, .11, .015))):
            q = e.new(p) if p not in (0, 1) else e[0 if p == 0 else -1]
            q.color = (*c, 1)
        lp = n.new("ShaderNodeLightPath")
        see = n.math("MAXIMUM", lp.outputs["Is Camera Ray"], lp.outputs["Is Singular Ray"])
        em = n.new("ShaderNodeEmission")
        n.put(em.inputs[0], n.mix(see, FLAME, r.outputs[0]))
        k = n.split(n.new("ShaderNodeObjectInfo").outputs["Color"])[0]
        n.put(em.inputs[1], n.mix(see, n.mul(k, ARG.get("flame", 1500.0)), ARG.get("flameSeen", 5.0), "FLOAT"))
        side = n.new("ShaderNodeLayerWeight")
        side.inputs["Blend"].default_value = .5
        thin = n.mul(see, n.math("MAXIMUM", n.ramp(side.outputs["Facing"], .45, .95), n.mul(n.ramp(t, .16, .02), .75)))
        clear, two = n.new("ShaderNodeBsdfTransparent"), n.new("ShaderNodeMixShader")
        n.put(two.inputs[0], thin)
        n.link(em.outputs[0], two.inputs[1]); n.link(clear.outputs[0], two.inputs[2])
        n.link(two.outputs[0], n.out.inputs[0])
    elif kind.startswith("glow-"):
        id_ = kind[5:]
        lev = PLAN["order"]
        y0 = PLAN["floors"][id_]
        y1 = PLAN["floors"][lev[lev.index(id_) + 1]]
        g = n.new("ShaderNodeNewGeometry")
        z = n.xyz(g.outputs["Position"])[2]
        a = n.math("EXPONENT", n.mul(n.sub(z, y0), -1 / 1.5))
        b = n.mul(n.math("EXPONENT", n.mul(n.sub(y1, z), -1 / .9)), .45)
        uv = n.attr("T", True)
        mid = n.split(n.tex(HERE / "skins/stain.png", n.place(uv, 3.1, .4)))
        em = n.new("ShaderNodeEmission")
        n.put(em.inputs[0], n.mix(n.math("MINIMUM", a, 1.0), tuple(v ** 1.35 for v in GLOW[id_]), GLOW[id_]))
        n.put(em.inputs[1], n.mul(n.mul(n.add(n.add(a, b), .16), n.add(.72, n.mul(mid[0], .5))), ARG.get("glow", 3.2) * ARG.get("glows", {}).get(id_, 1.0)))
        n.link(em.outputs[0], n.out.inputs[0])
    elif kind == "fire":
        uv = n.attr("T", True)
        v = n.new("ShaderNodeTexVoronoi")
        v.feature = "DISTANCE_TO_EDGE"
        n.put(v.inputs["Vector"], n.place(uv, 1.1))
        c = n.ramp(v.outputs["Distance"], .10, .0)
        em = n.new("ShaderNodeEmission")
        n.put(em.inputs[0], n.mix(c, (1, .16, .03), (1, .50, .14)))
        n.put(em.inputs[1], n.mul(n.add(.15, c), ARG.get("fire", 14.0)))
        n.link(em.outputs[0], n.out.inputs[0])
    else:
        n.bsdf((.5, .4, .3), 0, .5)
    return n.m


MATS = {}


def mat(kind):
    if kind not in MATS:
        MATS[kind] = skin(kind)
    return MATS[kind]


def mesh(name, z, kind):
    P, F = up(z["P"]).astype(np.float32), z["F"]
    k = F.shape[1]
    m = bpy.data.meshes.new(name)
    m.vertices.add(len(P)); m.loops.add(F.size); m.polygons.add(len(F))
    m.vertices.foreach_set("co", P.ravel())
    m.loops.foreach_set("vertex_index", F.astype(np.int32).ravel())
    m.polygons.foreach_set("loop_start", np.arange(0, F.size, k, dtype=np.int32))
    a = m.attributes.new("T", "FLOAT2", "POINT")
    a.data.foreach_set("vector", z["T"].astype(np.float32).ravel())
    a = m.attributes.new("E", "FLOAT", "POINT")
    a.data.foreach_set("value", z["E"].astype(np.float32))
    m.update()
    m.polygons.foreach_set("use_smooth", np.ones(len(F), bool))
    if "N" in z.files:
        m.normals_split_custom_set_from_vertices(up(z["N"]).astype(np.float32))
    m.materials.append(mat(kind))
    return m


def stand(name, m, at):
    for i, (x, y, z, a, k) in enumerate(at):
        o = bpy.data.objects.new(f"{name}.{i}", m)
        o.matrix_world = Matrix.Translation((x, -z, y)) @ Matrix.Rotation(-a, 4, "Z") @ Matrix.Diagonal((k, abs(k), abs(k), 1))
        S.collection.objects.link(o)


def wanted(k):
    return any(fnmatch.fnmatch(k, p) for p in ARG["parts"]) and not any(fnmatch.fnmatch(k, p) for p in ARG.get("without", []))


lo, hi = ARG.get("between", (-99, 99))
for f in sorted((HERE / "parts").glob("*.npz")):
    k = f.stem
    if not wanted(k) or k in ("cup",) or k.startswith("flame"):
        continue
    at = np.load(HERE / "parts" / f"{k}.at.npy").reshape(-1, 5)
    at = at[(at[:, 1] > lo - 2.2) & (at[:, 1] < hi)]
    if not len(at):
        continue
    z = np.load(f)
    stand(k, mesh(k, z, str(z["skin"])), at)
    z.close()
fl = []
for f in sorted((HERE / "parts").glob("*.flames.npy")):
    k = f.name.split(".")[0]
    if wanted(k + ".flames"):
        a = np.load(f).reshape(-1, 4)
        pw = next((v for q, v in ARG.get("power", {}).items() if fnmatch.fnmatch(k, q)), 1.0)
        fl.append(np.c_[a, np.full(len(a), pw)])
fl = np.concatenate(fl) if fl else np.zeros((0, 5))
fl = fl[(fl[:, 1] > lo) & (fl[:, 1] < hi)]
if len(fl):
    c = mesh("cup", np.load(HERE / "parts/cup.npz"), "polish")
    f4 = [mesh(f"flame{i}", np.load(HERE / f"parts/flame{i}.npz"), "flame") for i in range(4)]
    rng = np.random.default_rng(5)
    for i, (x, y, z, k, pw) in enumerate(fl):
        o = bpy.data.objects.new(f"cup.{i}", c)
        o.matrix_world = Matrix.Translation((x, -z, y)) @ Matrix.Rotation(rng.random() * 6.28, 4, "Z") @ Matrix.Diagonal((k, k, k, 1))
        S.collection.objects.link(o)
        h = k * rng.uniform(.82, 1.22)
        o = bpy.data.objects.new(f"flame.{i}", f4[rng.integers(4)])
        o.matrix_world = Matrix.Translation((x, -z, y + .014 * k)) @ Matrix.Rotation(rng.random() * 6.28, 4, "Z") @ Matrix.Diagonal((k * ARG.get("fat", 1.0), k * ARG.get("fat", 1.0), h, 1))
        o.color = (pw, pw, pw, 1)
        S.collection.objects.link(o)
print("flames", len(fl), "objects", len(S.collection.objects), "built in", round(time.time() - T0, 1), "s", flush=True)

def peak():
    import ctypes
    from ctypes import wintypes
    class C(ctypes.Structure):
        _fields_ = [("cb", wintypes.DWORD), ("faults", wintypes.DWORD)] + [(k, ctypes.c_size_t) for k in ("peakset", "set", "a", "b", "c", "d", "page", "peakpage", "private")]
    c = C(); c.cb = ctypes.sizeof(C)
    k = ctypes.windll.kernel32
    k.GetCurrentProcess.restype = wintypes.HANDLE
    ctypes.windll.psapi.GetProcessMemoryInfo.argtypes = [wintypes.HANDLE, ctypes.POINTER(C), wintypes.DWORD]
    ctypes.windll.psapi.GetProcessMemoryInfo(k.GetCurrentProcess(), ctypes.byref(c), c.cb)
    return round(c.peakset / 2 ** 30, 2), round(c.peakpage / 2 ** 30, 2)


def piece(q):
    d = HERE / "works" / q["id"]
    for i, m in enumerate(json.loads((d / "info.json").read_text(encoding="utf-8"))):
        P, N = (np.fromfile(d / f"{i}.{k}", np.float32).reshape(-1, 3) for k in "PN")
        T, I = np.fromfile(d / f"{i}.T", np.float32).reshape(-1, 2), np.fromfile(d / f"{i}.I", np.uint32).reshape(-1, 3)
        T = np.stack([T[:, 0], 1 - T[:, 1]], 1)
        w = bpy.data.meshes.new(f"{q['id']}-{i}")
        w.vertices.add(len(P)); w.loops.add(I.size); w.polygons.add(len(I))
        w.vertices.foreach_set("co", up(P).astype(np.float32).ravel())
        w.loops.foreach_set("vertex_index", I.astype(np.int32).ravel())
        w.polygons.foreach_set("loop_start", np.arange(0, I.size, 3, dtype=np.int32))
        w.uv_layers.new(name="UVMap").data.foreach_set("uv", T[I.ravel()].astype(np.float32).ravel())
        w.update()
        w.polygons.foreach_set("use_smooth", np.ones(len(I), bool))
        w.normals_split_custom_set_from_vertices(up(N).astype(np.float32))
        n = Nodes(q["id"])
        uv = n.new("ShaderNodeTexCoord").outputs["UV"]
        c = n.tex(d / m["colour"], uv, False) if m["colour"] else tuple((m["base"] or [.5, .4, .3, 1])[:3])
        rough, met, nor = m["rough"] if m["rough"] is not None else .4, m["metal"] if m["metal"] is not None else 1.0, None
        if m["skin"]:
            k = n.split(n.tex(d / m["skin"], uv))
            rough, met = k[1], k[2]
        if m["relief"]:
            k = n.split(n.tex(d / m["relief"], uv))
            nm = n.new("ShaderNodeNormalMap")
            f = n.new("ShaderNodeCombineColor")
            n.put(f.inputs[0], k[0]); n.put(f.inputs[1], n.sub(1.0, k[1])); n.put(f.inputs[2], k[2])
            n.link(f.outputs[0], nm.inputs["Color"])
            nor = nm.outputs[0]
        n.bsdf(c, met, rough, nor)
        w.materials.append(n.m)
        o = bpy.data.objects.new(f"{q['id']}-{i}", w)
        x, y, z = q["at"]
        o.matrix_world = Matrix.Translation((x, -z, y)) @ Matrix.Rotation(math.radians(q.get("turn", 0)), 4, "Z") @ Matrix.Diagonal((q.get("scale", 1),) * 3 + (1,))
        S.collection.objects.link(o)


for q in ARG.get("works", []):
    piece(q)
for q in ARG.get("areas", []):
    L = bpy.data.lights.new("area", "AREA")
    L.shape, L.size, L.energy, L.color = "DISK", 2 * q["r"], q["radiance"] * math.pi * math.pi * q["r"] ** 2, q["colour"]
    L.spread = math.radians(q.get("spread", 180))
    o = bpy.data.objects.new("area", L)
    o.location = (q["at"][0], -q["at"][2], q["at"][1])
    if q.get("up"):
        o.rotation_euler = (math.pi, 0, 0)
    o.visible_camera = False
    S.collection.objects.link(o)
    if q.get("seen"):
        m = bpy.data.materials.new("dusk sky")
        m.use_nodes = True
        k = m.node_tree
        k.nodes.clear()
        e, w = k.nodes.new("ShaderNodeEmission"), k.nodes.new("ShaderNodeOutputMaterial")
        e.inputs["Color"].default_value = (*q.get("sky", q["colour"]), 1)
        e.inputs["Strength"].default_value = q["seen"]
        k.links.new(e.outputs[0], w.inputs["Surface"])
        n = 96
        r = q.get("wide", q["r"] + .3)
        d = bpy.data.meshes.new("dusk sky")
        d.from_pydata([(r * math.sin(i / n * 2 * math.pi), r * math.cos(i / n * 2 * math.pi), 0) for i in range(n)], [], [list(range(n))])
        d.materials.append(m)
        h = bpy.data.objects.new("dusk sky", d)
        h.location = (q["at"][0], -q["at"][2], q["at"][1] + .05)
        for v in ("visible_diffuse", "visible_glossy", "visible_shadow", "visible_transmission", "visible_volume_scatter"):
            setattr(h, v, False)
        S.collection.objects.link(h)
for q in ARG.get("collars", []):
    n = 96
    P = [(q["r"] * math.sin(i / n * 2 * math.pi), q["r"] * math.cos(i / n * 2 * math.pi), y) for y in q["y"] for i in range(n)]
    d = bpy.data.meshes.new("collar")
    d.from_pydata(P, [], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)])
    m = bpy.data.materials.new("collar")
    m.use_nodes = True
    k = m.node_tree.nodes["Principled BSDF"].inputs
    k["Base Color"].default_value, k["Metallic"].default_value, k["Roughness"].default_value = (*q["colour"], 1), 1, q["rough"]
    d.materials.append(m)
    S.collection.objects.link(bpy.data.objects.new("collar", d))
for q in ARG.get("dusk", []):
    for i in range(q["n"]):
        b = (i + .5) / q["n"] * 2 * math.pi
        e = b + math.radians(q.get("turn", 130))
        ARG.setdefault("spots", []).append({"from": [q["r"] * math.sin(b), q["y"], -q["r"] * math.cos(b)], "at": [10.5 * math.sin(e), q["to"], -10.5 * math.cos(e)], "E": q["E"], "wide": q["wide"], "size": q.get("size", .5), "blend": q.get("blend", .6), "colour": q["colour"]})
for q in ARG.get("spots", []):
    at, src = np.array(q["at"], float), np.array(q["from"], float)
    d = at - src
    L = bpy.data.lights.new("spot", "SPOT")
    L.energy, L.shadow_soft_size, L.color = q["E"] * float(d @ d) * 4 * math.pi, q.get("size", .05), q.get("colour", (1, .80, .58))
    L.spot_size, L.spot_blend = 2 * math.atan(q["wide"] / np.linalg.norm(d)), q.get("blend", .6)
    o = bpy.data.objects.new("spot", L)
    o.location = (src[0], -src[2], src[1])
    o.rotation_euler = Vector((d[0], -d[2], d[1])).to_track_quat("-Z", "Y").to_euler()
    S.collection.objects.link(o)
W = bpy.data.worlds.new("w")
S.world = W
W.use_nodes = True
W.node_tree.nodes["Background"].inputs[0].default_value = (*ARG.get("worldColour", (.10, .13, .20)), 1)
W.node_tree.nodes["Background"].inputs[1].default_value = ARG.get("world", .0)

p = bpy.context.preferences.addons["cycles"].preferences
p.compute_device_type = "OPTIX"
p.get_devices()
for d in p.devices:
    d.use = d.type == "OPTIX"
S.render.engine = "CYCLES"
c = S.cycles
c.device = "GPU"
c.use_adaptive_sampling, c.adaptive_threshold = True, ARG.get("noise", .02)
c.use_denoising, c.denoiser = True, "OPENIMAGEDENOISE"
c.denoising_input_passes = "RGB_ALBEDO_NORMAL"
c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transparent_max_bounces = ARG.get("bounces", 8), 3, ARG.get("bounces", 8), 8
c.sample_clamp_indirect, c.blur_glossy = ARG.get("clamp", 8.0), .2
c.caustics_reflective, c.caustics_refractive = True, False
S.render.use_persistent_data = False
S.view_settings.view_transform = "AgX"
S.view_settings.look = ARG.get("lookName", "AgX - High Contrast")


def soften(a, r):
    h, w = a.shape[:2]
    fy, fx = np.fft.fftfreq(h)[:, None], np.fft.rfftfreq(w)[None]
    g = np.exp(-2 * (math.pi * r) ** 2 * (fy ** 2 + fx ** 2))
    return np.stack([np.fft.irfft2(np.fft.rfft2(a[..., i]) * g, (h, w)) for i in range(3)], -1)


def finish(raw, out, q):
    a = np.load(raw).astype(np.float32)
    h, w = a.shape[:2]
    k = w / 2560
    hot = np.minimum(np.maximum(a - q.get("hot", 1.2), 0), q.get("top", 30))
    g = .55 * soften(hot, 3.2 * k) + .30 * soften(hot, 11 * k) + .15 * soften(hot, 42 * k)
    a = a + q.get("bloom", .10) * g
    yy, xx = np.mgrid[0:h, 0:w]
    r2 = ((xx - w / 2) ** 2 + (yy - h / 2) ** 2) / (w * w / 4 + h * h / 4)
    a = a * np.array(q.get("white", ARG.get("white", (1, 1, 1))), np.float32)
    a *= (1 - q.get("vignette", .30) * r2 ** 1.3)[..., None]
    im = bpy.data.images.new("fin", w, h, alpha=False, float_buffer=True)
    im.colorspace_settings.name = "Linear Rec.709"
    im.pixels.foreach_set(np.concatenate([np.maximum(a, 0), np.ones((h, w, 1), np.float32)], -1).astype(np.float32).ravel())
    im.update()
    S.view_settings.exposure = q.get("exposure", ARG.get("exposure", 0))
    s = S.render.image_settings
    s.file_format, s.color_mode, s.color_depth = "PNG", "RGB", "8"
    im.save_render(str(out), scene=S)
    bpy.data.images.remove(im)


def drawn(room, name, q):
    d = WEB / "rooms" / room
    if not (d / q.get("colour", "x")).exists():
        d = WEB / "skins" / name
    n = Nodes(f"{room}-{name}")
    uv = n.new("ShaderNodeUVMap")
    uv.uv_map = "UVMap"
    m = n.new("ShaderNodeMapping")
    n.put(m.inputs[0], uv.outputs[0])
    k = q["metres"] if isinstance(q["metres"], list) else [q["metres"]] * 2
    m.inputs["Scale"].default_value = (1 / k[0], 1 / k[1], 1)
    at = m.outputs[0]
    pic = lambda key, data=True: n.tex(d / q[key], at, data)
    c = pic("colour", False)
    alpha = c.node.outputs[1]
    rough = n.split(pic("rough"))[0]
    met = n.split(pic("metal"))[0] if isinstance(q.get("metal"), str) else q.get("metal", 0)
    v = n.vec("SUBTRACT", n.vec("SCALE", pic("normal"), scale=2.0), (1, 1, 1))
    v = n.vec("NORMALIZE", n.vec("MULTIPLY", v, (q["normalScale"], q["normalScale"], 1)))
    nm = n.new("ShaderNodeNormalMap")
    nm.uv_map = "UVMap"
    n.put(nm.inputs["Color"], n.vec("ADD", n.vec("SCALE", v, scale=.5), (.5, .5, .5)))
    b = n.bsdf(c, met, rough, nm.outputs[0])
    last = b.outputs[0]
    if q.get("glow"):
        e = n.new("ShaderNodeEmission")
        n.put(e.inputs[0], n.vec("MULTIPLY", pic("glow"), tuple(q["glowColour"])))
        a = n.new("ShaderNodeAddShader")
        n.link(last, a.inputs[0]); n.link(e.outputs[0], a.inputs[1])
        last = a.outputs[0]
    if q.get("cut"):
        x, tr = n.new("ShaderNodeMixShader"), n.new("ShaderNodeBsdfTransparent")
        n.put(x.inputs[0], n.math("GREATER_THAN", alpha, q["cut"]))
        n.link(tr.outputs[0], x.inputs[1]); n.link(last, x.inputs[2])
        last = x.outputs[0]
    n.link(last, n.out.inputs[0])
    return n.m


DRAWN, FLAMES = {}, []


def lit(room, y, power):
    f = WEB / "rooms" / room / "flames.npy"
    if not f.exists():
        return
    a = np.load(f)
    g = HERE / f"web-{room}-power.npy"
    pw = np.load(g) if g.exists() else np.full(len(a), .8)
    if not FLAMES:
        FLAMES.extend(mesh(f"webflame{i}", np.load(HERE / f"parts/flame{i}.npz"), "flame") for i in range(4))
    rng = np.random.default_rng(len(a))
    for i, ((x, z, s, h), p) in enumerate(zip(a, pw)):
        k = h / .04
        o = bpy.data.objects.new(f"webflame-{room}.{i}", FLAMES[rng.integers(4)])
        o.matrix_world = Matrix.Translation((x, -s, z + y)) @ Matrix.Rotation(rng.random() * 6.28, 4, "Z") @ Matrix.Diagonal((k, k, k, 1))
        o.color = (p * power,) * 3 + (1,)
        S.collection.objects.link(o)


def webroom(q):
    room, y = q["room"], q.get("y", 0.0)
    if q.get("flames", 1):
        lit(room, y, q.get("flames", 1))
    z = np.load(HERE / f"web-{room}.npz")
    info = json.loads((WEB / "rooms" / room / "room.json").read_text(encoding="utf-8"))
    for name, sk in zip(z["names"], z["skins"]):
        name, sk = str(name), str(sk)
        if any(fnmatch.fnmatch(name, w) for w in q.get("without", [])):
            continue
        P, N, T, L, I = (z[f"{name}/{k}"] for k in "PNTLI")
        w = bpy.data.meshes.new(f"web-{room}-{name}")
        w.vertices.add(len(P)); w.loops.add(I.size); w.polygons.add(len(I))
        w.vertices.foreach_set("co", up(P).astype(np.float32).ravel())
        w.loops.foreach_set("vertex_index", I.astype(np.int32).ravel())
        w.polygons.foreach_set("loop_start", np.arange(0, I.size, 3, dtype=np.int32))
        w.uv_layers.new(name="UVMap").data.foreach_set("uv", T[I.ravel()].astype(np.float32).ravel())
        w.uv_layers.new(name="light").data.foreach_set("uv", L[I.ravel()].astype(np.float32).ravel())
        w.update()
        w.polygons.foreach_set("use_smooth", np.ones(len(I), bool))
        w.normals_split_custom_set_from_vertices(up(N).astype(np.float32))
        key = (room, sk) if info["skins"].get(sk) else ("", sk)
        if key not in DRAWN or any(b["room"] == room for b in ARG.get("bake", [])):
            DRAWN[key] = drawn(room, sk, info["skins"].get(sk) or json.loads((WEB / "skins" / sk / "skin.json").read_text(encoding="utf-8")))
        w.materials.append(DRAWN[key])
        o = bpy.data.objects.new(f"web-{room}-{name}", w)
        o.location = (0, 0, y)
        S.collection.objects.link(o)


def pixels(path):
    im = bpy.data.images.load(str(path), check_existing=False)
    im.colorspace_settings.name = "Non-Color"
    a = np.empty(len(im.pixels), np.float32)
    im.pixels.foreach_get(a)
    w, h = im.size
    bpy.data.images.remove(im)
    return a.reshape(h, w, -1)


def capture(q):
    cam = bpy.data.cameras.new("cap")
    cam.type = "PANO"
    (cam if hasattr(cam, "panorama_type") else cam.cycles).panorama_type = "EQUIRECTANGULAR"
    cam.clip_start, cam.clip_end = .01, 4000
    o = bpy.data.objects.new("cap", cam)
    e = q["at"]
    o.location, o.rotation_euler = (e[0], -e[2], e[1]), (math.pi / 2, 0, 0)
    S.collection.objects.link(o)
    S.camera = o
    S.render.resolution_x, S.render.resolution_y = q.get("wide", 4096), q.get("wide", 4096) // 2
    c.samples, c.adaptive_threshold = q.get("samples", 128), q.get("noise", .03)
    im = S.render.image_settings
    im.file_format, im.color_mode, im.color_depth, im.exr_codec = "OPEN_EXR", "RGB", "32", "ZIP"
    t = time.time()
    f = HERE / "renders" / "cap-t.exr"
    S.render.filepath = str(f)
    bpy.ops.render.render(write_still=True)
    a = np.maximum(pixels(f)[..., :3], 0)
    f.unlink()
    out = WEB / "rooms" / q["room"] / q["file"]
    np.save(out, np.minimum(a, 60000).astype(np.float16))
    np.save(HERE / "renders" / f"cap-{q['room']}.npy", a[::2, ::2].astype(np.float16))
    finish(HERE / "renders" / f"cap-{q['room']}.npy", HERE / "renders" / f"cap-{q['room']}.png", {})
    print("CAP", q["room"], q["file"], a.shape, round(time.time() - t, 1), "s", "mean", a.mean((0, 1)).round(3), "max", round(float(a.max()), 1), flush=True)


def bake(q):
    n, room = q.get("size", 2048), q["room"]
    im = bpy.data.images.new("light", n, n, alpha=False, float_buffer=True)
    objs = [o for o in S.collection.objects if o.name.startswith(f"web-{room}-")]
    undo = []
    for o in objs:
        tr = o.data.materials[0].node_tree
        a = next(x for x in tr.nodes if x.type == "OUTPUT_MATERIAL")
        old = a.inputs[0].links[0].from_socket
        mix, way, white = tr.nodes.new("ShaderNodeMixShader"), tr.nodes.new("ShaderNodeLightPath"), tr.nodes.new("ShaderNodeBsdfDiffuse")
        white.inputs[0].default_value = (1, 1, 1, 1)
        tr.links.new(way.outputs["Is Camera Ray"], mix.inputs[0])
        tr.links.new(old, mix.inputs[1])
        tr.links.new(white.outputs[0], mix.inputs[2])
        tr.links.new(mix.outputs[0], a.inputs[0])
        k = tr.nodes.new("ShaderNodeTexImage")
        k.image = im
        tr.nodes.active = k
        undo.append((tr, old, a))
        o.data.uv_layers.active = o.data.uv_layers["light"]
    c.samples, c.use_adaptive_sampling = q.get("samples", 128), False
    c.use_denoising = False
    t = time.time()
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=3, margin_type="EXTEND", use_clear=True)
    a = np.empty(len(im.pixels), np.float32)
    im.pixels.foreach_get(a)
    a = a.reshape(n, n, -1)[..., :3]
    print("BAKE", room, a.shape, round(time.time() - t, 1), "s", "percentiles", np.percentile(a[a.sum(2) > 0], [5, 50, 95, 99.9]).round(3), flush=True)
    for (tr, old, k), o in zip(undo, objs):
        tr.links.new(old, k.inputs[0])
        o.data.uv_layers.active = o.data.uv_layers["UVMap"]
    c.use_adaptive_sampling, c.use_denoising = True, True
    bpy.data.images.remove(im)
    calm(np.minimum(a, q.get("limit", 60.0)), room)


def calm(a, room):
    h, w = a.shape[:2]
    im = bpy.data.images.new("raw", w, h, alpha=False, float_buffer=True)
    im.colorspace_settings.name = "Non-Color"
    im.pixels.foreach_set(np.concatenate([a, np.ones((h, w, 1), np.float32)], 2).astype(np.float32).ravel())
    im.update()
    tree = bpy.data.node_groups.new("calm", "CompositorNodeTree")
    S.compositing_node_group = tree
    tree.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    i, d, o = tree.nodes.new("CompositorNodeImage"), tree.nodes.new("CompositorNodeDenoise"), tree.nodes.new("NodeGroupOutput")
    i.image = im
    tree.links.new(i.outputs[0], d.inputs["Image"])
    tree.links.new(d.outputs[0], o.inputs[0])
    kept = [(x, x.hide_render) for x in S.collection.objects]
    for x, _ in kept:
        x.hide_render = True
    S.render.use_compositing = True
    S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = w, h, 100
    S.render.engine = "BLENDER_WORKBENCH"
    view = S.view_settings.view_transform, S.view_settings.look
    S.view_settings.look = "None"
    S.view_settings.view_transform = "Raw"
    cam = bpy.data.objects.new("calm", bpy.data.cameras.new("calm"))
    S.collection.objects.link(cam)
    S.camera = cam
    s = S.render.image_settings
    s.file_format, s.color_mode, s.color_depth, s.exr_codec = "OPEN_EXR", "RGB", "32", "ZIP"
    f = HERE / "renders" / f"{room}-calm.exr"
    S.render.filepath = str(f)
    bpy.ops.render.render(write_still=True)
    b = np.maximum(pixels(f)[..., :3], 0)
    f.unlink()
    np.save(WEB / "rooms" / room / "light.npy", np.minimum(b, 60000).astype(np.float16))
    np.save(HERE / "renders" / f"light-{room}.npy", b[::2, ::2].astype(np.float16))
    for x, v in kept:
        x.hide_render = v
    S.render.use_compositing = False
    S.compositing_node_group = None
    S.render.engine = "CYCLES"
    S.view_settings.view_transform = view[0]
    S.view_settings.look = view[1]


for q in ARG.get("web", []):
    webroom(q)
for q in ARG.get("bake", []):
    bake(q)
    print("PEAK", peak(), "GB", flush=True)
if ARG.get("beams"):
    rows = []
    for o in S.collection.objects:
        if o.type != "LIGHT":
            continue
        L, m = o.data, o.matrix_world if o.matrix_world != Matrix() else o.matrix_basis
        at, to = m.translation, m @ Vector((0, 0, -1))
        r = {"at": [at.x, at.z, -at.y], "to": [to.x, to.z, -to.y], "power": [L.energy * v for v in L.color]}
        r |= {"size": [L.size, L.size], "spread": math.degrees(L.spread)} if L.type == "AREA" else {"cone": math.degrees(L.spot_size), "blend": L.spot_blend}
        rows.append({k: [round(x, 3) for x in v] if isinstance(v, list) else round(v, 2) for k, v in r.items()})
    for q in ARG["beams"]:
        f = WEB / "rooms" / q["room"] / "room.json"
        info = json.loads(f.read_text(encoding="utf-8"))
        info["beams"] = [{**r, "at": [r["at"][0], round(r["at"][1] - q.get("y", 0), 3), r["at"][2]], "to": [r["to"][0], round(r["to"][1] - q.get("y", 0), 3), r["to"][2]]} for r in rows]
        f.write_text(json.dumps(info, indent=1), encoding="utf-8")
        print("BEAMS", q["room"], len(rows), flush=True)
for q in ARG.get("captures", []):
    capture(q)
for q in ARG.get("shots", []):
    cam = bpy.data.cameras.new(q["name"])
    o = bpy.data.objects.new(q["name"], cam)
    e, g = np.array(q["eye"], float), np.array(q["at"], float)
    o.location = (e[0], -e[2], e[1])
    d = g - e
    o.rotation_euler = Vector((d[0], -d[2], d[1])).to_track_quat("-Z", "Y").to_euler()
    S.collection.objects.link(o)
    cam.sensor_fit = "HORIZONTAL"
    cam.angle_x = math.radians(q.get("fov", 75))
    cam.shift_y = q.get("shift", 0)
    cam.clip_start = .02
    S.camera = o
    S.render.resolution_x, S.render.resolution_y = q.get("size", [640, 360])
    c.samples = q.get("samples", 96)
    im = S.render.image_settings
    im.file_format, im.color_mode, im.color_depth, im.exr_codec = "OPEN_EXR", "RGB", "16", "ZIP"
    raw = HERE / "renders" / f"{q['name']}.exr"
    S.render.filepath = str(raw)
    t = time.time()
    bpy.ops.render.render(write_still=True)
    k = bpy.data.images.load(str(raw), check_existing=False)
    k.colorspace_settings.name = "Linear Rec.709"
    a = np.empty(len(k.pixels), np.float32)
    k.pixels.foreach_get(a)
    a = a.reshape(k.size[1], k.size[0], -1)[..., :3]
    bpy.data.images.remove(k)
    np.save(raw.with_suffix(".npy"), a.astype(np.float16))
    raw.unlink()
    finish(raw.with_suffix(".npy"), HERE / "renders" / f"{q['name']}.png", q)
    print("SHOT", q["name"], round(time.time() - t, 1), "s", "levels", np.percentile(a, [5, 50, 95, 99.5]).round(3), flush=True)
    print("PEAK", peak(), "GB", flush=True)
for q in ARG.get("grade", []):
    finish(HERE / "renders" / f"{q['from']}.npy", HERE / "renders" / f"{q['name']}.png", q)
    print("GRADE", q["name"], flush=True)
