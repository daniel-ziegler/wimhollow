// Fire, lightning and life on people's weapons and from their pendants, in worlds with gear. The rules say what happens (rules/features/elements.ts), and everyone sees it.
// How the effects look and move is in client/pack/, with all their numbers in look.ts. How an enemy takes them is in client/pack/sting.ts.
import * as THREE from 'three';
import { FIRE, LIFE, LIGHTNING, type ElementNews, type Mark } from '../../../rules/features/elements';
import type { Element } from '../../../rules/features/build';
import { elementsOf } from '../../elements';
import { fightOf } from '../../fight';
import { fireballsOf } from '../../fireball';
import type { Game, Person } from '../../game';
import { Coat, Trails } from '../../pack/edge';
import { Field } from '../../pack/field';
import { Effects } from '../../pack/fx';
import { Ripples } from '../../pack/ripples';
import { sample } from '../../pack/sting';
import { tileAt } from '../../../rules/map';
import { freeFist } from '../people';
import { FACING } from './combat';
import type { ForestView } from '../forest/forest';
import type { FeatureView, Scene } from './scene';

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

const EYE = new THREE.Vector3();

class ElementScene implements Scene {
  readonly group = new THREE.Group();
  readonly early = true;
  private readonly fight; private readonly elements; private readonly casts;
  private readonly fx = new Map<Element, { effects: Effects; until: number }>();
  private readonly blades = new Map<number, { trails: Trails; coat: Coat; /** From 0, a blade at rest, to 1, a blade that strikes. */ roused: number }>();
  private readonly later: { at: number; run: () => void }[] = [];
  /** Until when each person gets health back. */
  private readonly growing = new Map<number, number>();
  /** Whom a vine of light holds already, and until when. */
  private readonly held = new Map<number, number>();
  private now = performance.now(); private warm = true;
  /** What the effects do to plants, trees and stones. */
  private readonly ripples: Ripples;

  constructor(private readonly game: Game) {
    this.fight = fightOf(game); this.elements = elementsOf(game); this.casts = fireballsOf(game);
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
    spare.visible = false; spare.add(coat); this.group.add(spare);
    bolts.arcTo('lightning', under, under, 1e6); life.strand('life', under, under, { stay: 1e6 }); life.coil('life', under, 1e6); life.bloom('life', under, 0.1, 1e6, true);
  }
  /** The picture of heat that every flame starts as. */
  first() { const field = new Field(); field.wink({ x: 0, y: 0.5, z: 0 }); field.update(0.016); field.settle(); return [field.mesh]; }
  onLand(land: ForestView) { this.ripples.view = land; }
  welcome() {
    this.ripples.clear();
    this.elements.clear(); this.growing.clear(); this.held.clear(); this.later.length = 0;
    for (const id of [...this.blades.keys()]) this.drop(id);
  }
  private drop(id: number) { const b = this.blades.get(id); if (b) this.group.remove(b.trails.group, b.coat.group); this.blades.delete(id); }

  /** The effects of an element, which are drawn for as long as this needs. */
  private use(e: Element, ms: number): Effects {
    if (this.warm) { this.warm = false; for (const { effects } of this.fx.values()) { effects.clear(); effects.land = this.ripples; } }
    const f = this.fx.get(e)!; f.until = Math.max(f.until, this.now + ms + LINGER); return f.effects;
  }
  private in(ms: number, run: () => void) { if (ms <= 0) run(); else this.later.push({ at: this.now + ms, run }); }
  /** Where an enemy is in each picture. One that is gone, and a boss, stays where it was. */
  private seen([id, x, z]: Mark) { let last: Spot = { x, z }; return () => { const imp = id ? this.fight.imps.get(id) : undefined; if (imp) last = { x: imp.x, z: imp.z }; return last; }; }
  private chest(mark: Mark) { const at = this.seen(mark), y = mark[0] ? CHEST : 0.8; return (): End => ({ ...at(), y }); }
  private person(id: number, y: number) { let last: Spot | null = null; return (): End => { const at = this.game.people.get(id)?.shown; if (at) last = { x: at.x, z: at.z }; return { x: last?.x ?? 0, y, z: last?.z ?? 0 }; }; }
  private hand(id: number) { let last: End | null = null; return (): End => { const person = this.game.people.get(id); if (person) last = freeFist(person.shown, person.pose); return last ?? { x: 0, y: 0, z: 0 }; }; }

