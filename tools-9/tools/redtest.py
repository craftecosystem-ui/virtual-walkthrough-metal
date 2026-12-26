import io, json, struct, sys
import numpy as np
from PIL import Image
bad = 0
for i in sys.argv[2:]:
    for s in ('.far', '', '.full'):
        d = open(f'{sys.argv[1]}/{i}{s}.glb', 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; g = json.loads(d[20:20 + n])
        for k, m in enumerate(g['materials']):
            q = m.get('pbrMetallicRoughness', {}).get('metallicRoughnessTexture'); ao = 'occlusionTexture' in m
            if not q and m.get('name') == 'glass': print(i + s, k, 'glass, plain numbers'); continue
            if not q: print(i + s, k, 'no shine picture'); bad += 1; continue
            t = g['textures'][q['index']]; v = g['bufferViews'][g['images'][t.get('extensions', {}).get('EXT_texture_webp', t)['source']]['bufferView']]; r = np.asarray(Image.open(io.BytesIO(d[28 + n + v.get('byteOffset', 0):][:v['byteLength']])).convert('RGB'))[..., 0]
            lo, mean = float(np.quantile(r, .01)), float(r.mean()); ok = ao or (mean > 251.5 and lo > 224); bad += not ok; print(i + s, k, 'shade' if ao else 'no shade', 'red 1 %', lo, 'mean', round(mean, 1), 'good' if ok else 'WRONG', list(m.get('extensions', {})))
sys.exit(bad > 0)
