import json
import math
import os
import sys
import time
from pathlib import Path

import bpy
import numpy as np

HERE = Path(__file__).resolve().parents[1]
ARG = json.loads(Path(sys.argv[sys.argv.index("--") + 1]).read_text(encoding="utf-8"))
S = bpy.context.scene
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
up = lambda P: np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1)
IMAGES = {}


def picture(path, data=True, size=None):
    key = (str(path), data)
    if key not in IMAGES:
        im = bpy.data.images.load(str(path), check_existing=False)
        if size and im.size[0] > size:
            im.scale(size, max(1, im.size[1] * size // im.size[0]))
            im.pack()
        im.colorspace_settings.name = "Non-Color" if data else "sRGB"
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

    def ramp(self, v, a, b, lo=0.0, hi=1.0):
        n = self.t.nodes.new("ShaderNodeMapRange")
        n.interpolation_type = "SMOOTHSTEP"
        for s, q in zip(n.inputs, (v, a, b, lo, hi)):
            self.put(s, q)
        return n.outputs[0]

    def uv(self):
        return self.t.nodes.new("ShaderNodeTexCoord").outputs["UV"]

    def attr(self, name):
        n = self.t.nodes.new("ShaderNodeAttribute")
        n.attribute_name = name
        return n.outputs["Fac"]

    def tex(self, path, v, data=True, ext="REPEAT", interp="Cubic", size=None):
        n = self.t.nodes.new("ShaderNodeTexImage")
        n.image = picture(path, data, size)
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
        n.inputs["Scale"].default_value = (1 / size, 1 / size, 1)
        n.inputs["Rotation"].default_value = (0, 0, turn)
        n.inputs["Location"].default_value = (*move, 0)
        return n.outputs[0]

    def bend(self, sx, sy):
        n = self.t.nodes.new("ShaderNodeCombineXYZ")
        self.put(n.inputs[0], self.math("MULTIPLY", sx, -1))
        self.put(n.inputs[1], self.math("MULTIPLY", sy, -1))
        n.inputs[2].default_value = 1
        v = self.vec("NORMALIZE", n.outputs[0])
        v = self.vec("MULTIPLY_ADD", v, (.5, .5, .5))
        v.node.inputs[2].default_value = (.5, .5, .5)
        q = self.t.nodes.new("ShaderNodeNormalMap")
        self.put(q.inputs["Color"], v)
        return q.outputs[0]

    def slope(self, name, uv, tile, amp=1.0, K=0.5, turn=0.0, move=(0, 0)):
        c = self.split(self.tex(HERE / f"skins/{name}.png", self.place(uv, tile, turn, move)).outputs[0])
        f = lambda s: self.math("MULTIPLY", self.math("SUBTRACT", s, .5), 2 * K * amp) if not isinstance(amp, bpy.types.NodeSocket) else self.math("MULTIPLY", self.math("MULTIPLY", self.math("SUBTRACT", s, .5), 2 * K), amp)
        a, b = f(c[0]), f(c[1])
        if turn:
            ct, st = math.cos(turn), math.sin(turn)
            a, b = self.math("ADD", self.math("MULTIPLY", a, ct), self.math("MULTIPLY", b, st)), self.math("SUBTRACT", self.math("MULTIPLY", b, ct), self.math("MULTIPLY", a, st))
        return a, b, c[2]

    def tile(self, name, uv):
        q = TILES[name]
        m = self.t.nodes.new("ShaderNodeMapping")
        self.put(m.inputs[0], uv)
        m.inputs["Scale"].default_value = (1 / q["tile"][0], 1 / q["tile"][1], 1)
        d = HERE / "skins/tiles"
        c = self.tex(d / f"{name}-colour.png", m.outputs[0], False, interp="Linear").outputs[0]
        r = self.split(self.tex(d / f"{name}-shine.png", m.outputs[0], interp="Linear").outputs[0])
        s = self.split(self.tex(d / f"{name}-slope.png", m.outputs[0]).outputs[0])
        f = lambda v: self.math("MULTIPLY", self.math("SUBTRACT", v, .5), 2 * q["slope"])
        return c, r[0], r[1], f(s[0]), f(s[1]), s[2], r[2]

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
            n.inputs["Emission Strength"].default_value = power
        self.link(n.outputs[0], self.out.inputs[0])
        return n


TILES = json.loads((HERE / "skins/tiles/tiles.json").read_text())
RIM = {"brass": ((.910, .740, .400), 0), "copper": ((.93, .56, .42), .03), "iron": ((.155, .150, .148), .20), "bronze": ((.56, .39, .22), .10), "silver": ((.955, .938, .895), .02), "gold": ((1.0, .742, .318), 0), "black": ((.34, .235, .145), .09)}
SHAPES = HERE / ARG.get("shapes", "shapes")
FLAME, WARM, LANTERN, PANE = (tuple(ARG.get(k, v)) for k, v in (("flameColour", (1, .62, .30)), ("spotColour", (1, .90, .78)), ("lanternColour", (1, .74, .50)), ("paneColour", (.55, .72, 1.0))))
F0 = {"copper": (.955, .638, .538), "brass": (.910, .760, .425), "bronze": (.850, .640, .410), "bell": (.840, .690, .470), "silver": (.972, .955, .910), "gold": (1.0, .766, .336), "iron": (.500, .495, .490)}
times = lambda c, k: tuple(q * w for q, w in zip(c, k)) if hasattr(k, "__len__") else tuple(q * k for q in c)


def skin(kind):
    n = Nodes(kind)
    if kind == "sky":
        b = n.bsdf((0, 0, 0), 0, 1, emit=PANE, power=ARG.get("panes", 9.0))
        way = n.t.nodes.new("ShaderNodeLightPath")
        n.put(b.inputs["Emission Color"], n.mix(way.outputs["Is Camera Ray"], (*PANE, 1), (*ARG.get("paneSeen", (.008, .018, .045)), 1)))
        return n.m
    if kind == "ember":
        way, e = n.t.nodes.new("ShaderNodeLightPath"), n.t.nodes.new("ShaderNodeEmission")
        n.put(e.inputs[0], (*FLAME, 1))
        n.put(e.inputs[1], ARG.get("ember", 18.0) if ARG.get("room") else n.math("ADD", ARG.get("ember", 18.0), n.math("MULTIPLY", way.outputs["Is Camera Ray"], 5.0 - ARG.get("ember", 18.0))))
        n.link(e.outputs[0], n.out.inputs[0])
        return n.m
    rim = kind.startswith("rim-")
    c, rough, metal, sx, sy, h, free = n.tile("rim" if rim else kind, n.uv())
    if rim:
        tint, more = RIM[kind[4:]]
        c, rough = n.vec("MULTIPLY", c, tint), n.math("ADD", rough, more)
    n.bsdf(c, metal, rough, n.bend(sx, sy), spec=.6 if kind in ("stone", "floor") else .5, alpha=free if kind == "lantern" else None)
    return n.m


def mesh(name, P, N, T, I, mat, E=None):
    m = bpy.data.meshes.new(name)
    m.vertices.add(len(P)); m.loops.add(len(I) * 3); m.polygons.add(len(I))
    m.vertices.foreach_set("co", up(P).astype(np.float32).ravel())
    m.loops.foreach_set("vertex_index", I.astype(np.int32).ravel())
    m.polygons.foreach_set("loop_start", np.arange(0, len(I) * 3, 3, dtype=np.int32))
    uv = m.uv_layers.new(name="UVMap")
    uv.data.foreach_set("uv", T[I.ravel()].astype(np.float32).ravel())
    if E is not None:
        a = m.attributes.new("E", "FLOAT", "POINT")
        a.data.foreach_set("value", E.astype(np.float32))
    m.update()
    m.polygons.foreach_set("use_smooth", np.ones(len(I), bool))
    m.normals_split_custom_set_from_vertices(up(N).astype(np.float32))
    m.materials.append(mat)
    o = bpy.data.objects.new(name, m)
    S.collection.objects.link(o)
    return o


WORK = ARG.get("workSize", 4096)


def work(key, spot):
    d = HERE / "kit" / key
    z, info = np.load(d / "mesh.npz"), json.loads((d / "info.json").read_text(encoding="utf-8"))
    P, N, T, I, M = z["P"], z["N"], z["T"].copy(), z["I"], z["M"]
    T[:, 1] = 1 - T[:, 1]
    k = spot.get("scale", 1)
    a = math.radians(spot.get("turn", 0))
    R = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
    Q = P * k @ R.T + np.array([spot["x"], spot["y"], spot["z"]])
    NN = N @ R.T
    for i, q in enumerate(info["materials"]):
        t = I[M == i]
        if not len(t):
            continue
        n = Nodes(f"{key}-{i}")
        uv = n.uv()
        look = LOOK.get(key, {})
        file = lambda kind: d / f"{i}_{look.get('files', {}).get(kind, kind)}.png"
        q = {**q, "pics": {**{x: 0 for x in q["pics"] if not ("files" in look and x in ("gloss", "specular"))}, **look.get("files", {})}}
        z = WORK if key == "6862a3c6" else WORK // 2
        c = n.tex(file("colour"), uv, False, interp="Linear", size=z).outputs[0]
        if "gain" in look or "gamma" in look:
            g = n.t.nodes.new("ShaderNodeGamma"); n.put(g.inputs[0], c); g.inputs[1].default_value = look.get("gamma", 1); c = n.vec("MULTIPLY", g.outputs[0], look.get("gain", (1, 1, 1)))
        metal = n.tex(file("metal"), uv, interp="Linear", size=z).outputs[0] if "metal" in q["pics"] else look.get("metal", .9)
        rough = n.tex(file("rough"), uv, interp="Linear", size=z).outputs[0] if "rough" in q["pics"] else look.get("rough", .32)
        if "gloss" in q["pics"]:
            rough = n.math("SUBTRACT", 1.0, n.tex(file("gloss"), uv, interp="Linear").outputs[0])
            sp = n.tex(file("specular"), uv, False, interp="Linear").outputs[0]
            c, metal = n.vec("ADD", sp, n.vec("SCALE", c, scale=look.get("diffuse", .35))), look.get("metal", .92)
        if "metalAs" in look:
            metal = look["metalAs"]
        if "roughGain" in look:
            rough = n.math("ADD", n.math("MULTIPLY", rough, look["roughGain"][0]), look["roughGain"][1])
        normal = None
        if "relief" in q["pics"]:
            nm = n.t.nodes.new("ShaderNodeNormalMap")
            n.put(nm.inputs["Color"], n.tex(file("relief"), uv, interp="Linear", size=z).outputs[0])
            normal = nm.outputs[0]
        n.bsdf(c, metal, rough, normal)
        mesh(f"{key}-{i}", Q, NN, T, t, n.m)


def flames(lamps, power):
    t = np.linspace(0, 1, 12)
    r = .0062 * np.sin(np.pi * t ** .62) ** .9 * (1 - t * .35)
    h = .038 * t
    a = np.linspace(0, 2 * np.pi, 13)
    P = np.stack([(r[:, None] * np.sin(a)[None]), np.repeat(h[:, None], 13, 1), r[:, None] * np.cos(a)[None]], -1).reshape(-1, 3)
    I = np.concatenate([[[i * 13 + j, i * 13 + j + 1, (i + 1) * 13 + j + 1], [i * 13 + j, (i + 1) * 13 + j + 1, (i + 1) * 13 + j]] for i in range(11) for j in range(12)])
    fire = {}
    for f in sorted({round(float(q[5]), 3) for q in lamps}):
        n = Nodes(f"flame{f}")
        e = n.t.nodes.new("ShaderNodeEmission")
        e.inputs[0].default_value = (*FLAME, 1)
        e.inputs[1].default_value = power * f
        if ARG.get("room"):
            n.link(e.outputs[0], n.out.inputs[0])
        else:
            see, way, mix = n.t.nodes.new("ShaderNodeEmission"), n.t.nodes.new("ShaderNodeLightPath"), n.t.nodes.new("ShaderNodeMixShader")
            y = n.split(n.uv())[1]
            n.put(see.inputs[0], n.mix(n.ramp(y, .004, .034), (1, .60, .20, 1), (1, .30, .055, 1)))
            see.inputs[1].default_value = ARG.get("seen", 7.0)
            n.link(way.outputs["Is Camera Ray"], mix.inputs[0])
            n.link(e.outputs[0], mix.inputs[1])
            n.link(see.outputs[0], mix.inputs[2])
            n.link(mix.outputs[0], n.out.inputs[0])
        fire[f] = mesh("flame", P, P * 0 + [0, 1, 0], P[:, :2], I, n.m).data
    b = np.array([(0, .000), (.030, .000), (.040, .010), (.044, .020), (.041, .0215), (.036, .012), (.026, .006), (0, .005)])
    B = np.stack([b[:, :1] * np.sin(a)[None], np.repeat(b[:, 1:], 13, 1), b[:, :1] * np.cos(a)[None]], -1).reshape(-1, 3)
    J = np.concatenate([[[i * 13 + j, i * 13 + j + 1, (i + 1) * 13 + j + 1], [i * 13 + j, (i + 1) * 13 + j + 1, (i + 1) * 13 + j]] for i in range(7) for j in range(12)])
    brass = mats.get("clapper") or skin("clapper")
    m2 = mesh("bowl", B, np.repeat([[0, 1, 0]], len(B), 0), B[:, [0, 2]], J, brass).data
    m2.polygons.foreach_set("use_smooth", np.ones(len(J), bool))
    m2.normals_split_custom_set_from_vertices(np.zeros((len(B), 3), np.float32))
    for o in list(S.collection.objects):
        if o.name.split(".")[0] in ("flame", "bowl"):
            bpy.data.objects.remove(o)
    for i, (x, y, z, _, k, f, _) in enumerate(lamps):
        o = bpy.data.objects.new(f"flame{i}", fire[round(float(f), 3)]); o.location = (x, -z, y + .017 * k); o.scale = (k, k, k * (1 + .12 * math.sin(i * 2.4))); S.collection.objects.link(o)
        o = bpy.data.objects.new(f"bowl{i}", m2); o.location = (x, -z, y); o.scale = (k, k, k); S.collection.objects.link(o)


def world(w):
    W = bpy.data.worlds.new("dusk")
    S.world = W
    W.use_nodes = True
    t = W.node_tree
    bg = t.nodes["Background"]
    c = t.nodes.new("ShaderNodeTexCoord")
    s = t.nodes.new("ShaderNodeSeparateXYZ")
    r = t.nodes.new("ShaderNodeValToRGB")
    m = t.nodes.new("ShaderNodeMapRange")
    t.links.new(c.outputs["Generated"], s.inputs[0])
    t.links.new(s.outputs[2], m.inputs[0])
    m.inputs[1].default_value, m.inputs[2].default_value = -1, 1
    t.links.new(m.outputs[0], r.inputs[0])
    e = r.color_ramp.elements
    for p, col in ((0, (.030, .040, .062)), (.34, (.050, .068, .105)), (.46, (.13, .15, .20)), (.505, (.62, .42, .31)), (.54, (.36, .34, .42)), (.66, (.070, .12, .26)), (1, (.012, .028, .085))):
        q = e.new(p) if p not in (0, 1) else e[0 if p == 0 else -1]
        q.color = (*col, 1)
    t.links.new(r.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = w


STANDS = json.loads((HERE / "make/stands.json").read_text(encoding="utf-8"))
LOOK = STANDS["look"]
t0 = time.time()
mats, PARTS = {}, set()
only = ARG.get("only")
swing = math.radians(ARG.get("doors", 0))
for f in sorted(SHAPES.glob("*.npz")):
    if any(f.stem.startswith(q) for q in ARG.get("without", ["post", "bowls"])):
        continue
    z = np.load(f)
    k = str(z["skin"])
    if k not in mats:
        mats[k] = skin(k)
    P, N = z["P"], z["N"]
    if swing and f.stem.startswith("door"):
        s, side = (-1 if f.stem[4] == "0" else 1), (-1 if f.stem[5] == "l" else 1)
        hinge = np.array([side * -s * .70, 0, s * 11.86])
        a = -side * swing
        M = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
        P, N = (P - hinge) @ M.T + hinge, N @ M.T
    mesh(f.stem, P, N, z["T"], z["I"], mats[k])
    PARTS.add(f.stem)
    z.close()
flames(np.load(SHAPES / "lamps.npy"), ARG.get("flame", 900.0))
for q in STANDS["works"]:
    if only is not None and q["key"] not in only:
        continue
    work(q["key"], q)
em = bpy.data.lights.new("lantern", "POINT")
em.energy, em.shadow_soft_size, em.color = ARG.get("lantern", 500.0), .006, LANTERN
o = bpy.data.objects.new("lantern-light", em); o.location = (0, 0, 6.10)
if not ARG.get("bare"):
    S.collection.objects.link(o)
    lid = bpy.data.materials.new("under")
    lid.diffuse_color = (0, 0, 0, 1)
    lid.use_nodes = True
    lid.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0, 0, 0, 1)
    q = np.linspace(0, 2 * np.pi, 65)[:-1]
    mesh("under", np.r_[np.stack([14 * np.sin(q), 0 * q - .97, -14 * np.cos(q)], 1), [[0, -.97, 0]]], np.repeat([[0, 1.0, 0]], 65, 0), np.zeros((65, 2)), np.array([[i, (i + 1) % 64, 64] for i in range(64)]), lid)
from mathutils import Vector

sys.path.insert(0, str(HERE / "make"))
import beams


def hidden(q):
    at, to = np.array(q["at"], float), np.array(q["to"], float)
    d, e, spot = to - at, max(q["power"]), "cone" in q
    L = bpy.data.lights.new(q.get("name", "beam"), "SPOT" if spot else "AREA")
    L.energy, L.color = e * ARG.get("spots", 1.0), tuple(v / e for v in q["power"])
    if spot:
        L.spot_size, L.spot_blend, L.shadow_soft_size = math.radians(q["cone"]), q.get("blend", .5), q.get("soft", .035)
    else:
        L.shape, (L.size, L.size_y), L.spread = "RECTANGLE", q["size"], math.radians(q.get("spread", 180))
    o = bpy.data.objects.new(q.get("name", "beam"), L)
    o.location = (at[0], -at[2], at[1])
    o.rotation_euler = Vector((d[0], -d[2], d[1])).to_track_quat("-Z", "Y").to_euler()
    o.visible_camera = False
    S.collection.objects.link(o)


for q in json.loads((SHAPES / "beams.json").read_text(encoding="utf-8")) if (SHAPES / "beams.json").exists() else [] if ARG.get("bare") else beams.crown(STANDS, beams.tips_of(SHAPES), WARM):
    hidden(q)
world(ARG.get("world", 1.0))
print("built in", round(time.time() - t0, 1), "s")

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
c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transparent_max_bounces = 10, 4, 8, 16
c.sample_clamp_indirect, c.blur_glossy = ARG.get("clamp", 12.0), .15
c.caustics_reflective = True
S.view_settings.view_transform = "AgX"
S.view_settings.look = ARG.get("lookName", "AgX - High Contrast")
S.render.image_settings.file_format = "PNG"
S.render.use_persistent_data = True
if ARG.get("textures") or "room" in ARG:
    S.render.use_simplify, c.texture_limit_render = True, str(ARG.get("textures", 2048))
    print("built with skins of at most", c.texture_limit_render, flush=True)


def peak():
    import ctypes
    from ctypes import wintypes
    class Count(ctypes.Structure):
        _fields_ = [("cb", wintypes.DWORD), ("faults", wintypes.DWORD)] + [(k, ctypes.c_size_t) for k in "abcdefgh"]
    n = Count()
    n.cb = ctypes.sizeof(n)
    ctypes.windll.kernel32.GetCurrentProcess.restype = wintypes.HANDLE
    ctypes.windll.psapi.GetProcessMemoryInfo(wintypes.HANDLE(ctypes.windll.kernel32.GetCurrentProcess()), ctypes.byref(n), n.cb)
    return f"at most {n.a / 2 ** 30:.1f} GB held, {n.h / 2 ** 30:.1f} GB reserved"


def quiet(on):
    c.use_denoising, c.use_adaptive_sampling = on, on
    c.pixel_filter_type, c.filter_width = ("BLACKMAN_HARRIS", 1.5) if on else ("BOX", .01)


def pixels(path):
    im = bpy.data.images.load(str(path), check_existing=False)
    im.colorspace_settings.name = "Non-Color"
    a = np.empty(len(im.pixels), np.float32)
    im.pixels.foreach_get(a)
    w, h = im.size
    bpy.data.images.remove(im)
    return a.reshape(h, w, -1)


def panorama(q):
    out = HERE / "caps"
    out.mkdir(exist_ok=True)
    cam = bpy.data.cameras.new(q["name"])
    cam.type = "PANO"
    (cam if hasattr(cam, "panorama_type") else cam.cycles).panorama_type = "EQUIRECTANGULAR"
    cam.clip_start = .01
    o = bpy.data.objects.new(q["name"], cam)
    e = q["at"]
    o.location, o.rotation_euler = (e[0], -e[2], e[1]), (math.pi / 2, 0, 0)
    S.collection.objects.link(o)
    S.camera = o
    gone = [x for x in S.collection.objects if any(x.name.startswith(k) for k in q.get("hide", []))]
    if q.get("noShelfLamps"):
        gone += [x for x in S.collection.objects if x.name[:5] in ("flame", "bowl1") and int("".join(ch for ch in x.name.split(".")[0] if ch.isdigit()) or 0) >= 108]
    for x in gone:
        x.hide_render = True
    a0, b0 = q.get("unseen", (0, 0))
    for i in range(a0, b0):
        bpy.data.objects[f"flame{i}"].visible_camera = False
    w = q.get("wide", 2048)
    S.render.resolution_x, S.render.resolution_y = w, w // 2
    im = S.render.image_settings
    im.file_format, im.color_mode, im.color_depth, im.exr_codec = "OPEN_EXR", "RGB", "32", "ZIP"
    t = time.time()
    c.samples = q.get("samples", 256)
    quiet(True)
    if q.get("onlyFar"):
        a = np.load(out / f"{q['name']}.npz")["rgb"].astype(np.float32)
    else:
        S.render.filepath = str(out / "t.exr")
        bpy.ops.render.render(write_still=True)
        a = pixels(out / "t.exr")[..., :3]
    L = bpy.context.view_layer
    L.material_override = FAR
    c.samples = 1
    quiet(False)
    S.render.resolution_x, S.render.resolution_y = q.get("farWide", 2048), q.get("farWide", 2048) // 2
    S.render.filepath = str(out / "d.exr")
    bpy.ops.render.render(write_still=True)
    d = pixels(out / "d.exr")[..., 0]
    L.material_override = None
    quiet(True)
    np.savez(out / f"{q['name']}.npz", rgb=np.minimum(a, 60000).astype(np.float16), far=np.where(d < .01, 80, d).astype(np.float16), at=np.array(e, np.float32))
    for x in gone:
        x.hide_render = False
    for i in range(a0, b0):
        bpy.data.objects[f"flame{i}"].visible_camera = True
    print("CAP", q["name"], a.shape, "seconds", round(time.time() - t, 1), "max", round(float(a.max()), 1), "mean", a.mean((0, 1)).round(3), "far", np.percentile(d, [1, 50, 99]).round(2), "hidden", len(gone), flush=True)


def far():
    n = Nodes("far")
    k = n.t.nodes.new("ShaderNodeCameraData")
    e = n.t.nodes.new("ShaderNodeEmission")
    n.link(k.outputs["View Distance"], e.inputs["Strength"])
    n.link(e.outputs[0], n.out.inputs[0])
    return n.m


def light_map(q):
    out = HERE / "bake"
    out.mkdir(exist_ok=True)
    o = bpy.data.objects[q["object"]]
    m = o.data
    base = m.uv_layers["UVMap"]
    uv = np.empty(len(m.loops) * 2, np.float32)
    base.data.foreach_get("uv", uv)
    uv = uv.reshape(-1, 2) * np.array(q["scale"]) + np.array(q["move"])
    lay = m.uv_layers.new(name="light")
    lay.data.foreach_set("uv", uv.astype(np.float32).ravel())
    m.uv_layers.active = lay
    mat = m.materials[0].copy()
    m.materials[0] = mat
    im = bpy.data.images.new("bake-" + q["object"], q["size"][0], q["size"][1], alpha=False, float_buffer=True)
    k = mat.node_tree.nodes.new("ShaderNodeTexImage")
    k.image = im
    mat.node_tree.nodes.active = k
    for u in mat.node_tree.nodes:
        if u.type == "TEX_COORD":
            v = mat.node_tree.nodes.new("ShaderNodeUVMap")
            v.uv_map = "UVMap"
            for l in list(u.outputs["UV"].links):
                mat.node_tree.links.new(v.outputs[0], l.to_socket)
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    t = time.time()
    c.samples = q.get("samples", 512)
    c.use_denoising = True
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=6, use_clear=True)
    a = np.empty(len(im.pixels), np.float32)
    im.pixels.foreach_get(a)
    a = a.reshape(q["size"][1], q["size"][0], -1)[..., :3]
    np.save(out / f"{q['object']}.npy", a.astype(np.float16))
    print("BAKE", q["object"], a.shape, "seconds", round(time.time() - t, 1), "percentiles", np.percentile(a, [5, 50, 95, 99.9]).round(3), flush=True)


def room(q):
    out = HERE / q.get("out", "room")
    out.mkdir(exist_ok=True)
    for x in list(S.collection.objects):
        if x.name.startswith("bowl") or (x.type == "MESH" and x.name.split(".")[0] in PARTS):
            bpy.data.objects.remove(x)
    names = [f for f in sorted(SHAPES.glob("*.npz")) if f.stem != "post" and not any(f.stem.startswith(k) for k in q.get("skip", []))]
    P, N, T, I, L, M, kinds, at = [], [], [], [], [], [], [], 0
    for f in names:
        z = np.load(f)
        k = str(z["skin"])
        if k not in kinds:
            kinds.append(k)
        for a, b in zip((P, N, T, L), "PNTL"):
            a.append(z[b])
        I.append(z["I"] + at)
        M.append(np.full(len(z["I"]), kinds.index(k)))
        at += len(z["P"])
    P, N, T, I, L, M = (np.concatenate(v) for v in (P, N, T, I, L, M))
    o = mesh("whole", P, N, T, I, mats[kinds[0]])
    m = o.data
    for k in kinds[1:]:
        m.materials.append(mats.get(k) or skin(k))
    m.polygons.foreach_set("material_index", M.astype(np.int32))
    lay = m.uv_layers.new(name="light")
    lay.data.foreach_set("uv", L[I.ravel()].astype(np.float32).ravel())
    if q.get("light"):
        n = q["light"]
        im = bpy.data.images.new("light", n, n, alpha=False, float_buffer=True)
        undo = []
        for mat in m.materials:
            tr = mat.node_tree
            a = next(x for x in tr.nodes if x.type == "OUTPUT_MATERIAL")
            old = a.inputs[0].links[0].from_socket
            mix, way, white = tr.nodes.new("ShaderNodeMixShader"), tr.nodes.new("ShaderNodeLightPath"), tr.nodes.new("ShaderNodeBsdfDiffuse")
            white.inputs[0].default_value = (1, 1, 1, 1)
            tr.links.new(way.outputs["Is Camera Ray"], mix.inputs[0])
            tr.links.new(old, mix.inputs[1])
            tr.links.new(white.outputs[0], mix.inputs[2])
            tr.links.new(mix.outputs[0], a.inputs[0])
            for u in tr.nodes:
                if u.type == "TEX_COORD":
                    v = tr.nodes.new("ShaderNodeUVMap")
                    v.uv_map = "UVMap"
                    for l in list(u.outputs["UV"].links):
                        tr.links.new(v.outputs[0], l.to_socket)
            k = tr.nodes.new("ShaderNodeTexImage")
            k.image = im
            tr.nodes.active = k
            undo.append((tr, old, a))
        m.uv_layers.active = lay
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        t = time.time()
        parts = q.get("parts", 1)
        c.samples = math.ceil(q.get("samples", 256) / parts)
        quiet(False)
        c.use_adaptive_sampling = False
        born, took = max(f.stat().st_mtime for f in [*SHAPES.glob("*.npz"), SHAPES / "lamps.npy"]), 0
        held = [out / f"light-part-{i}.npy" for i in range(parts)]
        for i, f in enumerate(held):
            if f.exists() and f.stat().st_mtime > born:
                continue
            if took and time.time() + took * 1.15 > float(os.environ.get("UNTIL", "inf")):
                break
            t1, c.seed = time.time(), i
            bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=4, margin_type="EXTEND", use_clear=True)
            a = np.empty(len(im.pixels), np.float32)
            im.pixels.foreach_get(a)
            np.save(out / "part.npy", a.reshape(n, n, -1)[..., :3].astype(np.float16))
            (out / "part.npy").replace(f)
            took = time.time() - t1
            print("BAKE part", i + 1, "of", parts, round(took, 1), "s", flush=True)
        c.seed = 0
        done = [f for f in held if f.exists() and f.stat().st_mtime > born]
        if len(done) < parts:
            print("BAKE stopped with", len(done), "of", parts, "parts kept", flush=True)
            raise SystemExit(3)
        a = sum(np.load(f).astype(np.float32) for f in done) / parts
        np.save(out / "light-raw.npy", a.astype(np.float16))
        for f in done:
            f.unlink()
        print("BAKE", a.shape, "seconds", round(time.time() - t, 1), "percentiles", np.percentile(a, [5, 50, 95, 99.9]).round(3), flush=True)
        for tr, old, a in undo:
            tr.links.new(old, a.inputs[0])
        bpy.data.images.remove(im)
    quiet(True)
    for x in S.collection.objects:
        if x.name[:8] in {w["key"] for w in STANDS["works"]}:
            x.hide_render = True
    for i, e in enumerate(q.get("caps", [])):
        w = q.get("wide", 4096)
        cam = bpy.data.cameras.new(f"cap{i}")
        cam.type = "PANO"
        (cam if hasattr(cam, "panorama_type") else cam.cycles).panorama_type = "EQUIRECTANGULAR"
        cam.clip_start = .01
        o = bpy.data.objects.new(f"cap{i}", cam)
        o.location, o.rotation_euler = (e[0], -e[2], e[1]), (math.pi / 2, 0, 0)
        S.collection.objects.link(o)
        S.camera = o
        S.render.resolution_x, S.render.resolution_y = w, w // 2
        im = S.render.image_settings
        im.file_format, im.color_mode, im.color_depth, im.exr_codec = "OPEN_EXR", "RGB", "32", "ZIP"
        t = time.time()
        c.samples = q.get("capSamples", 512)
        S.render.filepath = str(out / "t.exr")
        bpy.ops.render.render(write_still=True)
        a = pixels(out / "t.exr")[..., :3]
        np.save(out / f"cap-{i + 1}.npy", np.minimum(a, 60000).astype(np.float16))
        print("CAP", i + 1, a.shape, "seconds", round(time.time() - t, 1), "max", round(float(a.max()), 1), "mean", a.mean((0, 1)).round(3), flush=True)


