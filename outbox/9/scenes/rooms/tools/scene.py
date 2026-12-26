import json
import math
import os
import re
import struct
import sys
import time
import zlib
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

TOOLS = Path(__file__).resolve().parent
BELLS = Path(os.environ.get("METAL_OUT") or TOOLS.parent / "_work").resolve()
ARG = {**json.loads((TOOLS / "sky.json").read_text(encoding="utf-8")), **json.loads(Path(sys.argv[sys.argv.index("--") + 1]).read_text(encoding="utf-8"))}
ME = ARG["room"]
sys.path.insert(0, str(TOOLS))
from stages import exposure

EXPOSURE = exposure(ME, ARG)
DO, PART = os.environ.get("METAL_DO", "bake shots"), [int(v) for v in os.environ.get("METAL_PART", "0/1").split("/")]
ROOM = BELLS / "rooms" / ME
NEXT = BELLS / "shapes" / ME / "next"
NEXT.mkdir(parents=True, exist_ok=True)
S = bpy.context.scene
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
up = lambda P: np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1)
IMAGES, MATS, CLEAR = {}, {}, set()
INFO = json.loads((BELLS / "shapes" / ME / "info.json").read_text(encoding="utf-8"))
TABLE = json.loads((BELLS / "skins" / ME / "table.json").read_text())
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

    def bsdf(self, base, metal, rough, normal=None, ior=1.45, spec=0.5, alpha=None, emit=None, power=0, tint=None):
        n = self.t.nodes.new("ShaderNodeBsdfPrincipled")
        self.put(n.inputs["Base Color"], base)
        self.put(n.inputs["Metallic"], metal)
        self.put(n.inputs["Roughness"], rough)
        self.put(n.inputs["Normal"], normal)
        n.inputs["IOR"].default_value = ior
        self.put(n.inputs["Specular IOR Level"], spec)
        if tint is not None:
            self.put(n.inputs["Specular Tint"], tint)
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


def simple(kind):
    n = Nodes(kind)
    uv = n.uv()
    if kind == "corewash":
        return n.glow((1, .74, .46), ARG.get("coreLight", 5))
    if kind == "farglow":
        return n.glow((1, .66, .34), 14.0)
    if kind == "farflame":
        return n.glow((1, .60, .26), 40.0)
    if kind == "clouds":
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
        return n.m
    if kind == "core":
        p = n.t.nodes.new("ShaderNodeSeparateXYZ")
        n.link(n.t.nodes.new("ShaderNodeNewGeometry").outputs["Position"], p.inputs[0])
        up = n.t.nodes.new("ShaderNodeSeparateXYZ")
        n.link(uv, up.inputs[0])
        at = n.t.nodes.new("ShaderNodeCombineXYZ")
        n.put(at.inputs[0], n.mul(n.math("ARCTAN2", p.outputs[0], p.outputs[1]), 16 / math.tau))
        n.put(at.inputs[1], n.math("DIVIDE", up.outputs[1], 5.20))
        read = lambda name, data=True: n.tex(BELLS / f"skins/common/{name}.png", at.outputs[0], data=data).outputs[0]
        c, more = n.split(read("core")), n.split(read("core-more"))
        b = n.bsdf(read("core-colour", False), more[1], more[0], n.bend(n.mul(n.sub(c[0], .5), 2), n.mul(n.sub(c[1], .5), 2)))
        b.inputs["Anisotropic"].default_value = .45
        b.inputs["Anisotropic Rotation"].default_value = .25
        along = n.t.nodes.new("ShaderNodeTangent")
        along.direction_type, along.uv_map = "UV_MAP", "UVMap"
        n.link(along.outputs[0], b.inputs["Tangent"])
        return n.m
    if kind == "corelamp":
        w = n.t.nodes.new("ShaderNodeLayerWeight")
        w.inputs["Blend"].default_value = .5
        edge = n.ramp(w.outputs["Facing"], .05, .85)
        seen = n.t.nodes.new("ShaderNodeLightPath").outputs["Is Camera Ray"]
        return n.glow(n.mix(seen, (1, .76, .44), n.mix(edge, (1, .56, .24), (1, .36, .09))), n.lerp(seen, ARG.get("coreLamps", 90), n.lerp(edge, 1.7, .38)))
    if kind == "coreiron":
        n.bsdf((.10, .062, .036), .9, .38)
        return n.m
    word = kind.split("-")[0]
    base = {"copper": "copper", "bronze": "bronze", "brass": "brass", "thread": "bell", "iron": "iron", "silver": "silver", "gold": "gold", "bidri": "iron"}.get(word, "bronze")
    mid = n.stain(uv, 2.9, .4)
    bx, by, _ = n.slope("beat", uv, 2.4, .9)
    c = F0[base]
    k = {"iron": .28, "skirt": .5, "bidri": .06}.get(word, .6 if base != "silver" else .92)
    n.bsdf(n.mix(mid[1], tuple(q * k for q in c), tuple(q * k * (.62 if base == "silver" else .35) for q in c)), .95, n.lerp(mid[0], .20, .40), n.bend(bx, by))
    return n.m


