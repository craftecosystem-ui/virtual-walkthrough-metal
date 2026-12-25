import json
import math
import os
import sys
import time
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from skins import *
from bake import step

S = bpy.context.scene
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
T4 = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
t0 = time.time()


TURNING = []


def tilted(ring, tilt):
    o = next(q for q in PLAN["orbits"] if q["id"] == ring)
    a = math.radians(tilt)
    n = Vector((0, math.cos(a), math.sin(a))) if o["axis"] == "east-west" else Vector((math.sin(a), math.cos(a), 0))
    e1 = Vector((1, 0, 0)) if o["axis"] == "east-west" else Vector((0, 0, 1))
    e3 = e1.cross(n)
    r = Matrix(((e1[0], n[0], e3[0], 0), (e1[1], n[1], e3[1], PLAN["sphere"]["y"]), (e1[2], n[2], e3[2], 0), (0, 0, 0, 1)))
    return r @ Matrix.Rotation(math.radians(ARG.get("spin", {}).get(ring, 0)), 4, "Y")


def build():
    ix = json.loads((HERE / "parts/index.json").read_text(encoding="utf-8"))
    mats, count = {}, 0
    turn = ARG["moment"]
    skip = tuple(ARG.get("skip", []))
    for p in ix["parts"]:
        name, k = p["name"], p["skin"]
        if skip and name.startswith(skip):
            continue
        if k not in mats:
            mats[k] = skin(k)
        z = np.load(HERE / f"parts/{name}.npz")
        P, Q = z["P"], z["Q"]
        m = bpy.data.meshes.new(name)
        m.vertices.add(len(P)); m.loops.add(Q.size); m.polygons.add(len(Q))
        m.vertices.foreach_set("co", P.ravel())
        m.loops.foreach_set("vertex_index", Q.ravel())
        m.polygons.foreach_set("loop_start", np.arange(0, Q.size, Q.shape[1], dtype=np.int32))
        for key, layer in (("T", "UVMap"), ("K", "K")):
            if key == "K" and not np.any(z["K"]):
                continue
            m.uv_layers.new(name=layer).data.foreach_set("uv", z[key].ravel())
        for key in "EH":
            m.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", z[key])
        m.update()
        m.polygons.foreach_set("use_smooth", np.ones(len(Q), bool))
        m.set_sharp_from_angle(angle=math.radians(38))
        m.materials.append(mats[k])
        near = name
        ring = name.split("-")[1] if name.split("-")[0] in ("frame", "sign", "light", "collar", "beacon", "pins", "boss") and "-" in name else None
        B = T4 @ tilted(ring, turn[ring]) if ring else T4
        M = z["M"] if "M" in z else None
        z.close()
        if M is None:
            q = bpy.data.objects.new(name, m)
            q.matrix_world = B
            S.collection.objects.link(q)
            count += 1
            if ring:
                TURNING.append((q, ring, Matrix.Identity(4)))
        else:
            for i, a in enumerate(M):
                q = bpy.data.objects.new(f"{name}.{i}", m)
                own = Matrix([list(map(float, r)) for r in a] + [[0, 0, 0, 1]])
                q.matrix_world = B @ own
                S.collection.objects.link(q)
                if ring:
                    TURNING.append((q, ring, own))
                count += 1
    print("objects", count, "materials", len(mats), round(time.time() - t0, 1), "s", flush=True)


