"""Pictures, panoramas and stored light of one gallery, from exactly the files that go to the web.
blender --background --factory-startup --python draw.py -- '{"room": "voice", "shots": "all", "size": [1280, 720], "samples": 96}'
More: "only": skins or parts to leave away, "guests": false, "bake": {"size": 2048, "samples": 128}, "captures": {"wide": 2048, "samples": 96}, "exposure", "gain": {"lamp": 1, "beam": 1}"""
import json
import math
import sys
import time
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
a = sys.argv[sys.argv.index("--") + 1]
ARG = json.loads(Path(a).read_text(encoding="utf-8") if a.endswith(".json") else a)
D = HERE / "out" / ARG["room"]
ROOM, SCENE = json.loads((D / "room.json").read_text(encoding="utf-8")), json.loads((D / "scene.json").read_text(encoding="utf-8"))
TABLE = json.loads((D / "table.json").read_text(encoding="utf-8"))
S = bpy.context.scene
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
up = lambda P: np.stack([P[..., 0], -P[..., 2], P[..., 1]], -1)
to = lambda p: Vector((p[0], -p[2], p[1]))
MATS = {}


def material(name):
    if name in MATS:
        return MATS[name]
    q = TABLE[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    new, link = t.nodes.new, t.links.new
    uv, mp = new("ShaderNodeUVMap"), new("ShaderNodeMapping")
    uv.uv_map = "UVMap"
    mp.inputs["Scale"].default_value = (1 / q["metres"][0], 1 / q["metres"][1], 1)
    link(uv.outputs[0], mp.inputs[0])

    def pic(k, data=True):
        n = new("ShaderNodeTexImage")
        n.image = bpy.data.images.load(str(D / q[k]), check_existing=True)
        n.image.colorspace_settings.name = "Non-Color" if data else "sRGB"
        link(mp.outputs[0], n.inputs[0])
        return n.outputs[0]

    b = new("ShaderNodeBsdfPrincipled")
    link(pic("colour", False), b.inputs["Base Color"])
    link(pic("rough"), b.inputs["Roughness"])
    if isinstance(q["metal"], str):
        link(pic("metal"), b.inputs["Metallic"])
    else:
        b.inputs["Metallic"].default_value = q["metal"]
    sep, com, nm = new("ShaderNodeSeparateColor"), new("ShaderNodeCombineXYZ"), new("ShaderNodeNormalMap")
    link(pic("normal"), sep.inputs[0])
    for i in range(3):
        k = q["normalScale"] if i < 2 else 1
        v = new("ShaderNodeMath")
        v.operation = "MULTIPLY_ADD"
        v.inputs[1].default_value, v.inputs[2].default_value = 2 * k, -k
        link(sep.outputs[i], v.inputs[0])
        link(v.outputs[0], com.inputs[i])
    n1, n2 = new("ShaderNodeVectorMath"), new("ShaderNodeVectorMath")
    n1.operation, n2.operation = "NORMALIZE", "MULTIPLY_ADD"
    link(com.outputs[0], n1.inputs[0]); link(n1.outputs[0], n2.inputs[0])
    n2.inputs[1].default_value = n2.inputs[2].default_value = (.5, .5, .5)
    nm.uv_map = "UVMap"
    link(n2.outputs[0], nm.inputs["Color"])
    link(nm.outputs[0], b.inputs["Normal"])
    if "glowColour" in q:
        c = q["glowColour"]
        b.inputs["Emission Color"].default_value = (*[v / max(c) for v in c], 1)
        b.inputs["Emission Strength"].default_value = max(c) * ARG.get("glow", 1)
    out = new("ShaderNodeOutputMaterial")
    link(b.outputs[0], out.inputs[0])
    MATS[name] = m
    return m


def mesh(name, P, N, T, L, I, m):
    w = bpy.data.meshes.new(name)
    w.vertices.add(len(P)); w.loops.add(I.size); w.polygons.add(len(I))
    w.vertices.foreach_set("co", up(P).astype(np.float32).ravel())
    w.loops.foreach_set("vertex_index", I.astype(np.int32).ravel())
    w.polygons.foreach_set("loop_start", np.arange(0, I.size, 3, dtype=np.int32))
    w.uv_layers.new(name="UVMap").data.foreach_set("uv", T[I.ravel()].astype(np.float32).ravel())
    if L is not None:
        w.uv_layers.new(name="light").data.foreach_set("uv", L[I.ravel()].astype(np.float32).ravel())
    w.uv_layers.active = w.uv_layers["UVMap"]
    w.update()
    w.polygons.foreach_set("use_smooth", np.ones(len(I), bool))
    w.normals_split_custom_set_from_vertices(up(N).astype(np.float32))
    w.materials.append(m)
    o = bpy.data.objects.new(name, w)
    S.collection.objects.link(o)
    return o


t0 = time.time()
Z = np.load(D / "room.npz")
WEB = []
for m, s in zip(Z["names"], Z["skins"]):
    m, s = str(m), str(s)
    if any(k in m for k in ARG.get("without", [])):
        continue
    o = mesh("web-" + m, *(Z[f"{m}/{k}"] for k in "PNTLI"), material(s))
    WEB.append(o)
    if "glowColour" in TABLE[s]:
        o.visible_shadow = False
        o.visible_diffuse = False


def guest(q, k):
    """Stand-ins of true size where works will stand: plain bronze and silver, never a likeness of a work."""
    n = 40
    form = {"bell": [(.0, 1.0), (.10, 1.0), (.12, .90), (.34, .84), (.40, .55), (.50, .16), (.62, 0), (.57, 0)], "bowl": [(.0, .02), (.35, 0), (.36, .06), (.62, .22), (.80, .55), (.82, .60), (.77, .58), (.5, .2), (0, .12)],
            "horn": [(.0, .0), (.45, 0), (.46, .05), (.12, .16), (.09, .5), (.12, .72), (.26, .90), (.52, 1.0), (.49, 1.0), (.2, .86), (.0, .7)], "disc": [(0, .0), (.40, 0), (.42, .05), (.14, .10), (.10, .32), (.30, .40), (.62, .72), (.60, .76), (0, .5)],
            "jewel": [(.0, .0), (.42, .0), (.44, .06), (.12, .12), (.10, .50), (.30, .62), (.44, .80), (.42, .86), (.30, .72), (0, .66)]}.get(q["kind"], [(0, 0), (.4, 0), (.4, .8), (0, .8)])
    h = q.get("high", .42 + .10 * (k * 2654435761 % 5) / 5)
    p = np.array(form) * [h * .72, h]
    g = np.linspace(0, 2 * np.pi, n + 1)
    P = np.stack([p[:, :1] * np.sin(g), np.repeat(p[:, 1:], n + 1, 1), -p[:, :1] * np.cos(g)], -1)
    du, dv = np.gradient(P, axis=1), np.gradient(P, axis=0)
    N = np.cross(dv, du)
    N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9)
    i, j = np.meshgrid(np.arange(len(p) - 1), np.arange(n), indexing="ij")
    b = (i * (n + 1) + j).ravel()
    I = np.concatenate([np.stack([b, b + 1, b + n + 2], 1), np.stack([b, b + n + 2, b + n + 1], 1)])
    T = np.stack(np.broadcast_arrays((g * h * .3)[None], np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))][:, None]), -1)
    skin = [s for s in q.get("skins", ["v-gong", "v-brass"]) if s in TABLE]
    o = mesh(f"guest-{k}", P.reshape(-1, 3) + np.array(q["at"]), N.reshape(-1, 3), T.reshape(-1, 2), None, I, material(skin[k % len(skin)] if skin else next(iter(TABLE))))
    return o


