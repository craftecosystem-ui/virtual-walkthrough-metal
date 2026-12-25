import hashlib
import json
import math
import shutil
import struct
import time

import numpy as np


T0 = LAST = time.time()
DATA = {}


def step(*what):
    global LAST
    now = time.time()
    print("STEP", *what, "|", round(now - LAST, 1), "s, since the start", round(now - T0, 1), "s", flush=True)
    LAST = now


def nodes(path):
    b = path.read_bytes()
    n = struct.unpack("<I", b[12:16])[0]
    g, base = json.loads(b[20:20 + n]), 28 + n

    def get(i):
        a = g["accessors"][i]
        t = {5126: "<f4", 5125: "<u4", 5123: "<u2"}[a["componentType"]]
        k = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}[a["type"]]
        return np.frombuffer(b, t, a["count"] * k, base + g["bufferViews"][a["bufferView"]]["byteOffset"]).reshape(-1, k)
    for o in g["nodes"]:
        for p in g["meshes"][o["mesh"]]["primitives"]:
            q = p["attributes"]
            yield o["name"], g["materials"][p["material"]]["name"], get(q["POSITION"]), get(q["NORMAL"]), get(q["TEXCOORD_0"]), get(q["TEXCOORD_1"]), get(p["indices"]).reshape(-1, 3).astype(np.int32)


def material(bpy, Nodes, folder, name):
    f = folder / name
    q = json.loads((f / "skin.json").read_text(encoding="utf-8"))
    n = Nodes(name)
    k = n.new("ShaderNodeMapping")
    n.put(k.inputs[0], n.uv())
    k.inputs["Scale"].default_value = (1 / q["metres"][0], 1 / q["metres"][1], 1)

    def tex(file, colour=False):
        t = n.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(str(f / file), check_existing=True)
        t.image.colorspace_settings.name = "sRGB" if colour else "Non-Color"
        n.put(t.inputs[0], k.outputs[0])
        return t.outputs[0]
    v = n.vec("SUBTRACT", n.vec("SCALE", tex(q["normal"]), scale=2.0), (1, 1, 1))
    v = n.vec("NORMALIZE", n.vec("MULTIPLY", v, (q["normalScale"], q["normalScale"], 1)))
    bump = n.new("ShaderNodeNormalMap")
    bump.uv_map = "UVMap"
    n.put(bump.inputs["Color"], n.vec("ADD", n.vec("SCALE", v, scale=.5), (.5, .5, .5)))
    m = tex(q["metal"]) if isinstance(q["metal"], str) else q["metal"]
    glow = q.get("glow")
    b = n.bsdf(tex(q["colour"], True), m, tex(q["rough"]), bump.outputs[0])
    if glow is not None:
        c = n.vec("MULTIPLY", tex(glow), tuple(q["glowColour"])) if isinstance(glow, str) else tuple(glow)
        n.put(b.inputs["Emission Color"], c)
        b.inputs["Emission Strength"].default_value = 1
    return n.m


def room(bpy, S, Nodes, web, file):
    mats, made = {}, []
    for name, skin, P, N, T, L, I in nodes(web / "rooms/outside" / file):
        if skin not in mats:
            mats[skin] = material(bpy, Nodes, web / "skins", skin)
        DATA["web-" + name] = P, N, T, L, I
        m = bpy.data.meshes.new(name)
        m.vertices.add(len(P)); m.loops.add(I.size); m.polygons.add(len(I))
        m.vertices.foreach_set("co", np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1).astype(np.float32).ravel())
        m.loops.foreach_set("vertex_index", I.ravel())
        m.polygons.foreach_set("loop_start", np.arange(0, I.size, 3, dtype=np.int32))
        for layer, uv in (("UVMap", T), ("light", L)):
            m.uv_layers.new(name=layer).data.foreach_set("uv", uv[I.ravel()].astype(np.float32).ravel())
        m.update()
        m.polygons.foreach_set("use_smooth", np.ones(len(I), bool))
        m.normals_split_custom_set_from_vertices(np.stack([N[:, 0], -N[:, 2], N[:, 1]], 1).tolist())
        m.materials.append(mats[skin])
        o = bpy.data.objects.new("web-" + name, m)
        S.collection.objects.link(o)
        made.append(o)
        if len(made) % 50 == 0:
            step(len(made), "objects of the room read")
    print("ROOM", file, len(made), "objects", len(mats), "skins", flush=True)
    return made


