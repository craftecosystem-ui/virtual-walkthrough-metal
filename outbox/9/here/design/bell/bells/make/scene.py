import json
import math
import sys
import time
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

BELLS = Path(__file__).resolve().parents[1]
HALL = BELLS.parents[1] / "hall"
ARG = json.loads(Path(sys.argv[sys.argv.index("--") + 1]).read_text(encoding="utf-8"))
ME = ARG["bell"]
SKIN = BELLS / "skins" / ME
SMALL = SKIN / "small"
pick = lambda n: SMALL / n if (SMALL / n).exists() and not ARG.get("fine") else SKIN / n
S = bpy.context.scene
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
up = lambda P: np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1)
IMAGES, MATS = {}, {}
INFO = json.loads((BELLS / "shapes" / ME / "info.json").read_text(encoding="utf-8"))
SUN = ARG.get("sun", [285, 7])
F0 = {"copper": (.955, .638, .538), "brass": (.910, .760, .425), "bronze": (.850, .640, .410), "bell": (.840, .690, .470), "silver": (.965, .950, .915), "gold": (1.0, .766, .336), "iron": (.500, .495, .490)}


def picture(path, data=True, packed=False):
    key = (str(path), data)
    if key not in IMAGES:
        im = bpy.data.images.load(str(path), check_existing=False)
        im.colorspace_settings.name = "Non-Color" if data else "sRGB"
        if packed:
            im.alpha_mode = "CHANNEL_PACKED"
        IMAGES[key] = im
    return IMAGES[key]


class Nodes:
    def __init__(self, name):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.t = self.m.node_tree
        self.t.nodes.clear()
        self.out = self.t.nodes.new("ShaderNodeOutputMaterial")

    def link(self, a, b):
        self.t.links.new(a, b)

    def put(self, sock, v):
        if v is None:
            return
        if isinstance(v, bpy.types.NodeSocket):
            self.link(v, sock)
        elif hasattr(sock.default_value, "__len__"):
            n = len(sock.default_value)
            v = list(v) if hasattr(v, "__len__") else [v] * 3
            sock.default_value = (v + [1])[:n]
        else:
            sock.default_value = v

    def math(self, op, a, b=None, c=None, clamp=False):
        n = self.t.nodes.new("ShaderNodeMath")
        n.operation, n.use_clamp = op, clamp
        for s, v in zip(n.inputs, (a, b, c)):
            self.put(s, v)
        return n.outputs[0]

    add = lambda self, a, b: self.math("ADD", a, b)
    sub = lambda self, a, b: self.math("SUBTRACT", a, b)
    mul = lambda self, a, b: self.math("MULTIPLY", a, b)

    def vec(self, op, a, b=None, scale=None):
        n = self.t.nodes.new("ShaderNodeVectorMath")
        n.operation = op
        self.put(n.inputs[0], a)
        if b is not None:
            self.put(n.inputs[1], b)
        if scale is not None:
            self.put(n.inputs["Scale"], scale)
        return n.outputs["Value"] if op in ("LENGTH", "DOT_PRODUCT") else n.outputs[0]

    def mix(self, f, a, b, kind="RGBA"):
        n = self.t.nodes.new("ShaderNodeMix")
        n.data_type = kind
        n.clamp_factor = True
        i = {"RGBA": (6, 7, 2), "FLOAT": (2, 3, 0), "VECTOR": (4, 5, 1)}[kind]
        self.put(n.inputs[0], f)
        self.put(n.inputs[i[0]], a)
        self.put(n.inputs[i[1]], b)
        return n.outputs[i[2]]

    lerp = lambda self, f, a, b: self.mix(f, a, b, "FLOAT")

    def ramp(self, v, a, b, lo=0.0, hi=1.0):
        n = self.t.nodes.new("ShaderNodeMapRange")
        n.interpolation_type = "SMOOTHSTEP"
        for s, q in zip(n.inputs, (v, a, b, lo, hi)):
            self.put(s, q)
        return n.outputs[0]

    def uv(self):
        return self.t.nodes.new("ShaderNodeTexCoord").outputs["UV"]

    def tex(self, path, v, data=True, ext="REPEAT", interp="Linear", packed=False):
        n = self.t.nodes.new("ShaderNodeTexImage")
        n.image = picture(path, data, packed)
        n.extension, n.interpolation = ext, interp
        self.put(n.inputs[0], v)
        return n

    def split(self, c):
        n = self.t.nodes.new("ShaderNodeSeparateColor")
        self.put(n.inputs[0], c)
        return n.outputs

    def place(self, v, size, turn=0.0, move=(0, 0)):
        n = self.t.nodes.new("ShaderNodeMapping")
        self.put(n.inputs[0], v)
        s = size if hasattr(size, "__len__") else (size, size)
        n.inputs["Scale"].default_value = (1 / s[0], 1 / s[1], 1)
        n.inputs["Rotation"].default_value = (0, 0, turn)
        n.inputs["Location"].default_value = (*move, 0)
        return n.outputs[0]

    def bend(self, sx, sy):
        n = self.t.nodes.new("ShaderNodeCombineXYZ")
        self.put(n.inputs[0], self.mul(sx, -1))
        self.put(n.inputs[1], self.mul(sy, -1))
        n.inputs[2].default_value = 1
        v = self.vec("NORMALIZE", n.outputs[0])
        v = self.vec("MULTIPLY_ADD", v, (.5, .5, .5))
        v.node.inputs[2].default_value = (.5, .5, .5)
        q = self.t.nodes.new("ShaderNodeNormalMap")
        q.uv_map = "UVMap"
        self.put(q.inputs["Color"], v)
        return q.outputs[0]

    def slope(self, name, uv, tile, amp=1.0, K=0.5, turn=0.0, move=(0, 0)):
        c = self.split(self.tex(BELLS / f"skins/common/{name}.png", self.place(uv, tile, turn, move), interp="Cubic").outputs[0])
        f = lambda s: self.mul(self.sub(s, .5), 2 * K * amp) if not isinstance(amp, bpy.types.NodeSocket) else self.mul(self.mul(self.sub(s, .5), 2 * K), amp)
        a, b = f(c[0]), f(c[1])
        if turn:
            ct, st = math.cos(turn), math.sin(turn)
            a, b = self.add(self.mul(a, ct), self.mul(b, st)), self.sub(self.mul(b, ct), self.mul(a, st))
        return a, b, c[2]

    def bump(self, h, deep, normal=None):
        n = self.t.nodes.new("ShaderNodeBump")
        n.inputs["Strength"].default_value = 1
        n.inputs["Distance"].default_value = deep
        self.put(n.inputs["Height"], h)
        self.put(n.inputs["Normal"], normal)
        return n.outputs[0]

    def stain(self, uv, size, turn=0.0, move=(0, 0)):
        return self.split(self.tex(BELLS / "skins/common/stain.png", self.place(uv, size, turn, move)).outputs[0])

    def bsdf(self, base, metal, rough, normal=None, ior=1.45, spec=0.5, alpha=None, emit=None, power=0):
        n = self.t.nodes.new("ShaderNodeBsdfPrincipled")
        self.put(n.inputs["Base Color"], base)
        self.put(n.inputs["Metallic"], metal)
        self.put(n.inputs["Roughness"], rough)
        self.put(n.inputs["Normal"], normal)
        n.inputs["IOR"].default_value = ior
        n.inputs["Specular IOR Level"].default_value = spec
        if alpha is not None:
            self.put(n.inputs["Alpha"], alpha)
        if emit is not None:
            self.put(n.inputs["Emission Color"], emit)
            self.put(n.inputs["Emission Strength"], power)
        self.link(n.outputs[0], self.out.inputs[0])
        return n

    def glow(self, color, power):
        e = self.t.nodes.new("ShaderNodeEmission")
        self.put(e.inputs[0], color)
        self.put(e.inputs[1], power)
        self.link(e.outputs[0], self.out.inputs[0])
        return self.m


