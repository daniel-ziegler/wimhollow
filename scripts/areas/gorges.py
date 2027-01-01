"""Puts the three bridges over the deep river around the start on a sheet of their own, `gorge`. They are painted one by one, because each takes most of a minute:
"bake.cjs /tmp/painted/1 gorges:gorge1" and so on. Then: python3 scripts/areas/gorges.py /tmp/painted"""
import json, sys
from pathlib import Path
from PIL import Image

AREAS, GAP, painted = Path(__file__).resolve().parents[2] / 'src/client/view/areas', 4, Path(sys.argv[1])
found = []
for n in (1, 2, 3):
    own = json.loads((painted / str(n) / 'gorges.json').read_text())['sprites'][f'gorge{n}']; x, y, w, h = own['at']
    color, near = (Image.open(painted / str(n) / f'gorges-{k}.png') for k in ('sheet', 'near'))
    found.append((n, own, color.convert('RGBA').crop((x, y, x + w, y + h)), near.convert('L').crop((x // 2, y // 2, (x + w) // 2, (y + h) // 2))))
# The two long ones below each other, and the one that runs up the picture beside them.
spots, left = {1: (0, 0), 2: (0, found[0][2].height + GAP)}, max(found[0][2].width, found[1][2].width) + GAP
spots[3] = (left, 0)
up = lambda v: -(-v // 4) * 4
size = (up(left + found[2][2].width), up(max(found[2][2].height, spots[2][1] + found[1][2].height)))
color, near, cards = Image.new('RGBA', size), Image.new('L', (size[0] // 2, size[1] // 2)), {}
for n, own, c, d in found:
    x, y = spots[n]; color.paste(c, (x, y)); near.paste(d, (x // 2, y // 2)); cards[f'gorge{n}'] = [[x, y, *c.size, *own['frame'], *own['near']]]
color.save(AREAS / 'gorge.webp', quality=88, method=5); near.save(AREAS / 'gorge-near.webp', lossless=True, method=5)
sheets = json.loads((AREAS / 'sheets.json').read_text()); sheets['gorge'] = {'size': list(size), 'cards': cards}
(AREAS / 'sheets.json').write_text(json.dumps(sheets, separators=(',', ':')).replace('},"', '},\n"') + '\n')
print(size)
