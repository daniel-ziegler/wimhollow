// What the elements of patches put on enemies: a look on the body that takes more of it with each stack (client/pack/worn.ts), flames that grow as wind stokes them, threads of shadow from one to the other, and what a hit sets off there.
// The rules are in rules/features/stacks.ts. The effects are those of client/pack/, drawn by elements.ts beside this.
import * as THREE from 'three';
import { mixed } from '../../../rules/elementals';
import { ELEMENT_IDS, type Element } from '../../../rules/patchwork';
import type { Mark, StacksNews } from '../../../rules/features/stacks';
import { elementsOf } from '../../elements';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import type { Effects } from '../../pack/fx';
import { tuned } from '../../tune';
import { airOf } from '../wind/wind';
import { FACING } from './combat';
import { middleOf } from './cores';
import { aboveYou } from '../mountain/ground';
import type { FeatureView, Scene } from './scene';

/** On the body, in milliseconds: how fast it comes, how long the last of it takes to go, and how much more shows for a moment when another stack comes. tall: of a boss. */
const BODY = { comes: 130, goes: 900, pulse: 0.22, beats: 260, tall: 2.7 };
/** Flames on whoever burns: how often new ones come, and how big they are with one stack, with five, and with all the wind there is. */
const FLAMES = { every: 230, lasts: 430, one: 0.26, five: 0.5, stoked: 0.95, gust: 640 };
/** A thread of shadow: how wide it is at first and at its strongest, how far it hangs, and how many pieces it has. */
const THREAD = { thin: 0.035, thick: 0.13, rim: 0.035, hangs: 0.22, pieces: 9 };
const TIES = 40;
/** Soft circles of light that run out over the ground from everyone who bursts, exactly as far as it hits. They are clearest close to the enemy. runs: how long one is on its way. rests: the time until the same enemy may send out the next. wide: of the line, in tiles. crowd: from so many at once on, each is fainter. */
export const CIRCLES = tuned('radiance_patch', 'Circles of light', { runs: 620, rests: 560, wide: 0.16, clear: 0.6 }, {
  runs: ['How long a circle is on its way, ms', 200, 1500], rests: ['Time until the next around the same enemy, ms', 100, 3000], wide: ['How wide its line is, in tiles', 0.04, 0.6], clear: ['How clear it is', 0, 1],
});
const CROWD = 3, MOST_CIRCLES = 48;
/** One flat square for each circle. aCircle: how far it reaches now, how clear it is, and how wide its line is, in tiles. */
function circles() {
  const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), own = new THREE.InstancedBufferAttribute(new Float32Array(MOST_CIRCLES * 3), 3);
  flat.setAttribute('aCircle', own);
  const mesh = new THREE.InstancedMesh(flat, new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    vertexShader: 'attribute vec3 aCircle; varying vec2 vAt; varying vec3 vCircle; void main() { vCircle = aCircle; vAt = position.xz * (aCircle.x + aCircle.z * 2.); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    // A line with a soft edge outside, and light that fades toward the enemy.
    fragmentShader: 'varying vec2 vAt; varying vec3 vCircle; void main() { float d = length(vAt) - vCircle.x, w = vCircle.z; float line = 1. - smoothstep(.25, 1., abs(d) / w); float glow = d < 0. ? .3 * exp(d / (w * 3.)) : 0.; float a = max(line, glow) * vCircle.y; if (a < .004) discard; gl_FragColor = vec4(mix(vec3(1., .85, .42), vec3(1., .98, .84), line), a); }' }), MOST_CIRCLES);
  mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; mesh.renderOrder = 2;
  return { mesh, own };
}
/** So many stacks take all of a body. */
const FULL = 5;
interface Has { element: Element; many: number; most: number; until: number; /** When the last one came. */ came: number }
interface On { mark: Mark; has: Has[]; body: ReturnType<typeof middleOf>; /** When its next flames come, and the next wind in them. */ flames: number; gust: number }
const AT = new THREE.Matrix4(), PLACE = new THREE.Vector3(), TURN = new THREE.Quaternion(), SIZE = new THREE.Vector3(), AHEAD = new THREE.Vector3(0, 0, 1), TO = new THREE.Vector3(), RIGHT = new THREE.Vector3(), HIGH = new THREE.Vector3();

