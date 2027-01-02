// Fire, lightning and life on people's weapons and from their pendants, in worlds with gear. The rules say what happens (rules/features/elements.ts), and everyone sees it.
// How the effects look and move is in client/pack/, with all their numbers in look.ts. How an enemy takes them is in client/pack/sting.ts.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CALLS, LIFE, LIGHTNING, type ElementNews, type Mark } from '../../../rules/features/elements';
import { elementsOf } from '../../elements';
import { fightOf, msOf, sends } from '../../fight';
import { fireballsOf } from '../../fireball';
import { ELEMENTALS } from '../../../rules/elementals';
import { SPIRIT } from '../../../rules/spirit';
import type { Game, Person } from '../../game';
import { POWERS, type Foe } from '../../makings/matter';
import { looseOnly, mixOf } from '../../makings/mix';
import { ARC } from '../../pack/arc';
import { dragging } from './stir';
import type { Element, Stuff } from '../../pack/look';
import { paintOf } from '../../pack/heat';
import { LOOK } from '../../pack/look';
import { burningArrows } from '../../pack/arrow-fire';
import type { FlameBox } from '../flame-box';
import { kinOf } from '../../../rules/features/combat';
import { arrowFire, Coat, edges, flyingSlashes, hasWake, oneFlame, Trails } from '../../pack/edge';
import { Field } from '../../pack/field';
import { Effects } from '../../pack/fx';
import { Ripples } from '../../pack/ripples';
import { type Core, coreOf, Stone, stones } from '../../pack/stone';
import { sample } from '../../pack/sting';
import { samples } from '../../pack/worn';
import { isWeapon } from '../../../rules/features/combat';
import { tileAt } from '../../../rules/map';
import { yours } from '../mountain/ground';
import { COLORS } from '../palette';
import { freeFist, wielded } from '../people';
import { Carried } from '../wind/carried';
import { tintOf, type Tint } from '../wind/looks';
import { rake, rakeLasts, rakesFrom, TO_CAMERA } from '../wind/rake';
import { twister, twisterLasts, type TwisterOf } from '../wind/twister';
import { airOf } from '../wind/wind';
import { FACING, isSlashing } from './combat';
import { middleOf } from './cores';
import type { ForestView } from '../forest/forest';
import type { FeatureView, Scene } from './scene';
import { actor, carry, doerOf, hush, isQuiet, jolts } from '../../others';
import { onFoes, spares } from '../../on-foes';

interface Spot { x: number; z: number }
interface End extends Spot { y: number }
/** How long effects go on being drawn after the last one, in milliseconds: small flames and sparks take a moment to go out. */
const LINGER = 1600;
/** Until the free hand is out, when somebody throws. */
const OUT = 60;
/** How high over the ground lightning and beams go into an enemy. */
const CHEST = 0.6;
const CALM = { fire: 720, big: 1300 } as const;
/** Far under the ground, where the first of each effect is made ready. */
const BELOW = -40;

/** The Whirlwind of a patch. */
const AIR: Tint = [new THREE.Color(0xf6fffc), new THREE.Color(0x9fdcd2)];

/** What one element puts on a blade. */
interface Part { trails: Trails; coat: Coat; /** Only with an element that is air. */ air?: Carried }

const STARS = 60, AT = new THREE.Matrix4(), PLACE = new THREE.Vector3(), TURN = new THREE.Quaternion(), SIZE = new THREE.Vector3(), AHEAD = new THREE.Vector3(0, 0, 1);
/** Five points with a dark rim, so that it shows on grass and sand. */
function starShape(): THREE.BufferGeometry {
  const star = (size: number, z: number, color: number) => { const s = new THREE.Shape(), c = new THREE.Color(color); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = size * (i % 2 ? 0.5 : 1); s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } const g = new THREE.ShapeGeometry(s).translate(0, 0, z), n = g.getAttribute('position').count; g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3)); return g; };
  return mergeGeometries([star(1.35, 0, 0x7a4a2c), star(1, 0.02, COLORS.golds[3])]);
}

