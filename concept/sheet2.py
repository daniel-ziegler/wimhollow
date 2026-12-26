# python3 sheet2.py SHOTS OUT : the second round's two sheets
import sys,os
from PIL import Image,ImageDraw,ImageFont
src,out=sys.argv[1:]; here=os.path.dirname(os.path.abspath(__file__)); os.makedirs(out,exist_ok=True)
fs=lambda f,n:ImageFont.truetype(f'{here}/{f}.ttf',n)
def sheet(names,texts,key,w,H,file):
    g=40; o=Image.new('RGB',(len(names)*(w+g)+g,H+2*(w+g)),(251,242,220)); d=ImageDraw.Draw(o); m=Image.new('L',(w*2,w*2)); ImageDraw.Draw(m).rounded_rectangle((0,0,w*2-1,w*2-1),w//6,255); m=m.resize((w,w))
    for i,n in enumerate(names):
        x=g+i*(w+g); d.text((x+8,26),f'{key}{i+1}  {n}' if key=='' else f'{"ABC"[i]}  {n}',font=fs('fredoka',76),fill=(42,95,82))
        if texts: d.multiline_text((x+10,128),texts[i],font=fs('nunito',46),fill=(48,40,84),spacing=6)
        for k,s in enumerate(('day','night')): o.paste(Image.open(f'{src}/{s}-{"t" if key else "c"}{i}.png').convert('RGB').resize((w,w),Image.LANCZOS),(x,H+k*(w+g)),m)
    o.save(f'{out}/{file}')
sheet(['Gold','Ember','Rose','Lilac','Sky','Mint'],None,'',700,140,'round-2-wisp-six-colors.png')
sheet(['Flamelets','Fire ribbon','Curling wisps'],['Little flames that lean together, become\none, pull apart and go out.','One stream of fire that tears into pieces,\njoins up again and fades.','Thin curls like candle smoke that wind\naround each other and thin out.'],'t',1150,280,'round-2-wisp-three-trails.png')