def inlay(n, uv, mask, k=0, polish=.20, ground=.40, deep=.0022, wild=1.0, age=1.0):
    c = n.tex(mask, uv[1], packed=True, ext="CLIP" if uv[2] else "REPEAT")
    r = n.split(c.outputs[0])
    silver, brass, tag, high = r[0], r[1], r[2], c.outputs[1]
    on = n.math("ADD", silver, brass, clamp=True)
    big = n.stain(uv[0], 6.7, .3 + k, (.13 + k * .37, .41))
    mid = n.stain(uv[0], 1.13, 1.1 + k * .7, (.53, .07 + k * .21))
    fine = n.stain(uv[0], .33, .4 + k, (.2, .3))
    turnby = n.mul(tag, 37.7)
    tx, ty = n.mul(n.math("SINE", turnby), .085 * wild), n.mul(n.math("COSINE", n.mul(tag, 61.3)), .085 * wild)
    bx, by, bh = n.slope("beat", uv[0], .92, .34 * wild, turn=.4 + k)
    gx, gy, gh = n.slope("plan", uv[0], 5.1, .09, turn=k * .8)
    rx, ry, _ = n.slope("rub", uv[0], .5, 1.0, .05, .7)
    sx = n.add(n.add(gx, n.mul(on, n.add(tx, bx))), n.mul(on, rx))
    sy = n.add(n.add(gy, n.mul(on, n.add(ty, by))), n.mul(on, ry))
    dull = n.mul(n.ramp(n.add(n.mul(big[1], .55), n.mul(mid[0], .45)), .42, .92), age)
    bright = n.mix(dull, F0["silver"], (.58, .57, .555))
    gold = n.mix(dull, F0["brass"], (.50, .34, .16))
    black = n.mix(mid[1], (.0095, .0092, .0105), (.024, .022, .023))
    color = n.mix(on, black, n.mix(n.math("GREATER_THAN", brass, silver), bright, gold))
    rough = n.lerp(on, n.add(ground, n.mul(n.sub(fine[1], .5), .16)), n.add(n.lerp(dull, polish, polish + .16), n.mul(n.sub(fine[0], .5), .06)))
    return color, on, rough, n.bump(high, deep, n.bend(sx, sy))


