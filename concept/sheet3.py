# python3 sheet3.py SHOTS OUT : the third round's sheet
import sys,os
from PIL import Image,ImageDraw,ImageFont
src,out=sys.argv[1:]; here=os.path.dirname(os.path.abspath(__file__)); os.makedirs(out,exist_ok=True)
fs=lambda f,n:ImageFont.truetype(f'{here}/{f}.ttf',n)
def sheet(names,texts,key,w,H,file):
    g=40; o=Image.new('RGB',(len(names)*(w+g)+g,H+2*(w+g)),(251,242,220)); d=ImageDraw.Draw(o); m=Image.new('L',(w*2,w*2)); ImageDraw.Draw(m).rounded_rectangle((0,0,w*2-1,w*2-1),w//6,255); m=m.resize((w,w))
    for i,n in enumerate(names):
        x=g+i*(w+g); d.text((x+8,26),f'{key}{i+1}  {n}' if key=='' else f'{"ABC"[i]}  {n}',font=fs('fredoka',76),fill=(42,95,82))
        if texts: d.multiline_text((x+10,128),texts[i],font=fs('nunito',46),fill=(48,40,84),spacing=6)
        for k,s in enumerate(('day','night')): o.paste(Image.open(f'{src}/{s}-{key}{i}.png').convert('RGB').resize((w,w),Image.LANCZOS),(x,H+k*(w+g)),m)
    o.save(f'{out}/{file}')
sheet(['Loose licks','Spirit breath','Flitting shreds'],['The tips stretch and let small licks of\nflame go, which sway up and thin out.','Soft mist breathes out of the tips, curls\na little and melts into the air.','The tips fray into tiny shreds of light\nthat flit up, each its own way.'],'s',1150,280,'round-3-wisp-tail-tips.png')
