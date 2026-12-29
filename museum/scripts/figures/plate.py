"""The sand figures of the bells: free vibrations of a thin bronze plate as wide as it is long times `b`, between two equal arcs, by the method of Ritz in Legendre polynomials.
   python scripts/figures/plate.py look .74 modes.png     all figures of a plate, lowest tone first
   python scripts/figures/plate.py keep bronze .74 24 28  writes two of them into src/metal/world/figures.json"""
import numpy as np, sys, json
from numpy.polynomial import legendre as Lg
from PIL import Image
def almond(b):
    # two equal arcs through (+-1,0) with height b
    R=(1+b*b)/(2*b); return lambda x: np.sqrt(np.maximum(0,R*R-x*x))-(R-b)
def modes(b,N=17,nu=.34,quad=60):
    top=almond(b); gx,wx=Lg.leggauss(quad); gy,wy=Lg.leggauss(quad)
    X=np.repeat(gx[:,None],quad,1); H=top(X); Y=H*gy[None]; W=wx[:,None]*wy[None]*H
    x=X.ravel(); y=Y.ravel(); w=W.ravel(); out=[]
    for px in(0,1):
        for py in(0,1):
            ij=[(i,j) for i in range(px,N,2) for j in range(py,N,2) if i+j<N]
            def P(n,t,d):
                c=np.zeros(n+1);c[n]=1; return Lg.legval(t,Lg.legder(c,d) if d else c)*np.ones_like(t)
            yb=y/b
            A=lambda dx,dy: np.array([P(i,x,dx)*P(j,yb,dy)/b**dy for i,j in ij])
            F=A(0,0);xx=A(2,0);yy=A(0,2);xy=A(1,1)
            M=(F*w)@F.T; K=(xx*w)@xx.T+(yy*w)@yy.T+nu*((xx*w)@yy.T+(yy*w)@xx.T)+2*(1-nu)*(xy*w)@xy.T
            s,U=np.linalg.eigh(M); k=s>s[-1]*1e-11; T=U[:,k]/np.sqrt(s[k]); e,V=np.linalg.eigh(T.T@K@T); C=T@V
            for m in range(min(14,len(e))):
                if e[m]>1: out.append((float(np.sqrt(e[m])),px,py,ij,C[:,m]))
    return sorted(out,key=lambda q:q[0])
def field(m,b,x,y):
    f=0
    for (i,j),c in zip(m[3],m[4]): f=f+c*Lg.legval(x,[0]*i+[1])*Lg.legval(y/b,[0]*j+[1])
    return f
if __name__ == '__main__':
    if sys.argv[1] == 'look':
        b = float(sys.argv[2]); ms = modes(b); S = 200; im = Image.new('L', (6 * S, 6 * int(S * b)), 0); x, y = np.meshgrid(np.linspace(-1, 1, S), np.linspace(-b, b, int(S * b))); ins = abs(y) < almond(b)(x)
        for k, m in enumerate(ms[:36]):
            f = field(m, b, x, y); f /= np.sqrt((f[ins] ** 2).mean()); d = np.exp(-(f / .22) ** 2) * ins; im.paste(Image.fromarray((d * 230 + ins * 25).clip(0, 255).astype('u1')), ((k % 6) * S, (k // 6) * int(S * b))); print(k, round(m[0], 2))
        im.save(sys.argv[3])
    else:
        name, b, of = sys.argv[2], float(sys.argv[3]), [int(k) for k in sys.argv[4:6]]; ms = modes(b); x, y = np.meshgrid(np.linspace(-1, 1, 200), np.linspace(-b, b, int(200 * b))); ins = abs(y) < almond(b)(x); out = []
        for k in of:
            m = ms[k]; f = field(m, b, x, y); r = np.sqrt((f[ins] ** 2).mean()); out.append({'tone': round(m[0], 2), 'of': [(i, j, round(float(v / r), 4)) for (i, j), v in zip(m[3], m[4]) if abs(v / r) > 5e-4]})
        p = 'src/metal/world/figures.json'; told = json.load(open(p)); told[name] = {'b': b, 'figures': out}; open(p, 'w', newline='\n').write(json.dumps(told, separators=(',', ':')) + '\n')