def skin(kind):
    n = Nodes(kind)
    uv = n.uv()
    if kind.startswith("wall") and ME == "bidri":
        k = int(kind[4:])
        q = n.place(uv, (9.6, 18.8), 0, (.5, 0))
        c, m, r, b = inlay(n, (uv, q, True), pick(f"wall{k}.png"), k, ARG.get("silverRough", .24), .40)
        n.bsdf(c, m, r, b, spec=ARG.get("blackSpec", .7))
    elif kind == "floor" and ME == "bidri":
        q = n.place(uv, (12.5, 12.5))
        c, m, r, b = inlay(n, (uv, q, False), pick("floor.png"), 3, ARG.get("floorSilver", .15), .085, .0004, .16, .10)
        fine = n.stain(uv, 2.3, .8)
        r = n.add(r, n.mul(n.ramp(fine[0], .45, .95), .07))
        g = n.tex(SKIN / "floorglow.png", q).outputs[0]
        n.bsdf(c, m, r, b, ior=1.6, spec=.8, emit=(1, .74, .44), power=n.mul(g, ARG.get("floorGlow", 7)))
    elif kind == "rosette":
        c, m, r, b = inlay(n, (uv, n.place(uv, (1.36, 1.36)), False), pick("rosette.png"), 5, .16, .10, .0006, .3, .3)
        n.bsdf(c, m, r, b, ior=1.6, spec=.8)
    elif kind == "lantern":
        q = n.place(uv, (7.2, 3.3), 0, (0, .035))
        hole = n.tex(pick("holes.png"), q, ext="REPEAT").outputs[0]
        c, m, r, b = inlay(n, (uv, q, False), pick("lantern.png"), 1, .20, .36, .0015, .4)
        n.bsdf(c, m, r, b, alpha=n.math("LESS_THAN", hole, .5), spec=.7)
    elif kind == "trim":
        q = n.place(uv, (1.2, .16))
        c, m, r, b = inlay(n, (uv, q, False), pick("trim.png"), 2, .20, .36, .0012, .5)
        n.bsdf(c, m, r, b, spec=.7)
    elif kind in ("stand", "standb", "standc", "tail"):
        q = n.place(uv, (.4, .56) if kind != "tail" else (.44, .616))
        c, m, r, b = inlay(n, (uv, q, False), pick({"standb": "vines.png", "standc": "sprays.png"}.get(kind, "diaper.png")), 4, .20, .34, .0009, .5)
        n.bsdf(c, m, r, b, spec=.7)
    elif kind == "polish":
        fine = n.stain(uv, 1.3, .8)
        n.bsdf((.010, .0098, .011), 0, n.add(.07, n.mul(fine[0], .08)), ior=1.6, spec=.8)
    elif kind in ("black", "outer"):
        mid = n.stain(uv, 1.1, .4)
        fine = n.stain(uv, .27, 1.4)
        gx, gy, _ = n.slope("beat", uv, 1.7, .16)
        rx, ry, _ = n.slope("rub", uv, .5, 1.0, .05)
        n.bsdf(n.mix(mid[1], (.010, .0097, .011), (.028, .026, .026)), n.mul(mid[0], .25), n.add(.30, n.mul(fine[0], .16)), n.bend(n.add(gx, rx), n.add(gy, ry)), spec=.75)
    elif kind == "ring":
        mid = n.stain(uv, .9, 1.1)
        rx, ry, _ = n.slope("rub", uv, .5, 1.0, .05)
        m = n.ramp(mid[1], .42, .95)
        n.bsdf(n.mix(m, F0["silver"], (.46, .42, .37)), 1.0, n.lerp(m, .16, .36), n.bend(rx, ry))
    elif kind == "jali":
        hole = n.tex(pick("jali.png"), n.place(uv, (1.6, .8)), ext="REPEAT").outputs[0]
        n.bsdf((.016, .0155, .017), .2, .36, alpha=n.math("GREATER_THAN", hole, .5), spec=.75)
    elif kind == "glow":
        return n.glow(tuple(ARG.get("lanternColour", (1, .72, .42))), ARG.get("lanternGlow", 26.0))
    elif kind == "farglow":
        return n.glow((1, .66, .34), 14.0)
    elif kind == "farflame":
        return n.glow((1, .60, .26), 40.0)
    elif kind == "clouds":
        p = n.t.nodes.new("ShaderNodeNewGeometry").outputs["Position"]
        d = n.vec("LENGTH", p)
        flat = n.vec("NORMALIZE", n.vec("MULTIPLY", p, (1, 1, 0)))
        s = math.radians(SUN[0])
        to = n.add(n.mul(n.vec("DOT_PRODUCT", flat, (math.sin(s), math.cos(s), 0)), .5), .5)
        far_ = n.math("SUBTRACT", 1.0, n.math("EXPONENT", n.math("DIVIDE", d, -ARG.get("haze", 2600))))
        a = n.t.nodes.new("ShaderNodeBsdfDiffuse")
        a.inputs[0].default_value = (*ARG["cloud"], 1)
        e = n.t.nodes.new("ShaderNodeEmission")
        n.put(e.inputs[0], n.mix(n.ramp(d, 1500, 12000), tuple(ARG["cloudHaze"]), n.mix(to, tuple(ARG["horizonFar"]), tuple(ARG["horizonNear"]))))
        n.put(e.inputs[1], ARG.get("sky", 1.0))
        x = n.t.nodes.new("ShaderNodeMixShader")
        n.put(x.inputs[0], far_)
        n.link(a.outputs[0], x.inputs[1])
        n.link(e.outputs[0], x.inputs[2])
        n.link(x.outputs[0], n.out.inputs[0])
    elif kind == "core":
        mid = n.stain(uv, 5.3, .4)
        xyz = n.t.nodes.new("ShaderNodeSeparateXYZ")
        n.put(xyz.inputs[0], n.place(uv, (1.36, 1.36)))
        q = n.t.nodes.new("ShaderNodeCombineXYZ")
        cell = lambda v: n.sub(n.math("FRACT", v), .5)
        n.put(q.inputs[0], cell(xyz.outputs[0]))
        n.put(q.inputs[1], cell(xyz.outputs[1]))
        w = n.math("LESS_THAN", n.vec("LENGTH", q.outputs[0]), .23)
        n.bsdf(n.mix(mid[1], (.34, .21, .12), (.11, .065, .036)), .9, .46, emit=(1, .60, .28), power=n.mul(w, ARG.get("coreGlow", 3.0)))
    else:
        base = {"copper": "copper", "bronze": "bronze", "brass": "brass", "thread": "bell", "iron": "iron", "silver": "silver", "gold": "gold", "bidri": "iron", "way": "bronze", "skirt": "bronze"}[kind.split("-")[0]]
        mid = n.stain(uv, 2.9, .4)
        bx, by, _ = n.slope("beat", uv, 2.4, .9)
        c = F0[base]
        k = {"iron": .28, "skirt": .5}.get(kind.split("-")[0], .6 if base != "silver" else .92)
        if kind.startswith("bidri"):
            k = .06
        n.bsdf(n.mix(mid[1], tuple(q * k for q in c), tuple(q * k * (.62 if base == "silver" else .35) for q in c)), .95, n.lerp(mid[0], .20, .40), n.bend(bx, by))
    return n.m