def lamps():
    ix = json.loads((HERE / "parts/index.json").read_text(encoding="utf-8"))
    size = {"fire": FIRE, "bell": FLAME, "crown": (1, .56, .22), "lantern": WARM, "stall": FLAME, "cymbal": WARM, "face": (1, .74, .46), "wash": (1, .80, .56)}
    for i, l in enumerate(ix["lights"]):
        L = bpy.data.lights.new(l["kind"], "POINT")
        L.energy = l["power"] * POWER[{"fire": "firelight", "wash": "washlight"}.get(l["kind"], l["kind"])]
        L.color, L.shadow_soft_size = size[l["kind"]], l["size"]
        q = bpy.data.objects.new(f"L{i}", L)
        x, y, w = l["at"]
        q.location = (x, -w, y)
        q.visible_camera = False
        S.collection.objects.link(q)
    for k in range(8):
        a = math.radians(45 * k)
        L = bpy.data.lights.new("hollow", "POINT")
        L.energy, L.color, L.shadow_soft_size = POWER["hollow"], FLAME, .9
        q = bpy.data.objects.new(f"hollow{k}", L)
        q.location = (46 * math.sin(a), 46 * math.cos(a), 22.5)
        q.visible_camera = False
        S.collection.objects.link(q)
    if POWER["glowsun"]:
        L = bpy.data.lights.new("afterglow", "SUN")
        L.energy, L.color, L.angle = POWER["glowsun"], (1, .40, .16), math.radians(9)
        q = bpy.data.objects.new("afterglow", L)
        a, h = math.radians(V("sun", 292)), math.radians(V("sunhigh", 3.0))
        q.rotation_euler = Vector((-math.sin(a) * math.cos(h), -math.cos(a) * math.cos(h), -math.sin(h))).to_track_quat("-Z", "Y").to_euler()
        S.collection.objects.link(q)


def world():
    W = bpy.data.worlds.new("dusk")
    S.world = W
    W.use_nodes = True
    n = Nodes.__new__(Nodes)
    n.t, n.m = W.node_tree, W
    n.t.nodes.clear()
    n.out = n.t.nodes.new("ShaderNodeOutputWorld")
    d = n.new("ShaderNodeTexCoord").outputs["Generated"]
    x, y, z = n.split(d)
    e = n.mul(n.math("ARCSINE", z), 180 / math.pi)
    sun = math.radians(V("sun", 292))
    flat = n.math("SQRT", n.math("MAXIMUM", n.sub(1.0, n.mul(z, z)), 1e-4))
    cosd = n.math("DIVIDE", n.add(n.mul(x, math.sin(sun)), n.mul(y, math.cos(sun))), flat)
    side = n.math("POWER", n.ramp(cosd, -.75, 1.0), 1.7)

    def sky(stops):
        r = n.new("ShaderNodeValToRGB")
        r.color_ramp.interpolation = "B_SPLINE" if V("spline", 0) else "EASE"
        el = r.color_ramp.elements
        for i, (deg, c) in enumerate(stops):
            p = max(0, min(1, ((deg + 30) / 120)))
            q = el[0] if i == 0 else el[-1] if i == len(stops) - 1 else el.new(p)
            q.position = p
            q.color = (*c, 1)
        n.put(r.inputs[0], n.mul(n.add(e, 30.0), 1 / 120))
        return r.outputs[0]
    k = lambda c, s: tuple(v * s for v in c)
    west = sky([(-30, k((.16, .13, .15), .35)), (-4, k((.55, .33, .24), .55)), (-.3, k((1.0, .36, .10), 1.0)), (1.5, k((1.0, .37, .10), 1.35)), (4.5, k((1.0, .40, .14), .92)), (9, k((.90, .40, .22), .50)), (15, k((.58, .35, .36), .30)), (24, k((.24, .25, .42), .215)), (38, k((.085, .145, .34), .175)), (60, k((.034, .074, .21), .15)), (90, k((.018, .044, .14), .13))])
    east = sky([(-30, k((.08, .10, .15), .30)), (-3, k((.20, .23, .33), .30)), (0, k((.27, .29, .45), .28)), (3, k((.38, .29, .45), .29)), (8, k((.40, .27, .43), .265)), (14, k((.23, .22, .40), .21)), (24, k((.10, .15, .34), .17)), (40, k((.046, .090, .245), .15)), (62, k((.024, .056, .165), .135)), (90, k((.018, .044, .14), .13))])
    c = n.mix(side, east, west)
    h = n.math("MAXIMUM", n.add(z, .10), .02)
    flatten = n.join(n.math("DIVIDE", x, h), n.math("DIVIDE", y, h), 0)
    m = n.new("ShaderNodeMapping")
    n.put(m.inputs[0], flatten)
    m.inputs["Rotation"].default_value = (0, 0, V("streaks", .55))
    m.inputs["Scale"].default_value = (.34, 1.25, 1)
    warp = n.noise(m.outputs[0], 1.4, 3, .5)
    streak = n.noise(n.vec("ADD", m.outputs[0], n.join(n.mul(warp, .9), n.mul(warp, .5), 3.1)), .72, 7, .60)
    patch = n.noise(m.outputs[0], 3.2, 2, .5)
    a = n.mul(n.ramp(n.add(n.mul(streak, .72), n.mul(patch, .46)), .56, .84), n.ramp(e, 1.0, 9.0), n.ramp(e, 64, 24), V("cirrus", .8))
    lit = n.mix(side, k((.56, .40, .50), .42), k((1.0, .47, .27), 1.05))
    lit = n.mix(n.ramp(e, 10, 44), lit, n.mix(side, k((.27, .28, .44), .34), k((.78, .42, .40), .50)))
    c = n.mix(a, c, lit)
    seen = n.new("ShaderNodeLightPath").outputs["Is Camera Ray"]

    def lobe(az, el, k, col, s):
        q, t = math.radians(az), math.radians(el)
        w = n.math("MAXIMUM", n.add(n.mul(x, math.sin(q) * math.cos(t)), n.mul(y, math.cos(q) * math.cos(t)), n.mul(z, math.sin(t))), 0.0)
        return n.vec("SCALE", tuple(v * s for v in col), scale=n.mul(n.math("POWER", w, k), n.inv(seen)))
    if POWER["cool"]:
        c = n.vec("ADD", c, lobe(222, 40, 5.0, (.40, .60, 1.0), POWER["cool"]))
    if POWER["warmth"]:
        c = n.vec("ADD", c, lobe(112, 7, 9.0, (1.0, .50, .24), POWER["warmth"]))
    b = n.new("ShaderNodeBackground")
    n.put(b.inputs[0], c)
    b.inputs[1].default_value = POWER["sky"]
    n.link(b.outputs[0], n.out.inputs[0])


