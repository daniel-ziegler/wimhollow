# python3 concept/pack-climb.py FOLDER [names] : puts the larger mountain of the divided land into the game. FOLDER has one folder for each area, as `AO=240 node concept/bake.cjs FOLDER/larch '' climb-larch` draws them.
# With names after it only the pictures of these are made anew. With --looks as well, for changes to colors or plants alone, the ground stays as it is and only the folders of these are needed. The ground is always put together from all of them. Areas that aren't there yet are left out.
import sys, os, re, json, glob, itertools, math, shutil, numpy as np
from PIL import Image, ImageFilter
from concurrent.futures import ThreadPoolExecutor
from scipy.ndimage import distance_transform_edt, label
D, only, LOOKS = sys.argv[1], [a for a in sys.argv[2:] if a != '--looks'], '--looks' in sys.argv
here = os.path.dirname(os.path.abspath(__file__)); view = f'{here}/../src/client/view/mountain'; to = f'{view}/pictures'; js = open(f'{here}/picture.js').read(); num = r'(-?[\d.]+)'
AREAS = {}
for name, u, v, hw, hd, y, high in re.findall(rf'(\w+): large\({num}, {num}, {num}, {num}, {num}(?:, \{{ high: {num} \}})?\)', js):
    u, v, hw, hd, y, high = (float(n or 0) for n in (u, v, hw, hd, y, high)); w, d = hw + 11, hd + 11; cols = math.ceil(w * 2 / 16); rows = math.ceil((d * 2 * .643 + 8 + high * .766) / 11); top = d * .643 + high * .766 + 1
    AREAS[name] = {'u': u, 'v': v, 'y': y, 'left': -cols * 8, 'right': cols * 8, 'top': round(top, 4), 'bottom': round(top - rows * 11, 4), 'px': 64, 'cols': cols, 'rows': rows, 'pad': 40, 'back': -hd - 14}
AREAS = {n: a for n, a in AREAS.items() if os.path.exists(f'{D}/{n}/ground.png')}
W0 = {k: float(re.search(rf'\b{k}: {num}', re.search(r'CLIMB_WHOLE = \{(.*?)\}', js).group(1)).group(1)) for k in ('left', 'back', 'each', 'wide', 'deep')}

# Pictures: colors as they are, how near each spot is at half the size, and where water is. Those with nothing in them are left out.
def one(job):
    name, n = job; f = f'{D}/{name}/depth-{n}.png'; a = np.asarray(Image.open(f).convert('RGB'))[::2, ::2].astype(np.int32); q = (a[..., 0] * 256 + a[..., 1] + 2) // 4 * 4; near = (q - 2000) / 100
    if not ((near > -9.8 - AREAS[name]['y']) & (near < 20)).any(): return name, n, False
    Image.fromarray(np.dstack([q >> 8, q & 255, q * 0]).astype(np.uint8)).save(f'{to}/climb-{name}/depth-{n}.webp', lossless=True, quality=60, method=4)
    shutil.copy(f'{D}/{name}/color-{n}.webp', f'{to}/climb-{name}')
    if os.path.exists(f'{D}/{name}/water-{n}.png'): Image.open(f'{D}/{name}/water-{n}.png').convert('RGB').save(f'{to}/climb-{name}/water-{n}.webp', lossless=True, quality=60, method=4)
    return name, n, True
jobs = []
for name, a in AREAS.items():
    if only and name not in only: continue
    os.makedirs(f'{to}/climb-{name}', exist_ok=True)
    for f in glob.glob(f'{to}/climb-{name}/*.webp'): os.remove(f)
    jobs += [(name, n) for n in range(a['cols'] * a['rows'])]
with ThreadPoolExecutor(4) as p: made = list(p.map(one, jobs))
print('pictures', sum(m[2] for m in made), 'of', len(made))

