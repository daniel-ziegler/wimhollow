# python3 concept/pack-areas.py FOLDER : puts the mountain's areas into the game. FOLDER has one folder for each area, as `node concept/bake.cjs FOLDER/larch '' larch` draws them.
# With names after it, such as "larch springs", only the pictures of these are made anew. The ground is always put together from all of them and from the first part of the mountain.
import sys, os, re, json, glob, itertools, shutil, numpy as np
from PIL import Image, ImageFilter
from concurrent.futures import ThreadPoolExecutor
D, only = sys.argv[1], sys.argv[2:]
here = os.path.dirname(os.path.abspath(__file__)); view = f'{here}/../src/client/view/mountain'; js = open(f'{here}/picture.js').read(); num = r'(-?[\d.]+)'
def pick(name, text): return float(re.search(rf'\b{name}: {num}', text).group(1))
usual = re.search(r'const area = .*?\{ u, v, (.*?), \.\.\.more', js).group(1)
AREAS = {}
for name, u, v, more in re.findall(rf'(\w+): area\({num}, {num}(?:, \{{(.*?)\}})?\)', js):
    AREAS[name] = {'u': float(u), 'v': float(v), **{k: pick(k, more) if re.search(rf'\b{k}:', more) else pick(k, usual) for k in ('left', 'right', 'top', 'bottom', 'cols', 'rows', 'px', 'pad')}}
WHOLE = {k: pick(k, re.search(r'WHOLE = \{(.*?)\}', js).group(1)) for k in ('left', 'back', 'each', 'wide', 'deep')}

# Pictures: colors as they are, how near each spot is at half the size, and where water is.
def near(f): a = np.asarray(Image.open(f).convert('RGB'))[::2, ::2].astype(np.int32); return (a[..., 0] * 256 + a[..., 1] + 2) // 4 * 4
def one(job):
    name, n = job; to = f'{view}/pictures/{name}'; q = near(f'{D}/{name}/depth-{n}.png')
    Image.fromarray(np.dstack([q >> 8, q & 255, q * 0]).astype(np.uint8)).save(f'{to}/depth-{n}.webp', lossless=True, quality=60, method=4)
    shutil.copy(f'{D}/{name}/color-{n}.webp', to)
    if os.path.exists(f'{D}/{name}/water-{n}.png'): Image.open(f'{D}/{name}/water-{n}.png').convert('RGB').save(f'{to}/water-{n}.webp', lossless=True, quality=60, method=4)
jobs = []
for name in AREAS:
    if only and name not in only: continue
    to = f'{view}/pictures/{name}'; os.makedirs(to, exist_ok=True)
    for f in glob.glob(f'{to}/*.webp'): os.remove(f)
    jobs += [(name, n) for n in range(int(AREAS[name]['cols'] * AREAS[name]['rows']))]
with ThreadPoolExecutor(4) as p: list(p.map(one, jobs))

# Plants: one picture of the small ones and one of the trees for each area, and where each stands on the whole mountain.
def cut(name, what): c = Image.open(f'{D}/{name}/{what}-color.png').convert('RGB'); c.putalpha(Image.open(f'{D}/{name}/{what}-cover.png').convert('L').filter(ImageFilter.MaxFilter(3))); return c
def plants(job):
    name, what = job; whole = cut(name, what); data = json.load(open(f'{D}/{name}/{what}.json')); WIDE = 2048 if what == 'trees' else 1024; x = y = row = 0; spots = []; mine = sorted(data['plants'], key=lambda t: -t[6])
    for t in mine:
        if x + t[5] > WIDE: x, y, row = 0, y + row, 0
        spots.append((x, y)); x += t[5]; row = max(row, t[6])
    page = Image.new('RGBA', (WIDE, y + row), (47, 102, 84, 0) if what == 'trees' else (90, 154, 98, 0))
    for t, at in zip(mine, spots): page.paste(whole.crop((t[3], t[4], t[3] + t[5], t[4] + t[6])), at)
    page.save(f'{view}/pictures/{name}/{what}.webp', quality=88, alpha_quality=92, method=5, exact=True); a = AREAS[name]
    return name, what, {'px': data['px'], 'wide': WIDE, 'high': y + row, 'plants': sorted(([round(t[0] + a['u'], 3), round(t[1] + a['v'], 3), t[2], *at, *t[5:]] for t, at in zip(mine, spots)), key=lambda t: t[1])}
lists = json.load(open(f'{view}/areas.json')) if only else {}
with ThreadPoolExecutor(4) as p:
    for name, what, data in p.map(plants, [(name, what) for name in dict.fromkeys(n for n, _ in jobs) for what in ('flowers', 'trees')]): lists.setdefault(name, {})[what] = data
