// How a Healer imp mends (rules/features/healer.ts). It is an echo of people's own healing with Life and never the same, so that nobody mixes them up in the middle of a fight:
// thin, the green of a young shoot, straight as a stick, and without fireflies. It runs from the bud of its staff to whoever it mends, with a narrow light around it, and with every beat one swelling runs along it.
// For its large heal it twirls the staff overhead, and the bud draws a circle of light. When it slams the staff down, camomiles like its own head fly out of it and land, most of them at the edge of what it will reach.
// Then a low green wave runs outward. Each flower rings like a bell as it passes, and leaves fly up around each friend, who is mended at that moment.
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
import { tipOf, TWIRLS } from './mender-figure';
import type { FeatureView, Scene } from './scene';

const LEAVES = 9, FLIES = 0.85, TAU = Math.PI * 2;
interface Wreath { on: number; age: number; takes: number }
/** A leaf with a pale rib, along +y from 0. */
const leaf = () => join([part(put(petal(8, 6), [0, 0, 0], [0, 0, 0], [0.085, 0.34, 0.035]), 0x7cc25a), part(put(petal(5, 5), [0, 0.03, 0.02], [0, 0, 0], [0.022, 0.26, 0.03]), 0xe6f6b0)]);

/** Its beam, in tiles: half its width, and how much wider it is where a beat runs. From its edge in. Around it is a light, so many times as wide. */
const THIN = 0.06, SWELLS = 0.075, SAPLING = ['#93bb3a', '#cde56a', '#fbffdc'] as const, LIGHT = 2.1, LIGHTS = ['#1c3006', '#2c480a', '#2c480a'] as const;
/** From the camera into the world. It never turns. */
const EYE = new THREE.Vector3(-0.5, -0.75, -0.55).normalize();
/** Seconds until the beam gets there, until it is gone, and for a beat to run along it. LOST: without news for so long it ends by itself. */
const GROWS = 0.2, FADES = 0.22, WAVE = 0.42, LOST = 1.4;
interface Beam { line: Ribbon; light: Ribbon; on: number; since: number; age: number; beat: number; ends: number; x: number; y: number; z: number }
/** Its staff has hit the ground: the camomiles that fly out, and the wave. waits: seconds until it runs. */
interface Slam { x: number; z: number; wide: number; age: number; waits: number; runs: number; wave: Wave; spots: readonly { x: number; z: number; far: number; tall: number; turn: number }[] }
/** So many at the edge and inside. How tall they are, and how long each stays after it rang, in seconds. */
const RIM = 28, INSIDE = 20, TALL = 0.5, STANDS = 0.7;
/** The low green wave: a crest of tufts that lean outward, steep in front and with a short slope behind. Its place is the middle. */
const AROUND = 180, TUFTS = 45, HIGH = 0.5, CREST = [['#8fbf3c', 0], ['#b4d94e', 0.75], ['#f3fac0', 1], ['#5f8f2a', 0.95]] as const;
class Wave {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly at = new THREE.BufferAttribute(new Float32Array((AROUND + 1) * CREST.length * 3), 3);
  constructor() {
    const shape = new THREE.BufferGeometry(), tint: number[] = [], index: number[] = [], c = new THREE.Color(), n = CREST.length;
    for (let i = 0; i <= AROUND; i++) CREST.forEach(([color, clear], k) => { c.set(color); tint.push(c.r, c.g, c.b, clear); if (i && k) { const v = i * n + k; index.push(v - n - 1, v - n, v - 1, v - 1, v - n, v); } });
    this.at.setUsage(THREE.DynamicDrawUsage); shape.setAttribute('position', this.at); shape.setAttribute('color', new THREE.Float32BufferAttribute(tint, 4)); shape.setIndex(index);
    this.mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.visible = false;
  }
  /** out: how far it is, and left: how much of its height is left. */
  show(x: number, z: number, out: number, left: number, up: (x: number, z: number) => number) {
    this.mesh.visible = out > 0.05 && left > 0.01; if (!this.mesh.visible) return;
    for (let i = 0; i <= AROUND; i++) {
      const a = i / AROUND * TAU, tuft = Math.abs(Math.sin(a * TUFTS / 2)) ** 0.7, high = HIGH * left * (0.45 + 0.55 * tuft) * (0.85 + 0.15 * Math.sin(a * 7)), s = Math.sin(a), k = Math.cos(a);
      ([[out - 0.95 * left, 0.02], [out - 0.3 * left, high * 0.42], [out + 0.1 * tuft * left, high], [out, 0.02]] as const).forEach(([r, y], j) => { const d = Math.max(0, r), px = x + s * d, pz = z + k * d; this.at.setXYZ(i * CREST.length + j, px, y + up(px, pz), pz); });
    }
    this.at.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
/** What the bud draws while the staff twirls: where it was in the last LASTS seconds. */
interface Twirl { line: Ribbon; age: number; was: { p: THREE.Vector3; age: number }[] }
const LASTS = 0.2;
const camomile = () => join([
  part(new THREE.CylinderGeometry(0.03, 0.045, 0.74, 5), 0x6f8f3a, 0, 0.37),
  ...Array.from({ length: 9 }, (_, i) => part(new THREE.SphereGeometry(1, 7, 5).scale(0.1, 0.03, 0.19).rotateX(0.18).translate(0, 0.76, 0.27).rotateY(i / 9 * TAU), 0xfdf8e6)),
  part(put(new THREE.SphereGeometry(0.15, 10, 7), [0, 0.79, 0], [0, 0, 0], [1, 0.6, 1]), 0xe9b73c),
]);
const sow = (wide: number) => [...Array.from({ length: RIM }, (_, i) => ({ a: (i + 0.3 * Math.random()) / RIM * TAU, r: 0.96 })), ...Array.from({ length: INSIDE }, (_, i) => ({ a: i * 2.39996, r: 0.85 * Math.sqrt((i + 1.2) / (INSIDE + 1)) }))]
  .map(({ a, r }) => ({ x: Math.sin(a) * r * wide, z: Math.cos(a) * r * wide, far: r * wide, tall: TALL * (0.8 + 0.4 * Math.random()), turn: Math.random() * TAU }));

/** Green numbers. ADDS: what comes this soon after makes one number, in seconds. */
const STAYS = 1.1, ADDS = 0.55;
interface Count { on: number; much: number; age: number; x: number; y: number; z: number; big: boolean; sprite: THREE.Sprite }

function live(game: Game): Scene {
  const group = new THREE.Group(), batch = new Batch(leaf()), wreaths = new Map<number, Wreath>(), flights: { on: number; age: number; many: number }[] = [];
  const beams = new Map<number, Beam>(), slams = new Set<Slam>(), twirls = new Map<number, Twirl>(), counts: Count[] = [], flowers = new Batch(camomile(), true), a = new THREE.Vector3(), b = new THREE.Vector3(), words = new Map<string, THREE.SpriteMaterial>();
  group.add(batch.group, flowers.group);
  const at = (x: number, y: number, z: number, turn: number, tip: number, size: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tip, turn, 0, 'YXZ')), new THREE.Vector3().setScalar(Math.max(0.001, size)));
  const sizeOf = (imp: SeenImp) => kindOf(imp).power?.size ?? 1;
  /** On the mountain everything goes up and down with the ground. */
  const up = (x: number, z: number) => (game.land.beyond(x, z) ? aboveYou(x, z) : 0);
  const cut = (by: number) => { const v = beams.get(by); if (v) { for (const r of [v.line, v.light]) { group.remove(r.mesh); r.dispose(); } beams.delete(by); } };
  const rests = (by: number) => { const v = twirls.get(by); if (v) { group.remove(v.line.mesh); v.line.dispose(); twirls.delete(by); } };
  const over = (s: Slam) => { group.remove(s.wave.mesh); s.wave.dispose(); slams.delete(s); };
  const lit = (colors: readonly string[], order: number) => { const r = new Ribbon(colors, order); r.mesh.material.blending = THREE.AdditiveBlending; r.mesh.visible = false; group.add(r.mesh); return r; };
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
    welcome() { wreaths.clear(); flights.length = 0; for (const by of [...beams.keys()]) cut(by); for (const by of [...twirls.keys()]) rests(by); for (const s of [...slams]) over(s); for (const c of counts.splice(0)) group.remove(c.sprite); },
    news(news) {
      const m = news as HealerNews;
      switch (m.t) {
        case 'lights': wreaths.set(m.by, { on: m.on, age: 0, takes: m.ms / 1000 }); break;
        case 'healed': wreaths.delete(m.by); if (m.on !== undefined) flights.push({ on: m.on, age: 0, many: LEAVES }); break;
        case 'beat': {
          let b = beams.get(m.by);
          if (!b || b.ends >= 0) { cut(m.by); const to = fightOf(game).imps.get(m.on), light = lit(LIGHTS, 5), line = new Ribbon(SAPLING, 6); group.add(line.mesh); line.mesh.visible = false; beams.set(m.by, b = { line, light, on: m.on, since: 0, age: 0, beat: 9, ends: -1, x: to?.x ?? 0, y: 0.6, z: to?.z ?? 0 }); }
          b.on = m.on; b.age = 0;
          if (m.much) { b.beat = 0; count(m.on, m.much, false); }
          break;
        }
        case 'ends': { const b = beams.get(m.by); if (b && b.ends < 0) b.ends = 0; break; }
        case 'warns': TWIRLS.set(m.by, m.ms); rests(m.by); twirls.set(m.by, { line: lit(['#4c7a14', '#8fbf3c', '#eef7b0'], 6), age: 0, was: [] }); break;
        case 'slam': { const wave = new Wave(); group.add(wave.mesh); slams.add({ x: m.x, z: m.z, wide: m.wide, age: 0, waits: m.waits / 1000, runs: m.runs, wave, spots: sow(m.wide) }); break; }
        case 'pulse': {
          // What water mends is a small number, because it comes all the time.
          const quiet = !!m.quiet || fightOf(game).imps.get(m.by)?.kind === 'drizzlepot'; for (const [on, much] of m.to) count(on, much, !quiet, quiet);
          break;
        }
      }
    },
    frame(_now, elapsed) {
      const seconds = Math.min(elapsed, 100) / 1000, places: THREE.Matrix4[] = [], stand: THREE.Matrix4[] = [], { imps } = fightOf(game);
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
        const tip = tipOf(from), long = Math.hypot(v.x - tip.x, v.y - tip.y, v.z - tip.z), wave = v.beat < WAVE ? v.beat / WAVE : 9;
        a.set(tip.x, tip.y, tip.z); b.set(v.x, v.y, v.z);
        const path = (t: number) => new THREE.Vector3().lerpVectors(a, b, t), wide = (t: number) => THIN + SWELLS * Math.exp(-(((t - wave) * long / 0.42) ** 2));
        // It grows over there, and when it is over it lets go of the staff and follows.
        const head = clamp(v.since / GROWS), tail = v.ends < 0 ? 0 : clamp(v.ends / FADES);
        v.light.show(path, tail, head, t => LIGHT * wide(t), EYE); v.line.show(path, tail, head, wide, EYE);
      }
      for (const [by, w] of twirls) {
        const from = imps.get(by);
        w.age += seconds; for (const p of w.was) p.age += seconds;
        if (from?.state === 'tumble') { const { x, y, z } = tipOf(from); w.was.unshift({ p: new THREE.Vector3(x, y, z), age: 0 }); }
        w.was = w.was.filter(p => p.age < LASTS);
        if (!from || (from.state !== 'tumble' && w.age > 0.4 && !w.was.length)) { rests(by); continue; }
        w.line.mesh.visible = false;
        if (w.was.length > 2) { const curve = new THREE.CatmullRomCurve3(w.was.map(p => p.p)); w.line.show(t => curve.getPoint(t), 0, 1, t => 0.1 * (1 - t), EYE); }
      }
      for (const s of slams) {
        s.age += seconds;
        const out = (s.age - s.waits) * s.runs;
        if (s.age > s.waits + s.wide / s.runs + STANDS) { over(s); continue; }
        // It gets lower as it runs out.
        s.wave.show(s.x, s.z, out, clamp(out / 0.8) * (1 - smooth(clamp((out / s.wide - 0.72) / 0.32))), up);
        for (const c of s.spots) {
          // They fly out of the staff in a bow, turning over, and land just before the wave starts.
          const q = clamp(s.age / (s.waits * (0.55 + 0.45 * c.far / s.wide))), rang = s.age - s.waits - c.far / s.runs, x = s.x + c.x * q, z = s.z + c.z * q, high = (0.5 + 0.13 * c.far) * 4 * q * (1 - q);
          const bell = rang > 0 ? Math.exp(-rang * 5) * Math.sin(rang * 30) : 0, jump = rang > 0 ? Math.exp(-rang * 7) : 0, left = 1 - smooth(clamp((rang - STANDS * 0.45) / (STANDS * 0.55)));
          stand.push(at(x, up(x, z) + high + 0.18 * jump * Math.min(1, rang * 20), z, c.turn * 0.1 + 0.7, 0.45 + (1 - q) * 4 + 0.75 * bell, c.tall * (0.45 + 0.55 * q) * left * (1 + 0.45 * jump)));
        }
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
      batch.place(places); flowers.place(stand);
    },
  };
}
export const healer = { live } satisfies FeatureView;
