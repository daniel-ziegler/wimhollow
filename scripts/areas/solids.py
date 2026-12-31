"""Works out where the things of the large areas stop people, from their painted pictures and how near those are: as wide as they are up to a person's height, so that nobody walks into a root, a cap or a stone.
python3 scripts/areas/solids.py writes src/rules/area-solids.json. That file is part of the land `wide-3`: once people play there, write to another file for a new land."""
import json
from pathlib import Path
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parents[2] / 'src'
SHEETS, OUT = HERE / 'client/view/areas', HERE / 'rules/area-solids.json'
SIN, COS = .6691306, .7431448  # the way across the screen on the ground
RISE, LOW = .7660444, .6427876  # how much of a height shows, and how much nearer it is
ground = lambda r, u: (r * COS - u * SIN, -r * SIN - u * COS)

# What is round, or a few round ones side by side: across and up the screen, and how wide.
ROUND = {'birch1': .36, 'birch2': .36, 'birch3': .36, 'birch4': .36, 'daisy1': .3, 'daisy2': .28, 'poppy1': .3, 'poppy2': .28, 'pink1': .28, 'pink2': .26, 'bells1': .3, 'bells2': .26, 'clock1': .28, 'clock2': .24,
         'cap1': 1, 'cap2': .74, 'flat1': .8, 'flat2': .52, 'bell1': .58, 'bell2': .44, 'hat1': .63, 'hat2': .44, 'mint1': .45, 'mint2': .4, 'blue1': .45, 'blue2': .4, 'violet': .38, 'cream': 2, 'pink': 1.55, 'coral': 1.12, 'teal': 1.04}
TRIO, PAIR = [(0, 0, .78), (.85, .4, .46), (-.6, .7, .34)], [(0, 0, .7), (-.75, .35, .37)]
THREE, TWO = [(0, 0, .44), (-.55, .3, .25), (.4, .5, .19)], [(0, 0, .52), (.62, .3, .28)]
FEW = {**{k: TRIO for k in ('little1', 'little3', 'shine1', 'shine3', 'amber')}, **{k: PAIR for k in ('little2', 'little4', 'shine2', 'rose')}, 'wee1': THREE, 'wee3': THREE, 'wee2': TWO, 'wee4': TWO}
CORE = {'trunk1': 2.6, 'trunk2': 2.7, 'trunk3': 2.5, 'trunk4': 2.6, 'stump1': 2.5, 'stump2': 2.7, 'stump3': 2.2, 'stump6': 2.4, 'stump7': 2.5}
LOG = [ground(-6.2 + 12.7 * i / 11, 1 - 2.1 * i / 11) + (.7,) for i in range(12)]
feet, sheets, out = json.loads((HERE / 'rules/area-feet.json').read_text()), json.loads((SHEETS / 'sheets.json').read_text()), {}

KEPT = {k: v for k, v in json.loads(OUT.read_text()).items() if k.startswith('bloom-')}  # set by hand, from where the stems and petals are
for area, sheet in sheets.items():
    if area == 'blooms': continue
    color = Image.open(SHEETS / f'{area}.webp').convert('RGBA'); solid = np.array(color)[..., 3] > 200
    nears = np.array(Image.open(SHEETS / f'{area}-near.webp').convert('L').resize(color.size, Image.NEAREST))
    for key, cards in sheet['cards'].items():
        if key in ROUND: out[key] = [(0, 0, ROUND[key])]; continue
        if key in FEW: out[key] = [ground(r, u) + (w,) for r, u, w in FEW[key]]; continue
        circles = [(0, 0, CORE[key])] if key in CORE else LOG[:] if key == 'log' else [tuple(c) for c in feet[key]]
        x, y, w, h, left, low, right, top, least, most = cards[-1]
        down, over = np.mgrid[1:h - 1, 1:w - 1]
        near = least + (most - least) * nears[y + 1:y + h - 1, x + 1:x + w - 1] / 255
        across, up = left + (over + .5) / w * (right - left), top - (down + .5) / h * (top - low)
        high = up / RISE + near * LOW
        at = solid[y + 1:y + h - 1, x + 1:x + w - 1] & (high > .35) & (high < 1.15)
        px, pz = across[at] * COS + near[at] * RISE * SIN, -across[at] * SIN + near[at] * RISE * COS
        free = np.min([np.hypot(px - a, pz - b) - r for a, b, r in circles], axis=0) > .12
        for _ in range(60):
            px, pz = px[free], pz[free]
            if len(px) < 60: break
            cells, count = np.unique(np.stack([np.round(px * 4), np.round(pz * 4)]), axis=1, return_counts=True)
            if count.max() < 25: break
            # A little further in than its surface, which is the side towards the viewer.
            a, b = cells[:, count.argmax()] / 4 - np.array([SIN, COS]) * .15
            circles.append((a, b, .45)); free = np.hypot(px - a, pz - b) > .52
        out[key] = circles
out.update(KEPT)
OUT.write_text(json.dumps({k: [[round(float(v), 2) for v in c] for c in cs] for k, cs in out.items()}, separators=(',', ':')).replace(']],"', ']],\n"') + '\n')
print({k: len(v) for k, v in out.items() if len(v) > 4})
