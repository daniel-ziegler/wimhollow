// What the elements of patches put on enemies: a look on the body that takes more of it with each stack (client/pack/worn.ts), flames that grow as wind stokes them, and what a hit sets off there.
// The rules are in rules/features/stacks.ts. The effects are those of client/pack/, drawn by elements.ts beside this.
import * as THREE from 'three';
import { ELEMENTALS, mixed } from '../../../rules/elementals';
import { isWinding, kindOf } from '../../../rules/features/kinds';
import { ELEMENT_IDS, type Element } from '../../../rules/patchwork';
import type { Mark, StacksNews } from '../../../rules/features/stacks';
import { elementsOf } from '../../elements';
import { fightOf, type SeenImp } from '../../fight';
import type { Game } from '../../game';
import type { Effects } from '../../pack/fx';
import { tuned } from '../../tune';
import { airOf } from '../wind/wind';
import { middleOf } from './cores';
import { aboveYou } from '../mountain/ground';
import type { FeatureView, Scene } from './scene';

/** On the body, in milliseconds: how fast it comes, how long the last of it takes to go, and how much more shows for a moment when another stack comes. tall: of a boss. */
const BODY = { comes: 130, goes: 900, pulse: 0.22, beats: 260, tall: 2.7 };
/** Flames on whoever burns: how often new ones come, and how big they are with one stack, with five, and with all the wind there is. */
const FLAMES = { every: 230, lasts: 430, one: 0.26, five: 0.5, stoked: 0.95, gust: 640 };
/** So many stacks take all of a body: as many as there can be without any patch for that. */
const FULL = 5;
const fullOf = (element: Element) => ELEMENTALS[element].most;
/** The dark pool under whoever takes more Shadow damage from you. It reaches further and gets darker with more stacks. */
const POOL = tuned('shadow_patch', 'Dark pool under whoever takes more', { least: 0.55, most: 1.15, dark: 0.85, rim: 0.8, comes: 160 }, { least: ['How wide with few stacks, in tiles', 0.2, 2], most: ['How wide when full, in tiles', 0.3, 3], dark: ['How dark it is', 0, 1], rim: ['How bright its edge is', 0, 1], comes: ['How fast it comes and goes, ms', 40, 600] });
/** Air that closes around an enemy whose attack the wind holds back, so that people see why it takes longer: how often, how long each goes on, and how far out it begins, for each tile of a small enemy's width. A boss is only held back between its attacks, so around it the air goes by more slowly, all the time. In milliseconds and tiles. */
const HOLDS = { every: 380, lasts: 420, from: 0.45, far: 1.15, boss: 2.1, seldom: 1000, air: 0.9, things: 0.35 };
/** How far shadow takes the body of whoever takes more. Nobody else wears any: their stacks only show in the symbol over their head. */
const WRAP = tuned('shadow_patch', 'Shadow on whoever takes more', { least: 0.4, most: 1.2 }, { least: ['How far it takes the body with few stacks', 0, 1.35], most: ['How far when full', 0, 1.35] });
const MOST_POOLS = 24;
/** One flat square for each. aPool: how full they are, how much of it is there, and a number of its own. */
function pools() {
  const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), own = new THREE.InstancedBufferAttribute(new Float32Array(MOST_POOLS * 3), 3), uniforms = { uTime: { value: 0 }, uDark: { value: 0 }, uRim: { value: 0 } };
  flat.setAttribute('aPool', own);
  const mesh = new THREE.InstancedMesh(flat, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms,
    vertexShader: 'attribute vec3 aPool; varying vec2 vAt; varying vec3 vPool; void main() { vPool = aPool; vAt = position.xz * 1.25; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    // Nearly black in the middle, then violet, and light pink where it frays into tongues that lick outward.
    fragmentShader: /* glsl */`uniform float uTime, uDark, uRim; varying vec2 vAt; varying vec3 vPool;
float dot2(vec2 i) { return fract(sin(dot(i, vec2(127.1, 311.7)))*43758.5453); }
float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(dot2(i), dot2(i + vec2(1., 0.)), f.x), mix(dot2(i + vec2(0., 1.)), dot2(i + 1.), f.x), f.y); }
void main() { float r = length(vAt), t = uTime + vPool.z*7.; vec2 way = vAt/max(r, .001);
  float n = cloud(way*3.4 + r*1.2 + vec2(0., -t*.35) + vPool.z)*.6 + cloud(way*7.5 + vec2(r*2. - t*.8, vPool.z))*.4;
  float d = r/(.62 + .62*n), there = 1. - smoothstep(.84, 1., d), pale = smoothstep(.58, .86, d), mid = smoothstep(.3, .72, d);
  vec3 c = mix(mix(vec3(.045, .02, .1), vec3(.4, .13, .62), mid), vec3(.93, .62, .95), pale*uRim);
  float o = there*mix(uDark, uDark*.75, pale)*(.75 + .25*vPool.x)*vPool.y; if (o < .004) discard; gl_FragColor = vec4(c, o); }` }), MOST_POOLS);
  mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; mesh.renderOrder = 1;
  return { mesh, own, uniforms };
}
interface Has { element: Element; many: number; most: number; until: number; /** When the last one came. */ came: number }
interface On { mark: Mark; has: Has[]; /** Whether it takes more from your hits. */ bonus: boolean; body: ReturnType<typeof middleOf>; /** When its next flames come, and the next wind in them. */ flames: number; gust: number }
interface Shown { at: Mark; bonus: boolean; has: Omit<Has, 'came'>[] }
const AT = new THREE.Matrix4();