class ElementScene implements Scene {
  readonly group = new THREE.Group();
  readonly early = true;
  private readonly fight; private readonly elements; private readonly casts;
  private readonly fx = new Map<Stuff, { effects: Effects; until: number }>();
  /** The same for fires of other colors (pack/heat.ts). */
  private readonly hot = new Map<number, { effects: Effects; until: number }>();
  /** By person, and then by each element that their blade is made of. */
  private readonly blades = new Map<number, { /** From 0, a blade at rest, to 1, a blade that strikes. */ roused: number; parts: Map<Element, Part>; /** Only with a weapon whose power sits in a stone. */ stone?: Stone }>();
  /** All weapons that burn are one fire. */
  private readonly fire = oneFlame();
  private readonly slashes = flyingSlashes(this.fire);
  private readonly later: { at: number; run: () => void }[] = [];
  /** Whirlwinds and claws of patches that can still be seen. */
  private twisters: (TwisterOf & { quiet: boolean })[] = []; private rakes: { at: () => Spot; dir: number; side: number; from: number; size: number; quiet: boolean }[] = [];
  /** Until when each person gets health back. */
  private readonly growing = new Map<number, number>();
  /** Until when a blow doesn't begin something new in an enemy. */
  private readonly held = new Map<number, number>();
  /** Whom a vine of light holds already, and until when. */
  private readonly stars = new THREE.InstancedMesh(starShape(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), STARS);
  private now = performance.now(); private warm = true;
  /** What the effects do to plants, trees and stones. */
  private readonly ripples: Ripples;

  constructor(private readonly game: Game) {
    this.group.add(this.fire.mesh, this.slashes.group); airOf(game).slashes = this.slashes;
    this.slashes.leaves = (e, at, dir) => this.leaves(e, at, dir);
    this.fight = fightOf(game); this.elements = elementsOf(game); this.casts = fireballsOf(game);
    this.stars.frustumCulled = false; this.stars.count = 0; this.group.add(this.stars);
    const { map } = game.land;
    this.ripples = new Ripples({ standing: (x, z) => game.land.standing(x, z) }); this.group.add(this.ripples.group);
    for (const e of ['fire', 'lightning', 'life'] as const) {
      const effects = new Effects(); effects.element = e;
      effects.grows = (x, z) => tileAt(map, x, z) === 'grass' && (map.wild?.stony?.(x, z) ?? 0) < 0.3;
      this.fx.set(e, { effects, until: 0 }); this.group.add(effects.group);
      // One of everything, so that the graphics chip knows it all before the first fight.
      const spare = Effects.all(e).group; spare.visible = false; this.group.add(spare);
    }
    const spare = new THREE.Group(), coat = sample(), under = () => ({ x: 0, y: BELOW, z: 0 }), bolts = this.fx.get('lightning')!.effects, life = this.fx.get('life')!.effects;
    spare.visible = false; spare.add(coat, ...samples()); this.group.add(spare);
    bolts.arcTo('lightning', under, under, 1e6); life.strand('life', under, under, { stay: 1e6 }); life.coil('life', under, 1e6); life.bloom('life', under, 0.1, 1e6, true);
  }
  /** The picture of heat that every flame starts as, and what is on blades. */
  first() { const field = new Field(); field.wink({ x: 0, y: 0.5, z: 0 }); field.update(0.016); field.settle(); return [field.mesh, ...edges(), ...stones(), ...this.slashes.ready()]; }
  onLand(land: ForestView) { this.ripples.view = land; this.slashes.kindles = (es, x, z, reach) => land.kindle(es, x, z, reach, (_dx, _dz, away) => 0.62 * (1 - away / reach)); }
  welcome() {
    this.ripples.clear(); this.slashes.clear();
    this.elements.clear(); this.growing.clear(); this.later.length = 0; this.twisters = []; this.rakes = [];
    for (const id of [...this.blades.keys()]) this.drop(id);
  }
  private drop(id: number) { const b = this.blades.get(id); for (const p of b?.parts.values() ?? []) { this.group.remove(p.trails.group, p.coat.group); p.coat.end(); if (p.air) { this.group.remove(p.air.group); p.air.dispose(); } } if (b?.stone) { this.group.remove(b.stone.group); b.stone.dispose(); } this.blades.delete(id); }