ROOM = BELLS.parents[2] / "web/rooms" / ME
NEXT = BELLS / "shapes" / ME / "next"
NEXT.mkdir(parents=True, exist_ok=True)


def tiled(kind, q):
    n = Nodes(kind)
    v = n.t.nodes.new("ShaderNodeUVMap")
    v.uv_map = "UVMap"
    uv = n.place(v.outputs[0], q["metres"])
    pic = lambda k, data=True: n.tex((SKIN / "low" if ARG.get("lowres") else ROOM) / q[k], uv, data)
    c = pic("colour", False)
    s = n.split(pic("normal").outputs[0])
    k = q.get("normalScale", 1)
    z = n.t.nodes.new("ShaderNodeCombineXYZ")
    n.put(z.inputs[0], n.mul(n.sub(n.mul(s[0], 2), 1), k))
    n.put(z.inputs[1], n.mul(n.sub(n.mul(s[1], 2), 1), k))
    n.put(z.inputs[2], n.sub(n.mul(s[2], 2), 1))
    w = n.vec("MULTIPLY_ADD", n.vec("NORMALIZE", z.outputs[0]), (.5, .5, .5))
    w.node.inputs[2].default_value = (.5, .5, .5)
    m = n.t.nodes.new("ShaderNodeNormalMap")
    m.uv_map = "UVMap"
    n.put(m.inputs["Color"], w)
    metal = pic("metal").outputs[0] if isinstance(q["metal"], str) else q["metal"]
    f0 = q.get("f0", .04)
    more = {}
    if "glow" in q:
        g = pic("glow").outputs[0]
        top = max(q["glowColour"])
        more = dict(emit=tuple(x / top for x in q["glowColour"]), power=n.mul(g, top))
    if "cut" in q:
        more["alpha"] = n.math("GREATER_THAN", c.outputs[1], q["cut"])
    n.bsdf(c.outputs[0], metal, pic("rough").outputs[0], m.outputs[0], ior=1.45, spec=.5 * f0 / .0337, **more)
    return n.m


def mat(kind):
    if kind not in MATS and ARG.get("web") and kind in TABLE:
        MATS[kind] = tiled(kind, TABLE[kind])
    if kind not in MATS:
        MATS[kind] = skin(kind)
    return MATS[kind]


TABLE = json.loads((SKIN / "table.json").read_text()) if (SKIN / "table.json").exists() else {}


def mesh(name, P, N, T, I, m, L=None):
    q = bpy.data.meshes.new(name)
    q.vertices.add(len(P)); q.loops.add(len(I) * 3); q.polygons.add(len(I))
    q.vertices.foreach_set("co", up(P).astype(np.float32).ravel())
    q.loops.foreach_set("vertex_index", I.astype(np.int32).ravel())
    q.polygons.foreach_set("loop_start", np.arange(0, len(I) * 3, 3, dtype=np.int32))
    uv = q.uv_layers.new(name="UVMap")
    uv.data.foreach_set("uv", T[I.ravel()].astype(np.float32).ravel())
    if L is not None:
        lay = q.uv_layers.new(name="light")
        lay.data.foreach_set("uv", L[I.ravel()].astype(np.float32).ravel())
    q.uv_layers.active = q.uv_layers["UVMap"]
    q.update()
    q.polygons.foreach_set("use_smooth", np.ones(len(I), bool))
    q.normals_split_custom_set_from_vertices(up(N).astype(np.float32))
    q.materials.append(m)
    o = bpy.data.objects.new(name, q)
    S.collection.objects.link(o)
    return o


def work(w):
    d = BELLS / "works" / w["id"]
    if not (d / "info.json").exists():
        print("no files for", w["id"])
        return
    a = math.radians(w.get("turn", 0))
    k = w.get("scale", 1)
    R = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
    if "tilt" in w:
        b = math.radians(w["tilt"]["by"])
        c, s = math.cos(b), math.sin(b)
        R = R @ {"front": np.array([[1, 0, 0], [0, c, -s], [0, s, c]]), "back": np.array([[1, 0, 0], [0, c, s], [0, -s, c]]), "right": np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]]), "left": np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])}[w["tilt"]["to"]]
    for i, q in enumerate(json.loads((d / "info.json").read_text())):
        P, N, T = (np.fromfile(d / f"{i}.{x}", np.float32).reshape(-1, c) for x, c in (("P", 3), ("N", 3), ("T", 2)))
        I = np.fromfile(d / f"{i}.I", np.uint32).astype(np.int64).reshape(-1, 3)
        T = np.stack([T[:, 0], 1 - T[:, 1]], 1)
        L = np.linalg.norm(N, axis=1, keepdims=True)
        N = N / np.maximum(L, 1e-9)
        n = Nodes(f"{w['id']}-{i}")
        uv = n.uv()
        look = {**LOOK.get(w["id"], {}), **w.get("look", {})}
        c = n.tex(d / q["colour"], uv, False).outputs[0] if q["colour"] else tuple(q["base"][:3])
        if "gain" in look:
            c = n.vec("MULTIPLY", c, tuple(look["gain"]) if hasattr(look["gain"], "__len__") else (look["gain"],) * 3)
        rough, metal = q["rough"], q["metal"]
        if q["skin"]:
            s = n.split(n.tex(d / q["skin"], uv).outputs[0])
            rough, metal = n.mul(s[1], q["rough"]), n.mul(s[2], q["metal"])
        if "metal" in look:
            metal = look["metal"]
        if "rough" in look:
            rough = look["rough"]
        normal = None
        if q["relief"]:
            g = n.split(n.tex(d / q["relief"], uv).outputs[0])
            z = n.t.nodes.new("ShaderNodeCombineColor")
            n.put(z.inputs[0], g[0]); n.put(z.inputs[1], n.sub(1.0, g[1]) if q["green"] == "down" else g[1]); n.put(z.inputs[2], g[2])
            m = n.t.nodes.new("ShaderNodeNormalMap")
            n.link(z.outputs[0], m.inputs["Color"])
            normal = m.outputs[0]
        n.bsdf(c, metal, rough, normal)
        Q = P * k @ R.T + np.array([w["x"], w["y"], w["z"]])
        mesh(f"work-{w['id']}-{i}", Q, N @ R.T, T, I, n.m)


