import sys
from PIL import Image
ids,names,out=sys.argv[1].split(','),sys.argv[2].split(','),sys.argv[3]
a=[[Image.open(f'/tmp/o/{i}-{n}.png').convert('RGB') for n in names] for i in ids]; w,h=a[0][0].size
o=Image.new('RGB',(w*len(names),h*len(ids)))
for k,r in enumerate(a):
  for j,m in enumerate(r): o.paste(m,(j*w,k*h))
o.save(out)
