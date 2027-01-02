// What a tank has earned right now, on their body, see rules/features/tough.ts: the plates of a Turtle, which circle them and break one by one, a burr at their feet for each enemy that a Burdock counts, and the Red Kerchief around their neck for as long as it gives armor.
import * as THREE from 'three';
import { TOUGH, type ToughNews } from '../../../rules/features/tough';
import { TANK } from '../../../rules/tank-trial';
import { clamp } from '../../../rules/numbers';
import type { Game } from '../../game';
import { Ribbon } from '../../pack/vine';
import { Batch } from '../ink';
import { heightAt } from '../mountain/ground';
import { soft, toward } from '../soft';
import { Bits } from './bits';
import type { FeatureView, Scene } from './scene';

/** How far the plates are from the body and how high, how far the burrs are, in tiles, and how long one round takes, how long something grows and goes, in milliseconds. others: how large it all is on someone else, so that a group doesn't get busy. */
const LOOK = { ring: 0.62, high: 0.55, round: 5200, grows: 260, goes: 200, burrs: 0.46, others: 0.7 };
const CHIPS = [0x6b4526, 0x7fb552, 0xf0bb52], RED = ['#5a1022', '#f03a36', '#ff6a52'];
const EYE = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ')));

/** One plate of a turtle's shell, as they really grow: an uneven six-sided piece that bulges, with a ridge for each year and a warm middle. It looks along +z. */
function plate() {
  const AROUND = 48, STEPS = 16, WIDE = 0.27, at: number[] = [], local: number[] = [], index: number[] = [];
  const edge = (a: number) => { const side = ((a / (Math.PI / 3)) % 1 + 1) % 1 - 0.5, flat = Math.cos(Math.PI / 6) / Math.cos(side * Math.PI / 3); return WIDE * (0.1 + 0.9 * flat) * (1 + 0.035 * Math.sin(a * 2 + 0.6) + 0.025 * Math.sin(a * 3 + 2)); };
  // From the middle of the front to its rim, and then back along the inside.
  for (const back of [false, true]) for (let k = 0; k <= STEPS; k++) for (let i = 0; i < AROUND; i++) {
    const q = back ? 1 - k / STEPS : k / STEPS, a = i / AROUND * Math.PI * 2, r = edge(a) * q, ridge = 0.008 * Math.abs(Math.sin(q * Math.PI * 4));
    at.push(Math.cos(a) * r, Math.sin(a) * r * 1.08, 0.1 * (1 - q * q) - (back ? 0.035 : 0) + (back ? 0 : ridge)); local.push(a, back ? 2 : q, 0);
  }
  for (let k = 0; k < STEPS * 2 + 1; k++) for (let i = 0; i < AROUND; i++) { const a = k * AROUND + i, b = k * AROUND + (i + 1) % AROUND; index.push(a, a + AROUND, b, b, a + AROUND, b + AROUND); }
  const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); shape.setAttribute('aLocal', new THREE.Float32BufferAttribute(local, 3)); shape.setIndex(index); shape.computeVertexNormals();
  const horn = new THREE.Color(0x6b4526), amber = new THREE.Color(0xf0bb52);
  return [soft(shape, [0x3c6b3c, 0x7fb552, 0xcbe58a], corner => {
    const q = corner.l.y;
    if (q > 1.5) { toward(corner, horn, 0.7); return; }
    // A warm middle, then a few bold steps outward, and dark horn at the rim.
    toward(corner, amber, 0.9 * clamp((0.38 - q) / 0.05) + 0.3 * clamp((q - 0.64) / 0.04) * clamp((0.84 - q) / 0.04));
    toward(corner, horn, 0.85 * clamp((q - 0.86) / 0.05) + 0.42 * clamp(1 - Math.abs(q - 0.42) / 0.05) + 0.34 * clamp(1 - Math.abs(q - 0.62) / 0.05));
  })];
}
/** One burr: a ball with hooks all around. */
function burr() {
  const hook = (i: number) => { const up = 1 - (i + 0.5) / 7, a = i * 2.4, r = Math.sqrt(1 - up * up), way = new THREE.Vector3(Math.cos(a) * r, up, Math.sin(a) * r); return soft(new THREE.ConeGeometry(0.02, 0.07, 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way)).translate(way.x * 0.08, way.y * 0.08, way.z * 0.08), [0x8a3f78, 0xcf6fae, 0xf4b0dc]); };
  return [soft(new THREE.SphereGeometry(0.065, 14, 10), [0x3f7a44, 0x74b257, 0xb9dc7e]), ...Array.from({ length: 7 }, (_, i) => hook(i))].map(g => g.scale(1.5, 1.5, 1.5));
}

