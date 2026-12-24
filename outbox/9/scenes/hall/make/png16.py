import struct
import zlib

import numpy as np


def write(path, a, level=1):
    a = np.asarray(a)
    if a.ndim == 2:
        a = a[..., None]
    h, w, c = a.shape
    kind = {1: 0, 2: 4, 3: 2, 4: 6}[c]
    raw = (np.clip(a, 0, 1) * 65535 + 0.5).astype(">u2").reshape(h, w * c)
    lines = np.zeros((h, 1 + w * c * 2), np.uint8)
    lines[:, 1:] = raw.view(np.uint8).reshape(h, -1)
    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    with open(path, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 16, kind, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(lines.tobytes(), level)) + chunk(b"IEND", b""))