def beam(kind):
    n = Nodes(kind)
    w = n.t.nodes.new("ShaderNodeLayerWeight")
    w.inputs["Blend"].default_value = .5
    f = n.math("POWER", n.sub(1.0, w.outputs["Facing"]), ARG.get("beamSoft", 2.2))
    x = n.t.nodes.new("ShaderNodeSeparateXYZ")
    n.put(x.inputs[0], n.uv())
    far_ = n.lerp(n.ramp(x.outputs[1], 0, 1), 1.0, ARG.get("beamEnd", .25))
    e = n.t.nodes.new("ShaderNodeEmission")
    n.put(e.inputs[0], tuple(ARG.get(kind + "Colour", (1, .74, .48))))
    n.put(e.inputs[1], n.mul(n.mul(f, far_), ARG.get(kind, .05)))
    t = n.t.nodes.new("ShaderNodeBsdfTransparent")
    a = n.t.nodes.new("ShaderNodeAddShader")
    n.link(e.outputs[0], a.inputs[0])
    n.link(t.outputs[0], a.inputs[1])
    n.link(a.outputs[0], n.out.inputs[0])
    return n.m


def tiled(kind, q):
    n = Nodes(kind)
    v = n.t.nodes.new("ShaderNodeUVMap")
    v.uv_map = "UVMap"
    uv = n.place(v.outputs[0], q["metres"])
    pic = lambda k, data=True: n.tex((BELLS / "skins" / ME / "low" if ARG.get("lowres") else ROOM) / q[k], uv, data)
    c = pic("colour", False)
    if kind in ARG.get("plain", []):
        n.bsdf(c.outputs[0], q["metal"] if not isinstance(q["metal"], str) else 1, .4)
        return n.m
    s = n.split(pic("normal").outputs[0])
    k = q.get("normalScale", 1) * ARG.get("relief", {}).get(kind, 1)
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
        more = dict(emit=tuple(x / top for x in q["glowColour"]), power=n.mul(g, top * ARG.get("glow", {}).get(kind, 1)))
        if "thrown" in q:
            more["power"] = n.mul(more["power"], thrown(n, **q["thrown"]))
    if "cut" in q:
        more["alpha"] = n.math("GREATER_THAN", c.outputs[1], q["cut"])
        CLEAR.add(n.m.name)
    colour = c.outputs[0]
    if isinstance(q.get("hollow"), str):
        colour = n.vec("SCALE", colour, scale=n.lerp(pic("hollow").outputs[0], .25, 1.0))
    n.bsdf(colour, metal, pic("rough").outputs[0], m.outputs[0], ior=1.45, spec=.5 * f0 / .0337, **more)
    return n.m


def mat(kind):
    if kind not in MATS:
        MATS[kind] = beam(kind) if kind.startswith("beam") else tiled(kind, TABLE[kind]) if kind in TABLE else simple(kind)
        if kind not in TABLE and not kind.startswith("beam"):
            print("simple skin", kind)
    return MATS[kind]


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
        return standin(w)
    a = math.radians(w.get("turn", 0))
    k = w.get("scale", 1)
    R = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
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
        s = q.get("shine")                                # a file may state how strongly, and in which colour, it shines where it is not metal
        shine = {}
        if s:
            top = max(*s["colour"], 1e-6)                 # may lie far above 1: that part goes into the level, the tint stays a colour
            tint, much = tuple(v / top for v in s["colour"]), .5 * .04 / .0337 * s["strength"] * top
            if s.get("tint"):                             # its picture: the silver of a bidri box shines, the black beside it does not
                tint = n.vec("MULTIPLY", n.tex(d / s["tint"], uv, False).outputs[0], tint)
            if s.get("by"):                               # the strength belongs to the level: a tint alone leaves the shine at a flat angle
                much = n.mul(n.split(n.tex(d / s["by"], uv).outputs[0])[0], much)
            shine = dict(spec=much, tint=n.mix(metal, tint, (1, 1, 1)))    # on metal Blender's tint would colour the edge, which the file does not say
        n.bsdf(c, metal, rough, normal, alpha=q["base"][3] if q["alpha"] == "BLEND" else None, **shine)
        M = np.array(w.get("pose", np.eye(3)), float)
        if M.shape != (3, 3) or np.abs(M @ M.T - np.eye(3)).max() > 1e-3 or np.linalg.det(M) < 0:
            raise SystemExit(f"{w['id']}: the pose is no turn (3x3, rows first)")
        Q = (P * k @ M.T + np.array(w.get("shift", (0, 0, 0)), float)) @ R.T + np.array([w["x"], w["y"], w["z"]])
        mesh(f"work-{w['id']}-{i}", Q, N @ M.T @ R.T, T, I, n.m)["work"] = w.get("n", 0)


