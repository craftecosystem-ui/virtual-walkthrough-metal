import io
import json
import sys
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
ROOT = Path(__import__("os").environ.get("METAL", str(__import__("pathlib").Path(__file__).resolve().parents[2])))
OUT = ROOT / "design/hall/kit"
TYPES = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDE = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


def matrix(n):
    if "matrix" in n:
        return np.array(n["matrix"], float).reshape(4, 4).T
    m = np.eye(4)
    s = n.get("scale", [1, 1, 1])
    x, y, z, w = n.get("rotation", [0, 0, 0, 1])
    r = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    m[:3, :3] = r * np.array(s)
    m[:3, 3] = n.get("translation", [0, 0, 0])
    return m


class Scene:
    def __init__(self, path):
        path = Path(path)
        if path.suffix == ".zip":
            self.zip = zipfile.ZipFile(path)
            name = [n for n in self.zip.namelist() if n.endswith(".gltf")][0]
            self.base = name.rsplit("/", 1)[0] + "/" if "/" in name else ""
            self.js = json.loads(self.zip.read(name))
            self.read = lambda uri: self.zip.read(self.base + uri.replace("%20", " "))
            self.bins = [self.read(b["uri"]) for b in self.js["buffers"]]
        else:
            raw = path.read_bytes()
            n = int.from_bytes(raw[12:16], "little")
            self.js = json.loads(raw[20:20 + n])
            self.bins = [raw[28 + n:]]

    def array(self, i):
        a = self.js["accessors"][i]
        v = self.js["bufferViews"][a["bufferView"]]
        t, w = np.dtype(TYPES[a["componentType"]]), WIDE[a["type"]]
        at = v.get("byteOffset", 0) + a.get("byteOffset", 0)
        step = v.get("byteStride") or t.itemsize * w
        raw = np.frombuffer(self.bins[v["buffer"]], np.uint8, count=(a["count"] - 1) * step + t.itemsize * w, offset=at)
        if step == t.itemsize * w:
            x = raw.view(t).reshape(-1, w)
        else:
            x = np.lib.stride_tricks.as_strided(raw, (a["count"], t.itemsize * w), (step, 1)).copy().view(t).reshape(-1, w)
        if a.get("normalized"):
            x = x.astype(np.float32) / np.iinfo(t).max
        return x

    def picture(self, i):
        t = self.js["textures"][i]
        im = self.js["images"][t.get("source", t.get("extensions", {}).get("EXT_texture_webp", {}).get("source"))]
        if "uri" in im:
            raw = self.read(im["uri"])
        else:
            v = self.js["bufferViews"][im["bufferView"]]
            at = v.get("byteOffset", 0)
            raw = self.bins[v["buffer"]][at:at + v["byteLength"]]
        return Image.open(io.BytesIO(raw))

    def meshes(self):
        def walk(i, m):
            n = self.js["nodes"][i]
            m = m @ matrix(n)
            if "mesh" in n:
                yield n["mesh"], m
            for c in n.get("children", []):
                yield from walk(c, m)
        for r in self.js["scenes"][self.js.get("scene", 0)]["nodes"]:
            yield from walk(r, np.eye(4))


def main(key, path, scale, size):
    s = Scene(path)
    P, N, T, I, M, at = [], [], [], [], [], 0
    for mi, m in s.meshes():
        for q in s.js["meshes"][mi]["primitives"]:
            a = q["attributes"]
            p = s.array(a["POSITION"]).astype(np.float64)
            p = p @ m[:3, :3].T + m[:3, 3]
            n = s.array(a["NORMAL"]).astype(np.float64) @ np.linalg.inv(m[:3, :3]) if "NORMAL" in a else np.zeros_like(p)
            uv = s.array(a["TEXCOORD_0"]).astype(np.float32) if "TEXCOORD_0" in a else np.zeros((len(p), 2), np.float32)
            i = s.array(q["indices"]).reshape(-1, 3).astype(np.int64) if "indices" in q else np.arange(len(p)).reshape(-1, 3)
            if np.linalg.det(m[:3, :3]) < 0:
                i = i[:, ::-1]
            P.append(p); N.append(n); T.append(uv); I.append(i + at); M.append(np.full(len(i), q.get("material", 0), np.int32))
            at += len(p)
    P, N, T, I, M = np.concatenate(P) * scale, np.concatenate(N), np.concatenate(T), np.concatenate(I), np.concatenate(M)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    lo, hi = P.min(0), P.max(0)
    P -= np.array([(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2])
    d = OUT / key
    d.mkdir(parents=True, exist_ok=True)
    np.savez(d / "mesh.npz", P=P.astype(np.float32), N=N.astype(np.float32), T=T, I=I.astype(np.int32), M=M)
    info = {"key": key, "from": str(path), "size": (hi - lo).round(4).tolist(), "triangles": len(I), "materials": []}
    for k, m in enumerate(s.js.get("materials", [])):
        pbr, sg = m.get("pbrMetallicRoughness", {}), m.get("extensions", {}).get("KHR_materials_pbrSpecularGlossiness")
        got = {"name": m.get("name"), "metal": pbr.get("metallicFactor", 1), "rough": pbr.get("roughnessFactor", 1), "sg": bool(sg), "used": int((M == k).sum()), "pics": {}}
        def keep(kind, i, mode="RGB", band=None):
            im = s.picture(i)
            was = im.size
            im = im.convert(mode)
            if band is not None:
                im = im.getchannel(band)
            if max(im.size) > size:
                f = size / max(im.size)
                im = im.resize((round(im.width * f), round(im.height * f)), Image.BOX if f in (0.5, 0.25, 0.125) else Image.LANCZOS)
            im.save(d / f"{k}_{kind}.png", compress_level=1)
            got["pics"][kind] = [was[0], im.width]
        if sg:
            if "diffuseTexture" in sg: keep("colour", sg["diffuseTexture"]["index"])
            if "specularGlossinessTexture" in sg:
                keep("specular", sg["specularGlossinessTexture"]["index"])
                keep("gloss", sg["specularGlossinessTexture"]["index"], "RGBA", "A")
            got["sgFactors"] = {q: v for q, v in sg.items() if "Factor" in q}
        else:
            if "baseColorTexture" in pbr: keep("colour", pbr["baseColorTexture"]["index"])
            if "metallicRoughnessTexture" in pbr:
                keep("rough", pbr["metallicRoughnessTexture"]["index"], "RGB", "G")
                keep("metal", pbr["metallicRoughnessTexture"]["index"], "RGB", "B")
        if "normalTexture" in m:
            keep("relief", m["normalTexture"]["index"])
            got["reliefScale"] = m["normalTexture"].get("scale", 1)
        if "occlusionTexture" in m: keep("shade", m["occlusionTexture"]["index"], "RGB", "R")
        if "emissiveTexture" in m: keep("glow", m["emissiveTexture"]["index"])
        info["materials"].append(got)
    (d / "info.json").write_text(json.dumps(info, indent=1), encoding="utf-8")
    print(key, "size", info["size"], "triangles", len(I), "| " + " | ".join(f"{q['name']} metal {q['metal']} rough {q['rough']} sg {q['sg']} n {q['used']} {q['pics']}" for q in info["materials"]))


if __name__ == "__main__":
    size = int(sys.argv[1])
    C = {r["id"][:8] if not r["id"].startswith("zen") else r["id"]: r for r in json.loads((ROOT / "catalogue/catalogue.json").read_text(encoding="utf-8"))}
    for key in sys.argv[2:]:
        r = C[key]
        main(key, ROOT / r["path"], r.get("scaleFactor") or 1, size)
