import sys
import time
from pathlib import Path

import bpy
import numpy as np

src, dst = sys.argv[sys.argv.index("--") + 1:][:2]
t = time.time()
a = np.load(src).astype(np.float32)
h, w = a.shape[:2]
S = bpy.context.scene
top = np.maximum(a.max(2, keepdims=True), 1e-6)
im = bpy.data.images.new("raw", w, h, alpha=False, float_buffer=True)
im.colorspace_settings.name = "Non-Color"
im.pixels.foreach_set(np.concatenate([a, np.ones((h, w, 1), np.float32)], 2).ravel())
im.update()
tree = bpy.data.node_groups.new("calm", "CompositorNodeTree")
S.compositing_node_group = tree
tree.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
i, d, o = tree.nodes.new("CompositorNodeImage"), tree.nodes.new("CompositorNodeDenoise"), tree.nodes.new("NodeGroupOutput")
i.image = im
tree.links.new(i.outputs[0], d.inputs["Image"])
tree.links.new(d.outputs[0], o.inputs[0])
S.render.use_compositing = True
S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = w, h, 100
S.render.engine = "BLENDER_WORKBENCH"
S.view_settings.view_transform = "Raw"
S.collection.objects.link(bpy.data.objects.new("c", bpy.data.cameras.new("c")))
S.camera = bpy.data.objects["c"]
q = S.render.image_settings
q.file_format, q.color_mode, q.color_depth, q.exr_codec = "OPEN_EXR", "RGB", "32", "ZIP"
S.render.filepath = str(Path(dst).with_suffix(".exr"))
bpy.ops.render.render(write_still=True)
k = bpy.data.images.load(S.render.filepath)
k.colorspace_settings.name = "Non-Color"
b = np.empty(len(k.pixels), np.float32)
k.pixels.foreach_get(b)
b = np.maximum(b.reshape(h, w, -1)[..., :3], 0)
np.save(dst, b.astype(np.float16))
Path(S.render.filepath).unlink()
print("OUT", b.shape, "mean", a.mean((0, 1)).round(4), b.mean((0, 1)).round(4), "seconds", round(time.time() - t, 1))
