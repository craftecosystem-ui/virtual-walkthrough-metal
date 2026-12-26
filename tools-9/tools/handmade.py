import collections,json,struct,sys,zipfile
from pathlib import Path
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
CT={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}
def load(p):
    if p.is_dir():g=json.loads(next(p.glob('*.gltf')).read_text('utf-8'));return g,(p/g['buffers'][0]['uri']).read_bytes()
    if p.suffix=='.zip':
        z=zipfile.ZipFile(p);n=next(x for x in z.namelist() if x.endswith('.gltf'));g=json.loads(z.read(n));return g,z.read(n[:n.rfind('/')+1]+g['buffers'][0]['uri'])
    d=p.read_bytes();n=struct.unpack('<I',d[12:16])[0];return json.loads(d[20:20+n]),d[28+n:]
def stray(w):
    q=w-w.mean(0);t=q@np.linalg.eigh(q.T@q)[1];best=None
    for ax in range(3):
        a=t[:,ax];xy=np.delete(t,ax,1);k=np.minimum(((a-a.min())/max(np.ptp(a),1e-12)*40).astype(int),39);dev=[]
        for j in range(40):
            s=xy[k==j]
            if len(s)<24:continue
            c=np.linalg.lstsq(np.c_[2*s,np.ones(len(s))],(s**2).sum(1),rcond=None)[0];R=np.sqrt(max(c[2]+c[0]**2+c[1]**2,1e-15));v=s-c[:2]
            if len(np.unique(((np.arctan2(v[:,1],v[:,0])+np.pi)/np.pi*4).astype(int)%8))<8:continue
            dev.append(np.median(abs(np.linalg.norm(v,axis=1)-R))/R*100)
        if len(dev)>=3:x=float(np.quantile(dev,.25));best=x if best is None else min(best,x)
    return best
def test(path):
    g,b=load(Path(path));P=[];I=[];o=0
    def acc(k):
        a=g['accessors'][k];v=g['bufferViews'][a['bufferView']];c={'VEC3':3,'SCALAR':1}[a['type']];T=np.dtype(CT[a['componentType']]);w=c*T.itemsize;s=v.get('byteStride') or w
        q=np.frombuffer(b,np.uint8,s*(a['count']-1)+w,v.get('byteOffset',0)+a.get('byteOffset',0));return np.lib.stride_tricks.as_strided(q,(a['count'],w),(s,1)).copy().view(T)
    M={}
    def walk(i,T):
        n=g['nodes'][i];m=np.array(n['matrix'],float).reshape(4,4).T if 'matrix' in n else np.eye(4)
        if 'matrix' not in n:
            x,y,z,w=n.get('rotation',[0,0,0,1]);r=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]);m[:3,:3]=r*np.array(n.get('scale',[1,1,1]));m[:3,3]=n.get('translation',[0,0,0])
        T=T@m
        if 'mesh' in n:M.setdefault(n['mesh'],[]).append(T)
        for c in n.get('children',[]):walk(c,T)
    for r in g['scenes'][g.get('scene',0)]['nodes']:walk(r,np.eye(4))
    for k,ts in M.items():
        for T in ts:
            for p in g['meshes'][k]['primitives']:
                if p.get('mode',4)!=4:continue
                q=acc(p['attributes']['POSITION']).astype(float)@T[:3,:3].T+T[:3,3];P.append(q);I.append((acc(p['indices']).reshape(-1,3).astype(int) if 'indices' in p else np.arange(len(q)).reshape(-1,3))+o);o+=len(q)
    P=np.concatenate(P);I=np.concatenate(I);S=(P.max(0)-P.min(0)).max();u,inv=np.unique(np.round(P/S,6),axis=0,return_inverse=True);F=inv.ravel()[I];F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]
    E=np.concatenate([F[:,[0,1]],F[:,[1,2]]]);nc,l=connected_components(coo_matrix((np.ones(len(E)),(E[:,0],E[:,1])),(len(u),)*2),directed=False);cnt=np.bincount(l[F[:,0]],minlength=nc);R=[];lo,hi=u.min(0),u.max(0)
    order=np.argsort(l);st=np.searchsorted(l[order],np.arange(nc+1))
    for c in np.flatnonzero(cnt>=40):
        w=u[order[st[c]:st[c+1]]];w=w-w.mean(0);e=np.sqrt(np.maximum(np.linalg.eigvalsh(w.T@w/len(w)),0));R.append((int(cnt[c]),*(float(x) for x in np.round(e*1000,1))))
    rd=[(int(cnt[c]),stray(u[order[st[c]:st[c+1]]])) for c in np.argsort(-cnt)[:12] if cnt[c]>=500];rd=[(k,round(x,3)) for k,x in rd if x is not None and x<4];dr=[x for x in rd if x[1]<.05]
    C=collections.Counter(R);cop=sum(x for x in C.values() if x>1);eight=sum(r[0]%8==0 for r in R);n=len(R)
    return dict(triangles=len(F),parts=n,largest=round(max(cnt)/len(F),2),copies=cop,by8=eight,most=[(k[0],x) for k,x in C.most_common(3) if x>1],round=sorted(rd,key=lambda x:x[1])[:4],drawn=len(dr),look=bool(dr) or cop>=6 or n>=8 and eight>=.9*n or len(F)<10000)
if __name__=='__main__':
    for f in sys.argv[1:]:
        try:r=test(f)
        except Exception as e:print('FAILED',f.split('/')[-1],type(e).__name__,e);continue
        print('LOOK' if r['look'] else 'ok  ',f.split('/')[-1][:20],'triangles',r['triangles'],'| parts',r['parts'],'largest holds %.0f %%'%(100*r['largest']),'| copied parts',r['copies'],r['most'],'| divide by 8:',r['by8'],'|',(f"DRAWN: {r['drawn']} round parts, " if r['drawn'] else 'round parts stray ')+' '.join(f'{x} %' for _,x in r['round']) if r['round'] else 'no round part',flush=True)