# Plants: one picture for each kind, and where each plant stands: its place, how high, and which kind.
def cut(name, what): c = Image.open(f'{D}/{name}/{what}-color.png').convert('RGB'); c.putalpha(Image.open(f'{D}/{name}/{what}-cover.png').convert('L').filter(ImageFilter.MaxFilter(3))); return c
def plants(job):
    name, what = job; data = json.load(open(f'{D}/{name}/{what}.json')); trees = what == 'trees'; WIDE = 2048 if trees else 1024; a = AREAS[name]; kinds = {}
    if not data['plants']: return name, what, None
    whole = cut(name, what)
    for t in data['plants']: kinds.setdefault(tuple(t[3:]), None)
    x = y = row = 0
    for k in sorted(kinds, key=lambda k: -k[3]):
        if x + k[2] > WIDE: x, y, row = 0, y + row, 0
        kinds[k] = (x, y); x += k[2]; row = max(row, k[3])
    page = Image.new('RGBA', (WIDE, y + row), (47, 102, 84, 0) if trees else (90, 154, 98, 0))
    for k, at in kinds.items(): page.paste(whole.crop((k[0], k[1], k[0] + k[2], k[1] + k[3])), at)
    page.save(f'{to}/climb-{name}/{what}.webp', quality=88, alpha_quality=92, method=5, exact=True); index = {k: i for i, k in enumerate(kinds)}
    return name, what, {'px': data['px'], 'wide': WIDE, 'high': y + row, 'kinds': [[*at, *k[2:]] for k, at in kinds.items()], 'plants': [[round(t[0] + a['u'], 2), round(t[1] + a['v'], 2), round(t[2] + a['y'], 2), index[tuple(t[3:])]] for t in sorted(data['plants'], key=lambda t: t[1])]}
lists = json.load(open(f'{view}/climb.json')) if only else {}
names = list(dict.fromkeys(n for n, _ in jobs))
for name in names: lists[name] = {}
with ThreadPoolExecutor(4) as p:
    for name, what, data in p.map(plants, [(name, what) for name in names for what in ('flowers', 'trees')]):
        if data: lists[name][what] = data
for name in names:
    f = f'{D}/{name}/water.json'; water = json.load(open(f)) if os.path.exists(f) else None; a = AREAS[name]; lists[name]['at'] = {k: a[k] for k in ('u', 'v', 'y', 'left', 'right', 'top', 'bottom', 'px', 'cols', 'rows', 'pad')}
    if water: lists[name]['water'] = {'pools': [[round(q[0] + a['u'], 3), round(q[1] + a['v'], 3), q[2], q[3], round(q[4] + a['y'], 3)] for q in water['pools']], 'falls': [[round(q[0] + a['u'], 3), round(q[1] + a['v'], 3), round(q[2] + a['y'], 3), *[round(n, 3) for n in q[3:]]] for q in water['falls']]}
# Where two areas overlap, the ground of the higher one lies over what the lower one grew there, and only the tops of its plants would stick out.
def sunk(ground):
    drawn = np.asarray(Image.open(ground).convert('RGB')).astype(np.int32); deep = drawn.shape[0] // 2; high = (drawn[:deep, :, 0] * 256 + drawn[:deep, :, 1]) / 1000 - 12; gone = 0
    for name in lists:
        for what in ('flowers', 'trees'):
            if what not in lists[name]: continue
            def stays(t): i, j = int((t[0] - W0['left']) / W0['each']), int((t[1] - W0['back']) / W0['each']); return not (0 <= i < high.shape[1] and 0 <= j < deep and high[j, i] > t[2] + .5)
            kept = [t for t in lists[name][what]['plants'] if stays(t)]; gone += len(lists[name][what]['plants']) - len(kept); lists[name][what]['plants'] = kept
    print('sunk plants left out', gone)
