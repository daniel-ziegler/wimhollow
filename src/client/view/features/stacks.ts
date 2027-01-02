// What the elements of patches put on enemies: a look on the body that takes more of it with each stack (client/pack/worn.ts), flames that grow as wind stokes them, and what a hit sets off there.
// The rules are in rules/features/stacks.ts. The effects are those of client/pack/, drawn by elements.ts beside this.
import { HEAT, VERBS } from '../../../rules/element-verbs';
import { hueOf, largerAt } from '../../pack/heat';
import { buildsNow } from '../../builds';
import * as THREE from 'three';
import { BLAZE, isBase } from '../../../rules/element-tricks';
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
import { lightUp } from '../body-light';
import { BODIES, ElementBodies, hasBody } from './element-bodies';
import { CalmFlames } from './calm-flame';
import { SharedLights } from './shared-light';
import { tricksOf } from '../../tricks';
import { Hoops } from './hoops';
import { bridgeHigh } from '../decks';
import { aboveYou } from '../mountain/ground';
import type { FeatureView, Scene } from './scene';
import { BIG_BOSS, legible } from '../../legible';
import { carry, hush, onEnemy, share } from '../../others';
import { isMarked, leading, onFoes, spares, WORN } from '../../on-foes';

/** On the body, in milliseconds: how fast it comes, how long the last of it takes to go, and how much more shows for a moment when another stack comes. tall: of a boss. */
/** On trial: with so much Glow about two thirds of a body shine (pack/worn.ts), and how much more for a moment with each hit. */
const GLOWS = { per: 11, beat: 0.09 };
/** How far Glow has come, from 0 to 1. It has no most, so it goes on for ever, in smaller and smaller steps. */
const glowOf = (many: number) => 1 - Math.exp(-many / GLOWS.per);
const BODY = { comes: 130, goes: 900, pulse: 0.22, beats: 260, tall: 2.7 };
/** Flames on whoever burns: how often new ones come, and how big they are with one stack, with five, and with all the wind there is. */
const FLAMES = { every: 230, lasts: 430, one: 0.26, five: 0.5, stoked: 0.95, gust: 640 };
/** Light that runs out over the ground from everyone who bursts: a ring with small stars on it, and behind it a net of uneven cells in the floor that lights up and is gone at once. It heads for as far as it hits, but fades to nothing before it is there, or a crowd would be nothing but light. The last blow of a combo makes a big one. All of one blow share a net that lies still in the land, and the next blow has another. runs: how long one is on its way. ends: which part of the way it can be seen for. mess: 0 is a tidy grid. rests: the time until the same enemy may send out the next, unless it has more stacks by then. The ring has one star for each stack and reaches just as far with any number, because the light does. With one it is a thin line, the net fills up with every stack, and all that there can be bring rays. least: how much of the light one stack has. core: at the moment of the damage, the cells of the net right around the enemy fill with light for a moment, so that people see that they set it off, while everything further out stays faint. */
export const CIRCLES = tuned('radiance_patch', 'Circles of light', { runs: 400, rests: 560, clear: 0.6, net: 0.9, ends: 0.85, cell: 0.5, mess: 0.85, least: 0.4, beams: 0.45, core: 0.95, coreWide: 1.15, coreMs: 270 }, {
  runs: ['How long a circle is on its way, ms', 200, 1500], rests: ['Time until the next around the same enemy, ms', 100, 3000], clear: ['How clear it is', 0, 1], net: ['How clear the net on the floor is', 0, 1], ends: ['Where it has faded to nothing, as a part of how far it hits', 0.3, 1], cell: ['How big the cells of the net are, in tiles', 0.15, 1.2], mess: ['How messy the net is', 0, 1],
  least: ['How much of the light one stack has, as a part of five', 0, 1], beams: ['How long the rays with five stacks are, in tiles', 0, 1.5],
  core: ['Flash around the enemy: how clear', 0, 1], coreWide: ['Flash around the enemy: how wide, in tiles', 0.3, 2.5], coreMs: ['Flash around the enemy: how long, ms', 60, 600],
});
/** spills: the net goes on so many times as far as the light hits, only fainter. */
export const BIG = tuned('radiance_patch', 'The big one, at the end of a combo', { runs: 580, clear: 0.7, net: 0.85, spills: 1.35, rays: 0.6 }, {
  runs: ['How long it is on its way, ms', 300, 2500], clear: ['How clear it is', 0, 1], net: ['How clear the net on the floor is', 0, 1], spills: ['How far the net goes on beyond the ring, times', 1, 2.5], rays: ['How long its rays are, in tiles', 0, 2],
});
const CROWD = 3, MOST_CIRCLES = 48;
/** How much of the dark cut of a clone shows on an enemy. Its blade and the number say that it hit, and whole cuts followed each other so fast that they hid whoever they hit. */
const COPY = 0.3;
/** One flat square for each. aLight: how far it hits, how far it is on its way from 0 to 1, how clear, and how big from 0 to 1. aNet: how clear its net is, two numbers of its own, and how many stacks went off. */
function circles() {
  const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), light = new THREE.InstancedBufferAttribute(new Float32Array(MOST_CIRCLES * 4), 4), net = new THREE.InstancedBufferAttribute(new Float32Array(MOST_CIRCLES * 4), 4), uniforms = { uBeams: { value: 0.4 }, uCell: { value: 0.4 }, uSpills: { value: 1.6 }, uRays: { value: 0.8 }, uEnds: { value: 1 }, uMess: { value: 0 }, uCore: { value: new THREE.Vector4() } };
  flat.setAttribute('aLight', light); flat.setAttribute('aNet', net);
  const mesh = new THREE.InstancedMesh(flat, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms,
    vertexShader: `attribute vec4 aLight, aNet; varying vec2 vAt, vLand; varying vec4 vNet; varying vec4 vLight;
void main() { vLight = aLight; vNet = aNet; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.), middle = modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.); vLand = w.xz; vAt = w.xz - middle.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uCell, uSpills, uRays, uBeams, uEnds, uMess; uniform vec4 uCore; varying vec2 vAt, vLand; varying vec4 vNet; varying vec4 vLight;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
// Where the middle of a cell is.
vec2 seat(vec2 i) { return .5 + (vec2(hash(i), hash(i + 31.7)) - .5) * uMess; }
// A small star with four points.
float star(vec2 p, float size) { p = abs(p) / size; return smoothstep(1., .5, pow(p.x, .62) + pow(p.y, .62)); }
void main() {
  float reach = vLight.x, t = vLight.y, big = vLight.w, d = length(vAt), a = atan(vAt.y, vAt.x), goes = 1. - (1. - t) * (1. - t), now = .35 + (reach - .35) * goes, off = d - now;
  // Gone before it is there, and before its time is up.
  float ends = (1. - smoothstep(uEnds * .45, uEnds, now / reach)) * (1. - smoothstep(.6, .95, t)), there = smoothstep(.3, .6, goes);
  // The ring, thin and bright, with soft light behind it.
  float has = clamp(vNet.w, 1., 8.), full = clamp((has - 1.)/4., 0., 1.), five = step(4.5, has), wide = mix(.03, .07, full) + .03*big, line = 1. - smoothstep(wide * .4, wide, abs(off)), glow = off < 0. ? exp(off * mix(mix(6., 2.6, full), 1.9, big)) * mix(.2, .45, full) : exp(-off * 9.) * .35;
  // One star for each stack rides on it. The big one has a smaller one between every two. They turn a little on their way.
  float many = has * (1. + big), turn = a + vNet.y + t * .5, slot = floor(turn / 6.2832 * many), mid = (fract(turn / 6.2832 * many) - .5) * 6.2832 / many * d, odd = big * mod(slot, 2.);
  float stars = star(vec2(mid, off), mix(.62, .75, full) * (1. - .35 * odd));
  // Five stacks bring rays, which taper outward, and so does the big one.
  float out_ = off / max(.05, mix(uBeams, uRays * mix(.4, 1., full), big) * there * (1. - .45 * odd)), ray = max(big, five) * there * step(0., off) * smoothstep(1., 0., out_ + abs(mid) / (.13 * max(.05, 1. - out_))) * .8;
  // The net: uneven cells, bent by noise, with lines that are thick here and gone there. Each lights up as the ring comes by, some more than others, and goes out quickly.
  float all = reach * mix(1., uSpills, big), last = all * mix(uEnds, 1., big * .5), net = 0., lit = 0.;
  // The flash right around the enemy: whole cells of that net fill with light at once, the nearest ones brightest, and go out one after the other.
  float k = t / mix(uCore.z, uCore.w, big), size = uCore.y * mix(1., 1.35, big) * mix(.8, 1., full), core = 0., hot = 0.; bool flashes = k < 1. && uCore.x > 0. && d < size + uCell * 1.5;
  // Nothing of the net is lit before the ring has come by.
  float came = t - (1. - sqrt(max(0., 1. - min(1., d / all)))) * .7;
  if (d < last && ((vNet.x > 0. && came > 0.) || flashes)) {
    vec2 p = vLand / uCell + vNet.z; p += (vec2(cloud(p * 1.3), cloud(p * 1.3 + 57.)) - .5) * uMess * .9;
    vec2 i = floor(p), f = fract(p), to = vec2(0.), id = i; float near = 9., edge = 9.; vec2 seats[9];
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = vec2(float(x), float(y)), v = c + seat(i + c) - f; seats[y*3 + x + 4] = v; float l = dot(v, v); if (l < near) { near = l; to = v; id = i + c; } }
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 v = seats[y*3 + x + 4], e = v - to; if (dot(e, e) > .0001) edge = min(edge, dot(.5 * (to + v), normalize(e))); }
    float own = hash(id + 9.), rough = cloud(p * 2.1 + 13.), thick = mix(.09, .03 + .2 * rough, uMess), web = edge < thick ? (1. - smoothstep(thick * .4, thick, edge)) * mix(1., smoothstep(.2, .55, cloud(p * .9 + 91.)), uMess) : 0.;
    float since = came - own * .08 * uMess; lit = since < 0. ? 0. : exp(-since * mix(4.5, 4., big)) * smoothstep(0., .04, since);
    float cell = smoothstep(.72, 1., own) * smoothstep(0., .25, edge) * .35;
    if (flashes) {
      float far = length(vAt + to * uCell) / size, goes_ = .5 + .5 * own - .25 * far, on = step(far, 1.) * smoothstep(0., .08, k - far * .12) * (1. - smoothstep(goes_ - .12, goes_ + .12, k));
      hot = step(far, .62); core = on * mix(.72, 1., hot) * mix(.72, 1., smoothstep(.02, .06, edge)) * uCore.x * mix(.82, 1., full);
    }
    net = (web * mix(1., .45 + .55 * own, uMess) + cell) * lit * (1. - smoothstep(last * .5, last, d)) * vNet.x * smoothstep(1., .75, t);
  }
  float shine = max(max(line, stars * mix(2.1, 1., full)), max(glow, ray)) * vLight.z * ends * smoothstep(0., .06, t), o = 1. - (1. - shine) * (1. - net);
  vec3 color = mix(vec3(1., .8, .3), vec3(1., .985, .87), clamp(max(max(line, stars), max(ray, lit * lit * .7)), 0., 1.));
  color = mix(color, mix(vec3(1., .85, .42), vec3(1., .97, .8), hot), core); o = 1. - (1. - o) * (1. - core);
  if (o < .004) discard;
  gl_FragColor = vec4(color, o); }` }), MOST_CIRCLES);
  // Under every warning of an enemy.
  mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; mesh.renderOrder = -6;
  return { mesh, light, net, uniforms };
}
/** So many stacks take all of a body: as many as there can be without any patch for that. */
const FULL = 5;
const fullOf = (element: Element) => (element === 'fire' && isBase() ? BLAZE.most : ELEMENTALS[element].most);
/** The dark pool under whoever takes more Shadow damage from you. It reaches further and gets darker with more stacks. */
export const POOL = tuned('shadow_patch', 'Dark pool under whoever takes more', { least: 0.55, most: 1.15, dark: 0.85, rim: 0.8, comes: 160 }, { least: ['How wide with few stacks, in tiles', 0.2, 2], most: ['How wide when full, in tiles', 0.3, 3], dark: ['How dark it is', 0, 1], rim: ['How bright its edge is', 0, 1], comes: ['How fast it comes and goes, ms', 40, 600] });
/** Air that closes around an enemy whose attack the wind holds back, so that people see why it takes longer: how often, how long each goes on, and how far out it begins, for each tile of a small enemy's width. A boss is only held back between its attacks, so around it the air goes by more slowly, all the time. In milliseconds and tiles. */
const HOLDS = { every: 380, lasts: 420, from: 0.45, far: 1.15, boss: 2.1, seldom: 1000, air: 0.9, things: 0.35 };
/** How far shadow takes the body of whoever takes more. Nobody else wears any: their stacks only show in the symbol over their head. */
const WRAP = tuned('shadow_patch', 'Shadow on whoever takes more', { least: 0.4, most: 1.2 }, { least: ['How far it takes the body with few stacks', 0, 1.35], most: ['How far when full', 0, 1.35] });
/** On trial (rules/element-tricks.ts): how far Shadow has climbed up an enemy with so many stacks. It has no most, and a fast weapon holds it at 4 to 8, so the first ones count the most: they have to be told apart. beat: how far it jumps with each new one. */
/** On trial: how clear each stays on an enemy whom you haven't hit for a while. Glow counts for whoever sets it off next, whoever put it there. */
const STAYS: Partial<Record<Element, number>> = { shadow: 1, radiance: 0.8 };
const CLIMBS = { one: 0.14, full: 20, beat: 0.1 } as const;
const climbs = (many: number) => CLIMBS.one + (1 - CLIMBS.one) * Math.min(1, Math.max(0, many - 1) / (CLIMBS.full - 1)) ** 0.62;
/** The same for an enemy in a region of shadow, before anybody hits it. */
const REGION = 0.85;
/** How far each takes the body itself when there is something around it too (element-bodies.ts). Shadow climbs, the others only tint it. Less on large ones, which would be nothing but patterns otherwise. */
const WEARS: Partial<Record<Element, number>> = { fire: 0.35, radiance: 0.5, shadow: 0.75 };
const MOST_POOLS = 24;
/** One flat square for each. aPool: how full they are, how much of it is there, and a number of its own. */
/** red: the Midnight Seamantis's own Shadow (midnight.ts), black over wine to rose instead of violet. */
export function pools(order = 1, red = false) {
  const [night, main, hem] = red ? ['.1, .025, .06', '.5, .11, .22', '.93, .52, .56'] : ['.045, .02, .1', '.4, .13, .62', '.93, .62, .95'];
  const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), own = new THREE.InstancedBufferAttribute(new Float32Array(MOST_POOLS * 3), 3), uniforms = { uTime: { value: 0 }, uDark: { value: 0 }, uRim: { value: 0 } };
  flat.setAttribute('aPool', own);
  const mesh = new THREE.InstancedMesh(flat, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms,
    vertexShader: 'attribute vec3 aPool; varying vec2 vAt; varying vec3 vPool; void main() { vPool = aPool; vAt = position.xz * 1.25; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    // Its edge wanders slowly, so that it looks like spilled ink and not like a target.
    // Nearly black in the middle, then violet, and light pink where it frays into tongues that lick outward.
    fragmentShader: /* glsl */`uniform float uTime, uDark, uRim; varying vec2 vAt; varying vec3 vPool;
float dot2(vec2 i) { return fract(sin(dot(i, vec2(127.1, 311.7)))*43758.5453); }
float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(dot2(i), dot2(i + vec2(1., 0.)), f.x), mix(dot2(i + vec2(0., 1.)), dot2(i + 1.), f.x), f.y); }
void main() { float r = length(vAt), t = uTime + vPool.z*7.; vec2 way = vAt/max(r, .001);
  float n = cloud(way*3.4 + r*1.2 + vec2(0., -t*.35) + vPool.z)*.6 + cloud(way*7.5 + vec2(r*2. - t*.8, vPool.z))*.4;
  float d = r/(.62 + .62*n), there = 1. - smoothstep(.84, 1., d), pale = smoothstep(.58, .86, d), mid = smoothstep(.3, .72, d);
  vec3 c = mix(mix(vec3(${night}), vec3(${main}), mid), vec3(${hem}), pale*uRim);
  float o = there*mix(uDark, uDark*.75, pale)*(.75 + .25*vPool.x)*vPool.y; if (o < .004) discard; gl_FragColor = vec4(c, o); }` }), MOST_POOLS);
  mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; mesh.renderOrder = order;
  return { mesh, own, uniforms };
}
interface Has { element: Element; many: number; most: number; until: number; /** One more than the gusts in it (rules/element-verbs.ts). */ level: number; /** Until when each of them lasts. */ gusts?: readonly number[]; /** How hot a fire has become by itself, from 0 to 1. */ hot?: number | undefined; /** When the last one came. */ came: number }
interface On { mark: Mark; has: Has[]; /** Whether it takes more from your hits. */ bonus: boolean; body: ReturnType<typeof middleOf>; /** When its next flames come, and the next wind in them. */ flames: number; gust: number }
/** How large somebody looks. A stack of mushrooms counts as one, and so do bosses. */
const LARGE: Partial<Record<SeenImp['kind'], number>> = { totter: 0.6, bellstilt: 0.6, prismhorn: 0.7, oompaw: 0.8, fleecer: 0.8, moletain: 1, barkguard: 1 };
const bigOf = (id: number, imp?: SeenImp) => (id ? (imp && LARGE[imp.kind]) ?? 0 : 1);
interface Shown { at: Mark; bonus: boolean; has: Omit<Has, 'came'>[] }
const AT = new THREE.Matrix4();

