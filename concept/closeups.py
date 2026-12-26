"""python3 concept/closeups.py OUT 'name:Label:look[:design]' ...  The same scene, light and pose, seen from much closer, side by side in OUT/up-close.png."""
import json, os, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFont
here = os.path.dirname(os.path.abspath(__file__)); out, *specs = sys.argv[1:]; os.makedirs(out, exist_ok=True)
scene = {**json.load(open(f'{here}/scene.json')), 'tall': 1.75, 'off': [0.05, -0.72]}; rows = [s.split(':') for s in specs]; g, w = 20, 900
sheet = Image.new('RGB', (2 * w + 3 * g, -(-len(rows) // 2) * (w + g) + g), '#f6eeda'); d = ImageDraw.Draw(sheet); f = ImageFont.truetype(f'{here}/fredoka.ttf', 38)
with tempfile.TemporaryDirectory() as t:
    subprocess.run(['node', f'{here}/shot.cjs', t, '600', '600', '1.5', json.dumps([{**scene, 'name': n, 'look': int(k), 'design': x[0] if x else None} for n, _, k, *x in rows])], check=True)
    for i, (n, label, *_) in enumerate(rows):
        x, y = g + i % 2 * (w + g), g + i // 2 * (w + g); sheet.paste(Image.open(f'{t}/{n}.png').convert('RGB'), (x, y)); label = f'{i + 1}  {label}'; tw = d.textlength(label, font=f)
        d.rounded_rectangle((x + 20, y + 20, x + 60 + tw, y + 80), 30, fill='#f6eeda'); d.text((x + 40, y + 50), label, font=f, fill='#1d1830', anchor='lm')
sheet.save(f'{out}/up-close.png')