def cookie(q):
    W = bpy.data.worlds.new("white")
    W.use_nodes = True
    W.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1)
    old, S.world = S.world, W
    gone = [x for x in S.collection.objects if x.name != "lantern" and not x.hide_render]
    for x in gone:
        x.hide_render = True
    m = bpy.data.objects["lantern"].data.materials[0]
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    for l in list(b.inputs["Base Color"].links):
        m.node_tree.links.remove(l)
    b.inputs["Base Color"].default_value = (0, 0, 0, 1)
    b.inputs["Metallic"].default_value = 0
    b.inputs["Specular IOR Level"].default_value = 0
    cam = bpy.data.cameras.new("cookie")
    cam.type = "PANO"
    (cam if hasattr(cam, "panorama_type") else cam.cycles).panorama_type = "EQUIRECTANGULAR"
    cam.clip_start = .01
    o = bpy.data.objects.new("cookie", cam)
    o.location, o.rotation_euler = (0, 0, 5.56), (math.pi / 2, 0, 0)
    S.collection.objects.link(o)
    S.camera = o
    S.render.resolution_x, S.render.resolution_y = 4096, 2048
    im = S.render.image_settings
    im.file_format, im.color_mode, im.color_depth = "OPEN_EXR", "RGB", "32"
    c.samples = 16
    quiet(False)
    S.render.filepath = str(HERE / "caps/cookie.exr")
    bpy.ops.render.render(write_still=True)
    a = pixels(HERE / "caps/cookie.exr")[..., 0]
    np.save(HERE / "caps/cookie.npy", np.clip(a, 0, 1).astype(np.float16))
    print("COOKIE", a.shape, a.min(), a.max(), a.mean().round(4), flush=True)
    raise SystemExit