def standin(w):
    a, b, h = (v / 2 for v in (w["size"][0], w["size"][2], w["size"][1]))
    q = np.array([(0, 0), (.72, 0), (.76, .05), (.62, .12), (.80, .26), (.98, .46), (1.0, .60), (.86, .78), (.52, .90), (.46, .95), (.52, 1.0), (0, 1.0)])
    t = np.linspace(0, len(q) - 1, 45)
    q = np.stack([np.interp(t, range(len(q)), q[:, i]) for i in (0, 1)], 1)
    g = np.linspace(0, 2 * np.pi, 41)
    P = np.stack([a * q[:, :1] * np.sin(g), np.repeat(2 * h * q[:, 1:], 41, 1), -b * q[:, :1] * np.cos(g)], -1)
    N = np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1))
    N *= np.sign((N * (P - [0, h, 0])).sum(2, keepdims=True)) + 1e-9
    N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-12)
    r, c = np.meshgrid(np.arange(44), np.arange(40), indexing="ij")
    k = (r * 41 + c).ravel()
    I = np.concatenate([np.stack([k, k + 42, k + 1], 1), np.stack([k, k + 41, k + 42], 1)])
    if "standin" not in MATS:
        n = Nodes("standin")
        n.bsdf((.30, .22, .16), 0, .5)
        MATS["standin"] = n.m
    s = math.radians(w.get("turn", 0))
    R = np.array([[math.cos(s), 0, math.sin(s)], [0, 1, 0], [-math.sin(s), 0, math.cos(s)]])
    mesh(f"work-{w['id']}", P.reshape(-1, 3) @ R.T + [w["x"], w["y"], w["z"]], N.reshape(-1, 3) @ R.T, np.zeros((len(P) * 41, 2)), I, MATS["standin"])["work"] = w.get("n", 0)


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


def lamp(kind, at, power, color, size=.1, to=None, wide=None, blend=.5, **k):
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


def given(n, g, out):
    """A sky from a file, laid like a capture: the middle looks north, east lies to the right, the horizon at half the height."""
    f = BELLS / "sky" / Path(ARG["skyFile"]).name
    if f.suffix == ".npy":
        a = np.load(f, allow_pickle=False)[..., :3].astype(np.float32)
        im = bpy.data.images.new("sky", a.shape[1], a.shape[0], alpha=False, float_buffer=True)
        im.colorspace_settings.name = "Non-Color"
        im.pixels.foreach_set(np.concatenate([a, np.ones((*a.shape[:2], 1), np.float32)], 2).ravel())
        im.update()
        im.pack()
    else:
        im = bpy.data.images.load(str(f))
        im.colorspace_settings.name = "Non-Color"
    if im.size[0] != 2 * im.size[1] or not im.size[1]:
        raise SystemExit(f"{f.name}: a sky is twice as wide as high, this one is {tuple(im.size)}")
    e = n.t.nodes.new("ShaderNodeTexEnvironment")
    e.image, e.projection, e.interpolation = im, "EQUIRECTANGULAR", "Linear"
    turn = n.t.nodes.new("ShaderNodeVectorRotate")            # Blender's own middle looks east
    turn.rotation_type = "Z_AXIS"
    turn.inputs["Angle"].default_value = -math.pi / 2
    n.put(turn.inputs["Vector"], g)
    n.link(turn.outputs[0], e.inputs["Vector"])
    b = n.t.nodes.new("ShaderNodeBackground")
    n.link(e.outputs[0], b.inputs[0])
    n.put(b.inputs[1], ARG.get("sky", 1.0))
    n.link(b.outputs[0], out.inputs[0])
    print("sky from", f.name, tuple(im.size), flush=True)


