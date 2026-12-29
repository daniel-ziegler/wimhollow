# python3 concept/drifts.py : lays the drifts of flowers in the meadows of the Hot Springs (src/client/view/mountain/drifts.json). They use the small pictures that the springs have already,
# so nothing is painted anew. It reads the painted land: flowers stand only where that is grass, and never on paths, stone, snow or water. Run it again after the springs were painted anew.
import json, math, os, numpy as np
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); view = f'{here}/../src/client/view/mountain'; S, C = math.sin(math.radians(40)), math.cos(math.radians(40))
area = json.load(open(f'{view}/climb.json'))['springs']; at, kinds = area['at'], area['flowers']['kinds']
L, B, E, W, H = -270, -312, .2, 2900, 1680  # CLIMB_WHOLE in picture.js
g = np.asarray(Image.open(f'{view}/pictures/climb-ground.webp').convert('RGB')).astype(np.float32); high = (g[:H, :, 0] * 256 + g[:H, :, 1]) / 1000 - 12; snow = g[H:, :, 1] > 128
wide, tall = (at['right'] - at['left']) / at['cols'], (at['top'] - at['bottom']) / at['rows']; tiles = {}
def tile(n):
    if n not in tiles: f = f'{view}/pictures/climb-springs/color-{n}.webp'; tiles[n] = np.asarray(Image.open(f).convert('RGB')).astype(int) if os.path.exists(f) else None
    return tiles[n]
def color(u, v, y):
    x, s = (u - at['u'] - at['left']) / wide, (at['top'] - at['v'] * S + at['y'] * C - (-v * S + y * C)) / tall; i, j = math.floor(x), math.floor(s)
    if not (0 <= i < at['cols'] and 0 <= j < at['rows']): return None
    t = tile(j * at['cols'] + i)
    return None if t is None else t[min(t.shape[0] - 1, int((s - j) * t.shape[0])), int(at['pad'] + (x - i) * (t.shape[1] - 2 * at['pad']))]
def height(u, v): return high[min(H - 1, max(0, round((v - B) / E - .5))), min(W - 1, max(0, round((u - L) / E - .5)))]
def grass(u, v):
    y = height(u, v)
    if y < -1 or any(abs(height(u + a, v + b) - y) > .15 for a, b in ((.5, 0), (-.5, 0), (0, .5), (0, -.5))): return False
    for a, b in ((0, 0), (.45, 0), (-.45, 0), (0, .5), (0, -.5)):
        c = color(u + a, v + b, y)
        if c is None or c[1] < c[0] + 24 or c[1] < c[2] + 10: return False
    return not snow[round((v - B) / E - .5), round((u - L) / E - .5)]
rng = np.random.default_rng(31); field = rng.random((96, 96))
def noise(x, y):
    i, j = math.floor(x), math.floor(y); a, b = x - i, y - j; a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b); f = lambda p, q: field[p % 96, q % 96]
    return (f(i, j) * (1 - a) + f(i + 1, j) * a) * (1 - b) + (f(i, j + 1) * (1 - a) + f(i + 1, j + 1) * a) * b
def main_path(u, v): return u < 201 and v > -50  # the way over the bridge to the puzzle at the springs, which is made by hand
poppies = [i for i, k in enumerate(kinds) if not k[6] and k[2] >= 30]; stars = [i for i, k in enumerate(kinds) if not k[6] and k[2] < 30]
pools = area['water']['pools']; near_pool = lambda u, v: min(math.hypot((u - p[0]) / (p[2] + 9), (v - p[1]) / (p[3] + 9)) for p in pools)
old = [(p[0], p[1]) for p in area['flowers']['plants']]; taken = {}
def free(u, v, apart):
    i, j = math.floor(u), math.floor(v)
    return all((u - a) ** 2 + ((v - b) * 1.2) ** 2 > apart * apart for x in (-1, 0, 1) for y in (-1, 0, 1) for a, b in taken.get((i + x, j + y), ()))
def take(u, v): taken.setdefault((math.floor(u), math.floor(v)), []).append((u, v))
for o in old: take(*o)
out = []
for n in range(90000):
    u, v = at['u'] + rng.uniform(at['left'], at['right']), at['v'] + rng.uniform(-44, 44)
    if main_path(u, v): continue
    # Long drifts that lie across the screen, white ones and orange ones apart from each other, and thicker around the warm pools.
    warm = max(0, 1.25 - near_pool(u, v)) * .1; white, red = noise(u * .17, v * .36) + warm, noise(u * .15 + 40, v * .33 + 17) + warm * .6
    kind = 'white' if white > max(red, .745) else 'red' if red > .755 else None
    if not kind: continue
    edge = (white - .745) if kind == 'white' else (red - .755)
    if rng.random() > .1 + edge * 14 or not free(u, v, .34 if kind == 'white' else .46) or not grass(u, v): continue
    take(u, v); pick = stars if kind == 'white' else poppies; out.append([round(u, 2), round(v, 2), round(float(height(u, v)), 2), int(pick[rng.integers(len(pick))])])
out.sort(key=lambda p: p[1]); json.dump({'springs': out}, open(f'{view}/drifts.json', 'w'), separators=(',', ':')); print(len(out), 'flowers')
