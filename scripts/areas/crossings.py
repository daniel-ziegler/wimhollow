"""Puts the brook's bridges and stepping stones, painted by "bake.cjs /tmp/painted crossings", below what is on its sheet already.
python3 scripts/areas/crossings.py <folder with the painted sheet>. Run it once after pack.py, which makes the sheet without them.
With "arches" after the folder it adds the four high bridges in the same way, painted by "bake.cjs /tmp/painted arches"."""
import json, sys
from pathlib import Path
from PIL import Image

AREAS, GAP = Path(__file__).resolve().parents[2] / 'src/client/view/areas', 4
NAMES = {'bridges': 'brook-bridge1', 'bridges2': 'brook-bridge2', 'step1': 'step1', 'step2': 'step2', 'step3': 'step3', 'step4': 'step4'}
WHAT = 'arches' if 'arches' in sys.argv[2:] else 'crossings'
if WHAT == 'arches': NAMES = {f'arch{n}': f'brook-bridge{n + 2}' for n in range(1, 5)}
painted, sheets = Path(sys.argv[1]), json.loads((AREAS / 'sheets.json').read_text())
brook, info = sheets['brook'], json.loads((painted / f'{WHAT}.json').read_text())
if next(iter(NAMES.values())) in brook['cards']: sys.exit('They are on the sheet already.')
wide, high = brook['size']
new, near = Image.open(painted / f'{WHAT}-sheet.png').convert('RGBA'), Image.open(painted / f'{WHAT}-near.png').convert('L')
right = max(s['at'][0] + s['at'][2] for s in info['sprites'].values())
size = (max(wide, -(-right // 4) * 4), high + GAP + -(-new.height // 4) * 4)
color, nears = Image.new('RGBA', size), Image.new('L', (size[0] // 2, size[1] // 2))
color.paste(Image.open(AREAS / 'brook.webp').convert('RGBA'), (0, 0)); nears.paste(Image.open(AREAS / 'brook-near.webp').convert('L'), (0, 0))
color.paste(new.crop((0, 0, right, new.height)), (0, high + GAP)); nears.paste(near.crop((0, 0, right // 2, near.height)), (0, (high + GAP) // 2))
for key, s in info['sprites'].items():
    x, y, w, h = s['at']; brook['cards'][NAMES[key]] = [[x, y + high + GAP, w, h, *s['frame'], *s['near']]]
brook['size'] = list(size)
color.save(AREAS / 'brook.webp', quality=88, method=5); nears.save(AREAS / 'brook-near.webp', lossless=True, method=5)
(AREAS / 'sheets.json').write_text(json.dumps(sheets, separators=(',', ':')).replace('},"', '},\n"') + '\n')
print(size)