GUESTS = [guest(q, k) for k, q in enumerate(SCENE["guests"])] if ARG.get("guests", True) else []
G = {"lamp": 1, "beam": 1, **ARG.get("gain", {})}
BEAMS = []
for q in SCENE["lamps"]:
    if q["kind"] == "lamp":
        L = bpy.data.lights.new("lamp", "POINT")
        L.shadow_soft_size, L.energy = q["size"], q["power"] * G["lamp"]
    else:
        L = bpy.data.lights.new("beam", "AREA")
        L.shape, L.size, L.size_y, L.energy, L.spread = "RECTANGLE", q["size"][0], q["size"][1], q["power"] * G["beam"], math.radians(q["spread"])
        BEAMS.append({"at": [round(v, 3) for v in q["at"]], "to": [round(v, 3) for v in q["to"]], "power": [round(q["power"] * G["beam"] * c, 2) for c in q["colour"]], "size": q["size"], "spread": q["spread"]})
    L.color = q["colour"]
    o = bpy.data.objects.new(q["kind"], L)
    o.location = to(q["at"])
    if "to" in q:
        z = (to(q["at"]) - to(q["to"])).normalized()
        x = to(q["long"]) if "long" in q else (Vector((0, 0, 1)).cross(z) if abs(z.z) < .99 else Vector((1, 0, 0)))
        x = (x - z * x.dot(z)).normalized()
        y = z.cross(x)
        o.matrix_world = Matrix.Translation(to(q["at"])) @ Matrix((x, y, z)).transposed().to_4x4()
    S.collection.objects.link(o)
    o.visible_camera = False
    if q.get("soft", True) and q["kind"] == "lamp":
        o.visible_glossy = False