def world():
    W = bpy.data.worlds.new("dusk")
    S.world = W
    W.use_nodes = True
    n = Nodes.__new__(Nodes)
    n.t = W.node_tree
    n.t.nodes.clear()
    out = n.t.nodes.new("ShaderNodeOutputWorld")
    g = n.t.nodes.new("ShaderNodeTexCoord").outputs["Generated"]
    if ARG.get("skyFile"):
        return given(n, g, out)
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


def narrow(P, L, I, n, most=64):
    """Which faces lie on pieces of the light picture that are at most so many points wide: there one noisy point shows as a cloud."""
    _, v = np.unique(np.concatenate([np.round(P, 4), np.round(L, 6)], 1), axis=0, return_inverse=True)
    v = v.reshape(-1)[I]
    root = np.arange(v.max() + 1)
    while True:
        low, new = root[v].min(1), root.copy()
        for k in range(3):
            np.minimum.at(new, v[:, k], low)
            np.minimum.at(new, root[v[:, k]], low)
        new = new[new]
        if (new == root).all():
            break
        root = new
    w = root[v[:, 0]]
    lo, hi = np.full((len(root), 2), 9.0), np.full((len(root), 2), -9.0)
    for k in range(3):
        np.minimum.at(lo, w, L[I[:, k]])
        np.maximum.at(hi, w, L[I[:, k]])
    return ((hi - lo).min(1) * n)[w] <= most


for k, v in dict(horizonNear=(1.0, .50, .17), horizonFar=(.92, .46, .27), middleNear=(.86, .44, .25), middleFar=(.60, .34, .33), violet=(.22, .17, .27), blue=(.030, .055, .135), below=(.40, .25, .22), streakNear=(1.0, .60, .30), streakFar=(.95, .55, .42), cloudHaze=(.20, .13, .20), cloud=(.80, .78, .80)).items():
    ARG.setdefault(k, v)
t0 = time.time()
SHAPES = BELLS / "shapes" / ME
if ARG.get("web"):
    z = np.load(SHAPES / "room.web")
    for s in [str(v) for v in z["names"]]:
        P, N, T, L, I = (z[f"{s}/{k}"] for k in "PNTLI")
        shares = [("web-" + s, I)]
        if "bake" in DO and ARG.get("bake"):              # narrow pieces of metal get a pass with more samples: scene and light stay the same
            k = TABLE.get(s, {}).get("metal", 0)
            few = narrow(P, L, I, ARG["bake"].get("size", 2048)) if isinstance(k, str) or k >= .5 else np.zeros(len(I), bool)
            shares = [(name, I[m]) for name, m in (("web-" + s, ~few), (f"web-{s}~fine", few)) if m.any()]
        for name, some in shares:
            o = mesh(name, P, N, T, some, mat(s), L)
            o.visible_shadow = s not in INFO.get("ghosts", [])
for f in sorted(SHAPES.glob("*.npz")):
    name = f.stem.split("--")[0]
    if ARG.get("web") and not name.startswith("only") or any(name.startswith(q) for q in ARG.get("hide", [])):
        continue
    z = np.load(f)
    o = mesh(f.stem, z["P"], z["N"], z["T"], z["I"], mat(str(z["skin"])))
    if str(z["skin"]).startswith("beam"):
        for k in ("visible_diffuse", "visible_glossy", "visible_shadow", "visible_transmission"):
            setattr(o, k, False)
    if str(z["skin"]) in INFO.get("ghosts", []):
        o.visible_shadow = False
for f in sorted((BELLS / "shapes/outside").glob("*.npz")):
    name = f.stem.split("--")[0]
    if name.startswith(ME) or any(name.startswith(q) for q in [*ARG.get("without", []), *(["clouds"] if ARG.get("skyFile") else [])]):    # a sky from a file has its own clouds
        continue
    z = np.load(f)
    o = mesh("o-" + f.stem, z["P"], z["N"], z["T"], z["I"], mat(str(z["skin"])))
    if "glow" in name:
        o.visible_shadow = o.visible_diffuse = False
for n, w in enumerate(INFO.get("works", []), 1):
    if ARG.get("works", True) and w["id"] not in ARG.get("skip", []):
        work({**w, **ARG.get("place", {}).get(w["id"], {}), "n": n})
C = [INFO["centre"][0], 0, INFO["centre"][1]]
if INFO.get("lamps"):
    flames(INFO["lamps"], ARG.get("flame", 95), ARG.get("flameSize", 1.35))
