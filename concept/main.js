import * as THREE from 'three';
import './style.css';
import { Land } from '../src/rules/land';
import { STEP_MS } from '../src/rules/config';
import { Input } from '../src/client/input';
import { View } from '../src/client/view/view';
import { DOWN, meadow, RIGHT, SITES, toLocal, toWorld } from './world.js';
import { face, write } from './faces.js';
import { TEXTS } from './riddles.js';

const $ = id => document.getElementById(id), canvas = $('view');
const { map, bare, shore } = meadow(), land = new Land({ ...map, wild: { ...map.wild, shore } }), view = new View(canvas, $('labels'), new Land(map));
// Nothing grows where a ruin stands.
view.forest.placedIn = (cx, cz) => bare.filter(({ x, z }) => x > cx * 8 - 2 && z > cz * 8 - 2 && x < cx * 8 + 10 && z < cz * 8 + 10);
// Close to a ruin only grass and a few flowers grow, so that nothing hides it.
const plant = view.forest.plant.bind(view.forest);
view.forest.plant = chunk => {
  plant(chunk); const { data } = chunk.bed;
  for (let i = 0; i < data.length; i += 4) { const kind = data[i + 2] >> 2; if (!kind || kind > 13) continue; const x = (chunk.cx + data[i] / 65535) * 8, z = (chunk.cz + data[i + 1] / 65535) * 8, far = nearest(x, z).far; if (far < (kind < 3 ? 9 : 5.6)) data[i + 2] = 0; }
};
const height = (x, z) => { const s = nearest(x, z).site, [lx, lz] = toLocal(s, x, z); return Math.max(0, ...s.ruin.steps.filter(([test]) => test(lx, lz)).map(([, y]) => y)); };
view.people.wading = (x, z) => land.wading(x, z) - height(x, z) / .24;

const nearest = (x, z) => SITES.map(site => ({ site, far: Math.hypot(site.x - x, site.z - z) })).sort((a, b) => a.far - b.far)[0];
for (const s of SITES) {
  s.ruin.group.position.set(s.x, 0, s.z); view.scene.add(s.ruin.group);
  const t = s.ruin.tablet, box = s.box = new THREE.Mesh(new THREE.BoxGeometry(...t.size)); box.position.set(...t.at); box.visible = false; s.ruin.group.add(box); s.ruin.group.updateMatrixWorld(true);
}

// ---- the explorer ----
const body = { x: 0, z: 0, facing: 0 }, before = { ...body };
const me = { id: 1, name: '', look: 0, samples: [], shown: { ...body }, walking: false, pose: null, holds: null, drawn: 0, flash: 0 };
const game = { me, you: 1, people: new Map([[1, me]]), land };
let here = SITES[0], reading = false, spare = 0, zoom = 1, still = 0;

function go(site) {
  close(); here = site; zoom = 1;
  Object.assign(body, toWorld(site, ...({ bath: [2.65, 2.3], glass: [2.1, 2.5], moon: [1.5, 3], stone: [1.7, 2.3], deco: [1.35, 1.9], fairy: [1.3, 2.2], roman: [1.6, 2.2], gothic: [1.5, 2.2], shrine: [1.05, 2.6], pyramid: [1.6, 2.7], witch: [1.6, 2.4] }[site.id] ?? [2, 2.9]))); const spot = land.isFree(body.x, body.z) ? body : land.nearestFree(body.x, body.z); body.x = spot.x; body.z = spot.z;
  const t = toWorld(site, ...site.ruin.tablet.at.filter((_, i) => i !== 1)); body.facing = Math.atan2(t.x - body.x, t.z - body.z);
  Object.assign(before, body); Object.assign(me.shown, body); input?.release(); view.look = framing(); view.focus.set(view.look.x, 0, view.look.z); view.easing = null; view.tall = tallFor(view.look); mark();
}
const tallFor = l => Math.max(l.deep * view.land.lookFrom.y + .6, l.wide * innerHeight / innerWidth);
const shift = (x, z, right, down) => ({ x: x + RIGHT.x * right + DOWN.x * down, z: z + RIGHT.z * right + DOWN.z * down });
/** Where the camera looks: at the whole ruin, or close to its tablet with room beside it for the words. */
function framing() {
  const wide = innerWidth > innerHeight;
  if (reading) { const [x, y, z] = here.ruin.tablet.at, t = toWorld(here, x, z), up = -y * 1.19, deep = 12.5;
    return { ...(wide ? shift(t.x, t.z, (deep * .64 + .6) * innerWidth / innerHeight * .2, up - .3) : shift(t.x, t.z, 0, up + 3.4)), wide: wide ? 1 : 5.2, deep: wide ? deep : 13 }; }
  return { ...shift(here.x, here.z, 0, wide ? -1 : -.2), wide: 9.2 * zoom, deep: (wide ? 15.2 : 14) * zoom };
}

