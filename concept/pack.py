# python3 pack.py FOLDER [GAME] : makes what bake.cjs drew ready for the page. With the game's folder it also puts the pictures and where people can walk there.
# flowers is the small plants side by side, which the game draws one by one, and flowers.json where they stand. plant-N is the trees alone. depth-N and move-N have half the pixels: how near the ground and the plants are, exact to 4 hundredths of a tile, and in blue how far the wind moves a plant.
import sys, glob, numpy as np
from PIL import Image, ImageFilter
from concurrent.futures import ThreadPoolExecutor
D = sys.argv[1]
def near(f):
    a = np.asarray(Image.open(f).convert('RGB'))[::2, ::2].astype(np.int32); return (a[..., 0] * 256 + a[..., 1] + 2) // 4 * 4
def save(name, q, b): Image.fromarray(np.dstack([q >> 8, q & 255, b]).astype(np.uint8)).save(f'{D}/{name}.webp', lossless=True, quality=60, method=4)
def one(n):
    q = near(f'{D}/depth-{n}.png'); save(f'depth-{n}', q, q * 0)
    b = Image.open(f'{D}/bent-{n}.png').convert('RGB'); cover, sway, _ = b.split()
    # one pixel more on every side, for the line around them
    p = Image.open(f'{D}/plants-{n}.png').convert('RGB'); p.putalpha(cover.filter(ImageFilter.MaxFilter(3))); p.save(f'{D}/plant-{n}.webp', quality=88, alpha_quality=90, method=4)
    m = np.asarray(cover)[::2, ::2] > 40; q = np.where(m, near(f'{D}/front-{n}.png'), 0); s = np.where(m, np.asarray(sway)[::2, ::2], 0).astype(np.int32)
    # spread both past the edges, as far as the wind can carry a leaf
    for _ in range(25):
        grown = lambda a: np.maximum.reduce([np.roll(np.roll(a, y, 0), x, 1) for x, y in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1))]); has = q > 0; q, s = np.where(has, q, grown(q)), np.where(has, s, grown(s))
    # evenly from one leaf to the next, or edges would tear where a plant bends more than the one beside it
    blur = lambda a: np.asarray(Image.fromarray(a.astype(np.uint8)).filter(ImageFilter.GaussianBlur(7))).astype(np.float32); s = np.where(q > 0, np.clip(blur(s) * 255 / np.maximum(blur((q > 0) * 255), 1) + .5, 0, 255), 0).astype(np.int32)
    save(f'move-{n}', q, s)
with ThreadPoolExecutor(4) as p: list(p.map(one, [f.split('-')[-1][:-4] for f in glob.glob(D + '/bent-*.png')]))

if len(sys.argv) > 2:
    import json, re, shutil, itertools
    game = sys.argv[2]; to = f'{game}/src/client/view/mountain/pictures'; js = open(f'{game}/concept/picture.js').read(); grid = {k: float(re.search(rf'GRID = .*?{k}: (-?[\d.]+)', js).group(1)) for k in ('left', 'back', 'each', 'wide', 'deep')}
    for f in glob.glob(f'{to}/*.webp'): __import__('os').remove(f)
    __import__('os').makedirs(to, exist_ok=True)
    for k in ('color', 'plant', 'depth', 'move'):
        for f in glob.glob(f'{D}/{k}-*.webp'): shutil.copy(f, to)
    c = Image.open(f'{D}/flowers-color.png').convert('RGB'); c.putalpha(Image.open(f'{D}/flowers-cover.png').convert('L').filter(ImageFilter.MaxFilter(3))); c.save(f'{to}/flowers.webp', quality=90, alpha_quality=95, method=5, exact=True); shutil.copy(f'{D}/flowers.json', f'{to}/../flowers.json')
    g = Image.open(f'{D}/ground.png').convert('RGB'); g.save(f'{to}/ground.webp', lossless=True, method=6)
    # Half as fine is enough for walking. Letters say how much room there is, in steps, and numbers how often in a row.
    r = np.asarray(g)[:int(grid['deep']), :, 2].astype(float) / 200; r = r.reshape(r.shape[0] // 2, 2, r.shape[1] // 2, 2).mean((1, 3)); step = .06; q = np.clip(np.floor(r / step + .3), 0, 15).astype(int).ravel()
    text = ''.join(chr(97 + k) + (str(n) if n > 1 else '') for k, n in ((k, len(list(v))) for k, v in itertools.groupby(q.tolist())))
    json.dump({'left': grid['left'], 'back': grid['back'], 'each': grid['each'] * 2, 'wide': int(grid['wide'] / 2), 'deep': int(grid['deep'] / 2), 'step': step, 'room': text}, open(f'{game}/src/rules/mountain-room.json', 'w'))
