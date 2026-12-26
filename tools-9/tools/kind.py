import json, os, struct, sys, zipfile
s = os.environ['ROOT'] + '/' + json.load(open(os.environ['WORKS'], encoding='utf8'))['works'][sys.argv[1]]['source']
if s.endswith(".ply"): sys.exit(1)
if s.endswith('.zip'): z = zipfile.ZipFile(s); g = json.loads(z.read([n for n in z.namelist() if n.endswith('.gltf')][0]))
else: d = open(s, 'rb').read(); g = json.loads(d[20:20 + struct.unpack('<I', d[12:16])[0]])
own = False
for m in g['materials']:
    e = m.get('extensions', {}); k = e.get('KHR_materials_specular'); own |= 'KHR_materials_pbrSpecularGlossiness' in e
    if k: own |= 'specularTexture' in k or 'specularColorTexture' in k or abs(k.get('specularFactor', 1) - 1) > .01 or max(abs(x - 1) for x in k.get('specularColorFactor', [1])) > .01
sys.exit(0 if own else 1)
