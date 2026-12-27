"""Cuts what lets a painted tree lose its leaves one by one: the tree without them, and the map that says which point belongs to which leaf (scripts/areas/paint/bake.ts).
They lie where the tree lies on its area's sheet, so run it after pack.py.
python3 scripts/areas/leaves.py <folder with the painted sheets>"""
import json, sys
from pathlib import Path
from PIL import Image

OUT = Path(__file__).resolve().parents[2] / 'src/client/view/areas'
painted, sheets = Path(sys.argv[1]), json.loads((OUT / 'sheets.json').read_text())
for area in ['birches']:
    info = json.loads((painted / f'{area}.json').read_text())['sprites']
    color, bare, leaf = (Image.open(painted / f'{area}-{name}.png') for name in ['sheet', 'bare', 'leaf'])
    cards = {key: card for key, (card, *_) in sheets[area]['cards'].items() if 'ruin' not in key}
    wide, high = (max(c[i] + c[i + 2] for c in cards.values()) for i in (0, 1))
    size = (-(-wide // 4) * 4, -(-high // 4) * 4); without, leaves = Image.new('RGBA', size), Image.new('RGB', size)
    for key, (x, y, w, h, *_) in cards.items():
        px, py, pw, ph = info[key]['at']
        # Without its empty rims, as pack.py does it.
        l, t, r, b = color.convert('RGBA').crop((px, py, px + pw, py + ph)).getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
        left, top = px + l // 2 * 2, py + t // 2 * 2
        assert (px - left - (-r // 2) * 2, py - top - (-b // 2) * 2) == (w, h), f'{key} was painted differently from the sheet'
        cut = (left, top, left + w, top + h); without.paste(bare.convert('RGBA').crop(cut), (x, y)); leaves.paste(leaf.convert('RGB').crop(cut), (x, y))
    without.save(OUT / f'{area}-bare.webp', quality=88, method=5); leaves.save(OUT / f'{area}-leaves.webp', lossless=True, method=6)
    print(area, size, (OUT / f'{area}-bare.webp').stat().st_size, (OUT / f'{area}-leaves.webp').stat().st_size)
