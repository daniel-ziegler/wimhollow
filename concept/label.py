import sys
from PIL import Image, ImageDraw, ImageFont
import glob
out=sys.argv[1]; N=['Smooth Pebble','Clean Cut','Worn Lavender','Mossy Riverbank','Ancient Stone']
W=['Round shapes, three flat tones, no marks','Flat sides, four tones, a few chips and pale edges','Rounded blue-grey, worn edges, broken ledges, some moss','Warm tops, cool sides, branching cracks, bright moss','Most chips, cracks, lichen and moss, strongest shading']
f=[p for p in glob.glob('/usr/share/fonts/**/*.ttf',recursive=True) if 'Bold' in p and 'Sans' in p and 'Mono' not in p and 'Italic' not in p and 'Oblique' not in p]; print(f[:1])
big,small=ImageFont.truetype(f[0],46),ImageFont.truetype(f[0],27)
w,h,g,t=1067,600,16,92
o=Image.new('RGB',(3*w+4*g,5*(h+t+g)+g),(246,238,220)); d=ImageDraw.Draw(o)
for i,n in enumerate(N):
  y=g+i*(h+t+g); d.text((g+8,y+18),f'{i+1}. {n}',font=big,fill=(29,24,48)); d.text((g+640,y+34),W[i],font=small,fill=(90,84,122))
  for j,v in enumerate(['scene','boulders','small']):
    m=Image.open(f'/tmp/o/{i+1}-{v}.png').convert('RGB'); m.save(f"{out}/{i+1}-{n.lower().replace(' ','-')}-{v}.png"); o.paste(m.resize((w,h),Image.LANCZOS),(g+j*(w+g),y+t))
o.save(f'{out}/rocks-side-by-side.png')
