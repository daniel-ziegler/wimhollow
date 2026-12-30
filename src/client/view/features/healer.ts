// How a Healer imp mends (rules/features/healer.ts), drawn with the same light as people's own healing with Life (client/pack/fx.ts). The new one: a beam with wisps from the bud of its
// staff to whoever it mends, along which every beat runs. Before it mends several at once, wisps fly in to it from all around and small flowers spring up, as far as it will reach.
// Then the light flies out again and winds around each of them. A green number over each says how much they got.
// The one before, for comparing: a wreath of leaves closes around the feet of whoever is next, and flies up when it is done.
import * as THREE from 'three';
import type { HealerNews } from '../../../rules/features/healer';
import { kindOf } from '../../../rules/features/kinds';
import { clamp, out3, smooth, whole } from '../../../rules/numbers';
import { elementsOf } from '../../elements';
import { fightOf, type SeenImp } from '../../fight';
import type { Game } from '../../game';
import type { Streams } from '../../pack/fx';
import { petal } from '../face';
import { Batch } from '../ink';
import { LittleFlowers } from '../little-flowers';
import { join, part, put } from '../shapes';
import { aboveYou } from '../mountain/ground';
import { barHeight } from './bar-height';
import { FIGURES } from './figures';
import { tipOf } from './mender-figure';
import type { FeatureView, Scene } from './scene';

const LEAVES = 9, FLIES = 0.85, TAU = Math.PI * 2;
interface Wreath { on: number; age: number; takes: number }
/** A leaf with a pale rib, along +y from 0. */
const leaf = () => join([part(put(petal(8, 6), [0, 0, 0], [0, 0, 0], [0.085, 0.34, 0.035]), 0x7cc25a), part(put(petal(5, 5), [0, 0.03, 0.02], [0, 0, 0], [0.022, 0.26, 0.03]), 0xe6f6b0)]);

/** How its beam is drawn. Thicker than the one of the Wooden Staff, so that people see it across a fight. */
const BEAM: Streams = { thick: 1.15, wisps: 8, big: 1.35, spread: 1.2, high: 0 };
/** Seconds until the beam gets there, until it is gone, and for a beat to run along it. LOST: without news for so long it ends by itself. */
const GROWS = 0.2, FADES = 0.22, WAVE = 0.42, LOST = 1.4;
interface Beam { on: number; since: number; age: number; beat: number; ends: number; x: number; y: number; z: number }
/** What comes before it mends all of them. sown: how many flowers have come up. */
interface Bloom { x: number; z: number; wide: number; age: number; takes: number; sown: number; wisps: number }
/** Flowers for each, how tall they are, and how long they stay once it is done, in milliseconds. */
const FLOWERS = 34, TALL = 0.62, STANDS = 900, GOLDEN = 2.39996;

/** Green numbers. ADDS: what comes this soon after makes one number, in seconds. */
const STAYS = 1.1, ADDS = 0.55;
interface Count { on: number; much: number; age: number; x: number; y: number; z: number; big: boolean; sprite: THREE.Sprite }