LOOK = {"4ec3a01b": {"gain": .5}}


def flames(points, power, size=1.0):
    t = np.linspace(0, 1, 12)
    r = .0062 * np.sin(np.pi * t ** .62) ** .9 * (1 - t * .35)
    a = np.linspace(0, 2 * np.pi, 13)
    P = np.stack([(r[:, None] * np.sin(a)[None]), np.repeat(.038 * t[:, None], 13, 1), r[:, None] * np.cos(a)[None]], -1).reshape(-1, 3)
    I = np.concatenate([[[i * 13 + j, i * 13 + j + 1, (i + 1) * 13 + j + 1], [i * 13 + j, (i + 1) * 13 + j + 1, (i + 1) * 13 + j]] for i in range(11) for j in range(12)])
    n = Nodes("flame")
    xyz = n.t.nodes.new("ShaderNodeSeparateXYZ")
    n.put(xyz.inputs[0], n.uv())
    h = n.math("DIVIDE", xyz.outputs[1], .038)
    n.glow(n.mix(h, (1, .50, .16), (1, .72, .34)), n.mul(n.lerp(n.ramp(h, .0, .55), .35, 1.0), power))
    o = mesh("flame", P, P * 0 + [0, 1, 0], P[:, :2], I, n.m)
    m = o.data
    bpy.data.objects.remove(o)
    for i, (x, y, z) in enumerate(points):
        k = size * (1 + .10 * math.sin(i * 2.4))
        o = bpy.data.objects.new(f"flame{i}", m)
        o.location, o.scale = (x, -z, y), (size, size, size * k * 1.25 / size)
        S.collection.objects.link(o)


def shade(bv):
    t = float(np.clip((bv + .2) / 1.8, 0, 1))
    return tuple((1 - t) * np.array([.66, .80, 1.0]) + t * np.array([1, .62, .34]))


def stars(q, power):
    t = np.linspace(0, np.pi / 2, 6)
    g = np.linspace(0, 2 * np.pi, 15)[:-1]
    for i, s in enumerate(q):
        if "gem" not in s:
            continue
        R = s["gem"]
        p, nn = np.array(s["p"]), np.array(s["n"])
        a = np.cross(nn, [0, 1, 0]); a /= np.linalg.norm(a)
        b = np.cross(a, nn)
        d = (np.cos(t)[:, None, None] * (np.cos(g)[None, :, None] * a + np.sin(g)[None, :, None] * b) + np.sin(t)[:, None, None] * nn).reshape(-1, 3)
        P = p + nn * R * .72 + d * R
        I = np.concatenate([[[u * 14 + v, u * 14 + (v + 1) % 14, (u + 1) * 14 + (v + 1) % 14], [u * 14 + v, (u + 1) * 14 + (v + 1) % 14, (u + 1) * 14 + v]] for u in range(5) for v in range(14)])
        n = Nodes(f"star{i}")
        n.glow(shade(s["bv"]), power * float(np.interp(s["mag"], [-1.5, 1, 3], [1.5, 1.0, .7])))
        mesh(f"star{i}", P, d, P[:, :2], I, n.m)


BEAMS = []


def lamp(kind, at, power, color, size=.1, to=None, wide=None, blend=.5, **k):
    if kind in ("AREA", "SPOT") and k.get("hidden", True) and not k.get("dark"):
        r = lambda v: [round(float(q), 4) for q in v]
        q = {"at": r(at), "to": r(to), "power": r(power * c for c in color)}
        if kind == "AREA":
            q |= {"size": r(size) if hasattr(size, "__len__") else r([size, size]), "spread": round(math.degrees(k.get("spread", math.pi)), 1)}
        else:
            q |= {"cone": round(math.degrees(wide), 1), "blend": blend}
        BEAMS.append(q)
    L = bpy.data.lights.new(kind.lower(), kind)
    L.energy, L.color = power, color
    if kind == "AREA":
        L.shape = k.get("shape", "DISK")
        L.size = size if not hasattr(size, "__len__") else size[0]
        if hasattr(size, "__len__"):
            L.shape, L.size_y = "RECTANGLE", size[1]
        L.spread = k.get("spread", math.pi)
    elif kind != "SUN":
        L.shadow_soft_size = size
    if kind == "SPOT":
        L.spot_size, L.spot_blend = wide, blend
    o = bpy.data.objects.new(kind.lower(), L)
    o.location = (at[0], -at[2], at[1])
    if to is not None:
        d = np.array(to, float) - np.array(at, float)
        o.rotation_euler = Vector((d[0], -d[2], d[1])).to_track_quat("-Z", k.get("axis", "Y")).to_euler()
    S.collection.objects.link(o)
    if k.get("hidden", True):
        o.visible_camera = False
    if k.get("dark"):
        o.visible_glossy = False
    return o