world()
s, e = math.radians(SUN[0]), math.radians(SUN[1])
d = np.array([math.sin(s) * math.cos(e), math.sin(e), -math.cos(s) * math.cos(e)])
sun = lamp("SUN", [0, 100, 0], ARG.get("sunPower", 2.0), tuple(ARG.get("sunColour", (1, .45, .22))), to=[0 - d[0], 100 - d[1], 0 - d[2]])
sun.data.angle = math.radians(ARG.get("sunSize", .8))
for q in INFO.get("lights", []):
    k = ARG.get("light", {}).get(q["name"], 1)
    if not k:
        continue
    g = {x: q[x] for x in ("wide", "blend", "shape", "axis", "dark") if x in q}
    if "wide" in g:
        g["wide"] = math.radians(g["wide"])
    if "spread" in q:
        g["spread"] = math.radians(q["spread"])
    o = lamp(q["kind"], q["at"], q["power"] * k, tuple(ARG.get("lightColour", {}).get(q["name"], q["colour"])), q.get("size", .05), to=q.get("to"), **g)
    o["seen"] = bool(q.get("seen"))
print("built in", round(time.time() - t0, 1), "s", len(bpy.data.objects), "objects", sum(len(m.polygons) for m in bpy.data.meshes), "triangles", flush=True)

CARD = os.environ.get("METAL_CARD", "CPU")
S.render.engine = "CYCLES"
c = S.cycles
if CARD != "CPU":
    p = bpy.context.preferences.addons["cycles"].preferences
    p.compute_device_type = CARD
    p.get_devices()
    for d in p.devices:
        d.use = d.type == CARD
c.device = "CPU" if CARD == "CPU" else "GPU"
c.use_adaptive_sampling, c.adaptive_threshold = True, ARG.get("noise", .02)
c.use_denoising, c.denoiser = True, "OPENIMAGEDENOISE"
c.denoising_input_passes = "RGB_ALBEDO_NORMAL"
c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transparent_max_bounces = 10, 4, 8, 32
c.sample_clamp_indirect, c.blur_glossy = ARG.get("clamp", 12.0), .15
S.view_settings.view_transform = "AgX"
S.view_settings.look = ARG.get("look", "AgX - High Contrast")
S.render.use_persistent_data = CARD == "CPU"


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


def thrown(n, share, floor, beam=0, down=55, narrow=120, reach=4.5):
    """What the eye sees of a glowing thing, and what the floor gets of it, is the whole; every other surface gets the share, and so does the panorama, which is the mirror of the walls. floor: its height; a ray that left it is known by the height of its origin.
    beam: besides, the thing throws its own picture on the floor, so many times brighter, slanting down by that angle to the axis of the house: narrow is the sharpness, reach the height at which it has faded."""
    way, g = n.t.nodes.new("ShaderNodeLightPath"), n.t.nodes.new("ShaderNodeNewGeometry")
    P, I = (n.t.nodes.new("ShaderNodeSeparateXYZ") for _ in range(2))
    n.link(g.outputs["Position"], P.inputs[0])
    n.link(g.outputs["Incoming"], I.inputs[0])
    start = n.add(P.outputs[2], n.mul(I.outputs[2], way.outputs["Ray Length"]))
    eye = n.t.nodes.new("ShaderNodeValue")
    eye.label, eye.outputs[0].default_value = "eye", 1.0
    low = n.math("LESS_THAN", start, floor + .03)
    k = n.lerp(n.math("MAXIMUM", n.mul(way.outputs["Is Camera Ray"], eye.outputs[0]), low), share, 1.0)
    if beam:
        a = math.radians(down)
        far_ = n.math("SQRT", n.add(n.mul(P.outputs[0], P.outputs[0]), n.mul(P.outputs[1], P.outputs[1])))
        to = n.math("DIVIDE", n.add(n.mul(P.outputs[0], I.outputs[0]), n.mul(P.outputs[1], I.outputs[1])), far_)
        along = n.math("MAXIMUM", n.sub(n.mul(to, -math.cos(a)), n.mul(I.outputs[2], math.sin(a))), 0.0)
        fade = n.math("MAXIMUM", n.sub(1.0, n.math("DIVIDE", n.sub(P.outputs[2], floor), reach)), 0.0)
        k = n.add(k, n.mul(n.mul(low, fade), n.mul(n.math("POWER", along, narrow), beam)))
    return k