if LOOKS: sunk(f'{to}/climb-ground.webp')
json.dump(lists, open(f'{view}/climb.json', 'w'), separators=(',', ':'))
# Where the trees stand, for the rules: some things get through a tree and not through a cliff, and the room below knows no difference.
json.dump(sorted([list(s) for s in {(round(t[0], 1), round(t[1], 1)) for a in lists.values() if 'trees' in a for t in a['trees']['plants']}]), open(f'{view}/../../../rules/climb-trees.json', 'w'), separators=(',', ':'))
if LOOKS: import subprocess; subprocess.run([sys.executable, f'{here}/small-climb.py', *only], check=True); sys.exit()

# The ground: how high, sun and snow of everything on one map, and how much room there is around each spot. From the lowest area to the highest: what lies higher covers the rest, and its cliffs keep people off in front of them.
L, B, E, W, H = W0['left'], W0['back'], W0['each'], int(W0['wide']), int(W0['deep']); NONE = -12.
high = np.full((H, W), NONE, np.float32); sun = np.full((H, W), 255, np.uint8); snow = np.zeros((H, W), np.uint8); code = np.zeros((H, W), np.uint8)
before = None
for name, a in sorted(AREAS.items(), key=lambda q: q[1]['y']):
    g = np.asarray(Image.open(f'{D}/{name}/ground.png').convert('RGB')); h, w = g.shape[0] // 2, g.shape[1]; i = round((a['u'] + a['left'] - L) / E); j = round((a['v'] + a['back'] - B) / E)
    j0, i0 = max(0, -j), max(0, -i); h1, w1 = min(h, H - j), min(w, W - i); up = g[j0:h1, i0:w1]; low = g[h + j0:h + h1, i0:w1]; s = np.s_[j + j0:j + h1, i + i0:i + w1]
    c = up[..., 2] // 100; q = (up[..., 0].astype(np.float32) * 256 + up[..., 1]) / 1000 - 12 + a['y']; mine = np.zeros((H, W), bool); mine[s] = c > 0
    if a['y'] == 0:
        over = (c > 0) & (q > high[s]); high[s] = np.where(over, q, high[s]); sun[s] = np.where(over, low[..., 0], sun[s]); snow[s] = np.where(over, low[..., 1], snow[s]); code[s] = np.maximum(code[s], c)
        continue
    on = c > 0; high[s] = np.where(on, q, high[s]); sun[s] = np.where(on, low[..., 0], sun[s]); snow[s] = np.where(on, low[..., 1], snow[s]); code[s] = np.where(on, c, code[s])
    far, (nj, ni) = distance_transform_edt(~mine, return_indices=True); face = ~mine & (far * E < 1.3) & (code == 1) & (np.abs(high[nj, ni] - high) > .42); code[face] = 2