  /** The effects of an element, which are drawn for as long as this needs. */
  private use(e: Stuff, ms: number, hue = 0): Effects {
    if (this.warm) { this.warm = false; for (const { effects } of this.fx.values()) { effects.clear(); effects.land = this.ripples; } }
    if (hue) {
      let hot = this.hot.get(hue);
      if (!hot) { const effects = new Effects(); effects.element = 'fire'; effects.paint = paintOf(hue); effects.land = this.ripples; this.hot.set(hue, hot = { effects, until: 0 }); this.group.add(effects.group); }
      hot.until = Math.max(hot.until, this.now + ms + LINGER); hot.effects.facing.copy(FACING); return hot.effects;
    }
    let f = this.fx.get(e);
    // Only for trying what no pendant gives yet (client/makings/). It isn't made ready ahead of time.
    if (!f) { const effects = new Effects(); effects.element = e; effects.land = this.ripples; this.fx.set(e, f = { effects, until: 0 }); this.group.add(effects.group); }
    f.until = Math.max(f.until, this.now + ms + LINGER); f.effects.facing.copy(FACING); return f.effects;
  }
  private in(ms: number, run: () => void) { if (ms <= 0) run(); else this.later.push({ at: this.now + ms, run: carry(run) }); }
  /** Where an enemy is in each picture. One that is gone, and a boss, stays where it was. */
  private seen([id, x, z]: Mark) { let last: Spot = { x, z }; return () => { const imp = id ? this.fight.imps.get(id) : undefined; if (imp) last = { x: imp.x, z: imp.z }; return last; }; }
  private chest(mark: Mark) { const at = this.seen(mark), y = mark[0] ? CHEST : 0.8; return (): End => ({ ...at(), y }); }
  private person(id: number, y: number) { let last: Spot | null = null; return (): End => { const at = this.game.people.get(id)?.shown; if (at) last = { x: at.x, z: at.z }; return { x: last?.x ?? 0, y, z: last?.z ?? 0 }; }; }
  private hand(id: number) { let last: End | null = null; return (): End => { const person = this.game.people.get(id); if (person) last = freeFist(person.shown, person.pose); return last ?? { x: 0, y: 0, z: 0 }; }; }

