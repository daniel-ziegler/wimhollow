"""python3 concept/round.py OUT 'name:Label:look[:design]' ...  Draws the fixed scene once for each version, and all of them side by side."""
import json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont
here = os.path.dirname(os.path.abspath(__file__)); out, *specs = sys.argv[1:]; os.makedirs(out, exist_ok=True)
scene = json.load(open(f'{here}/scene.json')); jobs, labels = [], []
for s in specs:
    name, label, look, *design = s.split(':'); labels.append(label)
    jobs.append({**scene, 'name': name, 'look': int(look), 'design': design[0] if design else None})
subprocess.run(['node', f'{here}/shot.cjs', out, '1280', '720', '2', json.dumps(jobs)], check=True)
cols = 2 if len(jobs) in (2, 4) else 3; w, h, g = 1280, 720, 20; rows = -(-len(jobs) // cols)
sheet = Image.new('RGB', (cols * w + (cols + 1) * g, rows * h + (rows + 1) * g), '#f6eeda'); d = ImageDraw.Draw(sheet); f = ImageFont.truetype(f'{here}/fredoka.ttf', 40)
for i, (j, label) in enumerate(zip(jobs, labels)):
    x, y = g + i % cols * (w + g), g + i // cols * (h + g)
    sheet.paste(Image.open(f"{out}/{j['name']}.png").convert('RGB').resize((w, h), Image.LANCZOS), (x, y))
    t = f'{i + 1}  {label}'; tw = d.textlength(t, font=f)
    d.rounded_rectangle((x + 20, y + 20, x + 60 + tw, y + 84), 32, fill='#f6eeda'); d.text((x + 40, y + 52), t, font=f, fill='#1d1830', anchor='lm')
sheet.save(f'{out}/side-by-side.png')