free = code == 1
far = np.minimum(distance_transform_edt(np.pad(free, 1))[1:-1, 1:-1] * E, .95) * free
Image.fromarray(np.vstack([(lambda k: np.dstack([k >> 8, k & 255, k * 0]))(np.where(code > 0, np.round((high + 12) * 1000), 0).astype(np.int32)), np.dstack([sun, snow, snow * 0])]).astype(np.uint8)).save(f'{to}/climb-ground.webp', lossless=True, method=4)
r = far.reshape(H // 2, 2, W // 2, 2).mean((1, 3)); step = .06; q = np.clip(np.floor(r / step + .3), 0, 15).astype(int); ok = q >= 5
# Whatever nobody can get to there, such as an island far off or the water inside a rim, is closed.
parts, _ = label(ok); at = lambda u, v: (int((v - B) / E / 2), int((u - L) / E / 2)); home = parts[at(-17, 12)]; print('begins on', home); seen = parts == home
near = distance_transform_edt(~seen) < 4; q[~near] = 0
for name, a in AREAS.items(): j, i = at(a['u'] + a['left'], a['v'] + a['back']); s = np.s_[max(0, j):j + round((a['back'] * -2) / E / 2), max(0, i):i + round((a['right'] - a['left']) / E / 2)]; print(name, 'can be walked to:', round(float(seen[s].sum() / max(1, ok[s].sum())), 2), int(seen[s].sum()))
text = ''.join(chr(97 + k) + (str(n) if n > 1 else '') for k, n in ((k, len(list(v))) for k, v in itertools.groupby(q.ravel().tolist())))
json.dump({'left': L, 'back': B, 'each': E * 2, 'wide': W // 2, 'deep': H // 2, 'step': step, 'room': text}, open(f'{here}/../src/rules/climb-room.json', 'w'))
Image.fromarray(np.where(seen, 255, np.where(ok, 120, 0)).astype(np.uint8)).save(f'{D}/room.png')
print('ground', len(text))

# Where something can stand: level ground that people get to, with nothing in front of it. In each area so many that lie apart, the first ones all over it, and the widest open places. Last in each is 1 in the snow.
far = distance_transform_edt(np.pad(free, 1))[1:-1, 1:-1][::2, ::2] * E; hs = high[::2, ::2]; white = snow[::2, ::2] > 128; F = E * 2
from scipy.ndimage import maximum_filter, minimum_filter
hidden = np.zeros(hs.shape, bool)
for n in range(1, 30): hidden[:-n] |= hs[n:] - hs[:-n] > n * F * .84
for name in AREAS:
    trees = lists[name].get('trees')
    for u, v, y, k in (trees or {'plants': []})['plants']:
        wide, tall = trees['kinds'][k][2] / trees['px'] / 2, trees['kinds'][k][3] / trees['px'] / .643
        j0, j1, i0, i1 = (round(n) for n in ((v - tall * .85 - B) / F, (v + .3 - B) / F, (u - wide * .8 - L) / F, (u + wide * .8 - L) / F)); hidden[max(0, j0):j1 + 1, max(0, i0):i1 + 1] = True
good = seen & (far > 1.4) & ~hidden & (maximum_filter(hs, 7) - minimum_filter(hs, 7) < .2); spots = {}; pick = np.random.default_rng(7)
for name, a in AREAS.items():
    if name == 'crossing': continue
    mine = np.zeros(good.shape, bool); hw, hd = a['right'] - 11, -a['back'] - 14; j, i = (round(n) for n in ((a['v'] - hd - 6 - B) / F, (a['u'] - hw - 6 - L) / F)); mine[max(0, j):j + round((hd * 2 + 12) / F), max(0, i):i + round((hw * 2 + 12) / F)] = True
    # Where two areas overlap, a place belongs to the one whose ground lies this high.
    mine &= (hs > a['y'] - 1.5)
    if name == 'larch': mine &= hs < 7.5
    J, I = np.nonzero(good & mine); at = [(round(float(L + (i + .5) * F), 1), round(float(B + (j + .5) * F), 1), int(white[j, i])) for j, i in zip(J, I)]; out = []
    for apart in (22, 15, 10, 7):
        for n in pick.permutation(len(at)):
            if len(out) >= 90: break
            if all((at[n][0] - o[0]) ** 2 + (at[n][1] - o[1]) ** 2 > apart * apart for o in out): out.append(at[n])
    open_ = []; J, I = np.nonzero(seen & mine & (far > 4.5) & (maximum_filter(hs, 21) - minimum_filter(hs, 21) < .35))
    for n in np.argsort(-far[J, I], kind='stable'):
        u, v = round(float(L + (I[n] + .5) * F), 1), round(float(B + (J[n] + .5) * F), 1)
        if all((u - o[0]) ** 2 + (v - o[1]) ** 2 > 300 for o in open_): open_.append((u, v, round(float(far[J[n], I[n]]), 1)))
        if len(open_) >= 8: break
    spots[name] = {'spots': out, 'open': open_}; print(name, len(out), 'spots, snow', sum(o[2] for o in out), 'open', open_)
json.dump(spots, open(f'{here}/../src/rules/climb-spots.json', 'w'), separators=(',', ':'))
# The small picture of each area, which shows until the others have arrived.
import subprocess; subprocess.run([sys.executable, f'{here}/small-climb.py'], check=True)
