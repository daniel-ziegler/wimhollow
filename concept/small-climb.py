# python3 concept/small-climb.py [names] : makes one small picture of the whole ground of each area of the larger mountain, out of its pictures in the game. It shows until those are there. pack-climb.py runs it at its end.
import sys, os, json, numpy as np
from PIL import Image
view = f'{os.path.dirname(os.path.abspath(__file__))}/../src/client/view/mountain'; EACH = 8 # points for each tile
for name, area in json.load(open(f'{view}/climb.json')).items():
    if sys.argv[1:] and name not in sys.argv[1:]: continue
    a = area['at']; w, h = (a['right'] - a['left']) / a['cols'], (a['top'] - a['bottom']) / a['rows']; W, H = round(w * EACH), round(h * EACH); folder = f'{view}/pictures/climb-{name}'
    color = Image.new('RGB', (W * a['cols'], H * a['rows']), (90, 154, 98)); depth = Image.new('RGB', color.size, (4090 >> 8, 4090 & 255, 0)) # nothing is painted there
    for n in range(a['cols'] * a['rows']):
        if not os.path.exists(f'{folder}/color-{n}.webp'): continue
        at = (n % a['cols'] * W, n // a['cols'] * H); big = Image.open(f'{folder}/color-{n}.webp').convert('RGB'); far = Image.open(f'{folder}/depth-{n}.webp').convert('RGB')
        color.paste(big.crop((a['pad'], 0, big.width - a['pad'], big.height)).resize((W, H), Image.BOX), at)
        # How near something is can't be mixed, because it is written in two parts.
        q = np.asarray(far.crop((a['pad'] // 2, 0, far.width - a['pad'] // 2, far.height)).resize((W, H), Image.NEAREST)).astype(np.int32); q = (q[..., 0] * 256 + q[..., 1]) // 16 * 16 # in rougher steps, so that the file stays small, and never nearer than it is
        depth.paste(Image.fromarray(np.dstack([q >> 8, q & 255, q * 0]).astype(np.uint8)), at)
    color.save(f'{folder}/small-color.webp', quality=80, method=6); depth.save(f'{folder}/small-depth.webp', lossless=True, quality=60, method=6)
    print(name, color.size, *(os.path.getsize(f'{folder}/small-{kind}.webp') for kind in ('color', 'depth')))