class StackScene implements Scene {
  readonly group = new THREE.Group();
  private readonly elements; private readonly fight;
  private readonly on = new Map<number, On>();
  private readonly later: { at: number; run: () => void }[] = [];
  private readonly pools = pools();
  /** How much of a pool is under each enemy right now, and how full it is. */
  private readonly under = new Map<number, { there: number; full: number }>();
  /** The last news about what everyone shares, and about what is only yours. */
  private shared: Shown[] = []; private mine: Shown[] = [];
  private now = performance.now(); /** When the next ring of light may come. */ private rings = 0;
  constructor(private readonly game: Game) {
    this.elements = elementsOf(game); this.fight = fightOf(game);
    this.elements.stacks = this.on;
    this.group.add(this.pools.mesh);
  }
  welcome() { this.shared = []; this.mine = []; this.under.clear(); this.on.clear(); this.elements.wears.clear(); this.later.length = 0; }
  private in(ms: number, run: () => void) { if (ms <= 0) run(); else this.later.push({ at: this.now + ms, run }); }
  private draw(element: Element, ms: number, draw: (fx: Effects) => void) { this.elements.drawn.push({ element, ms, draw }); }
  private body([id, x, z]: Mark) { return middleOf(this.game, this.group, id, x, z) ?? { at: () => ({ x, y: 0.7, z }), front: 0 }; }
  private person(id: number) { let last = { x: 0, y: 0.75, z: 0 }; return () => { const at = this.game.people.get(id)?.shown; if (at) last = { x: at.x, y: 0.75, z: at.z }; return last; }; }

  news(message: unknown) {
    const m = message as StacksNews, now = performance.now(); this.now = now;
    if (m.t === 'on') { this.shared = m.on.map(({ at, has }) => ({ at, bonus: false, has: has.map(([element, many, ms, most]) => ({ element, many, most, until: now + ms })) })); this.shows(now); return; }
    if (m.t === 'marks') { this.mine = m.on.map(({ at, many, ms, most, bonus }) => ({ at, bonus, has: [{ element: m.of, many, most, until: now + ms }] })); this.shows(now); return; }
    // The server decides a blow before it lands on this screen.
    this.in(m.t === 'copy' ? 0 : this.fight.untilContact(m.by, now, true), () => this.happens(m));
  }
  private shows(now: number) {
    const all = new Map<number, Shown>();
    for (const s of [...this.shared, ...this.mine]) { const was = all.get(s.at[0]); all.set(s.at[0], was ? { at: s.at, bonus: was.bonus || s.bonus, has: [...was.has, ...s.has] } : s); }
    const seen = new Set<number>();
    for (const { at, has, bonus } of all.values()) {
      const [id] = at, was = this.on.get(id); seen.add(id);
      this.on.set(id, { flames: 0, gust: 0, ...was, mark: at, bonus, body: was?.body ?? middleOf(this.game, this.group, ...at), has: has.map(h => { const { element, many } = h, old = was?.has.find(h => h.element === element); return { ...h, came: old && old.many >= many ? old.came : now }; }) });
      const fire = has.find(h => h.element === 'fire');
      if (fire && id) { const ail = this.elements.ail(id); if (now >= ail.burnt) ail.burn = now; ail.burnt = fire.until; }
    }
    for (const id of this.on.keys()) if (!seen.has(id)) { this.on.delete(id); const ail = this.elements.ails.get(id); if (ail) ail.burnt = Math.min(ail.burnt, now); }
  }

