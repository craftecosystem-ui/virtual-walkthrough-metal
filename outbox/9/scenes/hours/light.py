"""The light of the sky alone, on the shapes and the light coordinates that are packed already.
  blender -b --factory-startup --python-exit-code 1 --python light.py -- bake <room> <folder of the room> <out> <light> [<light> ...]
  blender -b --factory-startup --python-exit-code 1 --python light.py -- show <room> <folder of the room> <out> <light.npy> [...]
Lights: sky, cool, warm, sun (the evening's four) and day-sky, day-sun. Each is baked with the strength one, so that they can be weighed afterwards."""
import json
import math
import sys
import time
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

HERE = Path(__file__).resolve().parent
do, room, at, out, *what = sys.argv[sys.argv.index("--") + 1:]
at, out, ROOM = Path(at), Path(out), json.loads((HERE / "rooms.json").read_text())[room]
out.mkdir(parents=True, exist_ok=True)
S, DAY = bpy.context.scene, (140, 42, 1.0)
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
bpy.ops.import_scene.gltf(filepath=str(at / ROOM["shape"]))
SHAPES = [o for o in bpy.data.objects if o.type == "MESH"]
TONES = json.loads((at / "tones.json").read_text())
S.render.engine, c = "CYCLES", S.cycles
c.device, c.max_bounces, c.diffuse_bounces, c.use_adaptive_sampling, c.use_denoising = "CPU", 4, 4, False, False
c.sample_clamp_indirect = 8
assert all(len(o.data.uv_layers) == 2 for o in SHAPES), "a shape without its light coordinates"


def spread(m):
    m.use_nodes = True
    m.use_backface_culling = False
    t = m.node_tree
    t.nodes.clear()
    b, e = t.nodes.new("ShaderNodeBsdfDiffuse"), t.nodes.new("ShaderNodeOutputMaterial")
    b.inputs[0].default_value = (*TONES.get(m.name.split(".")[0], (.35, .33, .30)), 1)
    t.links.new(b.outputs[0], e.inputs[0])
    return t


def picture(name, a):
    im = bpy.data.images.new(name, a.shape[1], a.shape[0], alpha=False, float_buffer=True)
    im.colorspace_settings.name = "Non-Color"
    im.pixels.foreach_set(np.concatenate([a, np.ones((*a.shape[:2], 1), np.float32)], 2).astype(np.float32).ravel())
    im.update()
    im.pack()
    return im


def ways(h=512):
    """The direction of each point of a sky picture: the middle looks north, east lies to the right, the first row looks down."""
    el = ((np.arange(h) + .5) / h - .5) * np.pi
    az = ((np.arange(2 * h) + .5) / (2 * h) - .5) * 2 * np.pi
    E, A = np.meshgrid(el, az, indexing="ij")
    return np.stack([np.sin(A) * np.cos(E), np.cos(A) * np.cos(E), np.sin(E)], -1), np.degrees(E), np.degrees(A)


