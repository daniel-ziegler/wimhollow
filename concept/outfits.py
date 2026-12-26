"""python3 concept/outfits.py OUT [turn] [names]  Every outfit up close (up-close.png). With `scene` as turn: in the fixed scene of every round, one picture each."""
import json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont
NAMES = {'forest': 'Forest Warden', 'wizard': 'Star Wizard', 'mushroom': 'Mushroom Sage', 'ember': 'Ember Keeper', 'frost': 'Frost Walker', 'moth': 'Moonmoth', 'tide': 'Tide Caller', 'crow': 'Storm Crow', 'sun': 'Sun Priest', 'knight': 'Silver Knight', 'valkyrie': 'Winged Valkyrie', 'crescent': 'Crescent Guard', 'briar': 'Briar Knight', 'drifter': 'Desert Drifter', 'pirate': 'Sky Pirate', 'fox': 'Fox Shrine Keeper', 'tinker': 'Clockwork Tinkerer', 'shaman': 'Bone Shaman', 'duelist': 'Rose Duelist', 'oracle': 'Star Oracle', 'rain': 'Rain Wanderer', 'traveler': 'Bell-Sleeve Traveler'}
# The simpler, calmer version of each, from library.js, is lib_<name>.
plain = lambda n: n.removeprefix('lib_').removeprefix('p1_').removeprefix('p3_')
here = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1]; turn = sys.argv[2] if len(sys.argv) > 2 else '0.2'; names = sys.argv[3].split(',') if len(sys.argv) > 3 else [n for n in NAMES if n != 'traveler']; os.makedirs(out, exist_ok=True)
scene = json.load(open(f'{here}/scene.json')); wide = turn == 'scene'; w, h = (1280, 720) if wide else (640, 640)
if not wide: scene.update(tall=float(os.environ.get('TALL', 2.15)), off=[0.1, -0.78], turn=float(turn))
tag = 'in-the-scene' if wide else 'up-close' if turn == '0.2' else 'from-behind' if turn == '3.0' else f'turned-{turn}'
# Two browsers share the work.
jobs = [{**scene, 'name': f'{tag}-{n}', 'look': 0, 'design': n, 'rest': 0 if wide else 60} for n in names]
runs = [subprocess.Popen(['node', f'{here}/shot.cjs', out, str(w), str(h), '2', json.dumps(jobs[i::2])]) for i in range(2) if jobs[i::2]]
if any([r.wait() for r in runs]): sys.exit(1)
pw, ph, g = (960, 540, 20) if wide else (900, 900, 20); cols = 2 if len(names) in (2, 4) else min(3, len(names)); rows = -(-len(names) // cols)
sheet = Image.new('RGB', (cols * pw + (cols + 1) * g, rows * ph + (rows + 1) * g), '#f6eeda'); d = ImageDraw.Draw(sheet); f = ImageFont.truetype(f'{here}/fredoka.ttf', 38)
for i, n in enumerate(names):
    x, y = g + i % cols * (pw + g), g + i // cols * (ph + g); sheet.paste(Image.open(f'{out}/{tag}-{n}.png').convert('RGB').resize((pw, ph), Image.LANCZOS), (x, y))
    t = f'{list(NAMES).index(plain(n)) + 1}  {NAMES[plain(n)]}'; tw = d.textlength(t, font=f); d.rounded_rectangle((x + 18, y + 18, x + 58 + tw, y + 76), 29, fill='#f6eeda'); d.text((x + 38, y + 47), t, font=f, fill='#1d1830', anchor='lm')
sheet.save(f'{out}/{tag}.png')
