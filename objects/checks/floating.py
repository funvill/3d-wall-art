"""Find floating regions in an STL: parts of a layer with nothing printable under them.

    python floating.py [-q | -m] NAME FILE.stl      -q one layer setting, -m a shorter run, neither for all of them

Needs numpy and shapely. Lists "floating" (nothing below) and "weak" (barely supported) spots at several layer
heights, first layers and line widths. It follows the slicer's rule as we understand it, not its code, so the slicer
has the last word."""
import os,sys,numpy as np,shapely
from multiprocessing import Pool
from collections import defaultdict
def load(p):
    b=open(p,'rb').read(); n=int.from_bytes(b[80:84],'little')
    return np.frombuffer(b,dtype=np.dtype([('n','<3f4'),('v','<9f4'),('a','<u2')]),offset=84,count=n)['v'].reshape(-1,3,3).astype(float)
BAD=[]
def area(t,z):
    up=t[...,2]>z; one=up.sum(1)==1; idx=np.where(one,up.argmax(1),(~up).argmax(1)); r=np.arange(len(t))
    def cut(a,b):
        s=(a[:,0]>b[:,0])|((a[:,0]==b[:,0])&((a[:,1]>b[:,1])|((a[:,1]==b[:,1])&(a[:,2]>b[:,2])))); a,b=np.where(s[:,None],b,a),np.where(s[:,None],a,b)
        return (a+(b-a)*((z-a[:,2])/(b[:,2]-a[:,2]))[:,None])[:,:2].round(6)
    A=t[r,idx]; p=cut(A,t[r,(idx+1)%3]); q=cut(A,t[r,(idx+2)%3]); k=(p!=q).any(1)
    g=shapely.linestrings(np.stack([p[k],q[k]],1))
    a=shapely.build_area(shapely.multilinestrings(g)); f=lambda P,Q:((P[:,0]*Q[:,1]-Q[:,0]*P[:,1])/2)
    n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0])[k]; d=q[k]-p[k]; fl=(d[:,0]*n[:,1]-d[:,1]*n[:,0])>0; want=abs(np.where(fl,-1,1)@f(p[k],q[k]))
    if abs(a.area-want)>.3: a=shapely.build_area(shapely.unary_union(g))  # lines that touch need splitting first
    if abs(a.area-want)>.3: BAD.append((round(z,2),round(a.area,2),round(want,2)))
    return a
def one(job):
    name,p,lh,first,w,cl=job; T=load(p); T[...,2]-=T[...,2].min(); mn=T[...,2].min(1); mx=T[...,2].max(1); top=mx.max()
    prev=None; S=[];W=[]; z0=0; h=first
    while z0+h/2<top:
        z=z0+h/2+1.3e-5; a=area(T[(mn<z)&(mx>z)],z)
        a=a.buffer(.049,quad_segs=2).buffer(-.049,quad_segs=2) if cl else a
        e=a.intersection(a.buffer(-w/2,quad_segs=3).buffer(w,quad_segs=3)); P=[g for g in shapely.get_parts(e) if g.geom_type=='Polygon' and g.area>1e-4]
        if prev is not None and P:
            raw=shapely.get_parts(a); tag=lambda g:'in' if any(shapely.Polygon(r.exterior).contains(g) and not r.intersects(g) for r in raw) else 'out'
            P=np.array(P); shapely.prepare(prev); G=shapely.buffer(P,.1*w,quad_segs=2)
            hit=shapely.intersects(prev,G)
            for g,ok,G1 in zip(P,hit,G):
                if ok and g.area>4: continue
                if not ok:
                    if not g.buffer(-.1*w).is_empty: c=g.representative_point(); S.append((round(z0,2),round(g.area,2),round(c.x,1),round(c.y,1),tag(g)))
                else:
                    o=g.intersection(prev).area
                    if o<min(.1*g.area,.5*w*w): c=g.representative_point(); W.append((round(z0,2),round(g.area,2),round(c.x,1),round(c.y,1),tag(g)))
        prev=e; z0+=h; h=lh
    return name,lh,first,f'{w}{"c" if cl else ""}',S,W
if __name__=='__main__':
    q='-q' in sys.argv; mid='-m' in sys.argv; a=[x for x in sys.argv[1:] if x not in('-q','-m')]; N=a[0].split(',')
    J=[(n,a[1].replace('NAME',n),lh,f,w,cl) for n in N for lh,f in ([(.2,.2)] if q else [(.1,.2),(.15,.2),(.2,.2),(.2,.26),(.2,.32),(.28,.28)] if mid else [(.1,.2),(.15,.2),(.2,.2),(.2,.26),(.2,.32),(.28,.2),(.28,.28)]) for w in ((.45,) if q or mid else (.42,.45)) for cl in ((0,) if mid else (0,1))]
    with Pool(max(1,min(8,(os.cpu_count() or 2)-1))) as P: R=P.map(one,J,chunksize=1)
    for n in N:
        spots=[]; line=[]
        for m,lh,f,w,S,W in R:
            if m!=n: continue
            line.append(f'{lh}/{f}/{w}:{len(S)}+{len(W)}')
            for k,L in (('F',S),('w',W)):
                for s in L:
                    for t in spots:
                        if abs(t[1]-s[0])<1 and np.hypot(t[3]-s[2],t[4]-s[3])<1.2: t[5]+=1; t[2]=max(t[2],s[1]); t[0]='F' if k=='F' else t[0]; break
                    else: spots.append([k,*s[:4],1,s[4]])
        print(n,'| layer/first/line: floating+weak |',' '.join(line)); 
        for t in sorted(spots,key=lambda t:(t[0],-t[5]))[:60]: print('   ',*t[:1],f'z {t[1]} area {t[2]} at ({t[3]}, {t[4]}) {t[6]}side in {t[5]} runs')