class StackScene implements Scene {
  readonly group = new THREE.Group();
  private readonly elements; private readonly fight;
  private readonly on = new Map<number, On>();
  private readonly later: { at: number; run: () => void }[] = [];
  private readonly circles = circles(); private readonly pools = pools(); private readonly bodies = new ElementBodies(); private readonly hoops = new Hoops(); private readonly flames = new CalmFlames(); private readonly oneLight = new SharedLights();
  /** Until when people are stronger from a ring of light. */
  private readonly strong = new Map<number, number>();
  /** How much of a pool is under each enemy right now, and how full it is. */
  private readonly under = new Map<number, { there: number; full: number }>();
  /** The last news about what everyone shares, and about what is only yours. */
  private shared: Shown[] = []; private mine: Shown[] = [];
  private lights: { x: number; z: number; reach: number; at: number; clear: number; big: boolean; seed: number; web: number; many: number }[] = [];
  /** When each enemy may send out its next circle. */
  private readonly rests = new Map<number, { until: number; many: number }>();
  private now = performance.now();
  constructor(private readonly game: Game) {
    this.elements = elementsOf(game); this.fight = fightOf(game);
    this.elements.stacks = this.on;
    this.elements.shines = (x, z, reach, many) => { this.lights.push({ x, z, reach, at: performance.now(), clear: share(), big: false, seed: (x * 7 + z * 13) % 6, web: Math.random() * 50, many }); };
    this.group.add(this.pools.mesh, this.circles.mesh, this.bodies.group, this.hoops.mesh, this.flames.mesh, this.oneLight.group);
  }
  welcome() { this.shared = []; this.mine = []; this.under.clear(); this.on.clear(); this.elements.wears.clear(); this.later.length = 0; this.lights = []; this.rests.clear(); this.bodies.clear(); this.flames.clear(); this.oneLight.clear(); this.hoops.clear(); this.strong.clear(); }
  private in(ms: number, run: () => void) { if (ms <= 0) run(); else this.later.push({ at: this.now + ms, run: carry(run) }); }
  private draw(element: Element, ms: number, draw: (fx: Effects) => void, hue = 0) { this.elements.drawn.push({ element, ms, hue, draw }); }
  private body([id, x, z]: Mark) { return middleOf(this.game, this.group, id, x, z) ?? { at: () => ({ x, y: 0.7, z }), front: 0 }; }
  private person(id: number) { let last = { x: 0, y: 0.75, z: 0 }; return () => { const at = this.game.people.get(id)?.shown; if (at) last = { x: at.x, y: 0.75, z: at.z }; return last; }; }