  /** The middle of whoever is meant, or a place at about that height. */
  private body([id, x, z]: Mark): { at: () => End; front: number } { return middleOf(this.game, this.group, id, x, z) ?? { at: () => ({ x, y: 0.8, z }), front: 0 }; }
  /** A small shock: a twitch, the current over its body and spikes of light. Whoever it hits goes on with what they do. */
  private zap(mark: Mark, size = 1, { at, front } = this.body(mark)) {
    if (onFoes.few) return;
    this.use('lightning', 200).zap('lightning', at, size, front);
    if (this.fight.imps.get(mark[0])?.state === 'stunned') return;
    if (mark[0]) Object.assign(this.elements.ail(mark[0]), { twitch: this.now, still: isQuiet() && !jolts.all });
    this.use('lightning', 200).crackle('lightning', at, 70, 0.8);
  }
  /** Lightning goes from the first to each of the others in turn. */
  private leap(path: readonly Mark[], wait: number) {
    const bodies = path.map(mark => this.body(mark));
    bodies.slice(1).forEach((to, i) => {
      const from = bodies[i]!, late = wait + i * ARC.gap;
      this.use('lightning', late + ARC.lasts).leap('lightning', from.at, to.at, { wait: late, front: Math.max(from.front, to.front), lands: () => this.zap(path[i + 1]!, 1, to) });
    });
  }
  /** What an element does in an enemy once the blow is over (`after` in client/makings/matter.ts), for as long as it stays in one like that. */
  private after(e: Element, mark: Mark, kind: Foe, dir: number) {
    const { after } = POWERS[e]; if (!after || onFoes.few) return;
    const { how, size } = after, ms = after.ms * mixOf('fists', e, kind).stays, [id, x, z] = mark;
    if (how === 'zap') { this.zap(mark, size); return; }
    // With stacks of its own, only whoever takes more is wrapped in it (WRAP in stacks.ts), so nothing of it stays on the others.
    if (how === 'clings' && SPIRIT.on && e !== 'frost' && ELEMENTALS[e].hold.marks) return;
    // Quick blows only keep it going.
    if ((this.held.get(id) ?? 0) > this.now) return; this.held.set(id, this.now + ms * 0.6);
    const fx = this.use(e, ms);
    if (how === 'grows') fx.mark(e, x, 0, z, size, ms);
    else if (how === 'clings') fx.mark(e, 0, 0.3, 0, size, ms, 0, this.seen(mark));
    else fx.drift(e, x, z, dir, 1.8, 5, ms, 0.4, size);
  }
  private burn(mark: Mark, big: boolean) {
    if (onFoes.few) return;
    // Wool burns longer than what is full of honey.
    const [id] = mark, imp = id ? this.fight.imps.get(id) : undefined, long = (big ? CALM.big : CALM.fire) * (imp ? mixOf('fists', 'fire', imp.kind).stays : 1);
    if (id) { const ail = this.elements.ail(id), again = this.now < ail.burnt; if (!again) ail.burn = this.now; ail.burnt = Math.max(ail.burnt, this.now + long); if (again) return; }
    this.use('fire', 850).mark('fire', 0, 0.3, 0, 0.5, 850, 0, this.seen(mark));
  }
  /** Health comes back bit by bit. A new beam only keeps it going. */
  private mend(id: number) {
    const at = this.person(id, 0.05), long = LIFE.every * LIFE.health, going = (this.growing.get(id) ?? 0) > this.now;
    this.growing.set(id, this.now + long + 50);
    this.use('life', 900).coil('life', at, 900, { r: 0.4, high: 1.5, loose: 0.3, turns: 1.8 });
    if (going) return;
    this.use('life', long).bloom('life', at, 0.6, long, true);
    const tick = () => { if ((this.growing.get(id) ?? 0) < this.now) return; this.use('life', 700).lift('life', at, 1, 700); this.in(LIFE.every, tick); };
    this.in(LIFE.every, tick);
  }
  /** What a slash that flies loses on its way. Drops of fire and sprouts are drawn there by themselves (pack/flying-slash.ts). */
  private leaves(e: Element, { x, y, z }: End, dir: number) {
    const sin = Math.sin(dir), cos = Math.cos(dir), fx = this.use(e, 1200); this.ripples.pass(e, { x: x - sin * 0.5, z: z - cos * 0.5 }, { x, z }, 1, 0.9);
    if (e === 'lightning') fx.arcTo(e, () => ({ x, y, z }), () => ({ x: x + sin * 0.5, y: 0.03, z: z + cos * 0.5 }), 190, 0.55, 0.05);
    else if (e === 'wind') fx.drift(e, x, z, dir, 1.6, 6, 800, 0.4, 0.13);
    else if (e === 'shadow') fx.mark(e, x, 0, z, 0.5, 700);
  }
  /** A beam goes over to somebody and heals. */
  private reach(from: () => End, id: number, stay = 380) { this.use('life', 800).strand('life', from, this.person(id, 0.75), { run: 150, stay, bow: 0.16, many: 2 }); this.in(150, () => this.mend(id)); }

