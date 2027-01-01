# Where people can wade in the low pools of the larger mountain's Hot Springs: "python3 concept/pools-room.py", after pack-climb.py. It writes src/rules/pools-room.json.
# climb-room.json closes every pool. Here the lowest three of each place are open, rim and water, and everything else stays as solid as it is there.
# shore: how far inside the shore of the nearest open pool a spot is, for one place, because all three are the same pools. rooms: the room around each spot, as in climb-room.json, for each place.
import itertools, json, os, re
import numpy as np
from scipy.ndimage import distance_transform_edt, map_coordinates
here = os.path.dirname(os.path.abspath(__file__)); rules = f'{here}/../src/rules'
# The same numbers as in biome-climb-springs.js, with the middle of that area from picture.js.
B = [(-8.6, -5.6, 4.3, 2.0, 2.35), (-11.8, -2.0, 2.9, 1.7, 1.45), (-5.2, -1.9, 3.3, 1.7, 1.6), (-9.4, 1.5, 2.9, 1.6, .75), (-3.2, 1.7, 2.3, 1.25, .8), (5.2, 2.2, 5.5, 3.1, .3), (-6.6, 4.9, 2.9, 1.4, .3), (-12.8, 4.6, 1.8, 1.0, .3)]
LOW = (5, 6, 7); AT = [(218., -38.8), (260., -46.8), (186., -50.8)]
E, LEFT, BACK, W, H = .2, -16.4, -3.2, 148, 60  # its squares, and the box around the open pools of one place
RIM = .62  # so far past the shore a rim is open
def k(n, a): return 1 + .1 * np.sin(a * 2 + n * 2.1) * (.3 if n == 5 else 1) + .055 * np.sin(a * 5 + n * 4) + .025 * np.sin(a * 9 + n)
def far(n, u, v):
    a, b, r, q, _ = B[n]; f = lambda x, y: np.hypot((x - a) / r, (y - b) / q) / k(n, np.arctan2((y - b) / q, (x - a) / r)); e = .02; c = f(u, v)
    d = (1 - c) / np.maximum(.12, np.hypot((f(u + e, v) - c) / e, (f(u, v + e) - c) / e)); return np.where(np.hypot((u - a) / r, (v - b) / q) < .05, min(r, q) * .9, d)
u, v = np.meshgrid(LEFT + (np.arange(W) + .5) * E, BACK + (np.arange(H) + .5) * E)
shore = np.max([far(n, u, v) for n in LOW], 0); walls = np.max([far(n, u, v) + .16 + (B[n][4] - .36) / 3 for n in range(len(B)) if n not in LOW], 0) > 0
pack = lambda q: ''.join(chr(97 + a) + (str(n) if n > 1 else '') for a, n in ((a, len(list(g))) for a, g in itertools.groupby(q.ravel().tolist())))
g = json.load(open(f'{rules}/climb-room.json')); levels = np.array([ord(a) - 97 for a, n in re.findall(r'([a-z])(\d*)', g['room']) for _ in range(int(n or 1))]).reshape(g['deep'], g['wide']); rooms = []
for a, b in AT:
    was = map_coordinates(levels.astype(float), [(v + b - g['back']) / g['each'] - .5, (u + a - g['left']) / g['each'] - .5], order=1) * g['step']
    opened = (shore > -RIM) & ~walls; solid = ((was < .06) & ~opened) | walls
    room = np.maximum(distance_transform_edt(~solid) * E - .1, np.where(walls, 0, was))
    # Nothing past the box is known here, and at its sides it is as in the other file.
    rooms.append(pack(np.clip(np.floor(np.where(solid, 0, np.minimum(room, .95)) / g['step'] + .3), 0, 15).astype(int)))
SHORE = .1  # a step of the shore, from 10 steps outside it
json.dump({'left': LEFT, 'back': BACK, 'each': E, 'wide': W, 'deep': H, 'step': g['step'], 'at': AT, 'shoreStep': SHORE, 'outside': 10, 'shore': pack(np.clip(np.round(shore / SHORE) + 10, 0, 25).astype(int)), 'rooms': rooms}, open(f'{rules}/pools-room.json', 'w'))
if __name__ == '__main__':
    for j in range(0, H, 2): print(''.join('~' if shore[j, i] > 0 else 'o' if opened[j, i] else '#' if solid[j, i] else ' ' for i in range(0, W)))
