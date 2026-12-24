"""Measure wall thickness on an STL: python walls.py NAME FILE.stl      Needs numpy and scipy.

Samples 60,000 points and reports how much surface has a wall under each thickness, and where the thinnest spots are.
Sharp outer edges and creases also read as thin, so look at each spot before changing anything."""
import sys,numpy as np
from collections import Counter
from scipy.spatial import cKDTree
name=sys.argv[1]; b=open(sys.argv[2],'rb').read(); n=int.from_bytes(b[80:84],'little')
d=np.frombuffer(b,dtype=np.dtype([('n','<3f4'),('v','<9f4'),('a','<u2')]),offset=84,count=n)
T=d['v'].reshape(-1,3,3).astype(float)
# closed mesh: every directed edge has its reverse
_,ix=np.unique(np.round(T.reshape(-1,3),4),axis=0,return_inverse=True); I=ix.reshape(-1,3)
ok=(I[:,0]!=I[:,1])&(I[:,1]!=I[:,2])&(I[:,0]!=I[:,2]); J=I[ok]
e=Counter(map(tuple,np.concatenate([J[:,[0,1]],J[:,[1,2]],J[:,[2,0]]]).tolist()))
bad=sum(1 for (p,q),c in e.items() if e.get((q,p),0)!=c)
N=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); A=np.linalg.norm(N,axis=1)/2; good=A>1e-7; T=T[good];N=N[good];A=A[good];N/=2*A[:,None]
print(name,'triangles',n,'degenerate',n-ok.sum(),'unmatched edges',bad,'volume cm3',round(np.einsum('ij,ij->i',T[:,0],np.cross(T[:,1],T[:,2])).sum()/6000,2))
rng=np.random.default_rng(1); K=60000; L=1.5
t=rng.choice(len(T),K,p=A/A.sum()); r=rng.random((K,2)); f=r.sum(1)>1; r[f]=1-r[f]
P=T[t,0]+r[:,:1]*(T[t,1]-T[t,0])+r[:,1:]*(T[t,2]-T[t,0]); D=-N[t]
C=T.mean(1); R=np.linalg.norm(T-C[:,None],axis=2).max(1); best=np.full(K,np.inf); opp=np.zeros(K)
for lo,hi in ((0,.3),(.3,.8),(.8,2),(2,6),(6,1e9)):
  g=np.where((R>=lo)&(R<hi))[0]
  if not len(g): continue
  if hi<1e8:
    pairs=cKDTree(C[g]).query_ball_point(P+D*L/2,L/2+hi)
    pi=np.repeat(np.arange(K),[len(x) for x in pairs]); ti=g[np.concatenate([np.asarray(x,int) for x in pairs])] if len(pi) else np.array([],int)
  else: pi=np.repeat(np.arange(K),len(g)); ti=np.tile(g,K)
  for s in range(0,len(pi),4000000):
    p=pi[s:s+4000000]; q=ti[s:s+4000000]
    dn=(D[p]*N[q]).sum(1); m=(dn>.5)&(q!=t[p]); p,q=p[m],q[m]   # opposite face looking the other way
    v0=T[q,0];e1=T[q,1]-v0;e2=T[q,2]-v0;h=np.cross(D[p],e2);a=(e1*h).sum(1);a[abs(a)<1e-12]=1e-12
    w=P[p]-v0;u=(w*h).sum(1)/a;k=np.cross(w,e1);v=(D[p]*k).sum(1)/a;x=(e2*k).sum(1)/a
    m=(u>=0)&(v>=0)&(u+v<=1)&(x>1e-3)&(x<L); np.minimum.at(best,p[m],x[m])
for lim in (.2,.4,.6,.8,1.0,1.2): print('  area under %.1f mm: %.2f mm2'%(lim,(best<lim).sum()*A.sum()/K))
w=np.argsort(best)[:400]; w=w[best[w]<.8]; seen=[]
for i in w:
  if all(np.linalg.norm(P[i]-P[j])>3 for j in seen): seen.append(i)
for i in seen[:8]: print('   %.2f mm at'%best[i],P[i].round(1))
