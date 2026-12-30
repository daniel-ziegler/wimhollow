// How a Healer imp mends (rules/features/healer.ts). It is an echo of people's own healing with Life and never the same, so that nobody mixes them up in the middle of a fight:
// thin, the green of a young shoot, solid, and without any light or fireflies. A tendril with a few leaves grows from the bud of its staff to whoever it mends, and with every beat one swelling runs along it.
// Before it mends several at once, camomiles like its own head come up around it, most of them at the edge of what it will reach. Then they nod, and a few leaves fly up around each friend.
// A green number over each says how much they got.
// The one before, for comparing: a wreath of leaves closes around the feet of whoever is next, and flies up when it is done.
import * as THREE from 'three';
import type { HealerNews } from '../../../rules/features/healer';
import { kindOf } from '../../../rules/features/kinds';
import { clamp, out3, smooth, whole } from '../../../rules/numbers';
import { fightOf, type SeenImp } from '../../fight';
import type { Game } from '../../game';
import { Ribbon } from '../../pack/vine';
import { petal } from '../face';
import { Batch } from '../ink';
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

/** Its tendril, in tiles: half its width, how much wider it is where a beat runs, and how high it bends up. From its edge in. */
const THIN = 0.062, SWELLS = 0.085, RISES = 0.55, SAPLING = ['#4f6b24', '#a9c24a', '#e9f0a8'] as const;
/** From the camera into the world. It never turns. */
const EYE = new THREE.Vector3(-0.5, -0.75, -0.55).normalize();
/** Seconds until the beam gets there, until it is gone, and for a beat to run along it. LOST: without news for so long it ends by itself. */
const GROWS = 0.2, FADES = 0.22, WAVE = 0.42, LOST = 1.4;
interface Beam { line: Ribbon; on: number; since: number; age: number; beat: number; ends: number; x: number; y: number; z: number }
/** The camomiles that come up before it mends all of them. gone: seconds since it did, or since it was stopped, or -1. did: whether it mended. */
interface Bloom { x: number; z: number; wide: number; age: number; takes: number; gone: number; did: boolean; spots: readonly { x: number; z: number; at: number; tall: number; turn: number }[] }
/** So many at the edge and inside. How tall they are, and how long they stay after it, in seconds. */
const RIM = 26, INSIDE = 12, TALL = 0.44, STANDS = 0.75;
const camomile = () => join([
  part(new THREE.CylinderGeometry(0.03, 0.045, 0.74, 5), 0x6f8f3a, 0, 0.37),
  ...Array.from({ length: 9 }, (_, i) => part(new THREE.SphereGeometry(1, 7, 5).scale(0.1, 0.03, 0.19).rotateX(0.18).translate(0, 0.76, 0.27).rotateY(i / 9 * TAU), 0xfdf8e6)),
  part(put(new THREE.SphereGeometry(0.15, 10, 7), [0, 0.79, 0], [0, 0, 0], [1, 0.6, 1]), 0xe9b73c),
]);
const sow = (wide: number) => [...Array.from({ length: RIM }, (_, i) => ({ a: (i + 0.3 * Math.random()) / RIM * TAU, r: 0.96 })), ...Array.from({ length: INSIDE }, (_, i) => ({ a: i * 2.39996, r: 0.85 * Math.sqrt((i + 1.2) / (INSIDE + 1)) }))]
  .map(({ a, r }) => ({ x: Math.sin(a) * r * wide, z: Math.cos(a) * r * wide, at: r * 0.6 + 0.1 * Math.random(), tall: TALL * (0.8 + 0.4 * Math.random()), turn: Math.random() * TAU }));

/** Green numbers. ADDS: what comes this soon after makes one number, in seconds. */
const STAYS = 1.1, ADDS = 0.55;
interface Count { on: number; much: number; age: number; x: number; y: number; z: number; big: boolean; sprite: THREE.Sprite }

