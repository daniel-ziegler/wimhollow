# python3 pack.py FOLDER : makes the depth pictures smaller. They stay exact to 4 hundredths of a tile.
import sys, glob, numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
def one(f):
    a = np.asarray(Image.open(f).convert('RGB')).astype(np.int32); q = (a[..., 0] * 256 + a[..., 1] + 2) // 4 * 4
    Image.fromarray(np.dstack([q >> 8, q & 255, q * 0]).astype(np.uint8)).save(f[:-3] + 'webp', lossless=True, quality=60, method=4)
with ThreadPoolExecutor(4) as p: list(p.map(one, glob.glob(sys.argv[1] + '/depth-*.png')))