def eyes(v):
    for m in bpy.data.materials:
        for x in m.node_tree.nodes if m.node_tree else ():
            if x.label == "eye":
                x.outputs[0].default_value = v


def capture(q):
    cam = bpy.data.cameras.new("cap")
    cam.type = "PANO"
    (cam if hasattr(cam, "panorama_type") else cam.cycles).panorama_type = "EQUIRECTANGULAR"
    cam.clip_start, cam.clip_end = .01, 40000
    o = bpy.data.objects.new("cap", cam)
    e = q["at"]
    o.location, o.rotation_euler = (e[0], -e[2], e[1]), (math.pi / 2, 0, 0)
    S.collection.objects.link(o)
    seen = [x for x in bpy.data.objects if x.type == "LIGHT" and x.get("seen")] if q.get("strips", True) else []
    for x in seen:
        x.visible_camera = True
    S.render.resolution_x, S.render.resolution_y = q.get("wide", 4096), q.get("wide", 4096) // 2
    t = time.time()
    eyes(0.0)
    a = still(o, q.get("samples", 256), q.get("noise", .02))
    eyes(1.0)
    for x in seen:
        x.visible_camera = False
    np.save(NEXT / q["file"], np.minimum(a, 60000).astype(np.float16))
    print("CAP", q["file"], a.shape, round(time.time() - t, 1), "s", "mean", a.mean((0, 1)).round(3), "max", round(float(a.max()), 1), "lights seen", len(seen), flush=True)


def rims(a, have, wide=3):
    """The points round each piece take the light of their neighbours, as Blender's own margin does."""
    a, have = a.copy(), have.copy()
    h, w = have.shape
    for _ in range(wide):
        s, k = np.zeros_like(a), np.zeros((h, w), np.float32)
        for i, j in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            to = np.s_[max(0, i):h + min(0, i), max(0, j):w + min(0, j)]
            of = np.s_[max(0, -i):h + min(0, -i), max(0, -j):w + min(0, -j)]
            s[to] += a[of] * have[of][..., None]
            k[to] += have[of]
        new = ~have & (k > 0)
        a[new] = s[new] / k[new][:, None]
        have |= new
    return a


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
    c.use_adaptive_sampling, c.use_denoising = False, False
    im.pixels.foreach_set(np.full(n * n * 4, -1, np.float32))          # what keeps -1 belongs to no piece
    im.update()
    t, much = time.time(), max(q.get("samples", 256), q.get("fine", 256))
    for fine in (False, True):
        some = [o for o in objs if o.name.endswith("~fine") == fine]
        if not some:
            continue
        t1 = time.time()
        c.samples = much if fine else q.get("samples", 256)
        bpy.ops.object.select_all(action="DESELECT")
        for o in some:
            o.select_set(True)
        bpy.context.view_layer.objects.active = some[0]
        bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=0, use_clear=False)
        print("light of the", "narrow metal pieces" if fine else "other pieces", c.samples, "samples", round(time.time() - t1, 1), "s", flush=True)
    a = np.empty(len(im.pixels), np.float32)
    im.pixels.foreach_get(a)
    a = a.reshape(n, n, -1)[..., :3]
    have = a[..., 0] >= 0
    if have.all() or not have.any():
        raise SystemExit("the light picture does not tell its pieces from the ground")
    a = rims(np.where(have[..., None], a, 0), have)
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
    old = c.samples, c.use_denoising
    c.samples, c.use_denoising = 1, False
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
    c.samples, c.use_denoising = old
    S.view_settings.view_transform, S.view_settings.look = view
    print("light.npy", b.shape, "mean", a.mean((0, 1)).round(4), b.mean((0, 1)).round(4), flush=True)


def png(path, a):
    h, w = a.shape
    part = lambda k, d: struct.pack(">I", len(d)) + k + d + struct.pack(">I", zlib.crc32(k + d))
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + part(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 0, 0, 0, 0)) + part(b"IDAT", zlib.compress(np.insert(a, 0, 0, 1).astype(np.uint8).tobytes())) + part(b"IEND", b""))


def corners(b):
    a = np.empty(len(b.data.vertices) * 3, np.float32)
    b.data.vertices.foreach_get("co", a)
    return a.reshape(-1, 3).astype(float)


FILES = {}