def world():
    W = bpy.data.worlds.new("dusk")
    S.world = W
    W.use_nodes = True
    n = Nodes.__new__(Nodes)
    n.t = W.node_tree
    n.t.nodes.clear()
    out = n.t.nodes.new("ShaderNodeOutputWorld")
    g = n.t.nodes.new("ShaderNodeTexCoord").outputs["Generated"]
    s = n.t.nodes.new("ShaderNodeSeparateXYZ")
    n.put(s.inputs[0], g)
    e = n.math("ARCSINE", s.outputs[2])
    flat = n.vec("NORMALIZE", n.vec("MULTIPLY", g, (1, 1, 0)))
    a = math.radians(SUN[0])
    to = n.add(n.mul(n.vec("DOT_PRODUCT", flat, (math.sin(a), math.cos(a), 0)), .5), .5)
    deg = lambda d: math.radians(d)
    low = n.mix(to, tuple(ARG["horizonFar"]), tuple(ARG["horizonNear"]))
    c = n.mix(n.ramp(e, deg(ARG.get("low", [.5, 7])[0]), deg(ARG.get("low", [.5, 7])[1])), low, n.mix(to, tuple(ARG["middleFar"]), tuple(ARG["middleNear"])))
    c = n.mix(n.ramp(e, deg(4), deg(19)), c, tuple(ARG["violet"]))
    c = n.mix(n.ramp(e, deg(12), deg(48)), c, tuple(ARG["blue"]))
    c = n.mix(n.ramp(e, deg(-4), deg(-1)), tuple(ARG["below"]), c)
    streak = n.t.nodes.new("ShaderNodeTexNoise")
    n.put(streak.inputs["Vector"], n.vec("MULTIPLY", g, (1, 1, 11)))
    streak.inputs["Scale"].default_value, streak.inputs["Detail"].default_value = 3.1, 7
    band = n.mul(n.ramp(streak.outputs[0], .50, .68), n.mul(n.ramp(e, deg(.4), deg(2.2)), n.sub(1.0, n.ramp(e, deg(9), deg(24)))))
    c = n.mix(n.mul(band, .55), c, n.mix(to, tuple(ARG["streakFar"]), tuple(ARG["streakNear"])))
    b = n.t.nodes.new("ShaderNodeBackground")
    n.put(b.inputs[0], c)
    n.put(b.inputs[1], ARG.get("sky", 1.0))
    n.link(b.outputs[0], out.inputs[0])


for k, v in dict(horizonNear=(1.0, .50, .17), horizonFar=(.92, .46, .27), middleNear=(.86, .44, .25), middleFar=(.60, .34, .33), violet=(.22, .17, .27), blue=(.030, .055, .135), below=(.40, .25, .22), streakNear=(1.0, .60, .30), streakFar=(.95, .55, .42), cloudHaze=(.20, .13, .20), cloud=(.80, .78, .80)).items():
    ARG.setdefault(k, v)
t0 = time.time()
if ARG.get("web"):
    z = np.load(BELLS / "shapes" / ME / "room.web")
    for s in [str(v) for v in z["names"]]:
        P, N, T, L, I = (z[f"{s}/{k}"] for k in "PNTLI")
        mesh("web-" + s, P, N, T, I, mat(s), L)
for f in sorted((BELLS / "shapes" / ME).glob("*.npz")) if not ARG.get("web") else []:
    z = np.load(f)
    mesh(f.stem, z["P"], z["N"], z["T"], z["I"], mat(str(z["skin"])))
for f in sorted((BELLS / "shapes/outside").glob("*.npz")):
    name = f.stem.split("--")[0]
    if name.startswith(ME) or name in ARG.get("without", []) or any(name.startswith(q) for q in ARG.get("without", [])):
        continue
    z = np.load(f)
    o = mesh("o-" + f.stem, z["P"], z["N"], z["T"], z["I"], mat(str(z["skin"])))
for w in INFO["works"]:
    if ARG.get("works", True) and w["id"] not in ARG.get("skip", []):
        work({**w, **ARG.get("place", {}).get(w["id"], {})})
C = [INFO["centre"][0], 0, INFO["centre"][1]]
LY = INFO["lantern"]
flames(INFO["lamps"], ARG.get("flame", 260), ARG.get("flameSize", 1.35))
stars([s for s in INFO["stars"] if s["mag"] < ARG.get("starLimit", 2.6)], ARG.get("starGlow", 60))
world()
s, e = math.radians(SUN[0]), math.radians(SUN[1])
d = np.array([math.sin(s) * math.cos(e), math.sin(e), -math.cos(s) * math.cos(e)])
sun = lamp("SUN", [0, 100, 0], ARG.get("sunPower", 3.0), tuple(ARG.get("sunColour", (1, .55, .28))), to=[0 - d[0], 100 - d[1], 0 - d[2]])
sun.data.angle = math.radians(ARG.get("sunSize", .8))
if LY is not None:
    lamp("POINT", [C[0], LY, C[2]], ARG.get("lantern", 900), tuple(ARG.get("lampColour", (1, .80, .58))), ARG.get("lanternSize", .16), dark=False)
    lamp("AREA", [C[0], LY + 1.96, C[2]], ARG.get("crown", 260), tuple(ARG.get("crownColour", (.80, .88, 1.0))), .9, to=[C[0], LY + 9, C[2]])
for q in INFO.get("lights", []):
    lamp(q["kind"], q["at"], ARG.get(q["power"], q.get("watts", 10)), tuple(ARG.get("lampColour", (1, .80, .58))), q.get("size", .03), to=q.get("to"))
for o in bpy.data.objects:
    if o.name.startswith("glow") or o.name.startswith("o-") and "glow" in o.name:
        o.visible_shadow = False
        o.visible_diffuse = False
R = INFO["floor"]
az = PLAN_AZ = ARG.get("az", 0)
for q in json.loads((BELLS / "shapes" / ME / "wash.json").read_text()) if (BELLS / "shapes" / ME / "wash.json").exists() else []:
    kind = q.get("kind", "wash")
    o = lamp("AREA", q["at"], ARG.get(kind, 60) * q.get("k", 1), tuple(ARG.get(kind + "Colour", (1, .86, .70))), (q["long"], q.get("broad", .30)), to=q["to"], axis=q.get("axis", "X"), spread=math.radians(q.get("spread", 150)))
    o["wash"] = 1
