import numpy as np, json
from PIL import Image
from collections import deque
# `python3 concept/market/rooms.py divided` is for the larger plateau of the divided land, and `mended` for the same once half of the city stands again
import sys; MENDED='mended' in sys.argv; BIGGER=MENDED or 'divided' in sys.argv; ROOM='src/rules/market-room'+('-divided' if BIGGER else '')+'.json'; PICTURES='src/client/view/market/pictures'+('-divided' if BIGGER else '')
D='/tmp/mended/' if MENDED else '/tmp/market/'; k=json.load(open(D+'walks.json')); NX,NZ=k['NX'],k['NZ']; f=lambda n,t:np.fromfile(D+n+'.bin',t).reshape(NZ,NX)
h=f('h',np.float32).copy(); solid=f('solid',np.uint8)>0; rise=f('rise',np.float32); rock=f('rock',np.float32)
r0,u0=k['r0'],k['u0']; R=r0+(np.arange(NX)+.5)*.1; U=u0+(np.arange(NZ)+.5)*.1; r,u=np.meshgrid(R,U)
# rock = max(inside, -outer): below 0 in the open inside. outside of everything it is above 0 too
print('rock',rock.min(),rock.max(),'h',h.min(),h.max())
door=(np.abs(r-24)<1.62)&(u>71.5)&(u<79)
front=(u>74.9)&(np.abs(r-24)<16)
block=(rock>-.35)|solid
gy,gx=np.gradient(h,.1); block|=(np.hypot(gx,gy)>1.3)
block[door]=False; block[front]=False
# whatever can be walked to from the door
seen=np.zeros_like(block); from scipy import ndimage
near=ndimage.distance_transform_edt(~block)*.1
ok=near>=.3
lab,n=ndimage.label(ok); start=lab[int((73-u0)/.1),int((24-r0)/.1)]; print('start',start); seen=lab==start
grown=ndimage.distance_transform_edt(~seen)*.1<.32
grown&=~block
room=ndimage.distance_transform_edt(grown)*.1
G=.2; W,H=NX//2,NZ//2
lv=np.clip(np.round(room.reshape(H,2,W,2).mean((1,3))/.06),0,15).astype(int)
# its zone: the cliffs and all between them, with what leans out at their feet
q=json.load(open(D+'walks.json'))
outer=np.fromfile(D+'outer.bin',np.float32).reshape(NZ,NX) if __import__('os').path.exists(D+'outer.bin') else None
zone=(outer>-.55)|((rock<0)&(u<74.4)); zone[(u>75.1)]=False; zone[(u>74.4)&(np.abs(r-24)<1.7)]=False
zone=zone.reshape(H,2,W,2).mean((1,3))>.5
# worlds stand on this land, so on the island and close to its shore the zone stays as it was. Over the sea it may grow
def full(t):
  import re; return np.concatenate([np.full(int(n or 1),ord(c)-97) for c,n in re.findall(r'([a-z])(\d*)',t)]).reshape(H,W)>0
was=full(json.load(open(ROOM))['zone'])
if BIGGER: zone=was # its cliffs stay, and worlds stand on this land
if not BIGGER: land=np.fromfile(D+'land.bin',np.float32).reshape(640,540)
if not BIGGER: coast=land[((U[::2]+.05+62)/.25).round().astype(int).clip(0,639)][:,((R[::2]+.05+67)/.25).round().astype(int).clip(0,539)]
if not BIGGER: zone=was|(zone&(coast<-4))
print('walks outside the zone',((lv>0)&~zone).sum())
def runs(a):
  a=a.ravel(); out=[]; i=np.flatnonzero(np.diff(a))+1; i=np.r_[0,i,len(a)]
  return ''.join(chr(97+int(a[s]))+(str(e-s) if e-s>1 else '') for s,e in zip(i[:-1],i[1:]))
json.dump(dict(room=runs(lv)),open('src/rules/market-room-mended.json','w')) if MENDED else json.dump(dict(left=r0,back=u0,each=G,wide=W,deep=H,step=.06,room=runs(lv),zone=runs(zone.astype(int))),open(ROOM,'w'))
high=h+np.where(seen|grown,rise,0); high=np.maximum(ndimage.uniform_filter(high,3),0)*zone.repeat(2,0).repeat(2,1); np.save(D+'high.npy',high)
im=np.stack([np.clip(high*60,0,255),lv.repeat(2,0).repeat(2,1)*16,zone.repeat(2,0).repeat(2,1)*120],-1).astype(np.uint8); Image.fromarray(im).save(D+'rooms.png')
e=np.round((np.clip(high,-12,20)+12)*1000).astype(int); g=np.zeros((NZ,NX,3),np.uint8); g[...,0]=e>>8; g[...,1]=e&255
# where something large hides whoever stands there: 9 points of them, as in the browser. 2: most of them are hidden, 1: some still are
F=np.fromfile(D+'front.bin',np.float32).reshape(k['FH'],k['FW']); S,C=np.sin(np.radians(40)),np.cos(np.radians(40)); n=np.zeros((NZ,NX),int)
for up in(.3,.65,1):
  for side in(-.16,0,.16): j=((( high+up)*C-u*S-k['LOW'])/.1).astype(int).clip(0,k['FH']-1); i=((r+side-r0)/.1).astype(int).clip(0,k['FW']-1); n+=F[j,i]>u*C+(high+up)*S+.35
hides=np.where(room.repeat(1,0)>0,np.where(n>=5,2,np.where(n>=2,1,0)),0)[::2,::2]
json.dump(dict(hides=runs(hides)),open('src/client/view/market/hides'+('-mended' if MENDED else '-divided' if BIGGER else '')+'.json','w')); Image.fromarray((hides*100+lv*3).astype(np.uint8)).save(D+'hides.png')
import os; os.makedirs(PICTURES,exist_ok=True)
Image.fromarray(g).save(PICTURES+('/mended-ground.webp' if MENDED else '/ground.webp'),lossless=True,method=4); print(seen.mean())