def settle(a, book):
    n = a.shape[0]
    cut = lambda q: (slice(q[1], q[1] + q[3]), slice(q[0], q[0] + q[2]))
    like = np.concatenate([a[cut(q)].reshape(-1, 3) for q in book["like"]])
    like = like[like.sum(1) > 0]
    a[cut(book["moving"])] = np.median(like, axis=0) if len(like) else a[a.sum(2) > 0].mean(0)
    return a


def joined(bpy, S, objs, name):
    mats = list({o.data.materials[0].name: o.data.materials[0] for o in objs}.values())
    place = {m.name: i for i, m in enumerate(mats)}
    data = [DATA[o.name] for o in objs]
    P, N, T, L = (np.concatenate([d[k] for d in data]) for k in range(4))
    at = np.cumsum([0] + [len(d[0]) for d in data])
    I = np.concatenate([d[4] + a for d, a in zip(data, at)]).astype(np.int32)
    m = bpy.data.meshes.new(name)
    m.vertices.add(len(P)); m.loops.add(I.size); m.polygons.add(len(I))
    m.vertices.foreach_set("co", np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1).astype(np.float32).ravel())
    m.loops.foreach_set("vertex_index", I.ravel())
    m.polygons.foreach_set("loop_start", np.arange(0, I.size, 3, dtype=np.int32))
    for layer, uv in (("UVMap", T), ("light", L)):
        m.uv_layers.new(name=layer).data.foreach_set("uv", uv[I.ravel()].astype(np.float32).ravel())
    for k in mats:
        m.materials.append(k)
    m.polygons.foreach_set("material_index", np.concatenate([np.full(len(d[4]), place[o.data.materials[0].name], np.int32) for d, o in zip(data, objs)]))
    m.update()
    m.polygons.foreach_set("use_smooth", np.ones(len(I), bool))
    m.normals_split_custom_set_from_vertices(np.stack([N[:, 0], -N[:, 2], N[:, 1]], 1).tolist())
    m.uv_layers.active = m.uv_layers["light"]
    o = bpy.data.objects.new(name, m)
    S.collection.objects.link(o)
    return o


def widen(a, by=3):
    for _ in range(by):
        empty = a.sum(2) <= 0
        total, count = np.zeros_like(a), np.zeros(empty.shape, np.float32)
        for x, y in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            total += np.roll(a, (y, x), (0, 1))
            count += np.roll(~empty, (y, x), (0, 1))
        fill = empty & (count > 0)
        a[fill] = total[fill] / count[fill][:, None]
    return a


