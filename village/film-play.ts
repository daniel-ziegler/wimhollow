// @ts-nocheck
// The way through the cliffs, as a short film: closed at first, then Wim remembers, the grass parts and the ruins lie behind it. film.cjs takes its pictures one by one.
globalThis.__ruin = globalThis.__cliff = true;
await import('./play');
const { WimBody } = await import('../src/client/view/wim-body'), { OPEN, TREMBLE, middle } = await import('./cliff'), THREE = await import('three');
const v = globalThis.village, { me, at, un, floor, view, scene, turnTo, area } = v; v.stop = true;
const wim = new WimBody(); scene.add(wim.group); view.lamps = [...area.lamps, wim.lamp];
const ss = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Moves along places [second, r, u] smoothly and evenly. */
const along = (list, t) => { let i = 1; while (i < list.length - 1 && list[i][0] < t) i++; const a = list[i - 1], b = list[i], k = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))), p = list[i - 2] ?? a, n = list[i + 1] ?? b, h = b[0] - a[0], m = j => [(b[j] - p[j]) / Math.max(.01, b[0] - p[0]) * h, (n[j] - a[j]) / Math.max(.01, n[0] - a[0]) * h], f = j => { const [m0, m1] = m(j), k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * a[j] + (k3 - 2 * k2 + k) * (a[0] === p[0] ? h * 0 + (b[j] - a[j]) : m0) + (3 * k2 - 2 * k3) * b[j] + (k3 - k2) * (b === n ? b[j] - a[j] : m1); }; return a.slice(1).map((_, j) => f(j + 1)); };
const FILM = globalThis.__film = { cut: 6, end: 22,
  me: [[[0, -7.4, 49.0], [1.9, -.6, 48.6], [2.3, -.1, 48.2], [2.6, 0, 48.05], [4.1, 0, 48.05], [4.5, .5, 48.5], [6.2, 7.6, 49.2]], [[6, -6.6, 49.4], [7.7, -.9, 49], [8.0, -.4, 48.8], [13.2, -.4, 48.8], [13.6, -.1, 48.1], [14.7, middle(44), 44], [15.7, middle(40.6), 40.6], [16.6, .2, 37], [18.2, -.6, 30.8], [18.6, -.6, 30.2], [30, -.6, 30.2]]],
  wim: [[[0, -8.2, 49, 1.5], [2.2, -1.2, 48.4, 1.7], [4.3, -.9, 48.5, 1.7], [6.4, 6.6, 49, 1.6]], [[6, -4.6, 48.8, 1.6], [7.6, 1.1, 48.2, 1.7], [10.6, 1.1, 48.2, 1.8], [11.2, .2, 47.4, 1.35], [12.6, .1, 47.3, 1.3], [13.4, .3, 45.4, 1.4], [14.4, .5, 42, 1.5], [15.4, .9, 38.5, 1.6], [16.8, .8, 33.4, 1.7], [18.2, .7, 30, 1.8], [30, .7, 30, 1.8]]],
  says: [[8.2, 10.9, 'Oh! I remember now. There was a market.'], [11.3, 13.3, 'Through here. Obviously.'], [18.9, 23, 'It used to be louder.']] };
let T = 0, wasX = 0, wasZ = 0;
globalThis.__drive = (_, dt) => { const part = T < FILM.cut ? 0 : 1, [r, u] = along(FILM.me[part], T), [x, z] = at(r, u), s = me.shown, dx = x - s.x, dz = z - s.z, far = Math.hypot(dx, dz); me.walking = far > .008 && far < 1; s.x = x; s.z = z; if (me.walking) turnTo(me, Math.atan2(dx, dz), dt, 14); else if (T < FILM.cut || T < 13) { const [a, b] = at(0, 45); turnTo(me, Math.atan2(a - x, b - z), dt, 7); } else { const [a, b] = at(0, 12); turnTo(me, Math.atan2(a - x, b - z), dt, 6); }
  OPEN.value = ss(T, 11.7, 13.4); TREMBLE.value = ss(T, 2.7, 2.85) * (1 - ss(T, 3.2, 3.9)) + .8 * ss(T, 11.1, 11.5) * (1 - ss(T, 11.9, 12.6));
  const [wr, wu, wy] = along(FILM.wim[part], T), [wx, wz] = at(wr, wu); wim.show(new THREE.Vector3(wx, Math.max(0, floor(wx, wz)) + wy + .08 * Math.sin(T * 2.3), wz), T + 20, 1, 1); if (part && T < 6.04) wim.begin(); FILM.at = [wx, Math.max(0, floor(wx, wz)) + wy, wz]; if (area.curtain) area.curtain.uniforms.uNow.value = T; };
/** The picture's middle and height. It draws back once the ruins lie ahead. */
globalThis.__cam = looks => { const out = ss(T, 16.4, 20.6), [r, u] = un(looks.x, looks.z), first = T < FILM.cut, R = first ? r * .55 : r * .7, U = (first ? 48.4 : Math.min(u - .6, 48.3)) , [x, z] = at(R * (1 - out) + 1.5 * out, U * (1 - out) + 15.5 * out), y = .8; return { x: x, z: z, tall: 12.4 + 24 * out }; };
const bubble = document.createElement('div'); bubble.id = 'bubble'; document.body.append(bubble); const chip = document.createElement('div'); chip.id = 'chip'; document.body.append(chip); const dark = document.createElement('div'); dark.id = 'dark'; document.body.append(dark);
let clock = 50000; const DT = 1 / 24;
FILM.to = t => { T = t; clock += DT * 1000; v.step(clock, DT); const line = FILM.says.find(([a, b]) => t >= a && t < b); bubble.style.opacity = line ? Math.min(1, (t - line[0]) / .15, (line[1] - t) / .15) : 0; if (line) { bubble.textContent = line[2]; const p = new THREE.Vector3(...FILM.at); p.y += .5; p.project(view.camera); bubble.style.left = (p.x + 1) / 2 * innerWidth + 'px'; bubble.style.top = (1 - p.y) / 2 * innerHeight + 'px'; }
  chip.textContent = t < FILM.cut ? 'Before you meet the trader' : 'After you meet the trader'; chip.style.opacity = t > 10.5 ? 0 : 1; dark.style.opacity = Math.max(1 - Math.abs(t - FILM.cut) / .35, 1 - t / .4, 0); };
FILM.ready = true;
