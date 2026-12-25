import json
import math
import struct
import sys
import time
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

HERE = Path(__file__).resolve().parent
ARG = json.loads(Path(sys.argv[sys.argv.index("--") + 1]).read_text(encoding="utf-8"))
ROOMS, SKINS = HERE / "trial/rooms", HERE / "trial/skins"
(HERE / "renders").mkdir(exist_ok=True)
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

    def bsdf(self, base, metal, rough, normal=None, spec=.5):
        n = self.new("ShaderNodeBsdfPrincipled")
        self.put(n.inputs["Base Color"], base)
        self.put(n.inputs["Metallic"], metal)
        self.put(n.inputs["Roughness"], rough)
        self.put(n.inputs["Normal"], normal)
        n.inputs["Specular IOR Level"].default_value = spec
        self.link(n.outputs[0], self.out.inputs[0])
        return n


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


def drawn(name):
    d = SKINS / name
    q = json.loads((d / "skin.json").read_text(encoding="utf-8"))
    n = Nodes(name)
    uv = n.new("ShaderNodeUVMap")
    uv.uv_map = "UVMap"
    m = n.new("ShaderNodeMapping")
    n.put(m.inputs[0], uv.outputs[0])
    m.inputs["Scale"].default_value = (1 / q["metres"][0], 1 / q["metres"][1], 1)
    at = m.outputs[0]
    pic = lambda key, data=True: n.tex(d / q[key], at, data)
    met = n.split(pic("metal"))[0] if isinstance(q.get("metal"), str) else q.get("metal", 0)
    v = n.vec("SUBTRACT", n.vec("SCALE", pic("normal"), scale=2.0), (1, 1, 1))
    v = n.vec("NORMALIZE", n.vec("MULTIPLY", v, (q["normalScale"], q["normalScale"], 1)))
    nm = n.new("ShaderNodeNormalMap")
    nm.uv_map = "UVMap"
    n.put(nm.inputs["Color"], n.vec("ADD", n.vec("SCALE", v, scale=.5), (.5, .5, .5)))
    b = n.bsdf(pic("colour", False), met, n.split(pic("rough"))[0], nm.outputs[0])
    if q.get("glow"):
        e = n.new("ShaderNodeEmission")
        n.put(e.inputs[0], n.vec("MULTIPLY", pic("glow"), tuple(q["glowColour"])) if isinstance(q["glow"], str) else tuple(q["glow"]))
        a = n.new("ShaderNodeAddShader")
        n.link(b.outputs[0], a.inputs[0]); n.link(e.outputs[0], a.inputs[1])
        n.link(a.outputs[0], n.out.inputs[0])
    return n.m


def read(path):
    b = path.read_bytes()
    n = struct.unpack_from("<I", b, 12)[0]
    g, at = json.loads(b[20:20 + n]), 28 + n

    def get(i, w):
        a = g["accessors"][i]
        v = g["bufferViews"][a["bufferView"]]
        return np.frombuffer(b, {5126: np.float32, 5125: np.uint32, 5123: np.uint16}[a["componentType"]], a["count"] * w, at + v.get("byteOffset", 0)).reshape(-1, w)

    for m in g["meshes"]:
        p = m["primitives"][0]
        k = p["attributes"]
        yield m["name"], g["materials"][p["material"]]["name"], get(k["POSITION"], 3), get(k["NORMAL"], 3), get(k["TEXCOORD_0"], 2), get(k["TEXCOORD_1"], 2), get(p["indices"], 1).reshape(-1, 3)


MATS = {}


def webroom(room):
    for name, sk, P, N, T, L, I in read(ROOMS / room / "room.glb"):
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
        if (room, sk) not in MATS:
            MATS[room, sk] = drawn(sk)
        w.materials.append(MATS[room, sk])
        o = bpy.data.objects.new(f"web-{room}-{name}", w)
        o.visible_shadow = sk != "stair-pane"
        S.collection.objects.link(o)
    for i, q in enumerate(json.loads((ROOMS / room / "room.json").read_text(encoding="utf-8"))["beams"]):
        most = max(q["power"])
        L = bpy.data.lights.new(f"beam-{i}", "SPOT" if "cone" in q else "AREA")
        L.energy, L.color = most * ARG.get("lamps", 1.0), [v / most for v in q["power"]]
        if "cone" in q:
            L.spot_size, L.spot_blend, L.shadow_soft_size = math.radians(q["cone"]), q["blend"], .03
        else:
            L.shape, L.size, L.size_y, L.spread = "RECTANGLE", q["size"][0], q["size"][1], math.radians(q["spread"])
        o = bpy.data.objects.new(f"beam-{i}", L)
        a, b = np.array(q["at"], float), np.array(q["to"], float)
        o.location = (a[0], -a[2], a[1])
        d = b - a
        o.rotation_euler = Vector((d[0], -d[2], d[1])).to_track_quat("-Z", "Y").to_euler()
        o.visible_camera = False
        S.collection.objects.link(o)


W = bpy.data.worlds.new("w")
S.world = W
W.use_nodes = True
W.node_tree.nodes["Background"].inputs[0].default_value = (.10, .13, .20, 1)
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
    out = ROOMS / q["room"] / q["file"]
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
    np.save(ROOMS / room / "light.npy", np.minimum(b, 60000).astype(np.float16))
    np.save(HERE / "renders" / f"light-{room}.npy", b[::2, ::2].astype(np.float16))
    for x, v in kept:
        x.hide_render = v
    S.render.use_compositing = False
    S.compositing_node_group = None
    S.render.engine = "CYCLES"
    S.view_settings.view_transform = view[0]
    S.view_settings.look = view[1]


webroom(ARG["room"])
print("built", ARG["room"], round(time.time() - T0, 1), "s", flush=True)
for q in ARG.get("bake", []):
    bake(q)
    print("PEAK", peak(), "GB", flush=True)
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