def clouds():
    q = ARG.get("clouds")
    if not q:
        return

    def grids(name):
        f = HERE / "clouds" / f"{name}.npz"
        z = np.load(f)
        first = HERE / "clouds" / f"{name}{'' if z['keys'][0] == 'sea' else '-' + str(z['keys'][0])}.vdb"
        if first.exists() and first.stat().st_mtime > f.stat().st_mtime:
            return
        import openvdb
        for key in z["keys"]:
            g = openvdb.FloatGrid()
            g.copyFromArray(z[str(key)].astype(np.float32), tolerance=.004)
            g.transform = openvdb.createLinearTransform([[float(z["step"]), 0, 0, 0], [0, float(z["step"]), 0, 0], [0, 0, float(z["step"]), 0], [*map(float, z["low-" + str(key)]), 1]])
            g.name, g.gridClass = "density", openvdb.GridClass.FOG_VOLUME
            openvdb.write(str(HERE / "clouds" / f"{name}{'' if key == 'sea' else '-' + str(key)}.vdb"), grids=[g])
            print("VDB", key, z[str(key)].shape, g.activeVoxelCount(), flush=True)

    grids(q["name"])

    def stuff(name, density, colour=(.985, .985, .99), g=.35, emit=None):
        n = Nodes(name)
        v = n.new("ShaderNodeVolumePrincipled")
        v.inputs["Color"].default_value = (*colour, 1)
        if name == "sea":
            x, y, z = n.split(n.new("ShaderNodeNewGeometry").outputs["Position"])
            far_ = n.math("SQRT", n.add(n.mul(x, x), n.mul(y, y)))
            n.put(v.inputs["Density"], n.mul(density, n.math("MAXIMUM", n.ramp(far_, 38, 72), n.ramp(z, -17, -27))))
        else:
            v.inputs["Density"].default_value = density
        v.inputs["Anisotropy"].default_value = g
        if emit:
            v.inputs["Emission Strength"].default_value = emit[0]
            v.inputs["Emission Color"].default_value = (*emit[1], 1)
        n.link(v.outputs[0], n.out.inputs["Volume"])
        return n.m
    ix = json.loads((HERE / "parts/index.json").read_text(encoding="utf-8"))
    if ix.get("flames"):
        grids("fire")
        n = Nodes("flames")
        a = n.attr("density")
        r = n.new("ShaderNodeValToRGB")
        n.put(r.inputs[0], a)
        for i, (p, col) in enumerate(((0, (1, .13, .012)), (.35, (1, .24, .035)), (.75, (1, .42, .10)), (1, (1, .60, .24)))):
            e = r.color_ramp.elements[0] if i == 0 else r.color_ramp.elements[-1] if i == 3 else r.color_ramp.elements.new(p)
            e.position, e.color = p, (*col, 1)
        e = n.new("ShaderNodeEmission")
        n.put(e.inputs[0], r.outputs[0])
        n.put(e.inputs[1], n.mul(n.math("POWER", a, 1.6), POWER["flame"]))
        n.link(e.outputs[0], n.out.inputs["Volume"])
        vols = []
        for i in range(4):
            d = bpy.data.volumes.new(f"flame{i}")
            d.filepath = str(HERE / "clouds" / f"fire-f{i}.vdb")
            d.materials.append(n.m)
            vols.append(d)
        for i, (x, y, z, h, turn, kind) in enumerate(ix["flames"]):
            o = bpy.data.objects.new(f"flame.{i}", vols[kind])
            w_ = h * 1.05
            o.location, o.scale, o.rotation_euler = (x, -z, y), (w_, w_, h), (0, 0, math.radians(turn))
            S.collection.objects.link(o)
    sea = stuff("sea", q.get("density", .10), colour=(.998, .998, 1.0), g=q.get("g", .3))

    def lay(file, mat, places):
        first = None
        for i, (x, y, z, s, turn) in enumerate(places):
            if first is None:
                d = bpy.data.volumes.new(file)
                d.filepath = str(HERE / "clouds" / f"{file}.vdb")
                d.materials.append(mat)
                first = d
            o = bpy.data.objects.new(f"{file}.{i}", first)
            o.location, o.scale, o.rotation_euler = (x, -z, y), (s, s, s), (0, 0, math.radians(turn))
            S.collection.objects.link(o)
    w = q.get("tile", 512)
    lay(q["name"], sea, [(w * i, q.get("lift", 0), -w * j, 1, 0) for i in range(-q.get("wide", 2), q.get("wide", 2) + 1) for j in range(-1, q.get("deep", 4))])
    for t in q.get("towers", []):
        lay(f"{q['name']}-{t['kind']}", stuff("tower-" + t["kind"], t.get("density", .02), g=.35), [p for p in t["at"]])