for name in dict.fromkeys(n for n, _ in jobs):
    f = f'{D}/{name}/water.json'; water = json.load(open(f)) if os.path.exists(f) else None; a = AREAS[name]
    lists[name]['at'] = a
    if water: lists[name]['water'] = {k: [[round(q[0] + a['u'], 3), round(q[1] + a['v'], 3), *[round(n, 3) for n in q[2:]]] for q in water[k]] for k in ('pools', 'falls')}
json.dump(lists, open(f'{view}/areas.json', 'w'), separators=(',', ':'))

# The ground: how high, sun and snow of everything on one map, and how much room there is around each spot.
L, B, E, W, H = WHOLE['left'], WHOLE['back'], WHOLE['each'], int(WHOLE['wide']), int(WHOLE['deep'])
high = np.zeros((H, W), np.int32); sun = np.full((H, W), 255, np.uint8); snow = np.zeros((H, W), np.uint8); free = np.zeros((H, W), bool); stop = np.zeros((H, W), bool)
g = np.asarray(Image.open(f'{here}/first-ground.webp').convert('RGB')); h = g.shape[0] // 2; j = round((-36 - B) / E); s = np.s_[j:j + h, 0:600]
high[s] = g[:h, :, 0].astype(int) * 256 + g[:h, :, 1]; sun[s] = g[h:, :, 0]; snow[s] = g[h:, :, 1]; free[s] = g[:h, :, 2] > 0
# Past its sides are only clouds.
off = np.abs(L + (np.arange(W) + .5) * E) > 29; forest = B + (np.arange(H) + .5) * E > 41; high[np.ix_(~forest, off)] = 0; snow[np.ix_(~forest, off)] = 0
for name, a in AREAS.items():
    g = np.asarray(Image.open(f'{D}/{name}/ground.png').convert('RGB')); h, w = g.shape[0] // 2, g.shape[1]; i = round((a['u'] + a['left'] - L) / E); j = round((a['v'] - 23 - B) / E)
    j0, i0 = max(0, -j), 0; h1, w1 = min(h, H - j), min(w, W - i); y = g[j0:h1, i0:w1]; low = g[h + j0:h + h1, i0:w1]; s = np.s_[j + j0:j + h1, i:i + w1]; q = y[..., 0].astype(int) * 256 + y[..., 1]; code = y[..., 2] // 100
    over = (code > 0) & (q > high[s]); high[s] = np.where(over, q, high[s]); sun[s] = np.where(over, low[..., 0], sun[s]); snow[s] = np.where(over, low[..., 1], snow[s]); free[s] |= code == 1; stop[s] |= code == 2
free &= ~stop
reach = 12; far = np.where(free, np.float32(reach), 0)
pad = np.pad(free, reach)
for b in range(-reach, reach + 1):
    for a in range(-reach, reach + 1):
        d = (a * a + b * b) ** .5
        if 0 < d < reach: far = np.where(pad[reach + b:reach + b + H, reach + a:reach + a + W], far, np.minimum(far, d))
far *= E
Image.fromarray(np.vstack([np.dstack([high >> 8, high & 255, high * 0]), np.dstack([sun, snow, snow * 0])]).astype(np.uint8)).save(f'{view}/pictures/ground.webp', lossless=True, method=6)
r = far.reshape(H // 2, 2, W // 2, 2).mean((1, 3)); step = .06; q = np.clip(np.floor(r / step + .3), 0, 15).astype(int)
# Whatever nobody can get to there, such as the water inside a rim, is closed.
ok = q >= 5; seen = np.zeros_like(ok); todo = [(int((39 - B) / E / 2), int((-11.2 - L) / E / 2))]
while todo:
    y, x = todo.pop()
    if 0 <= y < ok.shape[0] and 0 <= x < ok.shape[1] and ok[y, x] and not seen[y, x]: seen[y, x] = True; todo += [(y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)]
beside = np.pad(seen, 6); beside = np.any([beside[6 + b:6 + b + ok.shape[0], 6 + a:6 + a + ok.shape[1]] for b in range(-4, 5) for a in range(-4, 5)], 0); first = np.zeros_like(ok); first[:int((41 - B) / E / 2) + 40, :int((29.8 - L) / E / 2)] = True; q[~first & ~beside] = 0
text = ''.join(chr(97 + k) + (str(n) if n > 1 else '') for k, n in ((k, len(list(v))) for k, v in itertools.groupby(q.ravel().tolist())))
room = f'{here}/../src/rules/mountain-room.json'; old = json.load(open(room))
json.dump({'left': L, 'back': B, 'each': E * 2, 'wide': W // 2, 'deep': H // 2, 'step': step, 'room': text}, open(room, 'w'))
print('ground', len(text))