  private happens(m: Exclude<StacksNews, { t: 'on' | 'marks' }>) {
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
      case 'shine':
        // One ring over the ground as far as it shines, but not with every hit, or they would never stop. Everything else is on the bodies.
        if (this.now < this.rings) break;
        this.rings = this.now + 2800;
        this.draw('radiance', 900, fx => { const { at, reach, many } = m.at[0]!, { x, z } = this.body(at).at(); fx.ring('radiance', x, z, 0.3, reach, 260 + 200 * Math.min(1, many / 5)); });
        break;
      case 'flare':
        // The flames on them go up all at once, higher with more stacks.
        m.at.forEach(({ at, many, of }, n) => this.in(n * 35, () => this.draw(of, 900, fx => {
          const b = this.body(at), { x, y, z } = b.at(), full = Math.min(1.6, many / FULL);
          fx.open(of, b.at, null, 0.5 + 0.35 * full, 0.35 + 0.4 * full, []); fx.lift(of, b.at, 3 + Math.round(5 * full), 650);
          if (!n) fx.flash(x, y, z, 0.3 + 0.3 * full);
        })));
        break;
      // Where a clone strikes: a dark cut, bigger with more stacks.
      case 'copy': { const b = this.body(m.at); this.draw('shadow', 500, fx => fx.open('shadow', b.at, null, 0.35 + 0.35 * m.part, 0.3 + 0.35 * m.part, [])); break; }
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
    for (const [id, one] of this.on) {
      const imp = id ? this.fight.imps.get(id) : undefined;
      if (id && (!imp || imp.state === 'dead')) continue;
      // The picture of an enemy may come a moment after the news about it.
      one.body ??= middleOf(this.game, this.group, ...one.mark);
      if (!one.body) continue;
      this.burn(one, now); this.hold(one, now, imp);
      if (!wears.has(id)) wears.set(id, { has: ELEMENT_IDS.map(() => 0), stoked: 0, x: 0, y: 0, z: 0, tall: id ? Math.min(1.7, Math.max(0.75, one.body.at().y * 2.1)) : BODY.tall });
    }
    for (const [id, own] of wears) {
      const one = this.on.get(id), { x, z } = (id ? this.fight.imps.get(id) : this.fight.boss) ?? own, ease = 1 - Math.exp(-Math.min(100, elapsedMs) / BODY.comes);
      own.x = x; own.z = z; own.y = this.game.land.beyond(x, z) ? aboveYou(x, z) : 0;
      ELEMENT_IDS.forEach((e, i) => {
        const marks = !!ELEMENTALS[e].hold.marks, h = marks && !one?.bonus ? undefined : one?.has.find(h => h.element === e), to = h ? (marks ? WRAP.least + (WRAP.most - WRAP.least) * Math.min(1, h.many / h.most) : Math.min(1.35, h.many / fullOf(e))) * Math.min(1, Math.max(0, h.until - now) / BODY.goes) + BODY.pulse * Math.max(0, 1 - (now - h.came) / BODY.beats) : 0;
        own.has[i]! += (to - own.has[i]!) * ease;
      });
      const [fire, wind] = (['fire', 'wind'] as const).map(e => one?.has.find(h => h.element === e)?.many ?? 0) as [number, number];
      own.stoked += (mixed(fire, wind) - own.stoked) * ease;
      if (!one && own.has.every(n => n < 0.01)) wears.delete(id);
    }
    this.pool(now, elapsedMs);
  }
  private hold(one: On, now: number, imp?: SeenImp) {
    const wind = one.has.find(h => ELEMENTALS[h.element].hold.slows), { boss } = this.fight;
    if (!wind || now < one.gust || now > wind.until || (imp ? !isWinding(imp.state) || imp.held > 0.97 : !boss || boss.resting)) return;
    const by = imp ?? boss!, wide = imp ? kindOf(imp).target / 0.45 : HOLDS.boss, strong = Math.min(1, wind.many / wind.most);
    one.gust = now + (imp ? HOLDS.every : HOLDS.seldom);
    airOf(this.game).burst({ element: 'wind', x: by.x, z: by.z, by, from: HOLDS.from * wide, far: HOLDS.far * wide, at: now, ends: now + HOLDS.lasts, inward: true, high: 0.55 * wide, air: HOLDS.air * (0.4 + 0.6 * strong), things: HOLDS.things * strong });
  }
  private pool(now: number, elapsedMs: number) {
    const { mesh, own, uniforms } = this.pools, ease = 1 - Math.exp(-Math.min(100, elapsedMs) / POOL.comes); let n = 0;
    for (const [id, one] of this.on) if (one.bonus && !this.under.has(id)) this.under.set(id, { there: 0, full: 0 });
    for (const [id, u] of this.under) {
      const one = this.on.get(id), h = one?.bonus ? one.has.find(h => ELEMENTALS[h.element].hold.marks) : undefined, imp = id ? this.fight.imps.get(id) : undefined, at = id ? imp : this.fight.boss, there = h && at && imp?.state !== 'dead' ? Math.min(1, Math.max(0, h.until - now) / BODY.goes) : 0;
      u.there += (there - u.there) * ease; if (h) u.full += (Math.min(1, h.many / h.most) - u.full) * ease;
      if (!at || !there && u.there < 0.02) { this.under.delete(id); continue; }
      if (n >= MOST_POOLS) continue;
      const wide = (POOL.least + (POOL.most - POOL.least) * u.full) * (imp ? kindOf(imp).power?.size ?? 1 : 1.9) * (0.6 + 0.4 * u.there), y = this.game.land.beyond(at.x, at.z) ? aboveYou(at.x, at.z) : 0;
      mesh.setMatrixAt(n, AT.makeScale(wide * 1.25, 1, wide * 1.25).setPosition(at.x, y + 0.04, at.z)); own.setXYZ(n++, u.full, u.there, id % 13);
    }
    uniforms.uTime.value = now / 1000 % 1000; uniforms.uDark.value = POOL.dark; uniforms.uRim.value = POOL.rim;
    mesh.count = n; mesh.visible = n > 0; if (n) { mesh.instanceMatrix.needsUpdate = true; own.needsUpdate = true; }
  }
}

export const stacks = { live: game => (game.gear ? new StackScene(game) : { group: new THREE.Group() }) } satisfies FeatureView;
