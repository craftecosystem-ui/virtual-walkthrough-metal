import sys,json,struct,io,zipfile,glob,os; import numpy as np; from PIL import Image
Image.MAX_IMAGE_PIXELS=None; N=json.load(open(os.environ['WORKS'], encoding='utf8'))['works']
def read(f):
    if f.endswith('.zip'):
        z=zipfile.ZipFile(f); g=json.loads(z.read([n for n in z.namelist() if n.endswith('.gltf')][0])); return g,lambda s:z.read(g['images'][s]['uri'].replace('%20',' ')) if 'uri' in g['images'][s] else b''
    d=open(f,'rb').read(); n=struct.unpack('<I',d[12:16])[0]; g=json.loads(d[20:20+n]); b=d[28+n:]
    def im(s): v=g['bufferViews'][g['images'][s]['bufferView']]; return b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]
    return g,im
def tell(f):
    g,im=read(f); used={p.get('material') for m in g['meshes'] for p in m['primitives']}; out=[]
    def mean(t,ch=None):
        x=g['textures'][t['index']]; s=x.get('source',(x.get('extensions')or{}).get('EXT_texture_webp',{}).get('source')); i=Image.open(io.BytesIO(im(s))).convert('RGB'); i.thumbnail((512,512)); a=np.asarray(i).reshape(-1,3); a=a[a.max(1)>0] if ch is None else a; return [int(v) for v in a.mean(0)]
    for k,m in enumerate(g.get('materials',[])):
        if k not in used: continue
        p=m.get('pbrMetallicRoughness',{}); o={'metal':p.get('metallicFactor',1),'rough':p.get('roughnessFactor',1),'colour':p.get('baseColorFactor',[1,1,1,1])}
        if 'baseColorTexture' in p: o['colour mean']=mean(p['baseColorTexture'])
        if 'metallicRoughnessTexture' in p: o['shade,rough,metal mean']=mean(p['metallicRoughnessTexture'],1)
        for q in('emissiveFactor','emissiveTexture','extensions','occlusionTexture','alphaMode'):
            if q in m: o[q]=m[q] if q!='occlusionTexture' else True
        o['relief']='normalTexture' in m; out.append(o)
    return out
A={}
for i in sys.argv[1:]:
    A[i]={}; print('==',i)
    for n,f in [('scan',os.environ['ROOT']+'/'+N[i]['source'] if not N[i]['source'].endswith(('.ply','.obj','.stl')) else f"{os.environ['OUT']}/.work/{i}.glb")]+[(s,f"{os.environ['OUT']}/{i}{e}.glb") for s,e in(('full','.full'),('near',''),('far','.far'))]:
        if not os.path.exists(f): print(n,'none'); continue
        try: A[i][n]=tell(f)
        except Exception as e: A[i][n]=str(e)
        print(' ',n,json.dumps(A[i][n])[:700])
        if n!='scan' and isinstance(A[i][n],list) and any('shade,rough,metal mean' not in o and o.get('alphaMode')!='BLEND' for o in A[i][n]): print('   !! no picture of roughness in',n)
json.dump(A,open(os.environ['OUT']+'/made/matcheck.json','w'),indent=1)
