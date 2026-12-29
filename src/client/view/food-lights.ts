// What some food shows in the world, only to whoever ate it: whatever can be gathered nearby shimmers, and a lantern's light floats ahead to a place that you haven't found yet.
import * as THREE from 'three';
import { USE_REACH } from '../../rules/config';
import { wildCrop } from '../../rules/crops';
import { BUFFS } from '../../rules/food';
import type { ItemId } from '../../rules/items';
import type { Thing } from '../../rules/things';
import { isExplored } from '../explored';
import { buffsOf } from '../fed';
import type { Game } from '../game';
import { Route } from '../route';
import { placesOn } from '../ui/features/map-places';
import { Lights } from './features/goals';
import { GOLD } from './features/veil';
import { heightAt } from './mountain/ground';
import { LOOK_FROM } from './ruin/picture';
import { LAMPLIGHT, type Lamp } from './sky';

type Colors = { readonly uPale: number; readonly uBlue: number; readonly uGlow: number };
const GREEN: Colors = { uPale: 0xf2ffd8, uBlue: 0xa6e05c, uGlow: 0xc8f08a };
function lightsIn(colors: Colors) {
  const lights = new Lights(), { uniforms } = lights.mesh.material;
  for (const [name, color] of Object.entries(colors)) uniforms[name] = { value: new THREE.Color(color) };
  return lights;
}
interface Spot { x: number; z: number }
const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

const RARE: ReadonlySet<ItemId> = new Set<ItemId>(['golden_acorn', 'edelweiss']);
/** Whether something can be gathered here right now, and whether it is a rare find. */
function found(thing: Thing): 'rare' | 'usual' | null {
  const { kind, state } = thing;
  if (state.gone) return null;
  if (kind === 'pickup') return RARE.has(state.item as ItemId) ? 'rare' : 'usual';
  if (kind === 'hideaway') return state.open ? null : 'rare';
  return wildCrop(thing) || kind === 'ore_rock' ? 'usual' : null;
}

/** Twinkles that rise from each thing: how many, how long one takes in seconds, and how often to look what is there, in milliseconds. */
const TWINKLES = 3, RISES = 1.7, EVERY = 300, MOST = 40;
export class Shimmer {
  private readonly usual = lightsIn(GREEN); private readonly rare = lightsIn(GOLD);
  readonly meshes = [this.usual.mesh, this.rare.mesh];
  private near: { x: number; z: number; own: number; rare: boolean }[] = []; private lookedAt = -Infinity;
  frame(game: Game, now: number) {
    const reach = buffsOf(game).shows ?? 0, me = game.position;
    if (now - this.lookedAt > EVERY) {
      this.lookedAt = now;
      this.near = reach ? [...game.land.things.values()].flatMap(t => { const what = far(t, me) < reach ? found(t) : null; return what ? [{ x: t.x, z: t.z, own: t.id * 0.37 % 1, rare: what === 'rare' && reach >= BUFFS.shows.strong }] : []; }).sort((a, b) => far(a, me) - far(b, me)).slice(0, MOST) : [];
    }
    let usual = 0, rare = 0;
    for (const { x, z, own, rare: isRare } of this.near) {
      const lights = isRare ? this.rare : this.usual, up = heightAt(x, z);
      for (let i = 0; i < TWINKLES; i++) {
        const t = (now / 1000 / RISES + own + i / TWINKLES) % 1, a = (own + i / TWINKLES) * Math.PI * 2 + Math.floor(now / 1000 / RISES + own + i / TWINKLES) * 2.4, out = 0.18 + 0.14 * ((i * 7 + own * 10) % 1);
        lights.put(isRare ? rare++ : usual++, x + Math.cos(a) * out + LOOK_FROM.x * 0.3, up + 0.2 + t * 0.85 + LOOK_FROM.y * 0.3, z + Math.sin(a) * out + LOOK_FROM.z * 0.3, (isRare ? 0.24 : 0.2) * (0.6 + 0.4 * Math.sin(t * Math.PI)), Math.sin(t * Math.PI) ** 0.7);
      }
    }
    this.usual.done(usual); this.rare.done(rare);
  }
}

