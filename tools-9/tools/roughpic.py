import io, json, os, struct, sys
from pathlib import Path
from PIL import Image
sys.path.insert(0, str(Path(__file__).resolve().parent)); sys.dont_write_bytecode = True
from redfull import red
P = Path(os.environ['PIECES']); SAID = {'c86d4e78': .8}
NOSHINE = {'pit-1987.33.1': None, 'pit-1987.33.99': None, 'db1b5faa': None, '213dd8e3': 'metal'}
for i in sys.argv[1:]:
    for s in (('.far',) if os.environ.get('ONLYFAR') else ('.far', '', '.full')):
        f = P / f'{i}{s}.glb'; d = f.read_bytes(); n = struct.unpack('<I', d[12:16])[0]; g = json.loads(d[20:20 + n]); b = bytearray(d[28 + n:]); b = b[:g['buffers'][0]['byteLength']]; done = []
        for m in g['materials']:
            p = m['pbrMetallicRoughness']
            if i in NOSHINE and (NOSHINE[i] is None or p.get('metallicFactor', 1) > 0): m.setdefault('extensions', {})['KHR_materials_specular'] = {'specularFactor': 0}; g['extensionsUsed'] = sorted({*g.get('extensionsUsed', []), 'KHR_materials_specular'})
            w = (m.get('extras') or {}).pop('weak', None)
            if w is not None:
                e = {'specularFactor': w}; m.pop('occlusionTexture', None); mt = p.get('metallicRoughnessTexture')
                if mt:
                    x = g['textures'][mt['index']]; v = g['bufferViews'][g['images'][x.get('extensions', {}).get('EXT_texture_webp', x).get('source', x.get('source'))]['bufferView']]; q = Image.open(io.BytesIO(bytes(b[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]))).convert('RGB').getchannel('R'); h = q.resize((256, 256), Image.BOX).histogram(); c = [sum(h[:k + 1]) for k in range(256)]; lo, hi = [next(k for k in range(256) if c[k] >= z * 65536) for z in (.01, .99)]
                    if hi - lo > 64:
                        q = q.resize((q.width // 2, q.height // 2), Image.BOX) if q.width > 512 else q; a = Image.new('RGBA', q.size, (255, 255, 255, 255)); a.putalpha(q); o = io.BytesIO(); a.save(o, 'WEBP', quality=60, alpha_quality=80, exact=True); q = o.getvalue(); b += b'\0' * (-len(b) % 4)
                        g['bufferViews'].append({'buffer': 0, 'byteOffset': len(b), 'byteLength': len(q)}); b += q; g['images'].append({'mimeType': 'image/webp', 'bufferView': len(g['bufferViews']) - 1})
                        g['textures'].append({'extensions': {'EXT_texture_webp': {'source': len(g['images']) - 1}}, **({'sampler': x['sampler']} if 'sampler' in x else {})}); e = {'specularTexture': {**mt, 'index': len(g['textures']) - 1}}
                if mt: b = red(g, b, m)
                if e.get('specularFactor', 0) < .995: m.setdefault('extensions', {})['KHR_materials_specular'] = e; g['extensionsUsed'] = sorted({*g.get('extensionsUsed', []), 'KHR_materials_specular'}); done.append('strength ' + ('picture' if 'specularTexture' in e else str(w)))
                if not m['extras']: m.pop('extras')
            if 'metallicRoughnessTexture' in p or 'baseColorTexture' not in p: continue
            r, k = SAID.get(i, p.get('roughnessFactor', 1)), p.get('metallicFactor', 1); o = io.BytesIO(); Image.new('RGB', (16, 16), (255, round(r * 255), round(k * 255))).save(o, 'PNG'); q = o.getvalue(); b += b'\0' * (-len(b) % 4)
            g['bufferViews'].append({'buffer': 0, 'byteOffset': len(b), 'byteLength': len(q)}); b += q; g['images'].append({'mimeType': 'image/png', 'bufferView': len(g['bufferViews']) - 1})
            g['textures'].append({'source': len(g['images']) - 1, **({'sampler': 0} if g.get('samplers') else {})}); p['metallicRoughnessTexture'] = {**{a: v for a, v in p['baseColorTexture'].items() if a != 'index'}, 'index': len(g['textures']) - 1}; p['roughnessFactor'] = p['metallicFactor'] = 1; done.append((round(r, 3), round(k, 3)))
        b += b'\0' * (-len(b) % 4); g['buffers'][0]['byteLength'] = len(b); J = json.dumps(g, separators=(',', ':'), ensure_ascii=False).encode(); J += b' ' * (-len(J) % 4)
        new = struct.pack('<III', 0x46546C67, 2, 28 + len(J) + len(b)) + struct.pack('<II', len(J), 0x4E4F534A) + J + struct.pack('<II', len(b), 0x004E4942) + bytes(b); new == d or f.write_bytes(new); print(f.name, len(d), '->', len(new), 'roughness, metal', done or 'has pictures')