function live(game: Game): Scene {
  const group = new THREE.Group(), batch = new Batch(leaf()), wreaths = new Map<number, Wreath>(), flights: { on: number; age: number; many: number }[] = [];
  const beams = new Map<number, Beam>(), blooms = new Map<number, Bloom>(), counts: Count[] = [], flowers = new Batch(camomile(), true), small = new Batch(leaf(), true), a = new THREE.Vector3(), b = new THREE.Vector3(), words = new Map<string, THREE.SpriteMaterial>();
  group.add(batch.group, flowers.group, small.group);
  const at = (x: number, y: number, z: number, turn: number, tip: number, size: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tip, turn, 0, 'YXZ')), new THREE.Vector3().setScalar(Math.max(0.001, size)));
  const sizeOf = (imp: SeenImp) => kindOf(imp).power?.size ?? 1;
  /** On the mountain everything goes up and down with the ground. */
  const up = (x: number, z: number) => (game.land.beyond(x, z) ? aboveYou(x, z) : 0);
  const cut = (by: number) => { const v = beams.get(by); if (v) { group.remove(v.line.mesh); v.line.dispose(); beams.delete(by); } };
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
  const count = (on: number, much: number, big: boolean, quiet = false) => {
    const imp = fightOf(game).imps.get(on);
    if (!imp || much <= 0) return;
    if (!quiet && !flights.some(f => f.on === on && f.age < 0.5)) flights.push({ on, age: 0, many: big ? 7 : 3 });
    const had = counts.find(c => c.on === on && c.age < ADDS);
    if (had) { had.much += much; had.big ||= big; had.sprite.material = written(`+${Math.max(1, whole(had.much))}`); return; }
    const sprite = new THREE.Sprite(written(`+${Math.max(1, whole(much))}`)); sprite.renderOrder = 8; group.add(sprite);
    counts.push({ on, much, age: 0, x: imp.x, y: barHeight(imp), z: imp.z, big, sprite });
  };
  return {
    group,
    welcome() { wreaths.clear(); flights.length = 0; for (const by of [...beams.keys()]) cut(by); blooms.clear(); for (const c of counts.splice(0)) group.remove(c.sprite); },
    news(news) {
      const m = news as HealerNews;
      switch (m.t) {
        case 'lights': wreaths.set(m.by, { on: m.on, age: 0, takes: m.ms / 1000 }); break;
        case 'healed': wreaths.delete(m.by); if (m.on !== undefined) flights.push({ on: m.on, age: 0, many: LEAVES }); break;
        case 'beat': {
          let b = beams.get(m.by);
          if (!b || b.ends >= 0) { cut(m.by); const to = fightOf(game).imps.get(m.on), line = new Ribbon(SAPLING, 6); group.add(line.mesh); line.mesh.visible = false; beams.set(m.by, b = { line, on: m.on, since: 0, age: 0, beat: 9, ends: -1, x: to?.x ?? 0, y: 0.6, z: to?.z ?? 0 }); }
          b.on = m.on; b.age = 0;
          if (m.much) { b.beat = 0; count(m.on, m.much, false); }
          break;
        }
        case 'ends': { const b = beams.get(m.by); if (b && b.ends < 0) b.ends = 0; const f = blooms.get(m.by); if (f && f.gone < 0) f.gone = 0; break; }
        case 'warns': { const imp = fightOf(game).imps.get(m.by); if (imp) blooms.set(m.by, { x: imp.x, z: imp.z, wide: m.wide, age: 0, takes: m.ms / 1000, gone: -1, did: false, spots: sow(m.wide) }); break; }
        case 'pulse': {
          const f = blooms.get(m.by); if (f) { f.gone = 0; f.did = true; }
          // What water mends is a small number, because it comes all the time.
          const quiet = fightOf(game).imps.get(m.by)?.kind === 'drizzlepot'; for (const [on, much] of m.to) count(on, much, !quiet, quiet);
          break;
        }
      }
    },
    frame(_now, elapsed) {
      const seconds = Math.min(elapsed, 100) / 1000, places: THREE.Matrix4[] = [], stand: THREE.Matrix4[] = [], grow: THREE.Matrix4[] = [], { imps } = fightOf(game);
      for (const [by, v] of beams) {
        const from = imps.get(by), to = imps.get(v.on);
        v.since += seconds; v.age += seconds; v.beat += seconds;
        if (v.ends < 0 && (!from || !to || from.state === 'hurt' || from.state === 'dead' || from.state === 'stunned' || v.age > LOST)) v.ends = 0;
        if (v.ends >= 0) v.ends += seconds;
        if (v.ends > FADES || !from) { cut(by); continue; }
        if (to) {
        // When it goes over to somebody else it swings there.
        const y = FIGURES[to.kind].tall * 0.5 * sizeOf(to) + up(to.x, to.z), k = Math.min(1, seconds * 14);
        v.x += (to.x - v.x) * k; v.y += (y - v.y) * k; v.z += (to.z - v.z) * k;
        }
        const tip = tipOf(from), long = Math.hypot(v.x - tip.x, v.z - tip.z), rise = RISES * clamp(long / 4), wave = v.beat < WAVE ? v.beat / WAVE : 9;
        a.set(tip.x, tip.y, tip.z); b.set(v.x, v.y, v.z);
        const path = (t: number) => { const p = new THREE.Vector3().lerpVectors(a, b, t), ends = 4 * t * (1 - t); p.y += rise * ends + 0.05 * ends * Math.sin(t * long * 3.2 - v.since * 4); return p; };
        // It grows over there, and when it is over it lets go of the staff and follows.
        const head = clamp(v.since / GROWS), tail = v.ends < 0 ? 0 : clamp(v.ends / FADES);
        v.line.show(path, tail, head, t => THIN * (1.1 - 0.35 * t) + SWELLS * Math.exp(-(((t - wave) * long / 0.42) ** 2)), EYE);
        for (const [i, t] of [0.22, 0.45, 0.66, 0.86].entries()) if (t < head && t > tail) { const p = path(t); grow.push(at(p.x, p.y, p.z, i * 2.4 + 0.6, i % 2 ? 0.9 : 2.1, 0.62 * clamp((head - t) * 6))); }
      }
      for (const [by, f] of blooms) {
        const from = imps.get(by);
        f.age += seconds; if (f.gone >= 0) f.gone += seconds;
        // A hit stopped it, or the news of it is lost.
        if (f.gone < 0 && (!from || f.age > f.takes + 0.6 || (f.age > 0.35 && from.state !== 'swell'))) f.gone = 0;
        if (f.gone > (f.did ? STANDS : 0.25)) { blooms.delete(by); continue; }
        const q = f.age / f.takes, nod = f.did ? Math.sin(clamp(f.gone / 0.3) * Math.PI) : 0, left = f.gone < 0 ? 1 : 1 - smooth(clamp(f.did ? (f.gone - 0.4) / 0.35 : f.gone / 0.25));
        // They come up from its feet outward.
        for (const c of f.spots) { const up_ = clamp((q - c.at * 0.8) / 0.25), over = 1 + 2.2 * (up_ - 1) ** 3 + 1.2 * (up_ - 1) ** 2, size = c.tall * over * left * (1 + 0.45 * nod), x = f.x + c.x, z = f.z + c.z; if (up_ > 0) stand.push(at(x, up(x, z), z, c.turn * 0.1 + 0.7, 0.45 + 0.1 * Math.sin(f.age * 5 + c.turn), size)); }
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
        for (let i = 0; i < f.many; i++) { const a = i / f.many * TAU + f.age * 5 + 2, r = wide + 0.25; places.push(at(imp.x + Math.sin(a) * r, 0.05 + out3(q) * tall * (0.75 + 0.25 * (i % 3)), imp.z + Math.cos(a) * r, a + Math.PI / 2, 0.5, 1.1 * (1 - q ** 3))); }
      }
      batch.place(places); flowers.place(stand); small.place(grow);
    },
  };
}
export const healer = { live } satisfies FeatureView;
