import json
import math
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from skins import *
from mathutils import Vector

S = bpy.context.scene
L = bpy.context.view_layer
AOVS = {"colour": "COLOR", "relief": "COLOR", "rest": "COLOR", "glow": "COLOR"}


def expose(m, own, ao):
    t = m.node_tree
    new, link = t.nodes.new, t.links.new
    for q in [q for q in t.nodes if q.type == "OBJECT_INFO"]:
        a = new("ShaderNodeAttribute")
        a.attribute_name = "R"
        for l in list(q.outputs["Random"].links):
            link(a.outputs["Fac"], l.to_socket)
    b = next((q for q in t.nodes if q.type == "BSDF_PRINCIPLED"), None)
    e = next((q for q in t.nodes if q.type == "EMISSION"), None)
    geo = new("ShaderNodeNewGeometry")
    up = new("ShaderNodeCombineXYZ")
    up.inputs[2].default_value = 1
    if own:
        for q in [q for q in t.nodes if q.type == "BUMP"]:
            link(up.outputs[0], q.inputs["Normal"])

    def source(s, kind):
        if s.is_linked:
            return s.links[0].from_socket
        q = new("ShaderNodeRGB" if kind == "c" else "ShaderNodeValue")
        v = s.default_value
        q.outputs[0].default_value = tuple(v)[:4] if kind == "c" else v
        return q.outputs[0]

    def out(name, v, alpha):
        if alpha is not None:
            s = new("ShaderNodeVectorMath")
            s.operation = "SCALE"
            link(v, s.inputs[0]); link(alpha, s.inputs["Scale"])
            v = s.outputs[0]
        o = new("ShaderNodeOutputAOV")
        o.aov_name = name
        link(v, o.inputs["Color"])

    def scaled(c, k):
        s = new("ShaderNodeVectorMath")
        s.operation = "SCALE"
        link(c, s.inputs[0]); link(k, s.inputs["Scale"])
        return s.outputs[0]
    shade = new("ShaderNodeAmbientOcclusion")
    shade.samples, shade.inputs["Distance"].default_value = 6, ao
    three = new("ShaderNodeCombineXYZ")
    link(shade.outputs["AO"], three.inputs[2])
    if b is not None:
        alpha = source(b.inputs["Alpha"], "v") if b.inputs["Alpha"].is_linked else None
        out("colour", source(b.inputs["Base Color"], "c"), alpha)
        n = b.inputs["Normal"]
        out("relief", n.links[0].from_socket if n.is_linked else (up.outputs[0] if own else geo.outputs["Normal"]), alpha)
        link(source(b.inputs["Roughness"], "v"), three.inputs[0]); link(source(b.inputs["Metallic"], "v"), three.inputs[1])
        out("rest", three.outputs[0], alpha)
        if b.inputs["Emission Strength"].is_linked or b.inputs["Emission Strength"].default_value > 0:
            out("glow", scaled(source(b.inputs["Emission Color"], "c"), source(b.inputs["Emission Strength"], "v")), alpha)
    else:
        out("relief", geo.outputs["Normal"], None)
        three.inputs[0].default_value = .5
        out("rest", three.outputs[0], None)
        out("glow", scaled(source(e.inputs[0], "c"), source(e.inputs[1], "v")), None)


def mesh(z, i, mat):
    P, Q = z[f"{i}P"], z[f"{i}Q"]
    m = bpy.data.meshes.new(str(i))
    m.vertices.add(len(P)); m.loops.add(Q.size); m.polygons.add(len(Q))
    m.vertices.foreach_set("co", P.ravel())
    m.loops.foreach_set("vertex_index", Q.ravel())
    m.polygons.foreach_set("loop_start", np.arange(0, Q.size, 4, dtype=np.int32))
    for key, layer in (("T", "UVMap"), ("K", "K")):
        m.uv_layers.new(name=layer).data.foreach_set("uv", z[f"{i}{key}"].ravel())
    for key in "EHR":
        m.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", z[f"{i}{key}"])
    m.validate()
    m.update()
    m.polygons.foreach_set("use_smooth", np.ones(len(m.polygons), bool))
    m.set_sharp_from_angle(angle=math.radians(38))
    m.materials.append(mat)
    o = bpy.data.objects.new(str(i), m)
    S.collection.objects.link(o)


for q in AOVS:
    a = L.aovs.add()
    a.name, a.type = q, AOVS[q]
p = bpy.context.preferences.addons["cycles"].preferences
p.compute_device_type = "OPTIX"
p.get_devices()
for d in p.devices:
    d.use = d.type == "OPTIX"
S.render.engine = "CYCLES"
c = S.cycles
c.device, c.samples, c.use_adaptive_sampling, c.use_denoising = "GPU", ARG.get("samples", 24), False, False
c.max_bounces = c.diffuse_bounces = c.glossy_bounces = 0
c.transparent_max_bounces = 8
c.pixel_filter_type = "BOX"
S.world = bpy.data.worlds.new("none")
S.world.color = (0, 0, 0)
S.render.use_compositing = False
im = S.render.image_settings
for tile in ARG["tiles"]:
    t0 = time.time()
    job = json.loads((HERE / f"flat/{tile}.json").read_text(encoding="utf-8"))
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m)
    z = np.load(HERE / f"flat/{tile}.npz")
    for i, r in enumerate(job["pieces"]):
        m = skin(r["skin"])
        expose(m, r["own"], job.get("ao", .5))
        mesh(z, i, m)
    fx, fy = job["fade"]
    w, h = job["wide"] * (1 + fx), job["high"] * (1 + fy)
    px = [round(job["px"][0] * (1 + fx)), round(job["px"][1] * (1 + fy))]
    cam = bpy.data.cameras.new("top")
    cam.type, cam.sensor_fit = "ORTHO", "HORIZONTAL"
    cam.ortho_scale = w
    cam.clip_start, cam.clip_end = .1, 200
    o = bpy.data.objects.new("top", cam)
    o.location = (w / 2, h / 2, 60)
    S.collection.objects.link(o)
    S.camera = o
    S.render.resolution_x, S.render.resolution_y = px
    k = (h / w) / (px[1] / px[0])
    S.render.pixel_aspect_x, S.render.pixel_aspect_y = (1, k) if k >= 1 else (1 / k, 1)
    im.media_type = "MULTI_LAYER_IMAGE"
    im.file_format, im.color_depth, im.exr_codec = "OPEN_EXR_MULTILAYER", "16", "ZIP"
    S.render.filepath = str(HERE / "flat" / tile) + ".exr"
    bpy.ops.render.render(write_still=True)
    print("TILE", tile, px, round(time.time() - t0, 1), "s", flush=True)