function live(game: Game): Scene {
  const group = new THREE.Group(), batch = new Batch(leaf()), wreaths = new Map<number, Wreath>(), flights: { on: number; age: number }[] = [];
  const beams = new Map<number, Beam>(), blooms = new Map<number, Bloom>(), counts: Count[] = [], flowers = new LittleFlowers(), elements = elementsOf(game), words = new Map<string, THREE.SpriteMaterial>();
  group.add(batch.group, flowers.group);
  const at = (x: number, y: number, z: number, turn: number, tip: number, size: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tip, turn, 0, 'YXZ')), new THREE.Vector3().setScalar(Math.max(0.001, size)));
  const sizeOf = (imp: SeenImp) => kindOf(imp).power?.size ?? 1;
  /** On the mountain everything goes up and down with the ground. */
  const up = (x: number, z: number) => (game.land.beyond(x, z) ? aboveYou(x, z) : 0);
  /** Where one of them is, and where it was last. */
  const seen = (id: number) => { let last = { x: 0, z: 0 }; return () => { const o = fightOf(game).imps.get(id); if (o) last = { x: o.x, z: o.z }; return last; }; };
  const shine = (by: number, b: Beam) => {
    let tip = { x: 0, y: 1.6, z: 0 };
    elements.life.push(fx => fx.stream('life', () => { const from = fightOf(game).imps.get(by); if (from) tip = tipOf(from); return tip; }, () => b, () => (beams.get(by) !== b ? null : { shown: clamp(b.since / GROWS) * (b.ends < 0 ? 1 : 1 - clamp(b.ends / FADES)), wave: b.beat < WAVE ? b.beat / WAVE : null }), BEAM));
  };
  const written = (text: string) => {
    let paint = words.get(text);
    if (!paint) {
      const c = document.createElement('canvas'), pen = c.getContext('2d')!; c.width = 192; c.height = 96;
      pen.font = '800 70px Nunito, sans-serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.lineJoin = 'round';
      pen.lineWidth = 17; pen.strokeStyle = '#17402a'; pen.strokeText(text, 96, 50); pen.fillStyle = '#b8f56e'; pen.fillText(text, 96, 50);
      const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
      words.set(text, paint = new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false }));
    }
    return paint;
  };
  const count = (on: number, much: number, big: boolean) => {
    const imp = fightOf(game).imps.get(on);
    if (!imp || much <= 0) return;
    const who = seen(on), k = sizeOf(imp); elements.life.push(fx => { if (big) fx.coil('life', who, 900, { r: (FIGURES[imp.kind].wide + 0.12) * k, high: FIGURES[imp.kind].tall * 0.6 * k, loose: 0.3, turns: 2 }); fx.lift('life', who, big ? 7 : 3, 800); });
    const had = counts.find(c => c.on === on && c.age < ADDS);
    if (had) { had.much += much; had.big ||= big; had.sprite.material = written(`+${Math.max(1, whole(had.much))}`); return; }
    const sprite = new THREE.Sprite(written(`+${Math.max(1, whole(much))}`)); sprite.renderOrder = 8; group.add(sprite);
    counts.push({ on, much, age: 0, x: imp.x, y: barHeight(imp), z: imp.z, big, sprite });
  };
  return {
    group,
    welcome() { wreaths.clear(); flights.length = 0; beams.clear(); blooms.clear(); flowers.clear(); for (const c of counts.splice(0)) group.remove(c.sprite); },
    news(news) {
      const m = news as HealerNews;
      switch (m.t) {
        case 'lights': wreaths.set(m.by, { on: m.on, age: 0, takes: m.ms / 1000 }); break;
        case 'healed': wreaths.delete(m.by); if (m.on !== undefined) flights.push({ on: m.on, age: 0 }); break;
        case 'beat': {
          let b = beams.get(m.by);
          if (!b || b.ends >= 0) { const to = fightOf(game).imps.get(m.on); beams.set(m.by, b = { on: m.on, since: 0, age: 0, beat: 9, ends: -1, x: to?.x ?? 0, y: 0.6, z: to?.z ?? 0 }); if (to) shine(m.by, b); }
          b.on = m.on; b.age = 0;
          if (m.much) { b.beat = 0; count(m.on, m.much, false); }
          break;
        }
        case 'ends': { const b = beams.get(m.by); if (b && b.ends < 0) b.ends = 0; blooms.delete(m.by); break; }
        case 'warns': { const imp = fightOf(game).imps.get(m.by); if (imp) blooms.set(m.by, { x: imp.x, z: imp.z, wide: m.wide, age: 0, takes: m.ms / 1000, sown: 0, wisps: 0 }); break; }
        case 'pulse': {
          const f = blooms.get(m.by); blooms.delete(m.by);
          if (f) elements.life.push(fx => { fx.wisps('life', () => f, f.wide, 30, 750, { big: 1.9, out: true }); fx.flash(f.x, 0.8, f.z, 1.4, 0.35); });
          for (const [on, much] of m.to) count(on, much, true);
          break;
        }
      }
    },
    frame(now, elapsed) {
      flowers.frame(now);
      const seconds = Math.min(elapsed, 100) / 1000, places: THREE.Matrix4[] = [], { imps } = fightOf(game);
      for (const [by, b] of beams) {
        const from = imps.get(by), to = imps.get(b.on);
        b.since += seconds; b.age += seconds; b.beat += seconds;
        if (b.ends < 0 && (!from || !to || from.state === 'hurt' || from.state === 'dead' || from.state === 'stunned' || b.age > LOST)) b.ends = 0;
        if (b.ends >= 0) b.ends += seconds;
        if (b.ends > FADES) { beams.delete(by); continue; }
        if (!to) continue;
        // When it goes over to somebody else it swings there.
        const y = FIGURES[to.kind].tall * 0.5 * sizeOf(to) + up(to.x, to.z), k = Math.min(1, seconds * 14);
        b.x += (to.x - b.x) * k; b.y += (y - b.y) * k; b.z += (to.z - b.z) * k;
      }
      for (const [by, f] of blooms) {
        const from = imps.get(by);
        f.age += seconds;
        // A hit stopped it, or the news of it is lost.
        if (!from || f.age > f.takes + 0.6 || (f.age > 0.35 && from.state !== 'swell')) { blooms.delete(by); continue; }
        f.x = from.x; f.z = from.z;
        const q = clamp(f.age / f.takes);
        // They come up from its feet outward, until they stand as far as it reaches.
        for (const many = Math.round(FLOWERS * clamp(q * 1.15)); f.sown < many; f.sown++) { const a = f.sown * GOLDEN, r = f.wide * Math.sqrt((f.sown + 1.5) / (FLOWERS + 1)); flowers.add(f.x + Math.sin(a) * r, f.z + Math.cos(a) * r, TALL * (0.8 + 0.4 * Math.random()), (f.takes - f.age) * 1000 + STANDS * (0.7 + 0.6 * Math.random())); }
        for (; f.wisps < 4 && q >= f.wisps * 0.2; f.wisps++) elements.life.push(fx => fx.wisps('life', () => f, f.wide, 9, (f.takes - f.age) * 1000 + 150, { big: 1.7 }));
      }
      for (let i = counts.length - 1; i >= 0; i--) {
        const c = counts[i]!, imp = imps.get(c.on), q = (c.age += seconds) / STAYS;
        if (q >= 1) { group.remove(c.sprite); counts.splice(i, 1); continue; }
        if (imp && imp.state !== 'dead') { c.x = imp.x; c.y = barHeight(imp) + up(imp.x, imp.z); c.z = imp.z; }
        const size = (c.big ? 0.78 : 0.56) * Math.min(1, 0.4 + q * 7) * (1 - smooth(clamp((q - 0.75) / 0.25)));
        c.sprite.position.set(c.x + 0.34, c.y + 0.25 + 0.5 * out3(q), c.z - 0.3); c.sprite.scale.set(size * 2, size, 1);
      }
      for (const [by, w] of wreaths) {
        const imp = imps.get(w.on), from = imps.get(by);
        w.age += seconds;
        // A hit stopped it, or it is gone.
        if (!imp || !from || w.age > w.takes + 0.5 || (w.age > 0.35 && from.state !== 'swell')) { wreaths.delete(by); continue; }
        const q = clamp(w.age / w.takes), wide = FIGURES[imp.kind].wide + 0.75 - 0.5 * q;
        for (let i = 0; i < LEAVES; i++) { const a = i / LEAVES * TAU + w.age * 1.6; places.push(at(imp.x + Math.sin(a) * wide, 0.04, imp.z + Math.cos(a) * wide, a, 1.1 - 0.9 * q, clamp(w.age / 0.15) * (0.75 + 0.35 * q))); }
      }
      for (let k = flights.length - 1; k >= 0; k--) {
        const f = flights[k]!, imp = imps.get(f.on), q = (f.age += seconds) / FLIES;
        if (!imp || q >= 1) { flights.splice(k, 1); continue; }
        const { wide, tall } = FIGURES[imp.kind];
        for (let i = 0; i < LEAVES; i++) { const a = i / LEAVES * TAU + f.age * 5 + 2, r = wide + 0.25; places.push(at(imp.x + Math.sin(a) * r, 0.05 + out3(q) * tall * (0.75 + 0.25 * (i % 3)), imp.z + Math.cos(a) * r, a + Math.PI / 2, 0.5, 1.1 * (1 - q ** 3))); }
      }
      batch.place(places);
    },
  };
}
export const healer = { live } satisfies FeatureView;
