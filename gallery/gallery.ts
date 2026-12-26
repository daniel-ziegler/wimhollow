import '@fontsource/fredoka/600.css';
// @ts-nocheck
import * as THREE from 'three';
import { LANDS } from '../src/rules/lands';
import { Land } from '../src/rules/land';
import { placesIn } from '../src/rules/hollow';
import { middleOf } from '../src/rules/daytime';
import { keepTime } from '../src/client/view/sky';
import { View } from '../src/client/view/view';
import { FIGURES } from '../src/client/view/features/figures';
import { HogFigure } from '../src/client/view/features/hogs';
import { ToadFigure } from '../src/client/view/features/toad-figure';
import { Crow, PERCH } from '../src/client/view/features/crow-figure';
import { Fire } from '../src/client/view/fire';
import { Flapkins } from '../src/client/view/forest/flapkins';

const land = new Land(LANDS['forest-13']()), map = land.map, wild = map.wild;
import { spotAt as SPOT } from '../src/rules/hollow';
// The staging: one tree in front of the vine, and the two plants that grow further away brought into the picture. The same before and after.
const extra = [['hollowtree', -0.9, 0.9, 6, 1.25, 0.52], ['odd', 5.6, -2.9, 0, 1, 0.3]].map(([kind, r, u, look, size, radius], i) => ({ id: 199000 + i, kind, ...SPOT(wild.hollowAt, r, u), look, size, radius }));
const old = wild.scenery; const gone = s => { const h = wild.hollowAt; return s.kind === 'bush' && Math.hypot(s.x - extra[0].x, s.z - extra[0].z) < 3.4; };
wild.scenery = (cx, cz) => [...old(cx, cz).filter(s => !gone(s)), ...extra.filter(s => Math.floor(s.x / 8) === cx && Math.floor(s.z / 8) === cz)];
map.scenery = [...map.scenery.filter(s => !gone(s)), ...extra];
const view = new View(document.getElementById('view'), document.getElementById('labels'), land), scene = view.scene;
const CAM = THREE.MathUtils.degToRad(42), R = { x: Math.cos(CAM), z: -Math.sin(CAM) }, D = { x: Math.sin(CAM), z: Math.cos(CAM) };
const CH = 8, FLAME = 0.72;
const all = map.scenery?.length ? map.scenery : [];
function make(it) {
  const { kind, x, z, turn = 0, state = 'idle', t = 0, form = 7, speed = 0, act = 'wait', color = 0, y = 1 } = it, facing = CAM + turn;
  if (kind === 'hog') { const f = new HogFigure(it.id ?? 0); f.samples.push({ at: 0, x, z, facing, state: 'sniff', since: -1e6, by: [] }); if (it.state) f.samples[0].state = it.state; return { group: f.group, r: 0.4, step: (now, s) => f.frame(now, s, it.state === 'pet', now / 1000) }; }
  if (kind === 'toad') { const f = new ToadFigure(); f.group.position.set(x, 0, z); f.group.rotation.y = facing; const fire = new Fire(), g = new THREE.Group(), at = new THREE.Vector3(); g.add(f.group, fire.mesh); return { group: g, r: 1.6, step: (now, s) => { f.pose(act, now / 1000, 0, s); g.updateMatrixWorld(true); fire.hold(f.flameAt(at), s, FLAME * f.fire); fire.update(s); } }; }
  if (kind === 'crow') { const c = new Crow(); c.stump.position.set(x, 0, z); return { group: c.group, r: 0.3, step: now => c.frame(now, new THREE.Vector3(x, PERCH, z), facing, 1, { fly: 0, peck: 0, no: 0, hop: 0 }) }; }
  if (kind === 'flapkin') {
    const f = new Flapkins(() => []), b = f.batches[color], S = 0.112, raise = it.raise ?? 0.5, P = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(it.pitch ?? -0.15, facing, it.lean ?? 0, 'YXZ')), new THREE.Vector3(S, S, S));
    b.body.place([P]);
    b.ears.place([1, -1].map(side => new THREE.Matrix4().compose(new THREE.Vector3(side * 0.2, 0.2, 0.14), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -side * 0.08, side > 0 ? raise : Math.PI - raise, 'YXZ')), new THREE.Vector3(1, 1, 1)).premultiply(P)));
    return { group: f.group, step() {} };
  }
  const f = FIGURES[kind].make(), imp = { id: it.id ?? 1, kind, samples: [], x, z, facing, state, since: 0, hp: 999, mad: false, form, after: 0, t, speed, hitAt: -1e9, hitDir: 0 };
  return { group: f.group, r: FIGURES[kind].wide, f, step: (now, s) => { imp.t = it.freeze ? t : t + now; f.pose(imp, now, s); } };
}
const thing = s => ({ u: 0, ...s });
function near(x, z, far) { const out = []; for (let cz = Math.floor((z - far) / CH); cz <= (z + far) / CH; cz++) for (let cx = Math.floor((x - far) / CH); cx <= (x + far) / CH; cx++) out.push(...wild.scenery(cx, cz)); return out; }
/** Open spots, best first. wide, deep: half sizes of what must be free, as seen. front: how far in front no tree may stand. */
window.spots = ({ wide, deep, front = 8, hollow, n = 12, around, within = 1e9, water = 1.5 }) => {
  const found = [];
  for (let z = 12; z < map.size - 12; z += 1) for (let x = 12; x < map.size - 12; x += 1) {
    if (around && Math.hypot(x - around.x, z - around.z) > within) continue;
    const h = wild.hollow?.(x, z) ?? 0;
    if (hollow ? h < 0.95 : h > 0.02) continue;
    if (!land.isFree(x, z) || wild.shore(x, z) < water) continue;
    let ok = true, back = 0;
    for (const s of near(x, z, 14)) {
      const dx = s.x - x, dz = s.z - z, r = Math.abs(dx * R.x + dz * R.z), u = dx * D.x + dz * D.z, tree = /oak|pine|birch|tree|cap|mushroom|fir/.test(s.kind);
      if (r < wide + s.radius + (tree ? 1.5 : 0) && u > -deep - s.radius && u < (tree ? front : deep) + s.radius) { ok = false; break; }
      if (tree && u < 0 && u > -9 && r < wide + 4) back++;
    }
    if (ok) found.push({ x, z, back, path: +wild.path(x, z).toFixed(1), kinds: 0 });
  }
  return found.sort((a, b) => b.back - a.back).slice(0, n);
};
window.info = () => ({ size: map.size, spawn: map.spawn, hollowAt: wild.hollowAt, beyond: wild.hollowBeyond, boss: map.boss, places: placesIn(wild.hollowAt), kinds: [...new Set(near(map.spawn.x, map.spawn.z, 40).concat(near(wild.hollowAt.x, wild.hollowAt.z, 20)).map(s => s.kind))] });
/** items sit at (r, u) tiles right of and toward the viewer from the middle. */
window.shot = async ({ x, z, tall, items = [], time = 'day', up = 0, w = 1600, h = 1000, type = 'image/jpeg' }) => {
  const c = view.canvas; Object.assign(c.style, { width: w + 'px', height: h + 'px' }); view.width = w; view.height = h; view.renderer.setPixelRatio(1); view.renderer.setSize(w, h, false);
  keepTime(typeof time === 'number' ? time : middleOf(time));
  const made = items.map(i => { const p = { ...i, x: x + (i.r ?? 0) * R.x + (i.u ?? 0) * D.x, z: z + (i.r ?? 0) * R.z + (i.u ?? 0) * D.z }; const m = make(p); m.at = p; scene.add(m.group); return m; });
  for (let n = 1; n <= 90; n++) for (const m of made) m.step(n * 33, 0.033);
  view.walkers = made.filter(m => m.r).flatMap(m => m.f?.steps ?? [{ x: m.at.x, z: m.at.z, r: m.r + 0.15 }]);
  view.forest.flapkins.group.visible = false;
  // `up` moves the middle of the picture up the screen.
  const F = { x: x - D.x * up, z: z - D.z * up, tall };
  view.renderer.setSize(64, 40, false); for (let n = 0; n < 45; n++) { view.draw(null, 3000 + n * 90, 90, F); await new Promise(r => setTimeout(r, 5)); }
  view.renderer.setSize(w, h, false); for (let n = 0; n < 2; n++) view.draw(null, 7000 + n * 90, 90, F);
  let url = c.toDataURL(type, 0.93);
  if (items.some(i => i.name)) {
    const o = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = o.getContext('2d'); g.drawImage(c, 0, 0);
    g.font = '600 38px Fredoka'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 11; g.strokeStyle = '#2b2140'; g.fillStyle = '#fff6df';
    for (const m of made) if (m.at.name) { const at = view.onScreen({ x: m.at.x, y: 0, z: m.at.z }), y = at.y + (m.at.drop ?? 74); g.strokeText(m.at.name, at.x, y); g.fillText(m.at.name, at.x, y); }
    url = o.toDataURL(type, 0.93);
  }
  for (const m of made) scene.remove(m.group);
  return url;
};
await document.fonts.load('600 38px Fredoka'); window.ready = true;
window.trees = ({x,z}) => near(x,z,30).filter(s=>/oak|pine|birch|tree|cap/.test(s.kind)).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z)).slice(0,6);
import { seenFrom, spotAt } from '../src/rules/hollow';
window.at = ({r,u}) => spotAt(wild.hollowAt, r, u);
window.list = ({r=0,u=3,far=22}) => { const s=spotAt(wild.hollowAt,r,u); return near(s.x,s.z,far).filter(q=>['hollowtree','odd','mushroom'].includes(q.kind)&&Math.hypot(q.x-s.x,q.z-s.z)<far).map(q=>[q.kind[0],q.look,q.size.toFixed(2),...seenFrom(wild.hollowAt,q.x,q.z).map(n=>n.toFixed(1))].join(' ')); };
window.seen = async ({r,u,...o}) => window.shot({...spotAt(wild.hollowAt,r,u),...o});