  news(message: unknown) {
    const m = message as StacksNews, now = performance.now(); this.now = now;
    if (m.t === 'on') { this.shared = m.on.map(({ at, has }) => ({ at, bonus: false, has: has.map(([element, many, ms, most, level = 1, gusts = [], hot]) => ({ element, many, most, level, hot, until: now + ms, gusts: gusts.map(g => now + g) })) })); this.shows(now); return; }
    if (m.t === 'marks') { this.mine = m.on.map(({ at, many, ms, most, bonus, gusts = [] }) => ({ at, bonus, has: [{ element: m.of, many, most, level: 1, until: now + ms, gusts: gusts.map(g => now + g) }] })); this.shows(now); return; }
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
    // Whom a ring of light made stronger counts for everyone who sees them, also where it was a friend's.
    if (m.t === 'flash' && m.strong) for (const who of m.strong.who) this.strong.set(who, this.now + m.strong.ms);
    // Of what others set off, only health that comes to you shows.
    if (spares(m.by) && !(m.t === 'heal' && m.to.includes(this.game.you))) return;
    const few = onFoes.few;
    switch (m.t) {
      case 'burst': {
        const struck = new Set(m.at.map(({ path }) => path[0]![0]));
        // One clean bolt from the sky for each, one shortly after the other. Those that are struck themselves don't get the jumps of the others on top.
        m.at.forEach(({ path }, n) => this.in(Math.min(180, n * 45), () => this.draw('lightning', 1400, fx => {
          const bodies = path.map(mark => this.body(mark)), first = bodies[0]!, { x, z } = first.at();
          if (!few || !n) fx.strike('lightning', x, z, 280, few ? 0.9 : 1.25);
          if (!few) fx.zap('lightning', first.at, 1.5, first.front);
          if (!few && !n) fx.earth('lightning', x, z, 0.8);
          bodies.forEach((next, i) => { const from = bodies[i - 1]; if (from && !struck.has(path[i]![0])) fx.leap('lightning', from.at, next.at, { wait: 80 + i * 70, size: 1.2, front: Math.max(from.front, next.front), lands: () => { if (!few) this.draw('lightning', 300, f => f.zap('lightning', next.at, 1, next.front)); } }); });
        })));
        break;
      }
      case 'shine': {
        // On trial: one light from all of them together (shared-light.ts).
        if (isBase()) { const from = m.at.map(({ at }) => this.body(at).at()), reach = m.at[0]?.reach ?? 0; for (const [who, { shown: p }] of this.game.people) if (from.some(o => Math.hypot(o.x - p.x, o.z - p.z) <= reach)) tricksOf(this.game).reached.set(who, this.now); for (const { at } of m.at) this.bodies.flare(at[0], this.now); this.oneLight.opens(from, reach, Math.min(1, ((m.at[0]?.many ?? 1) - 1) / 4) ** 0.7, share(), this.now); break; }
        const faint = Math.min(1, Math.sqrt(CROWD / Math.max(1, m.at.length)));
        // Only the first of a last blow is a big one, and the others are as usual, or a crowd would be nothing but light.
        const web = Math.random() * 50;
        // Whoever is hit in a crowd gets one circle together, around the first.
        m.at.slice(0, few ? 1 : undefined).forEach(({ at, reach, many }, i) => {
          const big = !!m.big && !i, last = this.rests.get(at[0]); if (!big && last && last.until > this.now && last.many >= many) return;
          const { x, z } = this.body(at).at(), full = CIRCLES.least + (1 - CIRCLES.least) * Math.min(1, (many - 1) / (FULL - 1));
          this.rests.set(at[0], { until: this.now + CIRCLES.rests, many }); this.lights.push({ x, z, reach, at: this.now, big, clear: share() * (big ? full : faint * full * (m.big ? 0.6 : 1)), seed: (x * 7 + z * 13) % 6, web, many });
          if (big) this.draw('radiance', 900, fx => { fx.flash(x, 0.7, z, 0.5 + 0.3 * full); });
        });
        break;
      }
      case 'flare':
        // The flames on them go up all at once, higher with more stacks.
        m.at.forEach(({ at, many, of }, n) => this.in(n * 35, () => this.draw(of, 900, fx => {
          const b = this.body(at), { x, y, z } = b.at(), full = Math.min(1.6, many / FULL);
          fx.open(of, b.at, null, 0.5 + 0.35 * full, 0.35 + 0.4 * full, []); if (!few) fx.lift(of, b.at, 3 + Math.round(5 * full), 650);
          if (!few && !n) fx.flash(x, y, z, 0.3 + 0.3 * full);
        })));
        break;
      // Where a clone strikes: a dark cut, bigger with more stacks.
      case 'copy': { const b = this.body(m.at); const size = (0.35 + 0.35 * m.part) * (few ? COPY : 1); this.draw('shadow', 500, fx => fx.open('shadow', b.at, null, size, size, [])); break; }
      // Air bursts out of them, and whatever it made stronger flares up in its new color.
      case 'gust': m.at.forEach(({ at, reach, raised }, n) => this.in(Math.min(160, n * 40), () => {
        const b = this.body(at), { x, z } = b.at(), fire = raised.find(([of]) => of === 'fire'), light = raised.some(([of]) => of === 'radiance');
        airOf(this.game).burst({ element: 'wind', x, z, from: 0.3, far: reach, at: this.now, ends: this.now + 420, high: 0.6, air: few ? 0.5 : 1, things: few || n ? 0.2 : 0.6 });
        if (fire && !spares(m.by)) { const big = largerAt(fire[1]); this.draw('fire', 900, fx => { fx.open('fire', b.at, null, 0.6 * big, 0.5 * big, []); if (!few) fx.lift('fire', b.at, 5, 650); fx.flash(x, 0.8, z, 0.35 * big); }, hueOf(fire[1])); }
        // The Glow takes it in, so that the next ring is larger.
        if (light) this.draw('radiance', 700, fx => { fx.open('radiance', b.at, null, 1, 0.9, []); if (!few) fx.lift('radiance', b.at, 5, 600); });
      }));
        break;
      // More Glow than fits goes off: the big circle of light, and a flash on the body.
      case 'flash': for (const [id] of m.weak?.at ?? []) this.hoops.put(id, this.now, m.weak!.ms); m.at.slice(0, few ? 1 : 3).forEach(({ at, reach }, n) => this.in(n * 60, () => {
        const { x, z } = this.body(at).at();
        this.lights.push({ x, z, reach, at: this.now, big: true, clear: share(), seed: (x * 7 + z * 13) % 6, web: Math.random() * 50, many: FULL });
        this.draw('radiance', 900, fx => { fx.ring('radiance', x, z, 0.4, reach, 420); if (!few) fx.ring('radiance', x, z, 0.2, reach * 0.62, 420); fx.open('radiance', this.body(at).at, null, 1.5, 1.5, []); fx.flash(x, 0.8, z, 1.7, 0.4); if (!few) fx.lift('radiance', this.body(at).at, 9, 750); });
      })); break;
      // Lightning strikes whoever was full of it and leaps to the others, each time in the color of something that it carries.
      case 'bolt': m.at.slice(0, few ? 2 : 4).forEach(({ path, of }, n) => this.in(n * 45, () => {
        const bodies = path.map(mark => this.body(mark)), first = bodies[0]!, { x, z } = first.at();
        this.draw('lightning', 1400, fx => { fx.strike('lightning', x, z, 280, few ? 0.9 : 1.15); if (!few) fx.zap('lightning', first.at, 1.3, first.front); });
        bodies.slice(1).forEach((next, i) => {
          const wait = 90 + i * 60, front = Math.max(first.front, next.front), colors = of.length ? of : (['lightning'] as const);
          colors.forEach((e, k) => this.draw(e, 900, fx => fx.leap(e, first.at, next.at, { wait: wait + k * 70, size: 1.25, front, lands: () => { this.draw(e, 500, f => f.open(e, next.at, null, 0.45, 0.45, [])); } })));
        });
      })); break;
      // One stack more than fits: a small lick of flame, much smaller than what a gust does.
      case 'more': if (isBase()) { for (const [id] of m.at) this.flames.flares(id); break; } m.at.slice(0, few ? 2 : 5).forEach((at, n) => this.in(n * 30, () => { const b = this.body(at); this.draw(m.of, 500, fx => { fx.open(m.of, b.at, null, 0.5, 0.35, []); if (!few) fx.lift(m.of, b.at, 2, 450); }); })); break;
      // It leaps over to those beside them.
      case 'over': if (m.of === 'fire' || m.of === 'wind') { const from = this.body(m.from), level = this.on.get(m.to[0]?.[0] ?? -1)?.has.find(h => h.element === 'fire')?.level ?? 1; for (const mark of m.to.slice(0, few ? 1 : HEAT.to)) { const to = this.body(mark); this.draw(m.of, 700, fx => fx.leap(m.of, from.at, to.at, { size: 0.7, front: to.front }), m.of === 'fire' ? hueOf(level) : 0); } } break;
      case 'heal': { const from = this.body(m.at), many = this.on.get(m.at[0])?.has.find(h => h.element === 'life')?.many ?? 1; this.draw('life', 900, fx => { for (const id of few ? m.to.filter(id => id === this.game.you || id === m.to[0]) : m.to) { fx.strand('life', from.at, this.person(id), { run: 140, stay: 130, go: 200, size: 0.45 + 0.12 * many, bow: 0.18, many: many > 3 && !few ? 2 : 1 }); fx.lift('life', this.person(id), 1 + Math.round(many / 3), 700); } }); break; }
    }
  }

