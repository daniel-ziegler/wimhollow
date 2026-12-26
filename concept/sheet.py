# python3 sheet.py SHOTS OUT : one sheet of all four, and each picture under its name
import sys,os
from PIL import Image,ImageDraw,ImageFont
src,out=sys.argv[1:]; here=os.path.dirname(os.path.abspath(__file__)); os.makedirs(out,exist_ok=True)
fs=lambda f,n:ImageFont.truetype(f'{here}/{f}.ttf',n)
N=[('Moonkite','Closest to the Kitelet: long ears,\ntwo ribbon tails that melt away.'),('Wisp','A little flame with a warm heart,\nstreaming back in curls.'),('Veilwing','Four soft moth wings, the back two\nwith long misty trains.'),('Starfold','A kite folded from a sheet of light,\nwith a tail of paper pieces.')]
w,g,H=860,44,270; o=Image.new('RGB',(4*w+5*g,H+3*(w+g)),(251,242,220)); d=ImageDraw.Draw(o); m=Image.new('L',(w*2,w*2)); ImageDraw.Draw(m).rounded_rectangle((0,0,w*2-1,w*2-1),80,255); m=m.resize((w,w))
for i,(n,t) in enumerate(N):
    x=g+i*(w+g); d.text((x+10,30),f'{i+1}  {n}',font=fs('fredoka',84),fill=(42,95,82)); d.multiline_text((x+12,138),t,font=fs('nunito',44),fill=(48,40,84),spacing=6)
    for k,s in enumerate(('close','day','night')):
        c=Image.open(f'{src}/{s}-{i}.png').convert('RGB'); c.save(f'{out}/{i+1}-{n.lower()}-{dict(close="up-close",day="day",night="night")[s]}.png'); o.paste(c.resize((w,w),Image.LANCZOS),(x,H+k*(w+g)),m)
o.save(f'{out}/wim-four-concepts.png'); Image.open(f'{src}/together.png').convert('RGB').save(f'{out}/wim-all-four-with-a-kitelet.png')