def of_file(b, face, p):
    """The colour, linear, that the work's own file has at a point of its surface."""
    if b.name not in FILES:
        id_, i = re.sub(r"\.\d{3}$", "", b.name.removeprefix("work-")).rsplit("-", 1)    # Blender calls the second of the same name ".001": a work beside its enlargement
        d = BELLS / "works" / id_
        q = json.loads((d / "info.json").read_text())[int(i)]
        a = None
        if q["colour"]:
            k = bpy.data.images.load(str(d / q["colour"]), check_existing=False)
            k.scale(min(1024, k.size[0]), min(1024, k.size[1]))
            a = np.empty(k.size[0] * k.size[1] * 4, np.float32)
            k.pixels.foreach_get(a)
            a = a.reshape(k.size[1], k.size[0], 4)[..., :3]
            a = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
            bpy.data.images.remove(k)
        FILES[b.name] = a, np.array(q["base"][:3], float)
    a, base = FILES[b.name]
    if a is None:
        return base
    f = b.data.polygons[face]
    x, y, z = (np.array(b.data.vertices[v].co) for v in f.vertices)
    u, v, t = y - x, z - x, np.array(p) - x
    n = np.cross(u, v)
    n2 = max(n @ n, 1e-30)
    s, r = np.cross(t, v) @ n / n2, np.cross(u, t) @ n / n2
    uv = b.data.uv_layers["UVMap"].data
    g = sum(w * np.array(uv[l].uv) for w, l in zip((1 - s - r, s, r), f.loop_indices)) % 1
    return a[min(int(g[1] * len(a)), len(a) - 1), min(int(g[0] * a.shape[1]), a.shape[1] - 1)]


