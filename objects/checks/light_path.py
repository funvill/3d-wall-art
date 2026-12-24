"""See how much of the LED is in view from just under an object's highest point: python light_path.py NAME FILE.stl

Needs numpy. Counts clear straight lines from 60 points across the LED opening. It only looks near the very top, so
it can miss the path in objects with a solid tip (staghorn coral) or a slim, leaning one (sea grass)."""
import sys,numpy as np
name=sys.argv[1]; b=open(sys.argv[2],'rb').read(); n=int.from_bytes(b[80:84],'little')
T=np.frombuffer(b,dtype=np.dtype([('n','<3f4'),('v','<9f4'),('a','<u2')]),offset=84,count=n)['v'].reshape(-1,3,3).astype(float)
v0=T[:,0];e1=T[:,1]-v0;e2=T[:,2]-v0
def hits(o,d):
  h=np.cross(d,e2);a=(e1*h).sum(1);a=np.where(abs(a)<1e-12,1e-12,a);s=o-v0
  u=(s*h).sum(1)/a;q=np.cross(s,e1);v=(q@d)/a;t=(e2*q).sum(1)/a
  return np.sort(t[(u>=0)&(v>=0)&(u+v<=1)&(t>1e-6)])
top=T.reshape(-1,3); z=top[:,2].max(); z0=top[:,2].min(); apex=top[top[:,2].argmax()]
rng=np.random.default_rng(2)
r=5.5*np.sqrt(rng.random(60));w=rng.random(60)*2*np.pi; led=np.c_[r*np.cos(w),r*np.sin(w),np.full(60,z0+.05)]
best=(-1,None,None)
# ceiling points: under the skin near the apex
c=[]
for _ in range(40):
  p=apex+np.r_[rng.normal(0,2.5,2),0]; t=hits(np.r_[p[:2],z+5],np.array([0,0,-1.]))
  if len(t)>=2 and t[1]-t[0]<14: c.append((z+5-t[1]-.2,t[1]-t[0],p[:2]))
c.sort(key=lambda k:-k[0]); seen=0
for zc,th,p in c[::max(1,len(c)//8)][:8]:
  g=np.r_[p,zc]; k=0
  for o in led:
    d=g-o; L=np.linalg.norm(d); k+= not (hits(o,d/L)<L).any()
  if k>best[0]: best=(k,zc,th)
print(f'{name}: height {z-z0:.1f}, ceiling {z-(best[1] or 0):.1f} mm below top, skin {best[2]}, LED visible from there {best[0]}/60')