def ramp(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return (t * t * (3 - 2 * t))[..., None]


def lobe(az, el, k):
    q, t = math.radians(az), math.radians(el)
    w = np.maximum(ways()[0] @ np.array([math.sin(q) * math.cos(t), math.cos(q) * math.cos(t), math.sin(t)]), 0) ** k
    return np.repeat(w[..., None], 3, 2)


def evening():
    f = at / "sky-1.npy"
    if f.exists():
        a = np.load(f, mmap_mode="r")[..., :3]
        k = a.shape[0] // 512
        return np.stack([a[i * k:(i + 1) * k].astype(np.float32).reshape(k, 1024, k, 3).mean((0, 2)) for i in range(512)])
    q = json.loads((HERE.parent / "rooms/tools/sky.json").read_text())
    d, e, _ = ways()
    s = math.radians(ROOM["sun"][0])
    to = ((d[..., 0] * math.sin(s) + d[..., 1] * math.cos(s)) / np.maximum(np.hypot(d[..., 0], d[..., 1]), 1e-4) * .5 + .5)[..., None]
    v = lambda k: np.array(q[k])
    mix = lambda t, a, b: a * (1 - t) + b * t
    low = mix(to, v("horizonFar"), v("horizonNear"))
    a = mix(ramp(e, *q["low"]), low, mix(to, v("middleFar"), v("middleNear")))
    a = mix(ramp(e, 4, 19), a, v("violet"))
    a = mix(ramp(e, 12, 48), a, v("blue"))
    return mix(ramp(e, -4, -1), v("below"), a)


def daysky():
    """A clear day over a sea of clouds: the clouds give light from below, as bright as the sky near the horizon."""
    d, e, _ = ways()
    up = np.array([.10, .22, .52]) + (np.array([.62, .78, 1.0]) - np.array([.10, .22, .52])) * np.exp(-np.maximum(e, 0) / 16)[..., None]
    under = np.array([.86, .90, .98]) * (.80 + .2 * np.exp(np.minimum(e, 0) / 14))[..., None]
    q, t = math.radians(DAY[0]), math.radians(DAY[1])
    round_ = np.maximum(d @ np.array([math.sin(q) * math.cos(t), math.cos(q) * math.cos(t), math.sin(t)]), 0)[..., None] ** 24
    return np.where(e[..., None] > 0, up + round_ * np.array([.8, .75, .6]), under)


def world(a):
    W = bpy.data.worlds.new("sky")
    S.world = W
    W.use_nodes = True
    t = W.node_tree
    t.nodes.clear()
    g, r, b, o = t.nodes.new("ShaderNodeTexCoord"), t.nodes.new("ShaderNodeVectorRotate"), t.nodes.new("ShaderNodeBackground"), t.nodes.new("ShaderNodeOutputWorld")
    if a is None:
        b.inputs[0].default_value, b.inputs[1].default_value = (0, 0, 0, 1), 0
    else:
        e = t.nodes.new("ShaderNodeTexEnvironment")
        e.image = picture("sky", a)
        r.rotation_type = "Z_AXIS"
        r.inputs["Angle"].default_value = -math.pi / 2            # Blender's own middle looks east
        t.links.new(g.outputs["Generated"], r.inputs["Vector"])
        t.links.new(r.outputs[0], e.inputs["Vector"])
        t.links.new(e.outputs[0], b.inputs[0])
    t.links.new(b.outputs[0], o.inputs[0])


def sun(az, el, wide):
    L = bpy.data.lights.new("sun", "SUN")
    L.energy, L.angle = math.pi, math.radians(wide)               # a face turned to it has the light 1
    o = bpy.data.objects.new("sun", L)
    a, h = math.radians(az), math.radians(el)
    o.rotation_euler = Vector((-math.sin(a) * math.cos(h), -math.cos(a) * math.cos(h), -math.sin(h))).to_track_quat("-Z", "Y").to_euler()
    S.collection.objects.link(o)
    return o


def rims(a, have, wide=3):
    for _ in range(wide):
        s, k = np.zeros_like(a), np.zeros(have.shape, np.float32)
        h, w = have.shape
        for i, j in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            to, of = np.s_[max(0, i):h + min(0, i), max(0, j):w + min(0, j)], np.s_[max(0, -i):h + min(0, -i), max(0, -j):w + min(0, -j)]
            s[to] += a[of] * have[of][..., None]
            k[to] += have[of]
        new = ~have & (k > 0)
        a[new] = s[new] / k[new][:, None]
        have = have | new
    return a


def bake():
    n = ROOM["size"]
    im = bpy.data.images.new("light", n, n, alpha=False, float_buffer=True)
    im.colorspace_settings.name = "Non-Color"
    for m in {s.material for o in SHAPES for s in o.material_slots}:
        t = spread(m)
        k = t.nodes.new("ShaderNodeTexImage")
        k.image = im
        t.nodes.active = k
    for o in SHAPES:
        o.data.uv_layers.active_index = 1
    bpy.ops.object.select_all(action="DESELECT")
    for o in SHAPES:
        o.select_set(True)
    bpy.context.view_layer.objects.active = SHAPES[0]
    have = None
    for name in what:
        lamp, t0 = None, time.time()
        world({"sky": evening, "cool": lambda: lobe(222, 40, 5), "warm": lambda: lobe(112, 7, 9), "day-sky": daysky}.get(name, lambda: None)())
        if name in ("sun", "day-sun"):
            lamp = sun(*(ROOM["sun"] if name == "sun" else DAY))
        c.samples = ROOM["samples"]
        im.pixels.foreach_set(np.full(n * n * 4, -1, np.float32))
        im.update()
        bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=0, use_clear=False)
        a = np.empty(n * n * 4, np.float32)
        im.pixels.foreach_get(a)
        a = a.reshape(n, n, 4)[..., :3]
        have = a[..., 0] >= 0
        assert have.any() and not have.all(), "the light picture does not tell its pieces from the ground"
        np.save(out / f"{room}-have.npy", have)
        np.save(out / f"{room}-{name}.npy", rims(np.where(have[..., None], a, 0).astype(np.float32), have).astype(np.float16))
        print("BAKED", room, name, f"{have.mean() * 100:.0f} % used", "mean", a[have].mean(0).round(4), round(time.time() - t0), "s", flush=True)
        if lamp:
            bpy.data.objects.remove(lamp)


def show():
    """How a light picture looks on the shapes, each skin in its mean tone: what fits badly shows as a stain."""
    trees = [(m, spread(m)) for m in {s.material for o in SHAPES for s in o.material_slots}]
    S.view_settings.view_transform, S.view_settings.exposure = "AgX", ROOM["expose"]
    S.render.resolution_x, S.render.resolution_y, c.samples = 1280, 720, 24
    S.render.image_settings.file_format, S.render.image_settings.quality = "JPEG", 92
    for f in what:
        f = Path(f)
        im = picture(f.stem, np.maximum(np.load(f)[..., :3], 0).astype(np.float32))
        for m, t in trees:
            t.nodes.clear()
            u, k, x, e, o = (t.nodes.new(q) for q in ("ShaderNodeUVMap", "ShaderNodeTexImage", "ShaderNodeVectorMath", "ShaderNodeEmission", "ShaderNodeOutputMaterial"))
            u.uv_map, k.image, x.operation = SHAPES[0].data.uv_layers[1].name, im, "MULTIPLY"
            x.inputs[1].default_value = TONES.get(m.name.split(".")[0], (.35, .33, .30))
            t.links.new(u.outputs[0], k.inputs[0])
            t.links.new(k.outputs[0], x.inputs[0])
            t.links.new(x.outputs[0], e.inputs[0])
            t.links.new(e.outputs[0], o.inputs[0])
        world(daysky() if "day" in f.stem else evening())
        for v in ROOM["views"]:
            cam = bpy.data.objects.new("eye", bpy.data.cameras.new("eye"))
            e, to = (Vector((p[0], -p[2], p[1])) for p in (v["eye"], v["at"]))
            cam.location, cam.rotation_euler = e, (to - e).to_track_quat("-Z", "Y").to_euler()
            cam.data.angle, cam.data.clip_end = math.radians(v["wide"]), 5000
            S.collection.objects.link(cam)
            S.camera, S.render.filepath = cam, str(out / f"{room}-{v['name']}-{f.stem.removeprefix(room + '-')}.jpg")
            bpy.ops.render.render(write_still=True)


bake() if do == "bake" else show()