def masks(o, name, kind):
    """Which points of the picture show which work, and what stands before the others. For look.py."""
    w, h = S.render.resolution_x, S.render.resolution_y
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    M, half = np.array(o.matrix_world), math.tan(o.data.angle_x / 2)
    turn, eye = M[:3, :3], M[:3, 3]
    shift = (o.data.shift_x, o.data.shift_y)
    clear = lambda b: not b.visible_camera or b.name.startswith(("web-beam", "beam")) or any(m and m.name in CLEAR for m in b.data.materials)
    through = {b.name for b in S.collection.objects if b.type != "MESH" or clear(b)}
    of = {b.name: b["work"] for b in S.collection.objects if "work" in b}
    ids, said, far = np.zeros((h, w), np.uint8), [], np.full((h, w), np.inf)
    for n, q in enumerate(INFO.get("works", []), 1):
        mine = [b for b in S.collection.objects if of.get(b.name) == n]
        if not mine:
            continue
        P = np.concatenate([corners(b) for b in mine])
        c = (P - eye) @ turn
        c = c[c[:, 2] < -.05]
        if not len(c):
            continue
        x, y = ((c[:, 0] / -c[:, 2] / half / 2 - shift[0]) + .5) * w, (.5 - (c[:, 1] / -c[:, 2] / half / 2 - shift[1]) * w / h) * h
        x0, x1, y0, y1 = max(0, math.floor(x.min()) - 1), min(w, math.ceil(x.max()) + 1), max(0, math.floor(y.min()) - 1), min(h, math.ceil(y.max()) + 1)
        if x0 >= x1 or y0 >= y1:
            continue
        k = max(1, math.ceil(math.sqrt((x1 - x0) * (y1 - y0) / 12000)))
        would, seen, front, own_colour = 0, 0, {}, []
        for j in range(y0 + k // 2, y1, k):
            for i in range(x0 + k // 2, x1, k):
                d = turn @ np.array([((i + .5) / w - .5 + shift[0]) * 2 * half, (.5 - (j + .5) / h + shift[1] * w / h) * 2 * half * h / w, -1.0])
                d = Vector(d / np.linalg.norm(d))
                own = [((p - Vector(eye)).length, b.name, face, p) for b in mine for hit, p, _, face in [b.ray_cast(Vector(eye), d)] if hit]
                if not own:
                    continue
                would, (own, whose, face, where), at, stop = would + 1, min(own, key=lambda v: v[0]), .02, None
                while True:
                    hit, p, _, _, b, _ = S.ray_cast(deps, Vector(eye) + d * at, d, distance=max(own - at - .002, 1e-4))
                    if not hit:
                        break
                    if b.name not in through and of.get(b.name) != n:
                        stop = b.name
                        break
                    at = (p - Vector(eye)).length + 5e-4
                    if at >= own - .002:
                        break
                if stop:
                    front[stop] = front.get(stop, 0) + 1
                else:
                    seen += 1
                    if seen % 4 == 1 and (BELLS / "works" / q["id"] / "info.json").exists():
                        try:
                            own_colour.append(of_file(bpy.data.objects[whose], face, where))
                        except Exception as why:              # the rest of the judging does not hang on it
                            print("the colour of", whose, "in its file is not known:", repr(why), flush=True) if whose not in FILES else None
                            FILES.setdefault(whose, None)
                    a, b = slice(max(y0, j - k // 2), min(y1, j - k // 2 + k)), slice(max(x0, i - k // 2), min(x1, i - k // 2 + k))
                    closer = far[a, b] > own
                    ids[a, b][closer], far[a, b][closer] = n, own
        if would:
            said.append(dict(n=n, id=(f"{ME}-{q['spot']} {q['id']}" if "spot" in q else q["id"]) + (f" x{q['scale']:g}" if q.get("scale", 1) > 1 else ""), stand=q.get("spot", q["id"]), seen=round(seen / would, 3), file=np.mean(own_colour, 0).round(4).tolist() if own_colour else None, front=max(front, key=front.get).removeprefix("web-").removesuffix("~fine") if front else None))
    png(OUT / f"{name}.works.png", ids)
    (OUT / f"{name}.works.json").write_text(json.dumps(dict(kind=kind, works=said), indent=1), encoding="utf-8")


OUT = BELLS / "renders"
OUT.mkdir(exist_ok=True)
JUDGE = lambda q: q.get("judge") or next((k for a, k in (("door", "door"), ("entry", "door"), ("middle", "middle")) if q["name"] == a), None)
SHOTS = ARG.get("shots", [])
if ARG.get("judge"):
    SHOTS = [{**q, "size": [960, 540], "samples": 24, "seconds": 45} for q in SHOTS if JUDGE(q)]
ONLY = [x for x in os.environ.get("METAL_BAKE", "").split(",") if x]
if "bake" in DO and ARG.get("bake") and (not ONLY or "light" in ONLY):
    bake(ARG["bake"])
for q in ARG.get("captures", []) if "bake" in DO else []:
    if not ONLY or q["file"] in ONLY:
        capture(q)
EMPTY = []
for q in SHOTS[PART[0]::PART[1]] if "shots" in DO else []:
    cam = bpy.data.cameras.new(q["name"])
    o = bpy.data.objects.new(q["name"], cam)
    e = np.array(q.get("eye", [0, 0, 0]), float)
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
    S.render.resolution_x, S.render.resolution_y = q.get("size", [1280, 720])
    c.samples = q.get("samples", ARG.get("samples", 32))
    c.time_limit = q.get("seconds", ARG.get("seconds", 240)) if CARD == "CPU" else 0
    im = S.render.image_settings
    t = time.time()
    im.file_format, im.color_mode, im.color_depth, im.exr_codec = "OPEN_EXR", "RGB", "32", "ZIP"
    S.render.filepath = str(OUT / f"{q['name']}.exr")
    bpy.ops.render.render(write_still=True)
    a = pixels(OUT / f"{q['name']}.exr")[..., :3]
    if not np.isfinite(a).all() or a.max() < .01 or a.std() < .001:
        EMPTY.append(q["name"])
    (OUT / f"{q['name']}.exr").unlink()
    f = finish(a, q)
    k = bpy.data.images.new("done", f.shape[1], f.shape[0], alpha=False, float_buffer=True)
    k.pixels.foreach_set(np.dstack([f, np.ones(f.shape[:2])]).astype(np.float32).ravel())
    im.file_format, im.color_mode, im.color_depth = "PNG", "RGB", "8"
    S.view_settings.exposure = EXPOSURE[q["name"]]
    k.save_render(str(OUT / f"{q['name']}.png"), scene=S)
    bpy.data.images.remove(k)
    if JUDGE(q) and INFO.get("works") and ARG.get("works", True):
        t2 = time.time()
        try:
            masks(o, q["name"], JUDGE(q))
            print("which works are seen", q["name"], round(time.time() - t2, 1), "s", flush=True)
        except Exception as why:
            print("which works are seen", q["name"], "IS NOT KNOWN:", repr(why), flush=True)
    print("SHOT", q["name"], round(time.time() - t, 1), "s", "mean", a.mean((0, 1)).round(3), "p50 p99", np.percentile(a.mean(2), [50, 99, 99.9]).round(3), flush=True)


def peak():
    try:
        import resource
        return round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 2 ** 20, 2)
    except ImportError:
        return "not measured"


print("peak memory GB", peak(), flush=True)
if EMPTY:
    raise SystemExit("empty pictures: " + ", ".join(EMPTY))
