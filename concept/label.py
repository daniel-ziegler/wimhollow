# python3 label.py OUT : names the pictures in /tmp/o and makes the two sheets
import sys, glob
from PIL import Image, ImageDraw, ImageFont
out=sys.argv[1]; N=['The Single Curtain','The Stone Steps','The Boulder Stream','The Twin Falls']
W=['One sheet of water off a ledge into a wide oval pond','Three short falls with small basins between them, into a long pond','A stream that slides down a slope over and around boulders','Two falls of different widths, a pond with two rounded ends, an islet']
f=[p for p in glob.glob('/usr/share/fonts/**/*.ttf',recursive=True) if 'Bold' in p and 'Sans' in p and 'Mono' not in p and 'Italic' not in p and 'Oblique' not in p]
big,small=ImageFont.truetype(f[0],46),ImageFont.truetype(f[0],27); w,h,g,t=1440,810,20,124
for view,name in (('scene','four-ponds'),('close','four-ponds-close-up')):
  o=Image.new('RGB',(2*w+3*g,2*(h+t)+g),(246,238,220)); d=ImageDraw.Draw(o)
  for i,n in enumerate(N):
    m=Image.open(f'/tmp/o/{i+1}-{view}.png').convert('RGB'); m.save(f"{out}/{i+1}-{n.lower().replace(' ','-')}{'-close-up' if view=='close' else ''}.png")
    x,y=g+i%2*(w+g),i//2*(h+t); d.text((x+4,y+14),f'{i+1}. {n}',font=big,fill=(29,24,48)); d.text((x+4,y+74),W[i],font=small,fill=(90,84,122)); o.paste(m.resize((w,h),Image.LANCZOS),(x,y+t))
  o.save(f'{out}/{name}.png')