  /** A small shock: a twitch and one spark. Whoever it hits goes on with what they do. */
  private zap(mark: Mark) {
    if (this.fight.imps.get(mark[0])?.state === 'stunned') return;
    if (mark[0]) this.elements.ail(mark[0]).twitch = this.now;
    this.use('lightning', 200).crackle('lightning', this.seen(mark), 70, 0.8);
  }
  /** Lightning goes from the first to each of the others in turn. */
  private leap(path: readonly Mark[], wait: number) {
    path.slice(1).forEach((to, i) => {
      const from = path[i]!;
      this.in(wait + i * LIGHTNING.gap, () => this.use('lightning', 190).arcTo('lightning', this.chest(from), this.chest(to), 190, 1, undefined, { jump: true }));
      this.in(wait + i * LIGHTNING.gap + 16, () => this.zap(to));
    });
  }
  private burn(mark: Mark, big: boolean) {
    const long = big ? CALM.big : CALM.fire, [id] = mark;
    if (id) { const ail = this.elements.ail(id), again = this.now < ail.burnt; if (!again) ail.burn = this.now; ail.burnt = Math.max(ail.burnt, this.now + long); if (again) return; }
    this.use('fire', 850).mark('fire', 0, 0.3, 0, 0.5, 850, 0, this.seen(mark));
  }
  /** A vine of light winds around it. */
  private tangle(mark: Mark) {
    if (mark[0] && (this.held.get(mark[0]) ?? 0) > this.now) return;
    if (mark[0]) this.held.set(mark[0], this.now + 800);
    this.use('life', 800).coil('life', this.seen(mark), 800, { r: 0.42, high: 0.85 });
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
  /** A beam goes over to somebody and heals. */
  private reach(from: () => End, id: number, stay = 380) { this.use('life', 800).strand('life', from, this.person(id, 0.75), { run: 150, stay, bow: 0.16, many: 2 }); this.in(150, () => this.mend(id)); }

  news(message: unknown) {
    const m = message as ElementNews, now = performance.now(); this.now = now;
    if (m.t === 'edge') { if (m.element) this.elements.edges.set(m.who, m.element); else this.elements.edges.delete(m.who); if (m.ethereal) this.elements.ethereal.add(m.who); else this.elements.ethereal.delete(m.who); return; }
    if (m.t === 'throw') { this.thrown(m); return; }
    // The server decides a blow before it lands on this screen.
    const wait = this.fight.untilContact(m.by, now);
    switch (m.t) {
      case 'jump': this.leap(m.path, wait + 30); break;
      case 'bolt': this.in(wait, () => { const { x, z } = this.seen(m.at)(), fx = this.use('lightning', 1600); fx.strike('lightning', x, z, 300); fx.earth('lightning', x, z, 1); }); break;
      case 'burn': this.in(wait, () => { for (const who of m.who) this.burn(who, m.big); }); break;
      case 'stream': {
        const { run, burn, wide } = FIRE.stream;
        this.in(wait, () => this.use('fire', m.far * run + burn + 700).trail('fire', part => ({ x: m.x + Math.sin(m.dir) * m.far * part, z: m.z + Math.cos(m.dir) * m.far * part }), m.far, {
          run: Math.max(1, m.far * run), burn, wide: wide * 0.68,
          // Small flames around the feet of whoever stands in it.
          who: lit => [...this.fight.imps.values()].filter(imp => {
            const x = imp.x - m.x, z = imp.z - m.z, along = x * Math.sin(m.dir) + z * Math.cos(m.dir);
            return imp.state !== 'dead' && along > 0 && along < m.far && Math.abs(x * Math.cos(m.dir) - z * Math.sin(m.dir)) < wide && lit(along / m.far) > 0.25;
          }),
        }));
        break;
      }
      // It leaves the enemy as the blow lands, and is with them a moment later. The server sends it at that moment.
      case 'steal': for (const id of m.to) this.use('life', 700).strand('life', this.chest(m.from), this.person(id, 0.75), { run: 110, stay: m.big ? 230 : 110, go: 170, size: m.big ? 1 : 0.7, bow: 0.14, many: m.big ? 3 : 2 }); break;
      case 'bloom': this.in(wait, () => {
        const { x, z } = this.seen(m.at)(); this.use('life', 900).bloom('life', () => ({ x, y: 0.05, z }), 1.05, 900, true);
        // The friend first, then whoever struck.
        [...m.to].reverse().forEach((id, i) => this.in(120 + i * 240, () => this.reach(this.chest(m.at), id)));
      }); break;
    }
  }
  private thrown({ by, element, dir, path, to }: Extract<ElementNews, { t: 'throw' }>) {
    this.casts.cast(by, dir, this.now);
    const hand = this.hand(by), first = path[0]!, hits = first[0] !== 0 || path.length > 1 || this.bossAt(first), aim = hits ? this.chest(first) : (): End => ({ x: first[1], y: 0.05, z: first[2] });
    if (element === 'lightning') this.in(OUT, () => {
      const fx = this.use('lightning', 1600); fx.arcTo('lightning', hand, aim, 230, 1.3, 0.12);
      if (hits) { this.zap(first); this.leap(path, 30); } else fx.earth('lightning', first[1], first[2], 0.5);
    });
    if (element === 'life') this.in(OUT, () => {
      this.use('life', 1100).strand('life', hand, aim, { run: 150, stay: 480, size: 1.1, bow: 0.03, many: 3 });
      this.in(150, () => {
        if (hits) this.tangle(first);
        for (const other of path.slice(1)) { this.use('life', 700).strand('life', aim, this.chest(other), { run: 90, stay: 260, size: 0.8, bow: 0.08, many: 2 }); this.in(90, () => this.tangle(other)); }
        for (const id of to) this.reach(hits ? aim : hand, id);
      });
    });
  }
  private bossAt([, x, z]: Mark) { const { boss } = this.fight; return !!boss && Math.hypot(boss.x - x, boss.z - z) < boss.radius + 0.5; }

  frame(now: number, elapsedMs: number) {
    this.now = now;
    const { fight, elements } = this, ms = Math.min(elapsedMs, 100);
    for (const o of this.later.filter(o => o.at <= now)) { this.later.splice(this.later.indexOf(o), 1); o.run(); }
    for (const id of elements.ails.keys()) if (!fight.imps.has(id)) { elements.ails.delete(id); this.held.delete(id); }
    for (const h of fight.happened) {
      if (h.t === 'hit' && !h.far) { const e = elements.edges.get(h.by), at: Mark = [h.imp, h.x, h.z]; if (e === 'lightning') this.zap(at); else if (e === 'life') this.tangle(at); }
      else if (h.t === 'stunned') { const imp = [...fight.imps.values()].find(o => o.state === 'stunned' && Math.hypot(o.x - h.x, o.z - h.z) < 0.01); if (imp) this.use('lightning', LIGHTNING.stun).crackle('lightning', this.seen([imp.id, imp.x, imp.z]), LIGHTNING.stun); }
    }
    for (const draw of elements.life.splice(0)) draw(this.use('life', 0));
    this.people(now, ms);
    if (!this.warm) this.ripples.frame(ms / 1000);
    for (const [, f] of this.fx) {
      const on = this.warm || now < f.until || f.effects.busy > 0;
      f.effects.group.visible = on;
      if (on && !this.warm) { f.effects.facing.copy(FACING); f.effects.frame(ms); }
    }
  }

  /** What is on the blades, and what they leave in the air. */
  private people(now: number, ms: number) {
    const { game, elements } = this, seconds = ms / 1000;
    for (const id of this.blades.keys()) if (!game.people.has(id)) this.drop(id);
    for (const { who, move, from, fromBlade } of elements.cuts) { const e = elements.edges.get(who); if (e) { this.bladeOf(who).trails.begin(e, move, from, fromBlade); this.use(e, 900); } }
    elements.cuts = [];
    for (const [id, blade] of this.blades) if (!elements.edges.has(id)) blade.coat.group.visible = false;
    for (const [id, e] of elements.edges) {
      const person = game.people.get(id); if (!person) continue;
      this.edge(person, e, now, ms, seconds);
    }
  }
  private bladeOf(id: number) {
    let b = this.blades.get(id);
    if (!b) { this.blades.set(id, b = { trails: new Trails(), coat: new Coat(), roused: 0 }); this.group.add(b.trails.group, b.coat.group); }
    return b;
  }
  private edge(person: Person, e: Element, now: number, ms: number, seconds: number) {
    const blade = this.bladeOf(person.id), busy = this.fight.busy(person.id, now), { shown, pose } = person, held = pose?.blade && person.drawn > 0.9 ? pose : null;
    blade.roused += (Number(busy) - blade.roused) * (1 - Math.exp(-seconds * (busy ? 32 : 5)));
    const stopped = this.fight.frozen && person.id === this.game.you, on = blade.coat.frame(held ? e : null, now, shown, held ?? {}, EYE.set(0, 0, -1).applyQuaternion(FACING), blade.roused);
    if (pose?.blade) pose.blade = { ...pose.blade, glow: Coat.glow(e) * (0.1 + 0.9 * blade.roused), light: Coat.light(e) };
    if (on && blade.roused > 0.05) this.use(e, 0).gleam(on, 0.4 * blade.roused);
    for (const { power, ...at } of blade.trails.frame(stopped ? 0 : ms, now, shown, pose?.turn ?? shown.facing)) this.use(e, 0).gleam(at, power);
  }
}

export const elements = { live: game => (game.gear ? new ElementScene(game) : { group: new THREE.Group() }) } satisfies FeatureView;
