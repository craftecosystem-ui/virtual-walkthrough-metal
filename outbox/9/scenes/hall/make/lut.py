from pathlib import Path
import bpy
import numpy as np
HERE = Path(__file__).resolve().parents[1]

N = 48
lo, hi = -12.0, 9.0
S = bpy.context.scene
S.view_settings.view_transform = "AgX"
S.view_settings.look = "AgX - High Contrast"
im = bpy.data.images.new("lut", N * N, N, alpha=False, float_buffer=True)
v = 2 ** (lo + (hi - lo) * np.arange(N) / (N - 1))
v[0] = 0
g, br = np.meshgrid(v, np.arange(N * N), indexing="ij")
a = np.ones((N, N * N, 4), np.float32)
a[..., 0] = v[np.arange(N * N) % N][None]
a[..., 1] = v[:, None]
a[..., 2] = v[np.arange(N * N) // N][None]
im.pixels.foreach_set(a.ravel())
s = S.render.image_settings
s.file_format, s.color_mode, s.color_depth = "PNG", "RGB", "16"
im.save_render(str(HERE / "page/data/lut16.png"), scene=S)
k = bpy.data.images.load(str(HERE / "page/data/lut16.png"), check_existing=False)
k.colorspace_settings.name = "Non-Color"
b = np.empty(len(k.pixels), np.float32)
k.pixels.foreach_get(b)
b = b.reshape(N, N * N, -1)[..., :3]
c = b.reshape(N, N, N, 3).transpose(1, 0, 2, 3)
c = np.concatenate([c, np.ones((N, N, N, 1), np.float32)], -1)
(c * 255 * 257).round()
open(str(HERE / "page/data/lut.f16"), "wb").write(c.astype(np.float16).tobytes())
g = int(round((np.log2(.18) - lo) / (hi - lo) * (N - 1)))
print("LUT", b.shape, "grey .18 ->", c[g, g, g], "white 16 ->", c[int((4 - lo) / (hi - lo) * (N - 1))][int((4 - lo) / (hi - lo) * (N - 1))][int((4 - lo) / (hi - lo) * (N - 1))], "flame", c[-1, int((np.log2(300) - lo) / (hi - lo) * (N - 1)), 0])