  news(message: unknown) {
    const m = message as ElementNews, now = performance.now(); this.now = now;
    if (m.t === 'edge') { this.elements.turn(m.who, m.elements); if (m.ethereal) this.elements.ethereal.add(m.who); else this.elements.ethereal.delete(m.who); return; }
    if (m.t === 'yours') { this.elements.yours = m.elements; return; }
    if (m.t === 'throw') { this.thrown(m); return; }
    if (m.t === 'mend') { this.healed(m); return; }
    if (spares(m.by) && m.t !== 'steal' && !(m.t === 'bloom' && m.to.includes(this.game.you))) return;
    // The server decides a blow before it lands on this screen.
    const wait = this.fight.untilContact(m.by, now, true);
    switch (m.t) {
      case 'call': this.in(wait, () => this.called(m)); break;
      case 'jump': this.leap(m.path, m.soon ? 0 : wait + 30); break;
      case 'bolt': this.in(wait, () => { const { x, z } = this.seen(m.at)(), fx = this.use('lightning', 1600); fx.strike('lightning', x, z, 300); fx.earth('lightning', x, z, 1); }); break;
      case 'burn': this.in(wait, () => { for (const who of m.who) this.burn(who, m.big); }); break;
      // Nobody casts it, and it comes with every blow. So it is only a firefly or two that rise from them.
      case 'steal': for (const id of m.to) this.use('life', 800).lift('life', this.person(id, 0.05), m.big ? 2 : 1, 700); break;
      case 'bloom': this.in(wait, () => {
        const { x, z } = this.seen(m.at)(); this.use('life', 900).bloom('life', () => ({ x, y: 0.05, z }), 1.05, 900, true);
        // The friend first, then whoever struck.
        [...m.to].reverse().forEach((id, i) => this.in(120 + i * 240, () => this.reach(this.chest(m.at), id)));
      }); break;
    }
  }
  private thrown({ by, dir, path }: Extract<ElementNews, { t: 'throw' }>) {
    this.casts.cast(by, dir, this.now);
    const hand = this.hand(by), first = path[0]!, hits = first[0] !== 0 || path.length > 1 || this.bossAt(first), body = this.body(first), aim = hits ? body.at : (): End => ({ x: first[1], y: 0.05, z: first[2] });
    this.in(OUT, () => {
      const fx = this.use('lightning', 1600); fx.arcTo('lightning', hand, aim, 230, 1.3, 0.05, { front: hits ? body.front : 0 });
      if (hits) { this.zap(first, 1.15, body); this.leap(path, 30); } else fx.earth('lightning', first[1], first[2], 0.5);
    });
  }
  /** What a patch of Wind, Shadow or Radiance casts is on whoever it is for as soon as the blow that set it off lands, and as large as they are. */
  private called({ by, call, dir, at }: Extract<ElementNews, { t: 'call' }>) {
    const { reach } = CALLS[call], who = this.seen(at), quiet = isQuiet(), from = this.now, body = this.body(at), size = Math.min(2, Math.max(1, body.front / 0.9, body.at().y / 0.6));
    this.fight.note({ t: 'scene', sound: call, by, ...who() });
    if (call === 'claw') { this.rakes.push({ at: who, dir, side: rakesFrom(dir), from, size, quiet }); return; }
    const { x, z } = who();
    if (call === 'whirlwind') {
      this.twisters.push({ at: who, from, seed: Math.random(), size, quiet });
      // Leaves and a thin gust run out as far as it reaches.
      airOf(this.game).burst({ element: 'wind', x, z, from: 0.3, far: reach, at: from, ends: from + 330, air: 0.5, things: 1.4, high: 0.6, half: Math.PI * 0.99 }); return;
    }
    // It falls just behind the enemy, who stands dark in front of the light and can still be seen.
    const back = 0.55 * size, behind = () => { const { x, z } = who(); return { x: x - Math.sin(TO_CAMERA) * back, z: z - Math.cos(TO_CAMERA) * back }; };
    const fx = this.use('radiance', 1200); fx.strike('radiance', x, z, 420, 0.8 * size, behind);
    // Where it meets the ground, the net of Radiance lights up in the floor, as far as it reaches.
    this.elements.shines?.(x, z, reach, 3);
  }
  /** Draws those for one picture. */
  private calls(now: number) {
    if (!this.twisters.length && !this.rakes.length) return;
    const air = airOf(this.game);
    this.twisters = this.twisters.filter(w => now - w.from < twisterLasts); for (const w of this.twisters) { hush(w.quiet); twister(air, w, AIR, now); }
    this.rakes = this.rakes.filter(r => now - r.from < rakeLasts); for (const r of this.rakes) { hush(r.quiet); rake(air, r.at(), r.dir, r.side, now - r.from, r.size); }
    hush(false);
  }
  /** The Life Pendant's beam goes to a friend, and its light on around them. On yourself it is only as long as your arm, so that light is nearly all of it. */
  private healed({ by, to, dir }: Extract<ElementNews, { t: 'mend' }>) {
    this.casts.cast(by, dir, this.now);
    this.in(OUT, () => { this.use('life', 1100).strand('life', this.hand(by), this.person(to, 0.75), { run: 150, stay: 480, size: 1.1, bow: 0.05, many: by === to ? 1 : 3 }); });
    this.in(LIFE.lands, () => this.mend(to));
  }
  private bossAt([, x, z]: Mark) { const { boss } = this.fight; return !!boss && Math.hypot(boss.x - x, boss.z - z) < boss.radius + 0.5; }