for w in INFO["spots"]:
    if "arm" in w:
        src, to = np.array(w["arm"]["at"]), np.array(w["arm"]["to"])
        L = float(np.linalg.norm(to - src))
        lamp("SPOT", src, ARG.get("arm", 9) * (L / .3) ** 2, tuple(ARG.get("armColour", (1, .84, .62))), .012, to=to, wide=math.radians(96), blend=.9)
        continue
    E, high = ARG.get("spotLight", 26), .16
    c = np.array([w["x"], w["y"] + high, w["z"]])
    d = np.array([w["x"] - C[0], 0, w["z"] - C[2]])
    r = np.linalg.norm(d)
    if LY is None:
        a = math.radians(INFO["entrances"][0])
        ring, high_ = INFO["spotRing"]
        src = np.array([C[0], high_, C[2]]) + (d / r if r > .1 else np.array([math.sin(a), 0, -math.cos(a)])) * ring
    else:
        src = np.array([C[0], LY - .2, C[2]]) + (d / r * .99 if r > .1 else np.array([.3, -2.4, .3]))
    L = float(np.linalg.norm(c - src))
    lamp("SPOT", src, E * L * L * 4 * math.pi, tuple(ARG.get("spotColour", (1, .90, .78))), .035, to=c, wide=2 * math.atan((.30 if w["spot"] > 1 else .5) / L), blend=.6)
if ARG.get("web") and (ARG.get("bake") or ARG.get("captures")):
    (NEXT / "beams.json").write_text(json.dumps(BEAMS), encoding="utf-8")
print("built in", round(time.time() - t0, 1), "s", len(bpy.data.objects), "objects", flush=True)

p = bpy.context.preferences.addons["cycles"].preferences
p.compute_device_type = ARG.get("device", "OPTIX")
p.get_devices()
for d in p.devices:
    d.use = d.type == ARG.get("device", "OPTIX")
S.render.engine = "CYCLES"
c = S.cycles
c.device = "GPU" if ARG.get("device", "OPTIX") != "CPU" else "CPU"
c.use_adaptive_sampling, c.adaptive_threshold = True, ARG.get("noise", .02)
c.use_denoising, c.denoiser = True, "OPENIMAGEDENOISE"
c.denoising_input_passes = "RGB_ALBEDO_NORMAL"
c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transparent_max_bounces = 10, 4, 8, 24
c.sample_clamp_indirect, c.blur_glossy = ARG.get("clamp", 12.0), .15
S.view_settings.view_transform = "AgX"
S.view_settings.look = ARG.get("look", "AgX - High Contrast")
S.render.use_persistent_data = False


def pixels(path):
    im = bpy.data.images.load(str(path), check_existing=False)
    im.colorspace_settings.name = "Non-Color"
    a = np.empty(len(im.pixels), np.float32)
    im.pixels.foreach_get(a)
    w, h = im.size
    bpy.data.images.remove(im)
    return a.reshape(h, w, -1)


def blur(a, s):
    k = int(math.ceil(s * 3))
    w = np.exp(-(np.arange(-k, k + 1) / s) ** 2 / 2)
    w /= w.sum()
    for axis in (0, 1):
        n = a.shape[axis]
        f = np.fft.rfft(a, n + 2 * k, axis=axis) * np.fft.rfft(w, n + 2 * k)[(slice(None), None, None) if axis == 0 else (None, slice(None), None)]
        a = np.take(np.fft.irfft(f, n + 2 * k, axis=axis), np.arange(k, n + k), axis=axis)
    return a.astype(np.float32)


def finish(a, q):
    h, w = a.shape[:2]
    a = np.maximum(a, 0)
    b = np.minimum(a, 60)
    g = sum(k * blur(b, h * s) for s, k in ((.0016, .40), (.006, .28), (.022, .20), (.075, .12)))
    m = q.get("bloom", ARG.get("bloom", .06))
    a = a * (1 - m) + g * m
    y, x = np.mgrid[0:h, 0:w]
    r = np.hypot((x - w / 2) / (w / 2), (y - h / 2) / (h / 2) * h / w)
    v = 1 - ARG.get("vignette", .20) * np.clip(r / 1.15, 0, 1) ** 2.4
    return a * v[..., None]


def still(o, samples, noise):
    c.samples = samples
    c.adaptive_threshold = noise
    im = S.render.image_settings
    im.file_format, im.color_mode, im.color_depth, im.exr_codec = "OPEN_EXR", "RGB", "32", "ZIP"
    f = BELLS / "renders" / f"{ME}-t.exr"
    S.render.filepath = str(f)
    S.camera = o
    bpy.ops.render.render(write_still=True)
    a = pixels(f)[..., :3]
    f.unlink()
    return a


def capture(q):
    cam = bpy.data.cameras.new("cap")
    cam.type = "PANO"
    (cam if hasattr(cam, "panorama_type") else cam.cycles).panorama_type = "EQUIRECTANGULAR"
    cam.clip_start, cam.clip_end = .01, 40000
    o = bpy.data.objects.new("cap", cam)
    e = q["at"]
    o.location, o.rotation_euler = (e[0], -e[2], e[1]), (math.pi / 2, 0, 0)
    S.collection.objects.link(o)
    S.render.resolution_x, S.render.resolution_y = q.get("wide", 4096), q.get("wide", 4096) // 2
    t = time.time()
    a = still(o, q.get("samples", 256), q.get("noise", .02))
    np.save(NEXT / q["file"], np.minimum(a, 60000).astype(np.float16))
    print("CAP", q["file"], a.shape, round(time.time() - t, 1), "s", "mean", a.mean((0, 1)).round(3), "max", round(float(a.max()), 1), flush=True)


