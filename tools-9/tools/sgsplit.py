import io, json, struct, sys, zipfile
from pathlib import Path
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
i, src, out = sys.argv[1], sys.argv[2], Path(sys.argv[3]); out.mkdir(parents=True, exist_ok=True); SG = 'KHR_materials_pbrSpecularGlossiness'
if src.endswith('.glb'):
    d = Path(src).read_bytes(); n = struct.unpack('<I', d[12:16])[0]; g = json.loads(d[20:20 + n]); B = d[28 + n:]; F = {'scene.bin': B[:g['buffers'][0]['byteLength']]}; g['buffers'][0]['uri'] = 'scene.bin'
    for k, im in enumerate(g.get('images', [])):
        if 'bufferView' in im: v = g['bufferViews'][im.pop('bufferView')]; F[f'im{k}'] = B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]; im['uri'] = f'im{k}'
else:
    z = zipfile.ZipFile(src); m = [x for x in z.namelist() if x.endswith('.gltf')][0]; r = m.rpartition('/')[0]; r = r + '/' if r else ''; g = json.loads(z.read(m)); F = {x[len(r):]: z.read(x) for x in z.namelist() if x != m and not x.endswith('/') and x.startswith(r)}
L = np.arange(256) / 255.; L = np.where(L <= .04045, L / 12.92, ((L + .055) / 1.055) ** 2.4).astype(np.float32); enc = lambda v: np.round(255 * np.where(v <= .0031308, v * 12.92, 1.055 * np.clip(v, 0, 1) ** (1 / 2.4) - .055)).clip(0, 255).astype(np.uint8)
lum = lambda v: v @ np.array([.2126, .7152, .0722], np.float32); st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); pic = lambda t, mode: Image.open(io.BytesIO(F[g['images'][g['textures'][t['index']]['source']]['uri']])).convert(mode)
def rows(m):
    e = m['extensions'][SG]; dt, gt = e.get('diffuseTexture'), e.get('specularGlossinessTexture'); d = pic(dt, 'RGB') if dt else None; s = pic(gt, 'RGBA') if gt else None; W, H = max((q.size for q in (d, s) if q), default=(16, 16))
    if d and d.size != (W, H): d = d.resize((W, H), Image.BICUBIC)
    if s and s.size != (W, H): s = Image.merge('RGBA', [c.resize((W, H), Image.BICUBIC) for c in s.split()])
    df, sf, gf = np.float32(e.get('diffuseFactor', [1, 1, 1, 1])[:3]), np.float32(e.get('specularFactor', [1, 1, 1])), e.get('glossinessFactor', 1.)
    for y in range(0, H, 256):
        box = (0, y, W, min(H, y + 256)); one = np.ones((box[3] - y, W, 3), np.float32); D = (L[np.asarray(d.crop(box))] if d else one) * df; q = np.asarray(s.crop(box)) if s else None; S = (L[q[..., :3]] if s else one) * sf; gl = (q[..., 3] / 255. if s else one[..., 0]) * gf
        t = S.max(-1); sat = (t - S.min(-1)) / np.maximum(t, 1e-4); w = np.maximum(st(.4, .6, t), st(.3, .5, sat) * st(.08, .16, t)); Dd = D * (1 - t)[..., None]
        br = lambda v: np.sqrt(v ** 2 @ np.array([.299, .587, .114], np.float32)); sb = br(S); qb = br(D) * (1 - t) / .96 + sb - .08; m0 = np.where(sb < .04, 0, np.clip((-qb + np.sqrt(np.maximum(0, qb * qb - .16 * (.04 - sb)))) / .08, 0, 1)); M = m0 * w; a = (S * (1 - np.minimum(lum(S), .5))[..., None] / np.maximum(Dd, 1e-5)).min(-1); M = np.minimum(M, a / (1 + a)); M = np.where(M > .97, 1, M); Mx = M[..., None]

        q1 = np.maximum(1 - Mx, 1e-3); R = np.where(Mx > .97, .04, S)
        for _ in range(3):
            c = np.minimum(Dd / q1 / (1 - np.minimum(lum(R), .5))[..., None], np.where(Mx > 1e-3, S / np.maximum(Mx, 1e-3), 9)); c = np.maximum(c, (S - q1 * .5) / np.maximum(Mx, 1e-3) * (Mx > 1e-3)); c = np.where(Mx >= 1, S, c).clip(0, 1); R = np.where(Mx > .97, .04, ((S - c * Mx) / q1).clip(0, 1))
        yield y, W, H, c, 1 - gl, M, R
