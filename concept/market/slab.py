import numpy as np
from PIL import Image
D='/tmp/market/'; O='src/client/view/market/pictures/'
f=lambda n:np.fromfile(D+n+'.near',np.uint16).reshape(1344,1344).astype(int)
a,b=f('slab'),f('noslab'); r=24+((np.arange(1344)+.5)/168-4); s=-46+(4-(np.arange(1344)+.5)/168)
d=a-b; m=(d>12)
i=np.flatnonzero((r>22)&(r<26)); j=np.flatnonzero((s>-48.6)&(s<-44.6)); print(len(i),len(j),m.sum())
c=np.asarray(Image.open(D+'slab.png').convert('RGB').resize((1344,1344),Image.BOX)); m2=np.zeros_like(m); m2[np.ix_(j,i)]=m[np.ix_(j,i)]
from scipy import ndimage
lab,n=ndimage.label(m2); k=lab[672+int(0),672]; print(n,k); sz=np.bincount(lab.ravel()); k=np.argmax(sz[1:])+1; m2=ndimage.binary_closing(lab==k,iterations=2)
c=np.clip(c*np.array([1.22,1.15,1.02]),0,255); C=np.dstack([c,m2*255]).astype(np.uint8)[np.ix_(j,i)]; G=np.where(m2,a,4090)[np.ix_(j,i)]; dd=np.zeros((*G.shape,3),np.uint8); dd[...,0]=G>>8; dd[...,1]=G&255
Image.fromarray(C).save(O+'slab-color.webp',quality=90,method=6,exact=True); Image.fromarray(dd).save(O+'slab-depth.webp',lossless=True); v=Image.new('RGB',(C.shape[1]*2,C.shape[0]),(255,0,255)); v.paste(Image.fromarray(C),(0,0),Image.fromarray(C)); v.paste(Image.fromarray(np.clip((G-1900)*.4,0,255).astype(np.uint8)),(C.shape[1],0)); v.save('/tmp/slab.png')