def light(bpy, S, made, q, web, book, denoise, dry=False):
    n = q.get("size", 4096)
    im = bpy.data.images.new("light", n, n, alpha=False, float_buffer=True)
    im.colorspace_settings.name = "Non-Color"
    still, undo, seen = [o for o in made if not o.name.startswith("web-ring-")], [], set()
    for o in still:
        m = o.data.materials[0]
        if m.name in seen:
            continue
        seen.add(m.name)
        t = m.node_tree
        out = next(x for x in t.nodes if x.type == "OUTPUT_MATERIAL")
        old = out.inputs[0].links[0].from_socket
        mix, way, white = (t.nodes.new(k) for k in ("ShaderNodeMixShader", "ShaderNodeLightPath", "ShaderNodeBsdfDiffuse"))
        white.inputs[0].default_value = (1, 1, 1, 1)
        t.links.new(way.outputs["Is Camera Ray"], mix.inputs[0])
        t.links.new(old, mix.inputs[1])
        t.links.new(white.outputs[0], mix.inputs[2])
        t.links.new(mix.outputs[0], out.inputs[0])
        k = t.nodes.new("ShaderNodeTexImage")
        k.image = im
        t.nodes.active = k
        undo.append((t, old, out))
    c = S.cycles
    kept = c.samples, c.use_adaptive_sampling, c.use_denoising
    c.samples, c.use_adaptive_sampling, c.use_denoising = q.get("samples", 256), False, False
    step("materials made ready for the light")
    groups, sizes = [[] for _ in range(q.get("parts", 6))], [0] * q.get("parts", 6)
    for o in sorted(still, key=lambda o: -len(DATA[o.name][4])):
        i = sizes.index(min(sizes))
        groups[i].append(o)
        sizes[i] += len(DATA[o.name][4])
    parts = [joined(bpy, S, g, f"part-{i}") for i, g in enumerate(groups) if g]
    for o in still:
        o.hide_render = True
    bpy.context.view_layer.update()
    step(len(still), "objects joined to", len(parts), "parts of", min(sizes), "to", max(sizes), "triangles")
    if dry:
        return
    t0 = time.time()
    a = np.zeros((n, n, 3), np.float32)
    raw = np.empty(n * n * im.channels, np.float32)
    for i, o in enumerate(parts):
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        print("BEGIN bake of part", i + 1, "of", len(parts), flush=True)
        bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=0, use_clear=True)
        im.pixels.foreach_get(raw)
        a = np.maximum(a, raw.reshape(n, n, -1)[..., :3])
        step("BAKE part", i + 1, "of", len(parts))
    a = widen(a)
    print("BAKE", a.shape, round(time.time() - t0, 1), "s", np.percentile(a[a.sum(2) > 0], [5, 10, 50, 95, 99.9]).round(3).tolist(), flush=True)
    for t, old, out in undo:
        t.links.new(old, out.inputs[0])
    for o in still:
        o.hide_render = False
    for o in parts:
        bpy.data.objects.remove(o)
    c.samples, c.use_adaptive_sampling, c.use_denoising = kept
    bpy.data.images.remove(im)
    np.save(web / "rooms/outside/light.npy", np.clip(settle(denoise(a), book), 0, 60000).astype(np.float16))
    step("light.npy calmed and written")


def calm(bpy, S, folder):
    def run(a):
        h, w = a.shape[:2]
        im = bpy.data.images.new("raw", w, h, alpha=False, float_buffer=True)
        im.colorspace_settings.name = "Non-Color"
        im.pixels.foreach_set(np.concatenate([a, np.ones((h, w, 1), np.float32)], 2).astype(np.float32).ravel())
        im.update()
        tree = bpy.data.node_groups.new("calm", "CompositorNodeTree")
        S.compositing_node_group = tree
        tree.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
        i, d, o = (tree.nodes.new(k) for k in ("CompositorNodeImage", "CompositorNodeDenoise", "NodeGroupOutput"))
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
        b = np.maximum(shot(bpy, S, folder / "calm.exr"), 0)
        for x, v in kept:
            x.hide_render = v
        bpy.data.objects.remove(cam)
        S.render.use_compositing = False
        S.compositing_node_group = None
        S.render.engine = "CYCLES"
        S.view_settings.view_transform, S.view_settings.look = view
        return b
    return run


def shot(bpy, S, f):
    im = S.render.image_settings
    im.media_type = "IMAGE"
    im.file_format, im.color_mode, im.color_depth, im.exr_codec = "OPEN_EXR", "RGB", "32", "ZIP"
    S.render.filepath = str(f)
    bpy.ops.render.render(write_still=True)
    p = bpy.data.images.load(str(f), check_existing=False)
    p.colorspace_settings.name = "Non-Color"
    w, h = p.size
    a = np.empty(w * h * p.channels, np.float32)
    p.pixels.foreach_get(a)
    a = a.reshape(h, w, -1)[..., :3].copy()
    bpy.data.images.remove(p)
    f.unlink()
    return a


EDGE = 32


def done_rows(folder):
    return sorted(tuple(int(v) for v in f.stem.split("-")) for f in folder.glob("*-*.npy"))


def first_open(folder, high):
    row = 0
    for a, b in done_rows(folder):
        if a > row:
            break
        row = max(row, b)
    return min(row, high)


