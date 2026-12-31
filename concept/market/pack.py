import numpy as np, sys, os, json
from PIL import Image
# `python3 concept/market/pack.py divided` is for the larger plateau of the divided land, and `mended` for the same once half of the city stands again
MENDED='mended' in sys.argv; BIGGER=MENDED or 'divided' in sys.argv; PRE='mended-' if MENDED else ''; D='/tmp/mended/' if MENDED else '/tmp/market/'; OUT='src/client/view/market/pictures'+('-divided/' if BIGGER else '/'); w=json.load(open(D+'walks.json')); r0,u0,NX,NZ=w['r0'],w['u0'],w['NX'],w['NZ']; L=(-112,-96,800,760) if BIGGER else (-67,-62,540,640); SIN,COS=np.sin(np.radians(40)),np.cos(np.radians(40))
outer=np.fromfile(D+'outer.bin',np.float32).reshape(NZ,NX); rock=np.fromfile(D+'rock.bin',np.float32).reshape(NZ,NX); land=np.fromfile(D+'land.bin',np.float32).reshape(L[3],L[2])
def at(a,r,u,r0,u0,e): j=((u-u0)/e).astype(int).clip(0,a.shape[0]-1); i=((r-r0)/e).astype(int).clip(0,a.shape[1]-1); return a[j,i]
def places(near,cr,cs,size):
  M=near.shape[0]; k=(np.arange(M)+.5)/M*size-size/2; r=cr+k[None,:].repeat(M,0); s=cs-k[:,None].repeat(M,1); n=near.astype(np.float32)/100-20; return r,-s/SIN+n*COS,n*SIN,n
def read(name,cr,cs,size):
  near=np.fromfile(D+name+'.near',np.uint16); M=int(len(near)**.5); near=near.reshape(M,M); r,u,y,n=places(near,cr,cs,size)
  o=at(outer,r,u,r0,u0,.1); k=at(rock,r,u,r0,u0,.1); l=at(land,r,u,L[0],L[1],.25)
  inside=(o>-.15)&(u<74.75); door=(np.abs(r-24)<5.6)&(u>73)&(u<76.7)
  # the foot of the cliff on both sides of the door, down to the ground, and its grass only close to it
  if BIGGER: c=np.asarray(Image.open(D+name+'.png').convert('RGB').resize((near.shape[0],)*2,Image.BOX)).astype(int); door|=(r>7)&(r<33.2)&(u>73)&(u<np.where(c[...,1]>c[...,0]+12,76.7,78))
  keep=inside|((o>-2.6)&(y>.15)&(u<75.4))|(y>1.6)|(door&(y>.1))
  low=inside&(l>=.6)&(y<=-.06); keep&=(y>-.06)|low|((l<.6)&(y>-5.3)&(o>-2.6)); keep&=near>150 # nothing was drawn there. Treetops can come as near as bake.ts can tell
  # what isn't there takes the color beside it, so that nothing else shines through at its edges
  far=near.copy(); far[((n<.08)&(y>-.06))|low]=2008
  return near.astype(int),far,keep
def save(name,far,keep,color,depth):
  if keep.sum()<60: return 0
  M=far.shape[0]; c=np.asarray(Image.open(D+name+'.png').convert('RGB').resize((M,M),Image.BOX)).copy(); far=np.where(keep,far,4090)
  far=np.where(far==4090,4090,np.minimum((far+2)//4*4,3996)); # the game takes all above 4000 for a place where nothing was painted
  H=M//2; far=far.reshape(H,2,H,2)[:,0,:,0]; d=np.zeros((H,H,3),np.uint8); d[...,0]=far>>8; d[...,1]=far&255
  # what shines by itself is what is black in the second picture
  if MENDED: a,b=(np.asarray(Image.open(D+name+x+'.png').convert('RGB').resize((H,H),Image.BOX)).astype(int) for x in('','.mute')); d[...,2]=np.where(keep[::2,::2],np.clip((abs(a-b).max(2)-6)*2,0,255)//16*17,0)
  for _ in range(3):
    e=c.copy(); m=keep if _==0 else m2; m2=m.copy()
    for a,b in((0,1),(0,-1),(1,1),(1,-1)):
      t=np.roll(m,b,a)&~m2; e[t]=np.roll(c,b,a)[t]; m2|=t
    c=e
  c[~m2]=(90,130,80)
  Image.fromarray(c).save(OUT+color+'.webp',quality=80,method=5); Image.fromarray(d).save(OUT+depth+'.webp',lossless=True,method=4); return keep.mean()
def one(name,cr,cs,size,out):
  near,far,keep=read(name,cr,cs,size); part=save(name,far,keep,f'{PRE}color-{out}',f'{PRE}depth-{out}')
  for cut in('inside','behind'):
    for kind in('color','depth'):
      if os.path.exists(OUT+f'{PRE}{cut}-{kind}-{out}.webp'): os.remove(OUT+f'{PRE}{cut}-{kind}-{out}.webp')
  if not os.path.exists(D+name+'.inside.near'): return part
  # only where something else is there without the walls
  a=read(name+'.inside',cr,cs,size); b=read(name+'.behind',cr,cs,size); ka=a[2]&(abs(a[0]-near)>8); kb=b[2]&(abs(b[0]-a[0])>8)
  if ka.sum()+kb.sum()<400: return part
  ka[0,:64]=kb[0,:64]=True # so that both are always there
  save(name+'.inside',a[1],ka,f'{PRE}inside-color-{out}',f'{PRE}inside-depth-{out}'); save(name+'.behind',b[1],kb,f'{PRE}behind-color-{out}',f'{PRE}behind-depth-{out}'); return part
if __name__=='__main__':
  from multiprocessing import Pool
  T=json.load(open('concept/market/squares'+('-mended' if MENDED else '-divided' if BIGGER else '')+'.json')); jobs=[(t[0],t[1],t[2],12,(int(t[0][1:].split('-')[0]))*(20 if BIGGER else 10)+int(t[0].split('-')[1])) for t in T if os.path.exists(D+t[0]+'.near')]
  with Pool(3) as p: print([(j[4],round(float(v),2)) for j,v in zip(jobs,p.starmap(one,jobs))])
