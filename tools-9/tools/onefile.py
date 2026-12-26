import json,struct,sys,zipfile
from pathlib import Path
z=zipfile.ZipFile(sys.argv[1]);m=next(n for n in z.namelist() if n.endswith('.gltf'));r=m[:m.rfind('/')+1]
g=json.loads(z.read(m));b=bytearray(z.read(r+g['buffers'][0]['uri']));assert len(g['buffers'])==1
for i in g.get('images',[]):
    u=i.pop('uri');b+=b'\0'*(-len(b)%4);d=z.read(r+u);g['bufferViews'].append(dict(buffer=0,byteOffset=len(b),byteLength=len(d)));i.update(bufferView=len(g['bufferViews'])-1,mimeType='image/png' if u.endswith('.png') else 'image/jpeg');b+=d
b+=b'\0'*(-len(b)%4);g['buffers']=[dict(byteLength=len(b))];J=json.dumps(g,separators=(',',':'),ensure_ascii=False).encode();J+=b' '*(-len(J)%4)
Path(sys.argv[2]).write_bytes(struct.pack('<III',0x46546C67,2,28+len(J)+len(b))+struct.pack('<II',len(J),0x4E4F534A)+J+struct.pack('<II',len(b),0x4E4942)+b);print(sys.argv[2],28+len(J)+len(b))