// ---- the tablet ----
const slab = $('slab'), read = $('read'), ray = new THREE.Raycaster();
let said = 0;
function say(i) { said = (i + TEXTS.length) % TEXTS.length; write($('face').firstElementChild, TEXTS[said].lines); $('which').innerHTML = `<b>${TEXTS[said].name}</b><small>${said + 1} of ${TEXTS.length}</small>`; }
$('back').onclick = () => say(said - 1); $('next').onclick = () => say(said + 1);
document.fonts.addEventListener?.('loadingdone', () => { if (reading) write($('face').firstElementChild, TEXTS[said].lines); });
function open(site) {
  if (reading && here === site) return;
  here = site; reading = true; $('face').innerHTML = face(site.id); slab.hidden = false; say(said); slab.style.animation = 'none'; void slab.offsetWidth; slab.style.animation = '';
  const { stand, via } = site.ruin.tablet, to = toWorld(site, ...stand); walkTo = null; if (Math.hypot(to.x - body.x, to.z - body.z) < 9) { const goal = p => ({ ...p, best: 99, stuck: 0 }); walkTo = via && toLocal(site, body.x, body.z)[1] > -.2 ? { ...goal(toWorld(site, ...via)), then: goal(to) } : goal(to); }
  if (site.ruin.awake) { site.ruin.awake.visible = true; site.ruin.asleep.visible = false; }
  slab.focus({ preventScroll: true }); mark();
}
function close() {
  if (!reading) return;
  reading = false; slab.hidden = true; walkTo = null; if (here.ruin.awake) { here.ruin.awake.visible = false; here.ruin.asleep.visible = true; } canvas.focus({ preventScroll: true });
}
const tabletAt = (cx, cy) => { ray.setFromCamera(new THREE.Vector2(cx / innerWidth * 2 - 1, 1 - cy / innerHeight * 2), view.camera); return SITES.find(s => ray.intersectObject(s.box, false).length); };
$('close').onclick = close; read.onclick = () => open(here);

let walkTo = null, lastPoint = { x: 0, y: 0 };
for (const type of ['pointerdown', 'pointerup', 'pointermove']) canvas.addEventListener(type, e => { lastPoint = { x: e.clientX, y: e.clientY }; if (type === 'pointermove' && e.pointerType === 'mouse') canvas.style.cursor = tabletAt(e.clientX, e.clientY) ? 'pointer' : ''; }, true);
const input = new Input({
  canvas, ground: (x, y) => view.ground(x, y), axes: () => view.axes, zoom: f => { zoom = Math.min(1.5, Math.max(.5, zoom * f)); }, hover() {},
  key: code => { if (code === 'Escape') close(); else if (code === 'BracketLeft' || code === 'BracketRight') { if (reading) say(said + (code === 'BracketLeft' ? -1 : 1)); } else if (code === 'KeyE' || code === 'Enter') reading ? close() : here.far < 6 && open(here); else if (/^Digit[1-9]$/.test(code)) go(SITES[code[5] - 1]); },
  press: () => (tabletAt(lastPoint.x, lastPoint.y) ? 'tap' : 'walk'),
  tap() { const s = tabletAt(lastPoint.x, lastPoint.y); if (s) { open(s); return true; } walkTo = null; if (reading) { close(); return true; } return false; },
});