  frame(now: number, elapsedMs: number) {
    this.now = now;
    const { fight, elements } = this, ms = Math.min(elapsedMs, 100);
    for (const o of this.later.filter(o => o.at <= now)) { this.later.splice(this.later.indexOf(o), 1); o.run(); }
    for (const id of elements.ails.keys()) if (!fight.imps.has(id)) { elements.ails.delete(id); }
    // The same in a boss, on the side where the blow came from. Its shock is among what the rules tell.
    for (const h of fight.harmed) if (h.who === 'boss' && !h.extra && fight.boss) {
      actor(h.by);
      const by = this.game.people.get(h.by)?.shown, { name, x, z, radius } = fight.boss; if (!by) continue;
      const way = Math.atan2(by.x - x, by.z - z); for (const e of elements.made.get(h.by) ?? []) if (POWERS[e].after?.how !== 'zap') this.after(e, [0, x + Math.sin(way) * radius, z + Math.cos(way) * radius], name, way + Math.PI);
    }
    for (const [id, until] of this.held) if (until < now) this.held.delete(id);
    for (const h of fight.happened) {
      actor(doerOf(h));
      if (h.t === 'hit' && !h.far) for (const e of elements.made.get(h.by) ?? []) this.after(e, [h.imp, h.x, h.z], h.kind, h.dir);
      else if (h.t === 'stunned' && !onFoes.few) { const imp = [...fight.imps.values()].find(o => o.state === 'stunned' && Math.hypot(o.x - h.x, o.z - h.z) < 0.01); if (imp && elements.shocks(imp)) this.use('lightning', LIGHTNING.stun).crackle('lightning', this.seen([imp.id, imp.x, imp.z]), LIGHTNING.stun); }
    }
    actor(null);
    for (const draw of elements.life.splice(0)) draw(this.use('life', 0));
    for (const { element, ms, hue, draw } of elements.drawn.splice(0)) draw(this.use(element, ms, hue));
    this.dizzy(now); this.people(now, ms); this.calls(now);
    if (!this.warm) this.ripples.frame(ms / 1000);
    for (const [, f] of [...this.fx, ...this.hot]) {
      const on = this.warm || now < f.until || f.effects.busy > 0;
      f.effects.group.visible = on;
      if (on && !this.warm) { f.effects.facing.copy(FACING); f.effects.frame(ms); }
    }
  }

