import sys
from PIL import Image, ImageDraw, ImageFont
import glob
out=sys.argv[1]; ids=[int(i) for i in sys.argv[2].split(',')] if len(sys.argv)>2 else [1,2,3,4,5]; name=sys.argv[3] if len(sys.argv)>3 else 'rocks-side-by-side'; N=['Smooth Pebble','Clean Cut','Worn Lavender','Mossy Riverbank','Ancient Stone','Mossy Clean Cut','Mossy Riverbank']
W=['Round shapes, three flat tones, no marks','Flat sides, four tones, a few chips and pale edges','Rounded blue-grey, worn edges, broken ledges, some moss','Warm tops, cool sides, branching cracks, bright moss','Most chips, cracks, lichen and moss, strongest shading','The flat sides of 2 with the colors and moss of 4, a few real splits','The same rocks as 4 with real splits in place of the old cracks']
f=[p for p in glob.glob('/usr/share/fonts/**/*.ttf',recursive=True) if 'Bold' in p and 'Sans' in p and 'Mono' not in p and 'Italic' not in p and 'Oblique' not in p]; print(f[:1])
big,small=ImageFont.truetype(f[0],46),ImageFont.truetype(f[0],27)
w,h,g,t=1067,600,16,92
o=Image.new('RGB',(3*w+4*g,len(ids)*(h+t+g)+g),(246,238,220)); d=ImageDraw.Draw(o)
for row,k in enumerate(ids):
  i,n=k-1,N[k-1]; y=g+row*(h+t+g); d.text((g+8,y+18),f'{i+1}. {n}',font=big,fill=(29,24,48)); d.text((g+800,y+34),W[i],font=small,fill=(90,84,122))
  for j,v in enumerate(['scene','boulders','small']):
    m=Image.open(f'/tmp/o/{i+1}-{v}.png').convert('RGB'); m.save(f"{out}/{i+1}-{n.lower().replace(',','').replace(' ','-')}-{v}.png"); o.paste(m.resize((w,h),Image.LANCZOS),(g+j*(w+g),y+t))
o.save(f'{out}/{name}.png')
