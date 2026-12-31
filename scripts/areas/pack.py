"""Cuts the painted sheets of scripts/areas/bake.ts into what the game loads: one picture and one map of depths for each area, sheets.json, and the circles of the ruins.
python3 scripts/areas/pack.py <folder with the painted sheets> [area ...]   Without names it takes all of them.
With names the other areas and the circles of the ruins stay as they are."""
import json, sys
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parents[2] / 'src'
OUT, FEET = HERE / 'client/view/areas', HERE / 'rules/area-feet.json'
PAINTED = 72  # points of a tile in the painted sheets
SHARP = {'giants': 60, 'shelves': 60}  # the largest ones have fewer, so that phones can hold them
LEFT_OUT = {'trunk5', 'stump4', 'stump5'}
CUT = {('brook', 'ruin2'): (3.1, -2), ('shelves', 'ruin2'): (2.7, -2)}  # a piece of the other ruin got into these: right edge, lower edge
HIGH = 5.2  # tiles, where a giant trunk is cut in two, because its upper part is much narrower than its roots
WIDE, GAP = 2048, 4

def trimmed(color, near, frame):
    """Without its empty rims, on whole points of the smaller picture of depths."""
    box = color.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
    l, t, r, b = box[0] // 2 * 2, box[1] // 2 * 2, -(-box[2] // 2) * 2, -(-box[3] // 2) * 2
    k = (frame[2] - frame[0]) / color.width
    return color.crop((l, t, r, b)), near.crop((l // 2, t // 2, r // 2, b // 2)), [frame[0] + l * k, frame[3] - b * k, frame[0] + r * k, frame[3] - t * k]

painted, only, feet = Path(sys.argv[1]), sys.argv[2:], {}
sheets = json.loads((OUT / 'sheets.json').read_text()) if only else {}
for area in only or ['giants', 'birches', 'flowers', 'brook', 'caps', 'glow', 'shelves', 'puffs', 'blooms']:
    info = json.loads((painted / f'{area}.json').read_text())
    sheet, nears = Image.open(painted / f'{area}-sheet.png').convert('RGBA'), Image.open(painted / f'{area}-near.png').convert('L')
    cards = []
    for key, s in info['sprites'].items():
        if key in LEFT_OUT: continue
        x, y, w, h = s['at']; frame = s['frame']; name = f'{area}-{key}' if key.startswith('ruin') else f'bloom-{key}' if area == 'blooms' else key
        if 'feet' in s: feet[name] = s['feet']
        color, near = sheet.crop((x, y, x + w, y + h)), nears.crop((x // 2, y // 2, (x + w) // 2, (y + h) // 2))
        if (area, key) in CUT:
            right, low = CUT[area, key]; pr, pb = int((right - frame[0]) * PAINTED) // 2 * 2, int((frame[3] - low) * PAINTED) // 2 * 2
            color, near, frame = color.crop((0, 0, pr, pb)), near.crop((0, 0, pr // 2, pb // 2)), [frame[0], frame[3] - pb / PAINTED, frame[0] + pr / PAINTED, frame[3]]
        parts = [(color, near, frame)]
        if key.startswith('trunk'):
            at = int((frame[3] - HIGH) * PAINTED) // 2 * 2; up = frame[3] - at / PAINTED
            parts = [(color.crop((0, at, w, h)), near.crop((0, at // 2, w // 2, h // 2)), [frame[0], frame[1], frame[2], up]), (color.crop((0, 0, w, at)), near.crop((0, 0, w // 2, at // 2)), [frame[0], up, frame[2], frame[3]])]
        for color, near, frame in parts:
            color, near, frame = trimmed(color, near, frame); k = SHARP.get(area, PAINTED) / PAINTED
            if k != 1:
                size = (round(color.width * k / 2) * 2, round(color.height * k / 2) * 2)
                color, near = color.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA'), near.resize((size[0] // 2, size[1] // 2), Image.BILINEAR)
            cards.append((name, color, near, frame, s['near']))
    cards.sort(key=lambda c: -c[1].height)
    # In rows, and each card goes into the first row with room for it.
    rows, places, high = [], [], 0
    for c in cards:
        w, h = c[1].width + GAP, c[1].height + GAP
        row = next((r for r in rows if r[1] + w <= WIDE and r[2] >= h), None)
        if row is None: row = [high, 0, h]; rows.append(row); high += h
        places.append((row[1], row[0])); row[1] += w
    wide = max(x + c[1].width for (x, _), c in zip(places, cards)); wide, high = -(-wide // 4) * 4, -(-high // 4) * 4
    color, near, list_ = Image.new('RGBA', (wide, high)), Image.new('L', (wide // 2, high // 2)), {}
    for (x, y), (name, c, n, frame, deep) in zip(places, cards):
        color.paste(c, (x, y)); near.paste(n, (x // 2, y // 2))
        list_.setdefault(name, []).append([x, y, c.width, c.height, *[round(v, 3) for v in frame], *deep])
    color.save(OUT / f'{area}.webp', quality=88, method=5); near.save(OUT / f'{area}-near.webp', lossless=True, method=5)
    sheets[area] = {'size': [wide, high], 'cards': list_}
    print(area, wide, high, (OUT / f'{area}.webp').stat().st_size, (OUT / f'{area}-near.webp').stat().st_size)
(OUT / 'sheets.json').write_text(json.dumps(sheets, separators=(',', ':')).replace('},"', '},\n"') + '\n')
if not only: FEET.write_text(json.dumps(feet, separators=(',', ':')).replace(']],"', ']],\n"') + '\n')