def stitch(folder, wide, high):
    out, sure = np.zeros((high, wide, 3), np.float32), 0
    for a, b in done_rows(folder):
        if b <= sure:
            continue
        a0, b0 = max(0, a - EDGE), min(high, b + EDGE)
        q = np.load(folder / f"{a}-{b}.npy").astype(np.float32)
        t = np.clip((np.arange(a0, b0) + .5 - (a - EDGE)) / (2 * EDGE), 0, 1) if a else np.ones(b0 - a0)
        t = t.astype(np.float32)[:, None, None]
        out[a0:b0] = out[a0:b0] * (1 - t) + q * t
        sure = b
    if sure != high:
        raise SystemExit(f"rows from {sure} on are missing")
    return out


def capture(bpy, S, q, web, folder, made, budget=1e9):
    wide = q.get("wide", 4096)
    high = wide // 2
    key = hashlib.sha1(json.dumps(q, sort_keys=True).encode())
    if not q.get("sky"):
        for f in sorted([web / "rooms/outside/room.glb", *(web / "skins").glob("outside-*/*.*")]):
            key.update(f"{f.name}{f.stat().st_size}{f.stat().st_mtime_ns}".encode())
    key.update((q.get("scene") or "").encode())
    key = key.hexdigest()[:10]
    strips = folder / "strips"
    own, end = strips / f"{q['file']}-{key}", strips / f"{q['file']}.done"
    if end.exists() and end.read_text() == key and (web / "rooms/outside" / q["file"]).exists():
        step(q["file"], "is there already")
        return True
    for f in strips.glob(q["file"] + "-*"):
        if f != own:
            shutil.rmtree(f)
    own.mkdir(parents=True, exist_ok=True)
    busy, size = own / "busy", 256
    if busy.exists():
        size = max(64, int(busy.read_text()) // 2)
    cam = bpy.data.cameras.new("cap")
    cam.type = "PANO"
    (cam if hasattr(cam, "panorama_type") else cam.cycles).panorama_type = "EQUIRECTANGULAR"
    cam.clip_start, cam.clip_end = .01, 40000
    o = bpy.data.objects.new("cap", cam)
    e = q["at"]
    o.location, o.rotation_euler = (e[0], -e[2], e[1]), (math.pi / 2, 0, 0)
    S.collection.objects.link(o)
    S.camera = o
    S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = wide, high, 100
    c = S.cycles
    c.samples, c.adaptive_threshold = q.get("samples", 256), q.get("noise", .02)
    kept = S.render.use_persistent_data
    S.render.use_persistent_data = True
    for x in made:
        x.hide_render = bool(q.get("sky"))
    longest = 0
    while (a := first_open(own, high)) < high:
        if longest and time.time() - T0 + 1.3 * longest > budget:
            step("PAUSE", q["file"], "stands at row", a, "of", high)
            return False
        b = min(high, a + size)
        a0, b0 = max(0, a - EDGE), min(high, b + EDGE)
        S.render.use_border = S.render.use_crop_to_border = True
        S.render.border_min_x, S.render.border_max_x = 0, 1
        S.render.border_min_y, S.render.border_max_y = a0 / high, b0 / high
        busy.write_text(str(size))
        print("BEGIN", q["file"], "rows", a, "to", b, "of", high, flush=True)
        t0 = time.time()
        p = shot(bpy, S, folder / "cap.exr")
        if p.shape != (b0 - a0, wide, 3):
            raise SystemExit(f"a strip of {b0 - a0} rows came back as {p.shape}")
        with open(own / "new", "wb") as f:
            np.save(f, np.clip(p, 0, 60000).astype(np.float16))
        (own / "new").replace(own / f"{a}-{b}.npy")
        busy.unlink()
        took = time.time() - t0
        longest = max(longest, took * (2 if took < 20 and size < 512 else 1))
        if took < 20:
            size = min(512, size * 2)
        step("CAP", q["file"], "rows", a, "to", b, "of", high)
    S.render.use_border = S.render.use_crop_to_border = False
    S.render.use_persistent_data = kept
    for x in made:
        x.hide_render = False
    p = stitch(own, wide, high)
    np.save(web / "rooms/outside" / q["file"], p.astype(np.float16))
    end.write_text(key)
    shutil.rmtree(own)
    step("CAP", q["file"], p.shape, "whole, mean", p.mean((0, 1)).round(3).tolist())
    return True
