import io, json, os, struct, sys
from PIL import Image
def lay(g, b, new):
    o = bytearray()
    P = [(q.get('byteOffset', 0), k, q) for k, v in enumerate(g['bufferViews']) for q in (v, (v.get('extensions') or {}).get('EXT_meshopt_compression')) if q and q.get('buffer', 0) == 0]
    for s, k, q in sorted(P, key=lambda x: x[0]):
        d = new.get(k, bytes(b[s:s + q['byteLength']])); o += b'\0' * (-len(o) % 8); q['byteOffset'] = len(o); q['byteLength'] = len(d); o += d
    return o
def red(g, b, m):
    x = g['textures'][m['pbrMetallicRoughness']['metallicRoughnessTexture']['index']]; k = g['images'][x.get('extensions', {}).get('EXT_texture_webp', x)['source']]['bufferView']; v = g['bufferViews'][k]; s = v.get('byteOffset', 0)
    q = Image.open(io.BytesIO(bytes(b[s:s + v['byteLength']]))).convert('RGB')
    if q.getchannel('R').getextrema()[0] >= 250: return b
    o = io.BytesIO(); Image.merge('RGB', (Image.new('L', q.size, 255), q.getchannel('G'), q.getchannel('B'))).save(o, 'WEBP', quality=92, method=6); return lay(g, b, {k: o.getvalue()})
if __name__ == '__main__':
    for i in sys.argv[1:]:
        for s in ('.far', '', '.full'):
            f = f"{os.environ['OUT']}/{i}{s}.glb"; d = open(f, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; g = json.loads(d[20:20 + n]); b = bytearray(d[28 + n:])[:g['buffers'][0]['byteLength']]
            for m in g['materials']:
                assert 'KHR_materials_specular' in m.get('extensions', {}) and 'occlusionTexture' not in m, i; b = red(g, b, m)
            b += b'\0' * (-len(b) % 4); g['buffers'][0]['byteLength'] = len(b); J = json.dumps(g, separators=(',', ':'), ensure_ascii=False).encode(); J += b' ' * (-len(J) % 4)
            open(f, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(J) + len(b)) + struct.pack('<II', len(J), 0x4E4F534A) + J + struct.pack('<II', len(b), 0x004E4942) + bytes(b)); print(i + s, len(d), '->', 28 + len(J) + len(b))
