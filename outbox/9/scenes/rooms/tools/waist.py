"""python waist.py old.zip new.zip out.json : how far new corners lie beside the old surface, on the side away from the normal, and how far from the axis they moved"""
import sys,zipfile,json,numpy as np
import facets
from scipy.spatial import cKDTree
def glb(p):
    z=zipfile.ZipFile(p); n=[k for k in z.namelist() if k.endswith('room.glb')][0]; return facets.read(z.read(n))[1]
def parts(P,I):
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    r=facets.weld(P); n=r.max()+1; a=r[I]; m=coo_matrix((np.ones(len(a)*2),(np.r_[a[:,0],a[:,1]],np.r_[a[:,1],a[:,2]])),(n,n)); return connected_components(m,directed=False)[1][r]
def closest(p,A,B,C):
    ab,ac,ap=B-A,C-A,p-A; n=np.cross(ab,ac); nn=np.maximum((n*n).sum(1),1e-18)
    v=(np.cross(ap,ac)*n).sum(1)/nn; w=(np.cross(ab,ap)*n).sum(1)/nn; q=A+v[:,None]*ab+w[:,None]*ac
    bad=(v<0)|(w<0)|(v+w>1); best=q.copy(); d=np.where(bad,1e9,np.linalg.norm(p-q,axis=1))
    for s,e in((A,B),(B,C),(C,A)):
        t=np.clip(((p-s)*(e-s)).sum(1)/np.maximum(((e-s)**2).sum(1),1e-18),0,1); x=s+t[:,None]*(e-s); g=np.linalg.norm(p-x,axis=1); m=g<d; best[m],d[m]=x[m],g[m]
    return best
def main(a,b):
    old,new={n:(A,I) for n,A,I in glb(a)},glb(b); out=[]
    for n,A,I in new:
        A0,I0=old[n]; P0,P=A0['POSITION'].astype(float),A['POSITION'].astype(float)
        if len(P)==len(P0): continue
        k=len(P0); assert np.allclose(P[:k],P0)
        Q=P[k:]; c0=parts(P0,I0); T=P0[I0]; mid=T.mean(1)
        c=parts(P,I)
        for g in np.unique(c[k:]):
            q=np.flatnonzero(c==g); q=q[q>=k]; f=np.flatnonzero(np.isin(I0[:,0],np.flatnonzero(c[:k]==g)))
            if not len(f): continue
            t=T[f]; F=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]); F/=np.maximum(np.linalg.norm(F,axis=1,keepdims=True),1e-12)
            box=P0[np.unique(I0[f])]; lo,hi=box.min(0),box.max(0); r=max(hi[0]-lo[0],hi[2]-lo[2])/2; cx=(lo+hi)/2
            for i in range(0,len(q),200):
                j=q[i:i+200]; p=np.repeat(P[j],len(f),0); m=[np.tile(t[:,s],(len(j),1)) for s in range(3)]
                x=closest(p,*m).reshape(len(j),len(f),3); d=np.linalg.norm(x-P[j][:,None],axis=2); w=d.argmin(1); v=P[j]-x[np.arange(len(j)),w]
                N=A['NORMAL'][j]; s=(v*N).sum(1); rad=P[j]-cx; rad[:,1]=0; R=np.linalg.norm(rad,axis=1); s2=(v*rad).sum(1)/np.maximum(R,1e-9)
                for u in range(len(j)): out.append((n,int(g),*P[j[u]].round(4).tolist(),round(float(r),4),round(float(hi[1]-lo[1]),3),round(float(d[u,w[u]]*1000),2),round(float(s[u]*1000),2),round(float(s2[u]*1000),2),round(float(R[u]),4)))
    return out
if __name__=='__main__':
    o=main(*sys.argv[1:3]); json.dump(o,open(sys.argv[3],'w'))
    print(len(o),'new corners')
    S={}
    for e in o:
        n,g,x,y,z,r,h,d,s,rad,R=e
        if min(s,rad)<0 and s<0: S.setdefault((n,g),[]).append(e)
    rows=[]
    for k,v in S.items():
        w=min(v,key=lambda e:e[8]); lim=min(2,10*w[5]); rows.append((w[8],k,w,sum(-e[8]>lim for e in v),len(v)))
    rows.sort(key=lambda q:q[0])
    print('pieces with a corner over the limit',sum(q[3]>0 for q in rows),'of',len({(e[0],e[1]) for e in o}))
    for q in rows[:int(sys.argv[4]) if len(sys.argv)>4 else 25]: print(q[1],'at',q[2][2:5],'half width',q[2][5],'high',q[2][6],'inward',-q[0],'mm, to the axis',-q[2][9],'over limit',q[3],'of',q[4])
