# python3 pack.py FOLDER : makes what bake.cjs drew ready for the page.
# plant-N is the trees and flowers alone. depth-N and move-N have half the pixels: how near the ground and the plants are, exact to 4 hundredths of a tile, and in blue how far the wind moves a plant.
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
