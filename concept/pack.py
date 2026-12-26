# python3 pack.py FOLDER [GAME] : makes what bake.cjs drew ready for the page. With the game's folder it also puts the pictures and where people can walk there.
# depth-N has half the pixels: how near the ground is, exact to 4 hundredths of a tile. flowers and trees are the plants side by side, which the game draws one by one, and flowers.json and trees.json where
# they stand. The trees come in several pictures, from the back to the front, so that only those nearby are loaded.
import sys, glob, numpy as np
from PIL import Image, ImageFilter
from concurrent.futures import ThreadPoolExecutor
D = sys.argv[1]
def near(f):
    a = np.asarray(Image.open(f).convert('RGB'))[::2, ::2].astype(np.int32); return (a[..., 0] * 256 + a[..., 1] + 2) // 4 * 4
def save(name, q, b): Image.fromarray(np.dstack([q >> 8, q & 255, b]).astype(np.uint8)).save(f'{D}/{name}.webp', lossless=True, quality=60, method=4)
def one(n):
    q = near(f'{D}/depth-{n}.png'); save(f'depth-{n}', q, q * 0)
with ThreadPoolExecutor(4) as p: list(p.map(one, [f.split('-')[-1][:-4] for f in glob.glob(D + '/depth-*.png')]))

if len(sys.argv) > 2:
    import json, re, shutil, itertools
    game = sys.argv[2]; to = f'{game}/src/client/view/mountain/pictures'; js = open(f'{game}/concept/picture.js').read(); grid = {k: float(re.search(rf'GRID = .*?{k}: (-?[\d.]+)', js).group(1)) for k in ('left', 'back', 'each', 'wide', 'deep')}
    for f in glob.glob(f'{to}/*.webp'): __import__('os').remove(f)
    __import__('os').makedirs(to, exist_ok=True)
    for k in ('color', 'depth'):
        for f in glob.glob(f'{D}/{k}-*.webp'): shutil.copy(f, to)
    def cut(name): c = Image.open(f'{D}/{name}-color.png').convert('RGB'); c.putalpha(Image.open(f'{D}/{name}-cover.png').convert('L').filter(ImageFilter.MaxFilter(3))); return c
    cut('flowers').save(f'{to}/flowers.webp', quality=90, alpha_quality=95, method=5, exact=True); shutil.copy(f'{D}/flowers.json', f'{to}/../flowers.json')
    whole, trees, pages, PAGES, WIDE = cut('trees'), json.load(open(f'{D}/trees.json')), [], 5, 2048; many = -(-len(trees['plants']) // PAGES)
    for n in range(PAGES):
        x = y = row = 0; mine = sorted(trees['plants'][n * many:(n + 1) * many], key=lambda t: -t[6]); spots = []
        for t in mine:
            if x + t[5] > WIDE: x, y, row = 0, y + row, 0
            spots.append((x, y)); x += t[5]; row = max(row, t[6])
        page = Image.new('RGBA', (WIDE, y + row), (47, 102, 84, 0))
        for t, at in zip(mine, spots): page.paste(whole.crop((t[3], t[4], t[3] + t[5], t[4] + t[6])), at)
        page.save(f'{to}/trees-{n}.webp', quality=88, alpha_quality=92, method=5, exact=True)
        pages.append({'wide': WIDE, 'high': y + row, 'plants': sorted(([*t[:3], *at, *t[5:9]] for t, at in zip(mine, spots)), key=lambda t: t[1])})
    json.dump({'px': trees['px'], 'pages': pages}, open(f'{to}/../trees.json', 'w'))
    g = Image.open(f'{D}/ground.png').convert('RGB'); g.save(f'{to}/ground.webp', lossless=True, method=6)
    # Half as fine is enough for walking. Letters say how much room there is, in steps, and numbers how often in a row.
    r = np.asarray(g)[:int(grid['deep']), :, 2].astype(float) / 200; r = r.reshape(r.shape[0] // 2, 2, r.shape[1] // 2, 2).mean((1, 3)); step = .06; q = np.clip(np.floor(r / step + .3), 0, 15).astype(int).ravel()
    text = ''.join(chr(97 + k) + (str(n) if n > 1 else '') for k, n in ((k, len(list(v))) for k, v in itertools.groupby(q.tolist())))
    json.dump({'left': grid['left'], 'back': grid['back'], 'each': grid['each'] * 2, 'wide': int(grid['wide'] / 2), 'deep': int(grid['deep'] / 2), 'step': step, 'room': text}, open(f'{game}/src/rules/mountain-room.json', 'w'))