/** size: of each plate and burr right now, from 0 to 1, so that they grow and shrink. */
interface State { plates: number; burrs: number; dares: number; sizes: number[]; dots: number[]; cloth: [Ribbon, Ribbon] | null }
function live(game: Game): Scene {
  const group = new THREE.Group(), plates = plate().map(g => new Batch(g)), burrs = burr().map(g => new Batch(g)), bits = new Bits(), states = new Map<number, State>();
  group.add(...plates.map(p => p.group), ...burrs.map(p => p.group), bits.mesh);
  const forget = (id: number) => { const s = states.get(id); s?.cloth?.forEach(r => { group.remove(r.mesh); r.dispose(); }); states.delete(id); };
  let before = 0;
  return {
    group, grounded: true, early: true,
    welcome() { for (const id of [...states.keys()]) forget(id); },
    news(news) {
      const m = news as unknown as ToughNews, who = game.people.get(m.by)?.shown, s = states.get(m.by) ?? { plates: 0, burrs: 0, dares: 0, sizes: [], dots: [], cloth: null };
      states.set(m.by, s); s.plates = m.plates; s.burrs = m.burrs; s.dares = m.dares ? performance.now() + m.dares : 0;
      if (m.broke && who && TANK.on) { bits.throw('chip', 16, who.x, who.z, 0, Math.PI, 5, [0xf6c552, 0xffe594, 0xa9d67a], heightAt(who.x, who.z) + 0.75, 0.35); }
      if (m.broke && who) bits.throw('chip', m.by === game.me?.id ? 12 : 5, who.x, who.z, 0, Math.PI, 3, CHIPS, heightAt(who.x, who.z) + 0.65, 0.3);
    },
    frame(now) {
      const ms = Math.min(100, now - before), at: THREE.Matrix4[] = [], low: THREE.Matrix4[] = []; before = now;
      for (const [id, s] of states) {
        const shown = game.people.get(id)?.shown;
        if (!shown) { forget(id); continue; }
        const big = id === game.me?.id ? 1 : LOOK.others, ground = heightAt(shown.x, shown.z), grow = (sizes: number[], many: number, most: number) => { for (let i = 0; i < most; i++) sizes[i] = clamp((sizes[i] ?? 0) + (i < many ? ms / LOOK.grows : -ms / LOOK.goes)); };
        grow(s.sizes, s.plates, TOUGH.plates.most); grow(s.dots, s.burrs, TOUGH.burrs.most);
        s.sizes.forEach((size, i) => {
          if (size <= 0.01) return;
          const a = now / LOOK.round * Math.PI * 2 + i / TOUGH.plates.most * Math.PI * 2, k = big * size * (1 + 0.5 * Math.sin(size * Math.PI) * (i < s.plates ? 1 : 0));
          at.push(new THREE.Matrix4().compose(new THREE.Vector3(shown.x + Math.sin(a) * LOOK.ring, ground + LOOK.high + 0.03 * Math.sin(now / 500 + i), shown.z + Math.cos(a) * LOOK.ring), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.6, a, 0, 'YXZ')), new THREE.Vector3(k, k, k)));
        });
        s.dots.forEach((size, i) => {
          if (size <= 0.01) return;
          const a = i / TOUGH.burrs.most * Math.PI * 2 + 0.4, k = big * size;
          low.push(new THREE.Matrix4().compose(new THREE.Vector3(shown.x + Math.sin(a) * LOOK.burrs, ground + 0.06, shown.z + Math.cos(a) * LOOK.burrs), new THREE.Quaternion(), new THREE.Vector3(k, k, k)));
        });
        const left = s.dares - now;
        if (left > 0 && !s.cloth) { s.cloth = [new Ribbon(RED, 8), new Ribbon(RED, 8)]; group.add(...s.cloth.map(r => r.mesh)); }
        s.cloth?.forEach((r, i) => {
          if (left <= 0) { r.mesh.visible = false; return; }
          // It streams from the neck away from where they look, and waves.
          const long = 0.95 * big * clamp(left / 300) * clamp((TOUGH.dares.lasts - left) / 160 + 0.2), back = shown.facing + Math.PI + (i ? 0.28 : -0.28), side = { x: Math.cos(back), z: -Math.sin(back) }, y = ground + 0.72;
          r.show(q => { const wave = 0.09 * q * Math.sin(now / 90 - q * 5 + i * 1.7); return new THREE.Vector3(shown.x + Math.sin(back) * (0.1 + q * long) + side.x * wave, y - 0.14 * q * q + 0.05 * q * Math.sin(now / 120 - q * 4 + i), shown.z + Math.cos(back) * (0.1 + q * long) + side.z * wave); }, 0, 1, q => 0.075 * big * (1 + q * 0.8), EYE);
        });
      }
      for (const p of plates) p.place(at);
      for (const p of burrs) p.place(low);
      bits.frame(ms / 1000);
    },
  };
}
export const tough = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