FAR = far() if ARG.get("panos") else None
if ARG.get("cookie"):
    cookie(ARG["cookie"])
for q in ARG.get("bakes", []):
    light_map(q)
for q in ARG.get("panos", []):
    panorama(q)
if ARG.get("room"):
    room(ARG["room"])
S.render.image_settings.file_format = "PNG"
S.render.image_settings.color_mode, S.render.image_settings.color_depth = "RGB", "8"
for q in ARG.get("shots", []):
    cam = bpy.data.cameras.new(q["name"])
    o = bpy.data.objects.new(q["name"], cam)
    e, g = np.array(q["eye"], float), np.array(q["at"], float)
    o.location = (e[0], -e[2], e[1])
    d = g - e
    from mathutils import Vector
    o.rotation_euler = Vector((d[0], -d[2], d[1])).to_track_quat("-Z", "Y").to_euler()
    S.collection.objects.link(o)
    cam.sensor_fit = "VERTICAL"
    cam.angle_y = math.radians(q.get("fov", 42))
    cam.clip_start = .02
    S.camera = o
    S.render.resolution_x, S.render.resolution_y = q.get("size", [1280, 720])
    c.samples = q.get("samples", 128)
    S.view_settings.exposure = q.get("exposure", ARG.get("exposure", 0))
    for x in S.collection.objects:
        if x.name.startswith(("spot", "wash", "beam", "lantern-light", "flame")):
            x.hide_render = any(x.name.startswith(w) for w in q.get("off", []))
    S.render.filepath = str(HERE / "renders" / f"{q['name']}.png")
    t = time.time()
    if ARG.get("linear"):
        im = S.render.image_settings
        im.file_format, im.color_mode, im.color_depth = "OPEN_EXR", "RGB", "32"
        S.render.filepath = str(HERE / "renders/t.exr")
        bpy.ops.render.render(write_still=True)
        a = pixels(HERE / "renders/t.exr")[..., :3]
        np.save(HERE / "renders" / f"{q['name']}.npy", a[::-1].astype(np.float16))
        im.file_format, im.color_mode, im.color_depth = "PNG", "RGB", "8"
        k = bpy.data.images.load(str(HERE / "renders/t.exr"), check_existing=False)
        k.save_render(str(HERE / "renders" / f"{q['name']}.png"), scene=S)
        bpy.data.images.remove(k)
    else:
        bpy.ops.render.render(write_still=True)
    print("SHOT", q["name"], round(time.time() - t, 1), "s", flush=True)
print("OUT", peak(), flush=True)