  /** Small stars that go around over the head of whoever is stunned: one sign for it, whatever did it. Before, lightning had its own. */
  private dizzy(now: number) {
    let n = 0;
    for (const imp of this.fight.imps.values()) if (imp.state === 'stunned' && !imp.flung?.high && (onFoes.few || !this.elements.shocks(imp))) for (let i = 0; i < 3 && n < STARS; i++) {
      const a = now / 190 + i * 2.094 + imp.id, big = 0.15 * Math.min(1, imp.t / 90) * (0.85 + 0.15 * Math.sin(a));
      this.stars.setMatrixAt(n++, AT.compose(PLACE.set(imp.x + Math.sin(a) * 0.36, 1.12 + Math.sin(a * 2) * 0.03, imp.z + Math.cos(a) * 0.36), TURN.setFromAxisAngle(AHEAD, now / 260 + i).premultiply(FACING), SIZE.setScalar(Math.max(0.001, big))));
    }
    this.stars.count = n; this.stars.visible = n > 0; if (n) this.stars.instanceMatrix.needsUpdate = true;
  }
  /** The flames of burning arrows. Where these are is asked for as late as the fire is drawn. */
  private readonly arrows = arrowFire(); private readonly tips = (box: FlameBox) => this.arrows.place(burningArrows.get(this.game) ?? [], box);
  /** What is on the blades, and what they leave in the air. */
  private people(now: number, ms: number) {
    const { game, elements } = this, seconds = ms / 1000;
    for (const id of this.blades.keys()) if (!game.people.has(id)) this.drop(id);
    // What is on a thrown sickle burns on while it flies.
    for (const [id, { caughtAt }] of this.fight.awaited) { const blade = this.blades.get(id); if (blade && caughtAt === null) blade.roused = 1; }
    for (const { who, weapon, move, from, fromBlade, moves } of elements.cuts) if (!sends({ weapon, move })) { actor(who); for (const e of elements.made.get(who) ?? []) if (!looseOnly(e)) { this.partOf(who, e).trails.begin(e, weapon, move, from, fromBlade, moves); this.use(e, 900); } }
    elements.cuts = []; actor(null);
    for (const [id, blade] of this.blades) for (const [e, part] of blade.parts) if (!elements.made.get(id)?.includes(e)) { part.coat.frame(null, now, id, { x: 0, z: 0 }, 0, 0); part.air?.end(); }
    for (const [id, { stone }] of this.blades) if (stone && !elements.made.has(id)) stone.hide();
    for (const [id, all] of elements.made) {
      const person = game.people.get(id); if (!person) continue;
      actor(id);
      const blade = this.bladeOf(id), busy = this.fight.busy(id, now); blade.roused += (Number(busy) - blade.roused) * (1 - Math.exp(-seconds * (busy ? 32 : 5)));
      const core = person.holds && !(person.pose?.gone) ? coreOf(person.holds) : undefined;
      if (core) this.stone(person, core, all, blade.roused, now, ms); else blade.stone?.hide();
      // Some attacks make the whole weapon light up. With an element in the stone, only the stone does.
      if (core && person.pose?.blade?.glow) person.pose.blade = { ...person.pose.blade, glow: person.pose.blade.glow * 0.2 };
      for (const e of all) this.edge(person, e, blade.roused, now, ms, !!person.holds && !!coreOf(person.holds));
    }
    actor(null);
    const lit = !!burningArrows.get(game)?.length; if (lit !== this.fire.burning.has(this.tips)) { if (lit) { this.fire.burning.add(this.tips); this.fire.scene.add(this.arrows.mesh); } else { this.fire.burning.delete(this.tips); this.fire.scene.remove(this.arrows.mesh); } }
    if (lit) this.arrows.frame(now);
    this.slashes.frame(now, ms / 1000); this.fire.frame(now);
  }
  private bladeOf(id: number) {
    let b = this.blades.get(id);
    if (!b) this.blades.set(id, b = { roused: 0, parts: new Map() });
    return b;
  }
  private partOf(id: number, e: Element): Part {
    const { parts } = this.bladeOf(id); let p = parts.get(e);
    if (!p) { parts.set(e, p = { trails: new Trails(), coat: new Coat(this.fire) }); this.group.add(p.trails.group, p.coat.group); }
    return p;
  }
  /** A staff or a wand keeps an element in its stone. Its light falls on the ground too, a little at rest and more in an attack. */
  private stone(person: Person, core: Core, all: readonly Element[], roused: number, now: number, ms: number) {
    const blade = this.bladeOf(person.id); if (!blade.stone) this.group.add((blade.stone = new Stone()).group);
    const at = blade.stone.frame(person.id, core, all, roused, now, this.fight.frozen && person.id === this.game.you ? 0 : ms); blade.stone.lean(FACING);
    if (at && roused > 0.05) for (const e of all) this.use(e, 0).gleam(at, 0.45 * roused / all.length);
  }
  private edge(person: Person, e: Element, roused: number, now: number, ms: number, stone: boolean) {
    // While a blade drags in a tree, so does what it leaves in the air (stir.ts).
    const lags = dragging.get(this.game)?.get(person.id), swung = Math.max(0, ms - (lags?.step ?? 0));
    const blade = this.partOf(person.id, e), { shown, pose } = person, stopped = this.fight.frozen && person.id === this.game.you;
    // Nothing trails behind a weapon that is drawn back or brought home.
    const swing = this.fight.swings.get(person.id), slashing = !sends(swing) && (this.fight.awaited.has(person.id) || isSlashing(swing, swing ? msOf(swing, now) - (lags?.lag ?? 0) : 0));
    const { wears } = POWERS[e], item = wielded.get(person.id)?.item;
    if (wears && item && isWeapon(item) && !stone) { if (!blade.air) this.group.add((blade.air = new Carried(airOf(this.game))).group); blade.air.frame(wears, person.id, roused, stopped ? 0 : ms, tintOf(item, e), slashing); } else blade.air?.end();
    if (pose?.blade && !stone && (!wears || wears.shines)) pose.blade = { ...pose.blade, glow: Math.max(wears?.glows?.blade ?? 0, Coat.glow(e) * (0.1 + 0.9 * roused)), light: Coat.light(e) };
    // A bow doesn't burn itself, only its arrows do (bow.ts). It has a faint glow, and now and then a small spark comes off it.
    const held = wielded.get(person.id), bow = e === 'fire' && !!held && kinOf(held.item) === 'willow_bow';
    if (bow) {
      if (pose?.blade) pose.blade = { ...pose.blade, glow: 0.3 + 0.08 * Math.sin(now / 420), light: LOOK[e].middle };
      if (held.drawn >= 1 && ms > 0 && Math.random() < ms * 0.0022) { held.joint.localToWorld(PLACE.set(0, (Math.random() - 0.5) * 1.1, 0)).y -= yours.lift; this.use(e, 900).glint(PLACE); }
    }
    // Of the coat of a blade a stone has only the fire that a swing leaves behind.
    if (looseOnly(e) || bow || (stone && !hasWake(e))) { blade.coat.frame(null, now, person.id, shown, 0, 0); blade.trails.frame(stopped ? 0 : swung, now, shown, 0).forEach(({ power, ...at }) => this.use(e, 0).gleam(at, power)); return; }
    const on = blade.coat.frame(e, now, person.id, shown, roused, stopped ? 0 : ms, swing?.move, slashing);
    if (on) { const power = Math.max(0.4 * roused, 0.8 * on.wake); if (power > 0.02) this.use(e, 0).gleam(on, power); }
    for (const { power, ...at } of blade.trails.frame(stopped ? 0 : swung, now, shown, pose?.turn ?? shown.facing)) this.use(e, 0).gleam(at, power);
  }
}

export const elements = { live: game => (game.gear ? new ElementScene(game) : { group: new THREE.Group() }) } satisfies FeatureView;
