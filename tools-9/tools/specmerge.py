import io, json, os, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).resolve().parent)); sys.dont_write_bytecode = True
i, fa, fb, kj, out = sys.argv[1:]; kj = json.loads(Path(kj).read_text()); K = kj['K']; L = np.arange(256) / 255.; L = np.where(L <= .04045, L / 12.92, ((L + .055) / 1.055) ** 2.4); enc = lambda v: np.round(255 * np.where(v <= .0031308, v * 12.92, 1.055 * np.clip(v, 0, 1) ** (1 / 2.4) - .055)).clip(0, 255).astype(np.uint8)
def rd(f): d = Path(f).read_bytes(); n = struct.unpack('<I', d[12:16])[0]; g = json.loads(d[20:20 + n]); return g, bytearray(d[28 + n:])[:g['buffers'][0]['byteLength']]
part = lambda g, b, v: bytes(b[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]); tex = lambda g, t: g['bufferViews'][g['images'][g['textures'][t['index']].get('extensions', {}).get('EXT_texture_webp', g['textures'][t['index']])['source']]['bufferView']]
for s in ('.far', '', '.full'):
    (g, b), (h, c) = rd(f'{fa}/{i}{s}.glb'), rd(f'{fb}/{i}{s}.glb'); shape = lambda g, b: [part(g, b, v['extensions']['EXT_meshopt_compression']) for v in g['bufferViews'] if 'EXT_meshopt_compression' in v.get('extensions', {})]; assert shape(g, b) == shape(h, c), f'{i}{s}: the two builds differ in shape or layout'; assert len(g['materials']) == len(h['materials'])
    done = []
    if kj.get('metal') == 0:
        for m in g['materials']: m['pbrMetallicRoughness']['metallicFactor'] = 0
    for m, n in zip(g['materials'], h['materials']):
        if m.get('alphaMode') == 'BLEND': continue
        if 'baseColorTexture' not in n['pbrMetallicRoughness']:
            f = np.array(n['pbrMetallicRoughness'].get('baseColorFactor', [1, 1, 1, 1])[:3], float) * K; s_ = float(f.max()); assert s_ <= 1.001; q3 = f / s_ if s_ > 1e-6 else np.ones(3); m.setdefault('extensions', {})['KHR_materials_specular'] = {'specularFactor': round(s_, 4), **({'specularColorFactor': [round(float(x), 4) for x in q3]} if abs(q3 - 1).max() > .02 else {})}; done.append(m['extensions']['KHR_materials_specular']); continue
        q = Image.open(io.BytesIO(part(h, c, tex(h, n['pbrMetallicRoughness']['baseColorTexture'])))).convert('RGB'); mt = m['pbrMetallicRoughness'].get('metallicRoughnessTexture'); w = max(256, min(q.width, int(os.environ.get('SPECMAX', 2048)) if s == '.full' or (s == '' and os.environ.get('BIG')) else 1024 if s == '' else 512)); q = q.resize((w, max(4, round(q.height * w / q.width))), Image.BOX) if q.width > w else q
        v = L[np.asarray(q)] * .04 * K; a = np.clip(v.max(-1) / .04, 1 / 255, 1); r = v / a[..., None] / (.04 * K); lo, hi = np.quantile(v.reshape(-1, 3)[::7], [.01, .99], axis=0)
        if (hi - lo).max() < .004:
            f = v.reshape(-1, 3).mean(0); s_ = float(min(1, f.max() / .04)); q3 = f / max(s_, 1e-6) / .04 if f.max() > 0 else np.ones(3); m.setdefault('extensions', {})['KHR_materials_specular'] = {'specularFactor': round(s_, 4), **({'specularColorFactor': [round(float(x), 4) for x in q3]} if abs(q3 - 1).max() > .02 else {})}; done.append(m['extensions']['KHR_materials_specular']); continue
        o = io.BytesIO(); al = np.round(a * 255).astype(np.uint8); weak = al.min() < 250
        Image.fromarray(np.dstack([enc(r), al]) if weak else enc(r)).save(o, 'WEBP', quality=86, alpha_quality=90, method=6, **({'exact': True} if weak else {})); d = o.getvalue(); b += b'\0' * (-len(b) % 8); base = m['pbrMetallicRoughness']['baseColorTexture']
        g['bufferViews'].append({'buffer': 0, 'byteOffset': len(b), 'byteLength': len(d)}); b += d; g['images'].append({'mimeType': 'image/webp', 'bufferView': len(g['bufferViews']) - 1}); x = g['textures'][base['index']]
        g['textures'].append({'extensions': {'EXT_texture_webp': {'source': len(g['images']) - 1}}, **({'sampler': x['sampler']} if 'sampler' in x else {})}); t = {**base, 'index': len(g['textures']) - 1}; m.setdefault('extensions', {})['KHR_materials_specular'] = {'specularColorFactor': [K] * 3, 'specularColorTexture': t, **({'specularTexture': dict(t)} if weak else {})}; done.append((q.size, len(d), 'with strength' if weak else 'colour only'))
    g['extensionsUsed'] = sorted({*g.get('extensionsUsed', []), 'KHR_materials_specular'}); b += b'\0' * (-len(b) % 4); g['buffers'][0]['byteLength'] = len(b); J = json.dumps(g, separators=(',', ':'), ensure_ascii=False).encode(); J += b' ' * (-len(J) % 4)
    Path(f'{out}/{i}{s}.glb').write_bytes(struct.pack('<III', 0x46546C67, 2, 28 + len(J) + len(b)) + struct.pack('<II', len(J), 0x4E4F534A) + J + struct.pack('<II', len(b), 0x004E4942) + bytes(b)); print(i + s, 28 + len(J) + len(b), 'K', K, done)