def floor_of_cloud():
    n = Nodes("veil")
    n.bsdf((.62, .62, .66), 0, 1, spec=0)
    m = bpy.data.meshes.new("veil")
    y, w = ARG.get("veil", -40), 9000
    m.from_pydata([(-w, -w, y), (w, -w, y), (w, w, y), (-w, w, y)], [], [(0, 1, 2, 3)])
    m.materials.append(n.m)
    S.collection.objects.link(bpy.data.objects.new("veil", m))


PLAN = json.loads((HERE.parent / "plan.json").read_text(encoding="utf-8"))
MADE, WEB = [], home("web")
step("Blender started, helpers loaded")
if ARG.get("room"):
    import bake
    MADE = bake.room(bpy, S, Nodes, WEB, ARG["room"])
else:
    build()
step("shapes and skins")
lamps()
step("lamps")
world()
step("sky")
clouds()
if ARG.get("veil") is not None:
    floor_of_cloud()
step("clouds")
if ARG.get("dry"):
    bake.light(bpy, S, MADE, ARG["bake"][0], WEB, json.loads((HERE / "flat/web.json").read_text(encoding="utf-8"))["book"], None, True)
    sys.stdout.flush()
    os._exit(0)
p = bpy.context.preferences.addons["cycles"].preferences
p.compute_device_type = "OPTIX"
p.get_devices()
for d in p.devices:
    d.use = d.type == "OPTIX"