  /** How much shows of what is on this enemy, or on the boss, which is 0: all of it while you hit it too. */
  private muchOn(id: number, now: number) { return id ? onEnemy(this.fight.imps.get(id)?.yoursAt, now) : Math.min(legible.big ? BIG_BOSS.worn : 1, onEnemy(this.fight.yoursOnBoss, now)); }
  /** Whoever burns has flames on them: more and bigger ones for each stack, and with wind they roar. */
  private burn(one: On, now: number, imp?: SeenImp) {
    const fire = one.has.find(h => h.element === 'fire'), wind = one.has.find(h => h.element === 'wind');
    // On trial (rules/element-tricks.ts): one calm flame instead (calm-flame.ts).
    if (isBase()) return;
    if (onFoes.few || !fire || !one.body || now < one.flames) return;
    const hot = fire.level - 1, hue = hueOf(fire.level), stoked = VERBS.on ? 0 : wind ? mixed(fire.many, wind.many) : 0, { at, front } = one.body, part = Math.min(1, (fire.many - 1) / 4), size = (FLAMES.one + (FLAMES.five - FLAMES.one) * part) * (1 + (FLAMES.stoked / FLAMES.five - 1) * Math.min(1.4, stoked)) * largerAt(fire.level), big = bigOf(one.mark[0], imp), many = 1 + Math.round(part * (1 + 2 * big) + 2 * Math.min(1.5, stoked) + Math.min(2, hot * 0.5)), aside = 0.1 + front * (0.22 + 0.2 * big);
    one.flames = now + FLAMES.every / (VERBS.on ? Math.min(3, 1 + 0.5 * hot) : 1);
    // Everyone's stacks burn together, so they are yours for a while after your own hit.
    hush(this.muchOn(one.mark[0], now) < 1);
    this.draw('fire', 700, fx => { for (let i = 0; i < many; i++) { const a = i / many * 6.283 + now / 500, x = many > 1 ? Math.sin(a) * aside : 0, z = many > 1 ? Math.cos(a) * aside : 0; fx.mark('fire', x, 0.25 + 0.45 * big, z, size * (1 + 0.35 * big), FLAMES.lasts, i * 40, () => at()); } if (stoked > 0.5 || hot > 1) { const p = at(); fx.spark('fire', p); fx.gleam({ ...p, y: 0.6 }, stoked || Math.min(1.2, 0.25 * hot)); } }, hue);
    if (stoked && now > one.gust) { one.gust = now + FLAMES.gust; const { x, z } = at(); airOf(this.game).burst({ element: 'wind', x, z, from: 0.5 + 0.8 * Math.min(1, stoked), far: 0.2, at: now, ends: now + 300, inward: true, air: 0.35 + 0.6 * Math.min(1, stoked), things: 0.25 }); }
    hush(false);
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
      this.burn(one, now, imp); this.hold(one, now, imp);
      if (!wears.has(id)) wears.set(id, { has: ELEMENT_IDS.map(() => 0), stoked: 0, x: 0, y: 0, z: 0, big: bigOf(id, imp), tall: id ? Math.min(1.7, Math.max(0.75, one.body.at().y * 2.1)) : BODY.tall });
    }
    // In a region of shadow its enemies wear some of it from the start (features/builds.ts).
    for (const id of buildsNow.dark) { const imp = this.fight.imps.get(id); if (imp && !wears.has(id)) wears.set(id, { has: ELEMENT_IDS.map(() => 0), stoked: 0, x: 0, y: 0, z: 0, big: 0, tall: Math.min(1.7, Math.max(0.75, BODY.tall * (kindOf(imp).power?.size ?? 1))) }); }
    for (const [id, own] of wears) {
      const one = this.on.get(id), { x, z } = (id ? this.fight.imps.get(id) : this.fight.boss) ?? own, ease = 1 - Math.exp(-Math.min(100, elapsedMs) / BODY.comes);
      own.much = (own.much ?? 0) + (Math.max(this.muchOn(id, now), ...(isBase() ? (one?.has ?? []).filter(h => h.until > now && h.many > 0).map(h => STAYS[h.element] ?? 0) : [])) - (own.much ?? 0)) * ease;
      own.x = x; own.z = z; own.y = this.game.land.beyond(x, z) ? aboveYou(x, z) : bridgeHigh(x, z);
      const imp = this.fight.imps.get(id), size = id ? (imp && kindOf(imp).power?.size) ?? 1 : 1.9;
      const few = onFoes.few, yoursAt = id ? this.fight.imps.get(id)?.yoursAt : this.fight.yoursOnBoss;
      // One element at most, and only once it is full: until then the sign over its head says how much there is.
      const shows = few && one && (isMarked(yoursAt, now) || BODIES.on && now - (yoursAt ?? -1e9) < BODIES.stays);
      // What wind strengthens is what counts, so beside another element it only shows in how that one moves.
      const only = shows ? (BODIES.on ? leading(one.has.filter(h => hasBody(h.element)), this.elements.yours, now, own.only) : undefined) ?? leading(one.has, this.elements.yours, now, own.only) : undefined; own.only = only?.element;
      // On trial (rules/element-tricks.ts): how much Fire and Glow there is shows on the body itself, and for as long as it lasts.
      const base = isBase(), worn = (e: Element) => { const h = one?.has.find(h => h.element === e); return h ? Math.min(1, h.many / h.most) * Math.min(1, Math.max(0, h.until - now) / BODY.goes) : 0; }; own.calm = base;
      const glows = few && base ? one?.has.find(h => h.element === 'radiance' && h.many > 0 && h.until > now) : undefined;
      ELEMENT_IDS.forEach((e, i) => {
        if (few && base && e === 'shadow') { const h = one?.has.find(h => h.element === e), to = h && h.until > now ? climbs(h.many) + CLIMBS.beat * Math.max(0, 1 - (now - h.came) / BODY.beats) : 0; own.has[i]! += (to - own.has[i]!) * ease; return; }
        if (few && base && e === 'radiance') { const to = glows ? glowOf(glows.many) * Math.min(1, (glows.until - now) / BODY.goes) + GLOWS.beat * Math.max(0, 1 - (now - glows.came) / BODY.beats) : 0; own.has[i]! += (to - own.has[i]!) * ease; return; }
        if (few && base && e === 'fire') { own.has[i]! += (worn(e) - own.has[i]!) * ease; return; }
        if (few) { const to = BODIES.on && only?.element === e && hasBody(e) ? WEARS[e]! / Math.max(1, size) * (0.35 + 0.65 * only.many / only.most) * Math.min(1, (only.until - now) / BODY.goes) : only?.element === e && only.many >= only.most ? WORN.full * Math.min(1, (only.until - now) / BODY.goes) : ELEMENTALS[e].hold.marks && buildsNow.dark.has(id) ? WORN.region : 0; own.has[i]! += (to - own.has[i]!) * ease; return; }
        const marks = !!ELEMENTALS[e].hold.marks, h = marks && !one?.bonus ? undefined : one?.has.find(h => h.element === e), asked = h ? (marks ? WRAP.least + (WRAP.most - WRAP.least) * Math.min(1, h.many / h.most) : Math.min(1.35, h.many / fullOf(e))) * Math.min(1, Math.max(0, h.until - now) / BODY.goes) + BODY.pulse * Math.max(0, 1 - (now - h.came) / BODY.beats) : 0, to = marks && buildsNow.dark.has(id) ? Math.max(REGION, asked) : asked;
        own.has[i]! += (to - own.has[i]!) * ease;
      });
      const [fire, wind] = (['fire', 'wind'] as const).map(e => one?.has.find(h => h.element === e)?.many ?? 0) as [number, number];
      const level = one?.has.find(h => h.element === 'fire')?.level ?? 1;
      own.hue = BODIES.on ? 0 : hueOf(level); own.stoked += ((few ? 0 : VERBS.on ? Math.min(1, (level - 1) * 0.25) : mixed(fire, wind)) - own.stoked) * ease;
      const high = one?.body?.at().y ?? 0, tall = Math.max(own.tall, Math.min(2.5, high * (1.5 + 0.5 * own.big)));
      this.bodies.tell(id, glows ? { ...glows, glow: glowOf(glows.many) } : only, Math.min(1, (level - 1) / 3), { x, y: own.y, z, tall, wide: Math.max(0.5 * size * (1 + 0.35 * own.big), ((one?.body?.front ?? 0) - 0.3) / 1.4, id ? 0 : tall * 0.6), much: own.much }, elapsedMs);
      const burns = isBase() ? one?.has.find(h => h.element === 'fire') : undefined; if (burns && burns.many >= burns.most) this.flames.tell(id, burns.until - now, { x, y: own.y, z, tall, wide: Math.max(0.5 * size * (1 + 0.35 * own.big), id ? 0 : tall * 0.6), much: Math.max(0.7, own.much) });
      if (!one && !(buildsNow.dark.has(id) && this.fight.imps.has(id)) && own.has.every(n => n < 0.01)) wears.delete(id);
    }
    this.hoops.frame(now, id => { const at = id ? this.fight.imps.get(id) : this.fight.boss, one = this.on.get(id); if (!at || (id && this.fight.imps.get(id)?.state === 'dead')) return null; const { x, z } = at, size = id ? kindOf(this.fight.imps.get(id)!).power?.size ?? 1 : 1.9; return { x, y: this.game.land.beyond(x, z) ? aboveYou(x, z) : bridgeHigh(x, z), z, high: Math.max(0.32, (one?.body?.at().y ?? 0.7) * 0.55), wide: Math.max(0.62 * size, (one?.body?.front ?? 0) * 1.2) }; });
    for (const [who, until] of this.strong) { const left = until - now; lightUp(who).strong = Math.min(1, Math.max(0, left) / 500); if (left <= 0) this.strong.delete(who); }
    this.bodies.frame(now, elapsedMs); this.flames.frame(now, elapsedMs); this.oneLight.frame(now); this.shine(now); this.pool(now, elapsedMs);
  }
  private hold(one: On, now: number, imp?: SeenImp) {
    const wind = one.has.find(h => ELEMENTALS[h.element].hold.slows), { boss } = this.fight;
    if (onFoes.few || !wind || now < one.gust || now > wind.until || (imp ? !isWinding(imp.state) || imp.held > 0.97 : !boss || boss.resting)) return;
    const by = imp ?? boss!, wide = imp ? kindOf(imp).target / 0.45 : HOLDS.boss, strong = Math.min(1, wind.many / wind.most);
    // An enemy that is held back is good to know about, but not from everyone at full strength.
    hush(this.muchOn(one.mark[0], now) < 1);
    one.gust = now + (imp ? HOLDS.every : HOLDS.seldom);
    airOf(this.game).burst({ element: 'wind', x: by.x, z: by.z, by, from: HOLDS.from * wide, far: HOLDS.far * wide, at: now, ends: now + HOLDS.lasts, inward: true, high: 0.55 * wide, air: HOLDS.air * (0.4 + 0.6 * strong), things: HOLDS.things * strong });
    hush(false);
  }
  private pool(now: number, elapsedMs: number) {
    const { mesh, own, uniforms } = this.pools, ease = 1 - Math.exp(-Math.min(100, elapsedMs) / POOL.comes); let n = 0;
    for (const [id, one] of this.on) if (one.bonus && !onFoes.few && !this.under.has(id)) this.under.set(id, { there: 0, full: 0 });
    for (const [id, u] of this.under) {
      const one = this.on.get(id), h = one?.bonus ? one.has.find(h => ELEMENTALS[h.element].hold.marks) : undefined, imp = id ? this.fight.imps.get(id) : undefined, at = id ? imp : this.fight.boss, there = h && at && !onFoes.few && imp?.state !== 'dead' ? Math.min(1, Math.max(0, h.until - now) / BODY.goes) : 0;
      u.there += (there - u.there) * ease; if (h) u.full += (Math.min(1, h.many / h.most) - u.full) * ease;
      if (!at || !there && u.there < 0.02) { this.under.delete(id); continue; }
      if (n >= MOST_POOLS) continue;
      const wide = (POOL.least + (POOL.most - POOL.least) * u.full) * (imp ? kindOf(imp).power?.size ?? 1 : 1.9) * (0.6 + 0.4 * u.there), y = this.game.land.beyond(at.x, at.z) ? aboveYou(at.x, at.z) : bridgeHigh(at.x, at.z);
      mesh.setMatrixAt(n, AT.makeScale(wide * 1.25, 1, wide * 1.25).setPosition(at.x, y + 0.04, at.z)); own.setXYZ(n++, u.full, u.there, id % 13);
    }
    uniforms.uTime.value = now / 1000 % 1000; uniforms.uDark.value = POOL.dark; uniforms.uRim.value = POOL.rim;
    mesh.count = n; mesh.visible = n > 0; if (n) { mesh.instanceMatrix.needsUpdate = true; own.needsUpdate = true; }
  }
  private shine(now: number) {
    const runs = (l: { big: boolean }) => (l.big ? BIG : CIRCLES).runs, { mesh, light, net, uniforms } = this.circles;
    this.lights = this.lights.filter(l => now - l.at < runs(l)).slice(-MOST_CIRCLES);
    for (const [id, { until }] of this.rests) if (until < now) this.rests.delete(id);
    this.lights.forEach((l, i) => {
      const { clear, net: web } = l.big ? BIG : CIRCLES, half = Math.max(l.reach + (l.big ? BIG.rays : CIRCLES.beams) + 0.7, l.reach * (l.big ? BIG.spills : 1)), y = this.game.land.beyond(l.x, l.z) ? aboveYou(l.x, l.z) : bridgeHigh(l.x, l.z);
      mesh.setMatrixAt(i, AT.makeScale(half, 1, half).setPosition(l.x, y + 0.045, l.z)); light.setXYZW(i, l.reach, Math.min(1, (now - l.at) / runs(l)), l.clear * clear, l.big ? 1 : 0); net.setXYZW(i, l.clear * web * Math.min(1, (l.many - 1) / (FULL - 1)), l.seed, l.web, l.many);
    });
    uniforms.uCell.value = CIRCLES.cell; uniforms.uSpills.value = BIG.spills; uniforms.uRays.value = BIG.rays; uniforms.uBeams.value = CIRCLES.beams; uniforms.uEnds.value = CIRCLES.ends; uniforms.uMess.value = CIRCLES.mess; uniforms.uCore.value.set(CIRCLES.core, CIRCLES.coreWide, CIRCLES.coreMs / CIRCLES.runs, CIRCLES.coreMs / BIG.runs);
    mesh.count = this.lights.length; mesh.visible = mesh.count > 0;
    if (mesh.count) { mesh.instanceMatrix.needsUpdate = true; light.needsUpdate = true; net.needsUpdate = true; }
  }
}

export const stacks = { live: game => (game.gear ? new StackScene(game) : { group: new THREE.Group() }) } satisfies FeatureView;