KS = 'KHR_materials_specular'
def rows2(m):
    r = m.get('pbrMetallicRoughness', {}); e = m['extensions'][KS]; T = [r.get('baseColorTexture'), r.get('metallicRoughnessTexture'), e.get('specularColorTexture'), e.get('specularTexture')]; I = [pic(q, k) if q else None for q, k in zip(T, ('RGB', 'RGB', 'RGB', 'RGBA'))]
    assert all(json.dumps({**q, 'index': 0}) == json.dumps({**(T[0] or q), 'index': 0}) for q in T if q), 'pictures with different layouts'
    W, H = max((q.size for q in I if q), default=(16, 16)); I = [q if q is None or q.size == (W, H) else Image.merge(q.mode, [c.resize((W, H), Image.BICUBIC) for c in q.split()]) for q in I]; bf = np.float32(r.get('baseColorFactor', [1, 1, 1, 1])[:3]); cf = np.float32(e.get('specularColorFactor', [1, 1, 1]))
    for y in range(0, H, 256):
        box = (0, y, W, min(H, y + 256)); one = np.ones((box[3] - y, W, 3), np.float32); A = [np.asarray(q.crop(box)) if q else None for q in I]; f = lambda q, k: A[q][..., k] / 255. if I[q] else one[..., 0]
        c = (L[A[0]] if I[0] else one) * bf; M = f(1, 2) * r.get('metallicFactor', 1.); ro = f(1, 1) * r.get('roughnessFactor', 1.); R = np.minimum(1, .04 * cf * (L[A[2]] if I[2] else one)) * (e.get('specularFactor', 1.) * (A[3][..., 3] / 255. if I[3] else one[..., 0]))[..., None]
        yield y, W, H, np.clip(c, 0, 1), ro, M, R
top = 0; SG = SG if any(SG in m.get('extensions', {}) for m in g['materials']) else KS; rows = rows if SG != KS else rows2; clear = [k for k, m in enumerate(g['materials']) if m.get('alphaMode') == 'BLEND' or 'KHR_materials_transmission' in m.get('extensions', {})]
for k in clear: g['materials'][k].get('extensions', {}).pop(KS, None)
mats = [k for k, m in enumerate(g['materials']) if SG in m.get('extensions', {}) and k not in clear]; assert len(mats) + len(clear) == len(g['materials']), 'mixed'
for k in mats: top = max([top] + [float(np.quantile(R.max(-1)[::4, ::4], .9995)) for *_, R in rows(g['materials'][k])])
K = max(1., round(top / .04, 3)); A, C = dict(F), dict(F); ga, gb = json.loads(json.dumps(g)), json.loads(json.dumps(g))
for k in mats:
    im = None
    for y, W, H, c, ro, M, R in rows(g['materials'][k]):
        if im is None: im = [np.zeros((H, W, 3), np.uint8) for _ in range(3)]
        h = slice(y, y + c.shape[0]); im[0][h] = enc(c); im[1][h] = np.stack([np.full_like(M, 255), np.round(ro * 255), np.round(M * 255)], -1).clip(0, 255).astype(np.uint8); im[2][h] = enc(np.clip(R / (.04 * K), 0, 1))
    most = max(globals().get('most', 0), int(im[1][..., 2].max())); names = [f'sg{k}-{n}.png' for n in ('colour', 'mr', 'reflection')]; data = []
    for q in im: o = io.BytesIO(); Image.fromarray(q).save(o, 'PNG', compress_level=2); data.append(o.getvalue())
    ot = g['materials'][k]['extensions'][SG]; info = ot.get('diffuseTexture') or ot.get('specularGlossinessTexture') or g['materials'][k].get('pbrMetallicRoughness', {}).get('baseColorTexture') or {}
    for G, X, base in ((ga, A, 0), (gb, C, 2)):
        t = []
        for q in (base, 1): X[names[q]] = data[q]; G['images'].append({'uri': names[q]}); G['textures'].append({**({'sampler': 0} if G.get('samplers') else {}), 'source': len(G['images']) - 1}); t.append({**{a: b for a, b in info.items() if a != 'index'}, 'index': len(G['textures']) - 1})
        m = G['materials'][k]; m['extensions'].pop(SG); m['extensions'] or m.pop('extensions'); m['pbrMetallicRoughness'] = {'baseColorTexture': t[0], 'metallicRoughnessTexture': t[1]}
for G, X, s in ((ga, A, 'a'), (gb, C, 'b')):
    for q in ('extensionsUsed', 'extensionsRequired'):
        if q in G: G[q] = [x for x in G[q] if x != SG]; G[q] or G.pop(q)
    with zipfile.ZipFile(out / f'{i}-{s}.gltf.zip', 'w', zipfile.ZIP_STORED) as z: z.writestr('scene.gltf', json.dumps(G)); [z.writestr(n, d) for n, d in X.items()]
(out / f'{i}.k.json').write_text(json.dumps({'K': K, 'metal': most / 255})); print(i, 'K', K, 'metal', 'materials', len(mats))
