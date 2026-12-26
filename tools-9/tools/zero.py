import json, os, struct, sys, zipfile
from pathlib import Path
W = json.load(open(os.environ['WORKS'], encoding='utf8'))['works']
for i in sys.argv[2:]:
    src = os.environ['ROOT'] + '/' + W[i]['source'] if not W[i]['source'].endswith(('.ply', '.obj', '.stl')) else f"{os.environ['OUT']}/.work/{i}.glb"
    if not src.endswith('.zip'): d = open(src, 'rb').read(); g = json.loads(d[20:20 + struct.unpack('<I', d[12:16])[0]])
    else: z = zipfile.ZipFile(src); g = json.loads(z.read([n for n in z.namelist() if n.endswith('.gltf')][0]))
    if any('pbrMetallicRoughness' not in m or m['pbrMetallicRoughness'].get('metallicFactor', 1) != 0 for m in g['materials']): continue
    for s in ('.far', '', '.full'):
        p = Path(sys.argv[1]) / f'{i}{s}.glb'; d = p.read_bytes(); n = struct.unpack('<I', d[12:16])[0]; h = json.loads(d[20:20 + n]); r = d[20 + n:]
        for m in h['materials']: m['pbrMetallicRoughness']['metallicFactor'] = 0
        J = json.dumps(h, separators=(',', ':'), ensure_ascii=False).encode(); J += b' ' * (-len(J) % 4); p.write_bytes(struct.pack('<III', 0x46546C67, 2, 20 + len(J) + len(r)) + struct.pack('<II', len(J), 0x4E4F534A) + J + r)
    print(i, 'metal 0 as a number')