if not any(d.use for d in p.devices):
    raise SystemExit("no graphics card for this job: it would run on the processor")
step("graphics card:", ", ".join(d.name for d in p.devices if d.use))
S.render.engine = "CYCLES"
c = S.cycles
c.device = "GPU"
c.use_adaptive_sampling, c.adaptive_threshold = True, ARG.get("noise", .03)
c.use_denoising, c.denoiser = True, "OPENIMAGEDENOISE"
c.denoising_input_passes = "RGB_ALBEDO_NORMAL"
c.denoising_use_gpu = True
c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transparent_max_bounces, c.volume_bounces = ARG.get("bounces", [8, 3, 5, 24, 4])
c.sample_clamp_indirect, c.blur_glossy = ARG.get("clamp", 8.0), .3
c.caustics_reflective = c.caustics_refractive = False
c.use_light_tree = True
S.render.use_persistent_data = len(ARG.get("shots", [])) > 1
S.view_settings.view_transform, S.view_settings.look = "AgX", "AgX - High Contrast"
L = bpy.context.view_layer
L.use_pass_z = True
im = S.render.image_settings
S.render.use_compositing = False
if ARG.get("bake"):
    for q in ARG["bake"]:
        bake.light(bpy, S, MADE, q, WEB, json.loads((HERE / "flat/web.json").read_text(encoding="utf-8"))["book"], bake.calm(bpy, S, HERE / "renders"))
for q in ARG.get("captures", []):
    rest = {k: ARG.get(k) for k in ("moment", "power", "clouds", "veil", "bounces", "clamp")}
    if not bake.capture(bpy, S, {**q, "scene": json.dumps(rest, sort_keys=True)}, WEB, HERE / "renders", MADE, ARG.get("budget", 1e9)):
        os._exit(75)
for q in ARG.get("shots", []):
    cam = bpy.data.cameras.new(q["name"])
    o = bpy.data.objects.new(q["name"], cam)
    e = q["eye"]
    o.location = (e[0], -e[2], e[1])
    a, t = math.radians(q.get("turn", 0)), math.radians(q["pitch"])
    o.rotation_euler = Vector((math.sin(a) * math.cos(t), math.cos(a) * math.cos(t), math.sin(t))).to_track_quat("-Z", "Y").to_euler()
    S.collection.objects.link(o)
    cam.sensor_fit, cam.angle_x = "HORIZONTAL", math.radians(q["wide"])
    cam.clip_start, cam.clip_end = .05, 30000
    S.camera = o
    S.render.resolution_x, S.render.resolution_y = q.get("size", [640, 360])
    b = q.get("border")
    S.render.use_border = S.render.use_crop_to_border = bool(b)
    if b:
        S.render.border_min_x, S.render.border_max_x, S.render.border_min_y, S.render.border_max_y = b[0], b[1], 1 - b[3], 1 - b[2]
    c.samples = q.get("samples", 64)
    if "moment" in q:
        for obj, ring, own in TURNING:
            obj.matrix_world = T4 @ tilted(ring, {**ARG["moment"], **q["moment"]}[ring]) @ own
    t1 = time.time()
    print("BEGIN picture", q["name"], flush=True)
    out = HERE / "renders" / q["name"]
    im.media_type = "MULTI_LAYER_IMAGE"
    im.file_format, im.color_depth, im.exr_codec = "OPEN_EXR_MULTILAYER", "32", "ZIP"
    S.render.filepath = str(out) + ".exr"
    bpy.ops.render.render(write_still=True)
    print("SHOT", q["name"], S.render.resolution_x, S.render.resolution_y, round(time.time() - t1, 1), "s", flush=True)