class StackScene implements Scene {
  readonly group = new THREE.Group();
  private readonly elements; private readonly fight;
  /** The dark middle of all threads, and their bright rim behind it. */
  private readonly threads = [0x1d0b30, 0xb55cf0].map(color => { const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }), TIES * THREAD.pieces); m.frustumCulled = false; m.count = 0; m.visible = false; return m; });
  private readonly on = new Map<number, On>();
  private ties: { a: number; b: number; strong: number; shown: number }[] = [];
  /** Until when a hit runs along the threads of this one. */
  private readonly runs = new Map<number, number>();
  private readonly later: { at: number; run: () => void }[] = [];
  private readonly circles = circles();
  private lights: { id: number; x: number; z: number; reach: number; at: number; clear: number }[] = [];
  /** When each enemy may send out its next circle. */
  private readonly rests = new Map<number, number>();
  private now = performance.now();
  constructor(private readonly game: Game) {
    this.elements = elementsOf(game); this.fight = fightOf(game);
    this.elements.stacks = this.on;
    this.group.add(...this.threads, this.circles.mesh);
  }
  welcome() { this.on.clear(); this.elements.wears.clear(); this.ties = []; this.runs.clear(); this.later.length = 0; this.lights = []; this.rests.clear(); }
  private in(ms: number, run: () => void) { if (ms <= 0) run(); else this.later.push({ at: this.now + ms, run }); }
  private draw(element: Element, ms: number, draw: (fx: Effects) => void) { this.elements.drawn.push({ element, ms, draw }); }
  private body([id, x, z]: Mark) { return middleOf(this.game, this.group, id, x, z) ?? { at: () => ({ x, y: 0.7, z }), front: 0 }; }
  private person(id: number) { let last = { x: 0, y: 0.75, z: 0 }; return () => { const at = this.game.people.get(id)?.shown; if (at) last = { x: at.x, y: 0.75, z: at.z }; return last; }; }

  news(message: unknown) {
    const m = message as StacksNews, now = performance.now(); this.now = now;
    if (m.t === 'on') { this.shows(m, now); return; }
    // The server decides a blow before it lands on this screen.
    this.in(this.fight.untilContact(m.by, now, true), () => this.happens(m));
  }
  private shows(m: Extract<StacksNews, { t: 'on' }>, now: number) {
    const seen = new Set<number>();
    for (const { at, has } of m.on) {
      const [id] = at, was = this.on.get(id); seen.add(id);
      this.on.set(id, { flames: 0, gust: 0, ...was, mark: at, body: was?.body ?? middleOf(this.game, this.group, ...at), has: has.map(([element, many, ms, most]) => { const old = was?.has.find(h => h.element === element); return { element, many, most, until: now + ms, came: old && old.many >= many ? old.came : now }; }) });
      const fire = has.find(([e]) => e === 'fire');
      if (fire && id) { const ail = this.elements.ail(id); if (now >= ail.burnt) ail.burn = now; ail.burnt = now + fire[2]; }
    }
    for (const id of this.on.keys()) if (!seen.has(id)) { this.on.delete(id); const ail = this.elements.ails.get(id); if (ail) ail.burnt = Math.min(ail.burnt, now); }
    this.ties = m.ties.map(([a, b, strong]) => ({ a, b, strong, shown: this.ties.find(t => t.a === a && t.b === b)?.shown ?? 0 }));
  }

  private happens(m: Exclude<StacksNews, { t: 'on' }>) {
    switch (m.t) {
      case 'burst': {
        const struck = new Set(m.at.map(({ path }) => path[0]![0]));
        // One clean bolt from the sky for each, one shortly after the other. Those that are struck themselves don't get the jumps of the others on top.
        m.at.forEach(({ path }, n) => this.in(Math.min(180, n * 45), () => this.draw('lightning', 1400, fx => {
          const bodies = path.map(mark => this.body(mark)), first = bodies[0]!, { x, z } = first.at();
          fx.strike('lightning', x, z, 280, 1.25); fx.zap('lightning', first.at, 1.5, first.front);
          if (!n) fx.earth('lightning', x, z, 0.8);
          bodies.forEach((next, i) => { const from = bodies[i - 1]; if (from && !struck.has(path[i]![0])) fx.leap('lightning', from.at, next.at, { wait: 80 + i * 70, size: 1.2, front: Math.max(from.front, next.front), lands: () => this.draw('lightning', 300, f => f.zap('lightning', next.at, 1, next.front)) }); });
        })));
        break;
      }
      case 'shine': {
        const from = m.at.filter(({ at: [id] }) => (this.rests.get(id) ?? 0) <= this.now), faint = Math.min(1, Math.sqrt(CROWD / Math.max(1, m.at.length)));
        for (const { at, reach, many } of from) { const { x, z } = this.body(at).at(); this.rests.set(at[0], this.now + CIRCLES.rests); this.lights.push({ id: at[0], x, z, reach, at: this.now, clear: faint * (0.55 + 0.45 * Math.min(1, many / FULL)) }); }
        break;
      }
      case 'flare':
        // The flames on them go up all at once, higher with more stacks.
        m.at.forEach(({ at, many, of }, n) => this.in(n * 35, () => this.draw(of, 900, fx => {
          const b = this.body(at), { x, y, z } = b.at(), full = Math.min(1.6, many / FULL);
          fx.open(of, b.at, null, 0.5 + 0.35 * full, 0.35 + 0.4 * full, []); fx.lift(of, b.at, 3 + Math.round(5 * full), 650);
          if (!n) fx.flash(x, y, z, 0.3 + 0.3 * full);
        })));
        break;
      case 'share': this.runs.set(m.at[0], this.now + 260); break;
      case 'deep': {
        const b = this.body(m.at);
        if (m.part > 0.15) this.draw('shadow', 700, fx => { const { x, z } = b.at(); fx.open('shadow', b.at, null, 0.45 + 0.85 * m.part, 0.4 + 0.7 * m.part, []); if (m.part >= 1) fx.ring('shadow', x, z, 1.3, 0.2, 260); });
        break;
      }
      case 'heal': { const from = this.body(m.at), many = this.on.get(m.at[0])?.has.find(h => h.element === 'life')?.many ?? 1; this.draw('life', 900, fx => { for (const id of m.to) { fx.strand('life', from.at, this.person(id), { run: 140, stay: 130, go: 200, size: 0.45 + 0.12 * many, bow: 0.18, many: many > 3 ? 2 : 1 }); fx.lift('life', this.person(id), 1 + Math.round(many / 3), 700); } }); break; }
    }
  }

  /** Whoever burns has flames on them: more and bigger ones for each stack, and with wind they roar. */
  private burn(one: On, now: number) {
    const fire = one.has.find(h => h.element === 'fire'), wind = one.has.find(h => h.element === 'wind');
    if (!fire || !one.body || now < one.flames) return;
    const stoked = wind ? mixed(fire.many, wind.many) : 0, { at, front } = one.body, part = Math.min(1, (fire.many - 1) / 4), size = (FLAMES.one + (FLAMES.five - FLAMES.one) * part) * (1 + (FLAMES.stoked / FLAMES.five - 1) * Math.min(1.4, stoked)), many = 1 + Math.round(part + 2 * Math.min(1.5, stoked)), aside = 0.1 + front * 0.22;
    one.flames = now + FLAMES.every;
    this.draw('fire', 700, fx => { for (let i = 0; i < many; i++) { const a = i / many * 6.283 + now / 500, x = many > 1 ? Math.sin(a) * aside : 0, z = many > 1 ? Math.cos(a) * aside : 0; fx.mark('fire', x, 0.25, z, size, FLAMES.lasts, i * 40, () => at()); } if (stoked > 0.5) { const p = at(); fx.spark('fire', p); fx.gleam({ ...p, y: 0.6 }, stoked); } });
    if (stoked && now > one.gust) { one.gust = now + FLAMES.gust; const { x, z } = at(); airOf(this.game).burst({ element: 'wind', x, z, from: 0.5 + 0.8 * Math.min(1, stoked), far: 0.2, at: now, ends: now + 300, inward: true, air: 0.35 + 0.6 * Math.min(1, stoked), things: 0.25 }); }
  }

  frame(now: number, elapsedMs: number) {
    this.now = now;
    for (const o of this.later.filter(o => o.at <= now)) { this.later.splice(this.later.indexOf(o), 1); o.run(); }
    const { wears } = this.elements;
    TO.set(0, 0, 1).applyQuaternion(FACING); RIGHT.set(1, 0, 0).applyQuaternion(FACING); HIGH.set(0, 1, 0).applyQuaternion(FACING);
    for (const [id, one] of this.on) {
      const imp = id ? this.fight.imps.get(id) : undefined;
      if (id && (!imp || imp.state === 'dead')) continue;
      // The picture of an enemy may come a moment after the news about it.
      one.body ??= middleOf(this.game, this.group, ...one.mark);
      if (!one.body) continue;
      this.burn(one, now);
      if (!wears.has(id)) wears.set(id, { has: ELEMENT_IDS.map(() => 0), stoked: 0, x: 0, y: 0, z: 0, tall: id ? Math.min(1.7, Math.max(0.75, one.body.at().y * 2.1)) : BODY.tall });
    }
    for (const [id, own] of wears) {
      const one = this.on.get(id), { x, z } = (id ? this.fight.imps.get(id) : this.fight.boss) ?? own, ease = 1 - Math.exp(-Math.min(100, elapsedMs) / BODY.comes);
      own.x = x; own.z = z; own.y = this.game.land.beyond(x, z) ? aboveYou(x, z) : 0;
      ELEMENT_IDS.forEach((e, i) => {
        const h = one?.has.find(h => h.element === e), to = h ? Math.min(1.35, h.many / FULL) * Math.min(1, Math.max(0, h.until - now) / BODY.goes) + BODY.pulse * Math.max(0, 1 - (now - h.came) / BODY.beats) : 0;
        own.has[i]! += (to - own.has[i]!) * ease;
      });
      const [fire, wind] = (['fire', 'wind'] as const).map(e => one?.has.find(h => h.element === e)?.many ?? 0) as [number, number];
      own.stoked += (mixed(fire, wind) - own.stoked) * ease;
      if (!one && own.has.every(n => n < 0.01)) wears.delete(id);
    }
    this.tie(now, Math.min(100, elapsedMs) / 1000);
    this.shine(now);
  }
  private shine(now: number) {
    this.lights = this.lights.filter(l => now - l.at < CIRCLES.runs).slice(-MOST_CIRCLES);
    for (const [id, until] of this.rests) if (until < now) this.rests.delete(id);
    const { mesh, own } = this.circles;
    this.lights.forEach((l, i) => {
      const t = (now - l.at) / CIRCLES.runs, reach = 0.35 + (l.reach - 0.35) * (1 - (1 - t) ** 2), wide = CIRCLES.wide, half = reach + wide * 2, y = this.game.land.beyond(l.x, l.z) ? aboveYou(l.x, l.z) : 0;
      mesh.setMatrixAt(i, AT.makeScale(half, 1, half).setPosition(l.x, y + 0.045, l.z)); own.setXYZ(i, reach, l.clear * CIRCLES.clear * Math.min(1, t * 8) * (1 - t) ** 0.7, wide);
    });
    mesh.count = this.lights.length; mesh.visible = mesh.count > 0;
    if (mesh.count) { mesh.instanceMatrix.needsUpdate = true; own.needsUpdate = true; }
  }
  /** The threads between enemies. They grow thicker with their bond, and a hit runs along them as a thicker place. */
  private tie(now: number, seconds: number) {
    const [dark, rim] = this.threads as unknown as [THREE.InstancedMesh, THREE.InstancedMesh]; let n = 0;
    for (const t of this.ties.slice(0, TIES)) {
      const from = this.on.get(t.a)?.body, to = this.on.get(t.b)?.body; if (!from || !to) continue;
      t.shown += (t.strong - t.shown) * Math.min(1, seconds * 4);
      const a = from.at(), b = to.at(), runs = Math.max(this.runs.get(t.a) ?? 0, this.runs.get(t.b) ?? 0) - now, wide = THREAD.thin + (THREAD.thick - THREAD.thin) * t.shown;
      const spot = (q: number) => new THREE.Vector3(a.x + (b.x - a.x) * q, a.y + (b.y - a.y) * q - THREAD.hangs * 4 * q * (1 - q) + 0.05 * Math.sin(q * 9 + now / 180 + t.a), a.z + (b.z - a.z) * q);
      let last = spot(0);
      for (let i = 1; i <= THREAD.pieces; i++) {
        const next = spot(i / THREAD.pieces), way = next.clone().sub(last), long = way.length(), q = (i - 0.5) / THREAD.pieces, bulge = runs > 0 ? 1 + 1.6 * Math.exp(-40 * (((this.runs.get(t.a) ?? 0) > now ? q : 1 - q) - (1 - runs / 260)) ** 2) : 1;
        // It lies across the view, and is thinner in its middle.
        const angle = Math.atan2(way.dot(HIGH), way.dot(RIGHT)), w = wide * bulge * (0.7 + 0.6 * Math.abs(q - 0.5));
        PLACE.copy(last).add(next).multiplyScalar(0.5); TURN.setFromAxisAngle(AHEAD, angle).premultiply(FACING);
        const flat = Math.hypot(way.dot(HIGH), way.dot(RIGHT)) + Math.min(0.03, long * 0.2);
        dark.setMatrixAt(n, AT.compose(PLACE, TURN, SIZE.set(flat, w, 1)));
        rim.setMatrixAt(n++, AT.compose(PLACE.addScaledVector(TO, -0.03), TURN, SIZE.set(flat, w + 2 * THREAD.rim, 1)));
        last = next;
      }
    }
    for (const [id, until] of this.runs) if (until < now) this.runs.delete(id);
    for (const mesh of this.threads) { mesh.count = n; mesh.visible = n > 0; if (n) mesh.instanceMatrix.needsUpdate = true; }
  }
}

export const stacks = { live: game => (game.gear ? new StackScene(game) : { group: new THREE.Group() }) } satisfies FeatureView;