W = bpy.data.worlds.new("w")
S.world = W
W.use_nodes = True
W.node_tree.nodes["Background"].inputs[0].default_value = (*ARG.get("open", (.035, .055, .11)), 1)
W.node_tree.nodes["Background"].inputs[1].default_value = ARG.get("world", 1.0)
print("built in", round(time.time() - t0, 1), "s,", len(bpy.data.objects), "objects", flush=True)

S.render.engine = "CYCLES"
c = S.cycles
c.device = "CPU"
try:
    p = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA", "HIP", "METAL"):
        try:
            p.compute_device_type = kind
        except TypeError:
            continue
        p.get_devices()
        if any(d.type == kind for d in p.devices):
            for d in p.devices:
                d.use = d.type == kind
            c.device = "GPU"
            break
except Exception as e:
    print("no card:", e)
c.use_adaptive_sampling, c.adaptive_threshold = True, ARG.get("noise", .03)
c.use_denoising, c.denoiser, c.denoising_input_passes = True, "OPENIMAGEDENOISE", "RGB_ALBEDO_NORMAL"
c.max_bounces, c.diffuse_bounces, c.glossy_bounces = 8, 3, 7
c.sample_clamp_indirect, c.blur_glossy, c.caustics_reflective, c.caustics_refractive = 8, .3, True, False
S.view_settings.view_transform = "AgX"
try:
    S.view_settings.look = ARG.get("look", "AgX - Medium High Contrast")
except TypeError:
    pass
im = S.render.image_settings


def pixels(path):
    q = bpy.data.images.load(str(path), check_existing=False)
    q.colorspace_settings.name = "Non-Color"
    a = np.empty(len(q.pixels), np.float32)
    q.pixels.foreach_get(a)
    w, h = q.size
    bpy.data.images.remove(q)
    return a.reshape(h, w, -1)[..., :3]


def render(cam, size, samples):
    S.camera, c.samples = cam, samples
    S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = *size, 100
    im.file_format, im.color_mode, im.color_depth = "OPEN_EXR", "RGB", "32"
    f = D / "t.exr"
    S.render.filepath = str(f)
    bpy.ops.render.render(write_still=True)
    a = np.maximum(pixels(f), 0)
    f.unlink()
    return a


def soften(a, r):
    h, w = a.shape[:2]
    g = np.exp(-2 * (math.pi * r) ** 2 * (np.fft.fftfreq(h)[:, None] ** 2 + np.fft.rfftfreq(w)[None] ** 2))
    return np.stack([np.fft.irfft2(np.fft.rfft2(a[..., i]) * g, (h, w)) for i in range(3)], -1)


def develop(a, path, exposure):
    h, w = a.shape[:2]
    hot = np.minimum(np.maximum(a - 1.4, 0), 25)
    k = w / 2560
    a = a + .10 * (.55 * soften(hot, 3.2 * k) + .30 * soften(hot, 11 * k) + .15 * soften(hot, 42 * k))
    q = bpy.data.images.new("fin", w, h, alpha=False, float_buffer=True)
    q.pixels.foreach_set(np.concatenate([np.maximum(a, 0), np.ones((h, w, 1))], -1).astype(np.float32).ravel())
    q.update()
    S.view_settings.exposure = exposure
    im.file_format, im.color_mode, im.color_depth = "PNG", "RGB", "8"
    q.save_render(str(path), scene=S)
    bpy.data.images.remove(q)