/** In tiles: how far ahead of you the light floats, how near a place you have found it, how near one is too close to be led to, and how far you may stray before it looks for a new way. In milliseconds: how long it searches in each picture. */
const AHEAD = 4.2, THERE = 5, LEAST = 14, STRAYS = 9, BUDGET = 1.5;
export class Guide {
  private readonly lights = lightsIn(GOLD);
  readonly mesh = this.lights.mesh;
  private to: Spot | null = null; private route: Route | null = null; private at: Spot | null = null; private shown = 0; private nextLook = 0;
  /** Places that it gave up on or has led to, until you come back. */
  private readonly done = new Set<string>();
  /** arrived: call when it has led you there. */
  constructor(private readonly arrived: () => void) {}
  forget() { this.to = this.route = this.at = null; this.shown = 0; this.done.clear(); }

  /** The nearest place that you haven't seen, on the same side of the mountain's mist as you. */
  private choose(game: Game): Spot | null {
    const { land, position: me } = game, key = (s: Spot) => `${Math.round(s.x)} ${Math.round(s.z)}`;
    const hidden = [...land.things.values()].filter(t => t.kind === 'hideaway' && !t.state.open), all: Spot[] = [...placesOn(game).filter(p => !p.boss && !p.faded && p.icon !== 'start'), ...hidden];
    const best = all.filter(p => far(p, me) > LEAST && !isExplored(game, p) && !this.done.has(key(p)) && land.beyond(p.x, p.z) === land.beyond(me.x, me.z)).sort((a, b) => far(a, me) - far(b, me))[0];
    return best ? { x: best.x, z: best.z } : null;
  }
  frame(game: Game, now: number, elapsed: number, lamps: Lamp[]) {
    const { land, position: me } = game, leads = !!buffsOf(game).leads, ease = 1 - Math.exp(-elapsed / 350);
    if (leads && !this.to && now > this.nextLook) { this.nextLook = now + 1000; this.to = this.choose(game); if (this.to) this.route = new Route(land, me, this.to); }
    if (!leads) this.to = this.route = null;
    const { to, route } = this;
    if (to && route && !route.found) route.search(BUDGET);
    let goal: Spot | null = null;
    if (to && route?.found) {
      const { steps } = route; let near = 0;
      for (let i = 1; i < steps.length; i++) if (far(steps[i]!, me) < far(steps[near]!, me)) near = i;
      const end = steps.at(-1) ?? to;
      // Nobody gets there now, so it leads to another place.
      if (!route.arrives) { this.done.add(`${Math.round(to.x)} ${Math.round(to.z)}`); this.to = this.route = null; }
      else if (far(to, me) < THERE || far(end, me) < USE_REACH) { this.done.add(`${Math.round(to.x)} ${Math.round(to.z)}`); this.to = this.route = null; this.arrived(); }
      else if (steps.length && far(steps[near]!, me) > STRAYS) this.route = new Route(land, me, to, [route]);
      else { let i = near; while (i < steps.length - 1 && far(steps[i]!, me) < AHEAD) i++; goal = steps[i] ?? to; }
    }
    this.shown += ((goal ? 1 : 0) - this.shown) * ease;
    if (goal) { this.at ??= { x: me.x, z: me.z }; this.at.x += (goal.x - this.at.x) * ease; this.at.z += (goal.z - this.at.z) * ease; }
    if (!this.at || this.shown < 0.02) { if (!goal) this.at = null; this.lights.done(0); return; }
    const { x, z } = this.at, up = heightAt(x, z), t = now / 1000, y = up + 1.15 + 0.12 * Math.sin(t * 1.7); let n = 0;
    this.lights.put(n++, x, y, z, 0.62 * (1 + 0.05 * Math.sin(t * 4.3)), this.shown);
    for (let i = 0; i < 5; i++) { const s = (t / 1.9 + i / 5) % 1, a = i * 2.4 + t * 0.6; this.lights.put(n++, x + Math.cos(a) * 0.28, y - 0.1 - s * 0.7, z + Math.sin(a) * 0.28, 0.12 * (1 - 0.4 * s), this.shown * Math.min(1, s * 6, (1 - s) * 2)); }
    this.lights.done(n);
    // Lamps are lifted to where you stand, as the whole scene is.
    lamps.push({ x, y: y - heightAt(me.x, me.z), z, wide: 4.5 * this.shown, color: LAMPLIGHT.gold });
  }
}