def bake(q):
    n = q.get("size", 2048)
    im = bpy.data.images.new("light", n, n, alpha=False, float_buffer=True)
    objs = [o for o in S.collection.objects if o.name.startswith("web-")]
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
    c.samples, c.use_adaptive_sampling = q.get("samples", 256), False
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
    print("BAKE", a.shape, round(time.time() - t, 1), "s", "percentiles", np.percentile(a[a.sum(2) > 0], [5, 50, 95, 99.9]).round(3), flush=True)
    np.save(BELLS / "shapes" / ME / "light-raw.npy", a.astype(np.float16))
    for (tr, old, k), o in zip(undo, objs):
        tr.links.new(old, k.inputs[0])
        o.data.uv_layers.active = o.data.uv_layers["UVMap"]
    c.use_adaptive_sampling, c.use_denoising = True, True
    bpy.data.images.remove(im)
    calm(a)


def calm(a):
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
    q = S.render.image_settings
    q.file_format, q.color_mode, q.color_depth, q.exr_codec = "OPEN_EXR", "RGB", "32", "ZIP"
    f = BELLS / "renders" / f"{ME}-calm.exr"
    S.render.filepath = str(f)
    bpy.ops.render.render(write_still=True)
    b = np.maximum(pixels(f)[..., :3], 0)
    f.unlink()
    np.save(NEXT / "light.npy", np.minimum(b, 60000).astype(np.float16))
    for x, v in kept:
        x.hide_render = v
    S.render.use_compositing = False
    S.compositing_node_group = None
    S.render.engine = "CYCLES"
    S.view_settings.view_transform, S.view_settings.look = view
    print("light.npy", b.shape, "mean", a.mean((0, 1)).round(4), b.mean((0, 1)).round(4), flush=True)


OUT = BELLS / "renders"
OUT.mkdir(exist_ok=True)
guests = [o for o in bpy.data.objects if o.name.startswith("work-")]
for o in guests:
    o.hide_render = True
if ARG.get("bake"):
    bake(ARG["bake"])
for q in ARG.get("captures", []):
    capture(q)
for o in guests:
    o.hide_render = False
for q in ARG.get("shots", []):
    cam = bpy.data.cameras.new(q["name"])
    o = bpy.data.objects.new(q["name"], cam)
    e = np.array(q["eye"], float)
    if "from" in q:
        a = math.radians(q["from"][0])
        e = np.array([C[0] + q["from"][1] * math.sin(a), q.get("high", 1.62), C[2] - q["from"][1] * math.cos(a)])
    if "az" in q:
        a, b = math.radians(q["az"]), math.radians(q["pitch"])
        g = e + np.array([math.sin(a) * math.cos(b), math.sin(b), -math.cos(a) * math.cos(b)])
    else:
        g = np.array(q["at"], float)
    d = g - e
    o.location = (e[0], -e[2], e[1])
    o.rotation_euler = Vector((d[0], -d[2], d[1])).to_track_quat("-Z", "Y").to_euler()
    S.collection.objects.link(o)
    cam.sensor_fit = "HORIZONTAL"
    cam.angle_x = math.radians(q.get("fov", 90))
    cam.clip_start, cam.clip_end = .02, 40000
    if "shift" in q:
        cam.shift_x, cam.shift_y = q["shift"]
    S.camera = o
    S.render.resolution_x, S.render.resolution_y = q.get("size", [640, 360])
    c.samples = q.get("samples", 128)
    im = S.render.image_settings
    t = time.time()
    im.file_format, im.color_mode, im.color_depth, im.exr_codec = "OPEN_EXR", "RGB", "32", "ZIP"
    S.render.filepath = str(OUT / f"{q['name']}.exr")
    bpy.ops.render.render(write_still=True)
    a = pixels(OUT / f"{q['name']}.exr")[..., :3]
    np.save(OUT / f"{q['name']}.npy", a[::-1].astype(np.float16))
    (OUT / f"{q['name']}.exr").unlink()
    f = finish(a, q)
    k = bpy.data.images.new("done", f.shape[1], f.shape[0], alpha=False, float_buffer=True)
    k.pixels.foreach_set(np.dstack([f, np.ones(f.shape[:2])]).astype(np.float32).ravel())
    im.file_format, im.color_mode, im.color_depth = "PNG", "RGB", "8"
    S.view_settings.exposure = q.get("exposure", ARG.get("exposure", 0))
    k.save_render(str(OUT / f"{q['name']}.png"), scene=S)
    bpy.data.images.remove(k)
    print("SHOT", q["name"], round(time.time() - t, 1), "s", "mean", a.mean((0, 1)).round(3), "p50 p99", np.percentile(a.mean(2), [50, 99, 99.9]).round(3), flush=True)


def peak():
    import ctypes
    from ctypes import wintypes

    class C(ctypes.Structure):
        _fields_ = [("cb", wintypes.DWORD), ("PageFaultCount", wintypes.DWORD)] + [(k, ctypes.c_size_t) for k in ("PeakWorkingSetSize", "WorkingSetSize", "a", "b", "c", "d", "PagefileUsage", "PeakPagefileUsage")]

    q = C()
    q.cb = ctypes.sizeof(C)
    g = ctypes.windll.kernel32.GetCurrentProcess
    g.restype = wintypes.HANDLE
    ctypes.windll.psapi.GetProcessMemoryInfo(wintypes.HANDLE(g()), ctypes.byref(q), q.cb)
    return round(q.PeakWorkingSetSize / 2 ** 30, 2), round(q.PeakPagefileUsage / 2 ** 30, 2)


print("peak memory GB, resident and committed", peak(), flush=True)