def camera(name, eye, at, fov):
    q = bpy.data.cameras.new(name)
    q.sensor_fit, q.angle_x, q.clip_start, q.clip_end = "HORIZONTAL", math.radians(fov), .03, 500
    o = bpy.data.objects.new(name, q)
    o.location = to(eye)
    o.rotation_euler = (to(at) - to(eye)).to_track_quat("-Z", "Y").to_euler()
    S.collection.objects.link(o)
    return o


def bake(q):
    n = q["size"]
    pic = bpy.data.images.new("light", n, n, alpha=False, float_buffer=True)
    for m in {o.data.materials[0].name: o.data.materials[0] for o in WEB}.values():
        t = m.node_tree
        out = next(x for x in t.nodes if x.type == "OUTPUT_MATERIAL")
        old = out.inputs[0].links[0].from_socket
        x, way, white, k = (t.nodes.new(v) for v in ("ShaderNodeMixShader", "ShaderNodeLightPath", "ShaderNodeBsdfDiffuse", "ShaderNodeTexImage"))
        white.inputs[0].default_value = (1, 1, 1, 1)
        t.links.new(way.outputs["Is Camera Ray"], x.inputs[0]); t.links.new(old, x.inputs[1]); t.links.new(white.outputs[0], x.inputs[2]); t.links.new(x.outputs[0], out.inputs[0])
        k.image = pic
        t.nodes.active = k
    for o in GUESTS:
        o.hide_render = True
    bpy.ops.object.select_all(action="DESELECT")
    for o in WEB:
        o.data.uv_layers.active = o.data.uv_layers["light"]
        o.select_set(True)
    bpy.context.view_layer.objects.active = WEB[0]
    c.samples, c.use_adaptive_sampling, c.use_denoising = q["samples"], False, False
    t = time.time()
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=3, margin_type="EXTEND", use_clear=True)
    a = np.empty(len(pic.pixels), np.float32)
    pic.pixels.foreach_get(a)
    a = a.reshape(n, n, -1)[..., :3]
    np.save(D / "light.npy", np.clip(a, 0, 60000).astype(np.float16))
    print("BAKE", a.shape, round(time.time() - t, 1), "s", np.percentile(a[a.sum(2) > 0], [5, 50, 95]).round(3), flush=True)


SHOTS = ROOM["shots"] if ARG.get("shots", "all") == "all" else [q if isinstance(q, dict) else next(s for s in ROOM["shots"] if s["name"] == q) for q in ARG["shots"]]
for q in SHOTS:
    t = time.time()
    a = render(camera(q["name"], q["eye"], q["at"], q["fov"]), ARG.get("size", [1280, 720]), q.get("samples", ARG.get("samples", 96)))
    develop(a, D / f"{q['name']}.png", q.get("exposure", ARG.get("exposure", 0)))
    l = a @ [.2126, .7152, .0722]
    print("SHOT", q["name"], round(time.time() - t, 1), "s; light, darkest tenth, middle, brightest hundredth", np.percentile(l, [10, 50, 99]).round(4), flush=True)
if ARG.get("captures"):
    for o in GUESTS:
        o.hide_render = True
    for q in ROOM["captures"]:
        cam = bpy.data.cameras.new("cap")
        cam.type = "PANO"
        (cam if hasattr(cam, "panorama_type") else cam.cycles).panorama_type = "EQUIRECTANGULAR"
        o = bpy.data.objects.new("cap", cam)
        o.location, o.rotation_euler = to(q["at"]), (math.pi / 2, 0, 0)
        S.collection.objects.link(o)
        w = ARG["captures"].get("wide", 2048)
        a = render(o, (w, w // 2), ARG["captures"].get("samples", 96))
        np.save(D / q["file"], np.minimum(a, 60000).astype(np.float16))
        print("CAPTURE", q["file"], a.mean((0, 1)).round(3), flush=True)
(D / "beams.json").write_text(json.dumps(BEAMS), encoding="utf-8")
if ARG.get("bake"):
    bake(ARG["bake"])
print("done in", round(time.time() - t0), "s", flush=True)
