import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np

HERE = Path(__file__).resolve().parents[1]
JOB = json.loads(Path(sys.argv[sys.argv.index("--") + 1]).read_text(encoding="utf-8"))
ARGV = sys.argv
sys.argv = ["x", "--", str(HERE / "make/none.json")]
src = (HERE / "make/scene.py").read_text(encoding="utf-8")
exec(src[:src.index("def flames(")])
LOOK = {}
S = bpy.context.scene


def area(at, to, w, h, power, color=(1, 1, 1)):
    from mathutils import Vector
    L = bpy.data.lights.new("a", "AREA")
    L.shape, L.size, L.size_y, L.energy, L.color = "RECTANGLE", w, h, power, color
    o = bpy.data.objects.new("a", L)
    o.location = at
    o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    S.collection.objects.link(o)


def backdrop(g):
    n = Nodes("back")
    n.bsdf((g, g, g), 0, .9)
    x = np.linspace(-6, 6, 2)
    t = np.linspace(0, 1, 40)
    prof = [(-3.0, 0)] + [(1.2 + 1.2 * math.sin(a), 1.2 - 1.2 * math.cos(a)) for a in np.linspace(0, math.pi / 2, 24)] + [(2.4, 6)]
    P = np.array([[xx, y, -z] for z, y in prof for xx in x])
    I = np.array([[2 * i, 2 * i + 1, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 2] for i in range(len(prof) - 1)]).reshape(-1, 3)
    N = np.zeros_like(P); N[:, 1] = 1
    o = mesh("back", P, N, P[:, :2], I, n.m)
    o.data.normals_split_custom_set_from_vertices(np.zeros((len(P), 3), np.float32))


backdrop(JOB.get("grey", .32))
for a in JOB["lights"]:
    area(*a)
W = bpy.data.worlds.new("w"); S.world = W; W.use_nodes = True
W.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1)
W.node_tree.nodes["Background"].inputs[1].default_value = JOB.get("fill", .05)
p = bpy.context.preferences.addons["cycles"].preferences
p.compute_device_type = "OPTIX"; p.get_devices()
for d in p.devices:
    d.use = d.type == "OPTIX"
S.render.engine = "CYCLES"
c = S.cycles
c.device, c.samples, c.use_denoising, c.denoiser = "GPU", JOB.get("samples", 128), True, "OPENIMAGEDENOISE"
S.view_settings.view_transform = JOB.get("view", "Standard")
S.view_settings.exposure = JOB.get("exposure", 0)
S.render.image_settings.file_format = "PNG"
S.render.resolution_x, S.render.resolution_y = JOB["size"]
from mathutils import Vector
cam = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", cam); S.collection.objects.link(o); S.camera = o
e, g = JOB["eye"], JOB["at"]
o.location = (e[0], -e[2], e[1])
o.rotation_euler = Vector((g[0] - e[0], -(g[2] - e[2]), g[1] - e[1])).to_track_quat("-Z", "Y").to_euler()
cam.sensor_fit, cam.angle_y = "VERTICAL", math.radians(JOB["fov"])
for name, look in JOB["looks"].items():
    for q in [q for q in S.collection.objects if q.name.startswith(JOB["key"])]:
        bpy.data.objects.remove(q)
    LOOK[JOB["key"]] = look
    work(JOB["key"], {"x": 0, "y": 0, "z": 0, "turn": JOB.get("turn", 0)})
    S.render.filepath = str(HERE / "renders" / f"{name}.png")
    bpy.ops.render.render(write_still=True)
    print("SHOT", name)
