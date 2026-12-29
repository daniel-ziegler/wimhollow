import numpy as np, sys, os, json
from PIL import Image
# `python3 concept/market/pack.py divided` is for the larger plateau of the divided land
BIGGER='divided' in sys.argv; D='/tmp/market/'; OUT='src/client/view/market/pictures'+('-divided/' if BIGGER else '/'); w=json.load(open(D+'walks.json')); r0,u0,NX,NZ=w['r0'],w['u0'],w['NX'],w['NZ']; L=(-112,-96,800,760) if BIGGER else (-67,-62,540,640); SIN,COS=np.sin(np.radians(40)),np.cos(np.radians(40))
outer=np.fromfile(D+'outer.bin',np.float32).reshape(NZ,NX); rock=np.fromfile(D+'rock.bin',np.float32).reshape(NZ,NX); land=np.fromfile(D+'land.bin',np.float32).reshape(L[3],L[2])
def at(a,r,u,r0,u0,e): j=((u-u0)/e).astype(int).clip(0,a.shape[0]-1); i=((r-r0)/e).astype(int).clip(0,a.shape[1]-1); return a[j,i]
def places(near,cr,cs,size):
  M=near.shape[0]; k=(np.arange(M)+.5)/M*size-size/2; r=cr+k[None,:].repeat(M,0); s=cs-k[:,None].repeat(M,1); n=near.astype(np.float32)/100-20; return r,-s/SIN+n*COS,n*SIN,n
def one(name,cr,cs,size,out):
  near=np.fromfile(D+name+'.near',np.uint16); M=int(len(near)**.5); near=near.reshape(M,M); r,u,y,n=places(near,cr,cs,size)
  o=at(outer,r,u,r0,u0,.1); k=at(rock,r,u,r0,u0,.1); l=at(land,r,u,L[0],L[1],.25)
  inside=(o>-.15)&(u<74.75); door=(np.abs(r-24)<5.6)&(u>73)&(u<76.7)
  keep=inside|((o>-2.6)&(y>.15)&(u<75.4))|(y>1.6)|(door&(y>.1))
  low=inside&(l>=.6)&(y<=-.06); keep&=(y>-.06)|low|((l<.6)&(y>-5.3)&(o>-2.6)); keep&=near>150 # nothing was drawn there. Treetops can come as near as bake.ts can tell
  if keep.sum()<60: return 0
  im=Image.open(D+name+'.png').convert('RGB').resize((M,M),Image.BOX); c=np.asarray(im).copy()
  # what isn't there takes the color beside it, so that nothing else shines through at its edges
  far=near.copy(); far[((n<.08)&(y>-.06))|low]=2008; far=np.where(keep,far,4090)
  far=np.where(far==4090,4090,np.minimum((far+2)//4*4,3996)); # the game takes all above 4000 for a place where nothing was painted
  H=M//2; far=far.reshape(H,2,H,2)[:,0,:,0]; d=np.zeros((H,H,3),np.uint8); d[...,0]=far>>8; d[...,1]=far&255
  for _ in range(3):
    e=c.copy(); m=keep if _==0 else m2; m2=m.copy()
    for a,b in((0,1),(0,-1),(1,1),(1,-1)):
      t=np.roll(m,b,a)&~m2; e[t]=np.roll(c,b,a)[t]; m2|=t
    c=e
  c[~m2]=(90,130,80)
  Image.fromarray(c).save(OUT+f'color-{out}.webp',quality=80,method=5); Image.fromarray(d).save(OUT+f'depth-{out}.webp',lossless=True,method=4); return keep.mean()
if __name__=='__main__':
  from multiprocessing import Pool
  T=json.load(open('concept/market/squares'+('-divided' if BIGGER else '')+'.json')); jobs=[(t[0],t[1],t[2],12,(int(t[0][1:].split('-')[0]))*(20 if BIGGER else 10)+int(t[0].split('-')[1])) for t in T if os.path.exists(D+t[0]+'.near')]
  with Pool(3) as p: print([(j[4],round(float(v),2)) for j,v in zip(jobs,p.starmap(one,jobs))])
