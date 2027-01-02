# python3 cave-pack.py <folder for the pictures>: packs what cave-bake.cjs painted into /tmp/room for the game.
import numpy as np, sys
from PIL import Image
from scipy import ndimage as nd
out=sys.argv[1]; W,H=2288,1584; R='/tmp/room/'
near=lambda n: np.fromfile(R+n+'.near',dtype='<u2').reshape(H,W).astype(int)
s,b,o=near('shut'),near('shut-bare'),near('open')
mask=nd.binary_opening(abs(s-b)>3,iterations=1)
r=np.arange(W)/88-13; y=11-np.arange(H)/88; R_,S_=np.meshgrid(r,y)
k=np.zeros((H,W),np.uint8); k[mask&(abs(R_-1.8)<1.3)&(S_>3)]=128; k[mask&(R_>5.5)]=255
k[nd.binary_closing(k==128,iterations=3)&(k==0)]=128; k[nd.binary_closing(k==255,iterations=3)&(k==0)]=255
for v in (128,255):
  l,n=nd.label(k==v); z=nd.sum(k==v,l,range(1,n+1)) if n else []
  for i,a in enumerate(z):
    if a<300: k[l==i+1]=0
  yy,xx=np.where(k==v); print(v,n,len(xx), xx.size and (r[xx.min()],r[xx.max()],y[yy.max()],y[yy.min()]), 'other changed', int((mask&(k==0)).sum()))
VOID=np.array([17,15,27.])
soft=lambda v,a,b: (lambda t: t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
def mend(a,n):
  X,Y=np.meshgrid(np.arange(W),np.arange(H))
  # A thin sliver of light beside the desk.
  for x in range(986,1200):
    t=(x-978)/218; mid=1106+t*96; half=int(17-9*t); y0,y1=int(mid-half),int(mid+half); k=np.linspace(0,1,y1-y0)[:,None]
    a[y0:y1,x]=a[y0-3:y0,x].mean(0)*(1-k)+a[y1:y1+3,x].mean(0)*k
  # Behind the big door: a soft light in place of a flat color.
  if n=='open':
    flat=(a[...,1]-a[...,0]>28)&(a[...,2]-a[...,1]>22)&(X>1740)&(X<1910)&(Y>530)&(Y<700); flat=nd.binary_dilation(flat,iterations=1)&(X>1740)&(X<1910)
    k=soft(Y,540,690)[...,None]; c=np.array([40,40,84.])*(1-k)+np.array([104,140,226.])*k; a=np.where(flat[...,None],c,a)
  # A gap in the rock over it, and the hard edge at the right.
  gap=(abs(a-VOID).max(2)<26)&(Y>505)&(Y<660)&(X>1770)&(X<1912)&(X-1812<(Y-515)*.95+8); a=np.where(gap[...,None],np.array([44,37,74.]),a)
  k=1-soft(R_,8.95,9.6)[...,None]
  return VOID*(1-k)+a*k
for n in ('shut','open','asleep'): Image.fromarray(np.clip(mend(np.asarray(Image.open(R+n+'.png').convert('RGB').resize((W,H),Image.LANCZOS)).astype(float),n),0,255).astype(np.uint8)).save(f'{out}/{n}.webp',quality=90,method=6)
def pack(a,m,n):
  a=np.clip(a,1850,65535); Image.fromarray(np.dstack([a>>8,a&255,m]).astype(np.uint8)).save(f'{out}/{n}.webp',lossless=True,method=6,exact=True)
pack(s,k,'shut-near'); pack(o,k*0,'open-near')
for n in ('shut','open'): Image.open(f'{out}/{n}.webp').resize((1144,792)).save(f'/tmp/{n}-s.png')
Image.fromarray(k).resize((1144,792)).save('/tmp/mask.png')