// ---- the row of styles ----
const nav = $('styles');
nav.innerHTML = SITES.map(s => `<button type="button" id="go-${s.id}">${s.name}</button>`).join('');
SITES.forEach(s => { $(`go-${s.id}`).onclick = () => { go(s); history.replaceState?.(null, '', `#${s.id}`); }; });
function mark() { for (const s of SITES) $(`go-${s.id}`).setAttribute('aria-current', String(s === here)); const b = $(`go-${here.id}`); if (nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: b.offsetLeft - (nav.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' }); }

const at = new THREE.Vector3();
function frame(now, elapsed) {
  spare = Math.min(spare + elapsed, 250);
  while (spare >= STEP_MS) {
    spare -= STEP_MS; Object.assign(before, body);
    let move = input.direction(body);
    if (move) { walkTo = null; if (reading) close(); }
    else if (walkTo) { const dx = walkTo.x - body.x, dz = walkTo.z - body.z, far = Math.hypot(dx, dz); if (far < walkTo.best - .02) { walkTo.best = far; walkTo.stuck = 0; } else walkTo.stuck++;
      if (far < .16 && walkTo.then) walkTo = walkTo.then; else if (far < .16 || walkTo.stuck > 8) { walkTo = null; const [x, , z] = here.ruin.tablet.at, t = toWorld(here, x, z); body.facing = Math.atan2(t.x - body.x, t.z - body.z); } else move = { dx: dx / far, dz: dz / far }; }
    if (move) land.walk(body, move);
    still = Math.hypot(body.x - before.x, body.z - before.z) > .02 ? 0 : still + 1;
  }
  const k = spare / STEP_MS, turn = Math.atan2(Math.sin(body.facing - me.shown.facing), Math.cos(body.facing - me.shown.facing));
  me.shown.x = before.x + (body.x - before.x) * k; me.shown.z = before.z + (body.z - before.z) * k; me.shown.facing += turn * Math.min(1, elapsed / 70); me.walking = still < 2;
  const n = nearest(body.x, body.z); if (n.site !== here && !reading) { here = n.site; mark(); } here.far = Math.hypot(here.x - body.x, here.z - body.z);
  // Near a ruin the camera holds still on it. Between two of them it follows the explorer.
  view.look = here.far < 7.5 || reading ? framing() : { x: me.shown.x, z: me.shown.z, wide: 9.2 * zoom, deep: 15.2 * zoom };
  for (const s of SITES) if (s.ruin.float) s.ruin.float.position.set(Math.sin(now / 1900) * .12, Math.sin(now / 1100) * .14, 0);
  for (const s of SITES) s.ruin.group.visible = Math.hypot(s.x - view.focus.x, s.z - view.focus.z) < 24;
  view.draw(game, now, elapsed);
  read.hidden = reading || here.far > 7.5;
  if (!read.hidden) { at.set(0, here.ruin.tablet.size[1] / 2 + .22, 0).applyMatrix4(here.box.matrixWorld).project(view.camera); read.style.transform = `translate(-50%, -100%) translate(${((at.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - at.y) / 2 * innerHeight - 6 + Math.sin(now / 420) * 3).toFixed(1)}px)`; read.classList.toggle('near', here.far < 3.4); }
}

let last = performance.now();
const loop = () => { const now = performance.now(), e = now - last; last = now; frame(now, Math.min(e, 200)); };
const named = id => SITES.find(s => s.id === id);
addEventListener('hashchange', () => { const s = named(location.hash.slice(1)); if (s) go(s); });
const hot = window.claude?.hot, start = kept => { go(named(location.hash.slice(1)) ?? named(kept?.id) ?? SITES[0]); hot?.snapshot?.(() => ({ id: here.id })); if (!window.__still) view.renderer.setAnimationLoop(loop); };
window.__ruins = { frame, go: id => go(named(id)), open: id => open(named(id)), close, view, body, SITES };
if (hot?.ready) hot.ready(start); else start(null);
