// Someone eats: the food goes to their mouth, they take a few bites, and fireflies rise from them. Whoever ate something that glows shines in the dark, and food-lights.ts has what else food shows.
import * as THREE from 'three';
import type { FoodNews } from '../../../rules/features/food';
import { EATS, type FoodId } from '../../../rules/food';
import { clamp } from '../../../rules/numbers';
import { elementsOf } from '../../elements';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { buffsOf, LED } from '../../fed';
import { Batch } from '../ink';
import { harvestMoon } from '../planter-kinds';
import { Bits } from './bits';
import { BUFFS, GLOWS } from '../../../rules/food';
import { Guide, Shimmer } from '../food-lights';
import { LAMPLIGHT, type Lamp } from '../sky';
import type { FeatureView, Scene } from './scene';

/** In milliseconds: how long something of the moon takes to rise, the hand on its way up or down, and one bite. */
const RISES = 700, MOONLIGHT = [0xffe27a, 0xfff6cf, 0xffc24a], RAISES = 260, BITE = 420;

function live(game: Game): Scene {
  const eating = new Map<number, { food: FoodId; at: number }>(), fight = fightOf(game), group = new THREE.Group(), lamps: Lamp[] = [];
  const shimmer = new Shimmer(), guide = new Guide(() => LED.add(game));
  const moons = new Batch(harvestMoon(), true), bits = new Bits(), /** How often each person's harvest moon still works, and when that last changed. */ left = new Map<number, { many: number; at: number }>();
  group.add(...shimmer.meshes, guide.mesh, moons.group, bits.mesh);
  /** It hangs beside them, clear of their name, gets smaller with each harvest, and swells for a moment when it gives something. */
  function moonsUp(now: number): THREE.Matrix4[] {
    const places: THREE.Matrix4[] = [];
    for (const { id, shown } of game.people.values()) {
      const { bounty: many = 0 } = buffsOf(game, id), was = left.get(id);
      if (many !== (was?.many ?? 0)) { left.set(id, { many, at: now }); if (was && many < was.many) bits.throw('spore', 16, shown.x, shown.z, 0, Math.PI, 2.2, MOONLIGHT, 1.2, 0.3); }
      if (!many) continue;
      const since = now - left.get(id)!.at, rises = many === BUFFS.bounty.raw ? clamp(since / RISES) : 1, size = (1.5 + 0.8 * many / BUFFS.bounty.raw) * (1 + 0.45 * Math.max(0, 1 - since / 450) * (many < BUFFS.bounty.raw ? 1 : 0)) * rises;
      places.push(new THREE.Matrix4().compose(new THREE.Vector3(shown.x - 0.6, 0.7 + 0.6 * rises + 0.05 * Math.sin(now / 700), shown.z + 0.54), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.35, 0.733, 0.2 + 0.08 * Math.sin(now / 900), 'YXZ')), new THREE.Vector3(size, size, size)));
    }
    return places;
  }
  return {
    group, lamps, grounded: true, early: true,
    welcome() { eating.clear(); left.clear(); guide.forget(); },
    news(news) {
      const { who, now: food, bites, stops, saved } = news as FoodNews, life = elementsOf(game).life;
      if (saved) life.push(fx => fx.lift('life', () => { const p = game.people.get(who)?.shown ?? { x: 0, z: 0 }; return { x: p.x, z: p.z }; }, 14, 1400));
      if (bites) eating.set(who, { food: bites, at: performance.now() });
      // The hand goes down again.
      if (stops || food) { const on = eating.get(who); if (on && performance.now() - on.at < RAISES) { eating.delete(who); const person = game.people.get(who); if (person) person.shows = null; } else if (on) on.at = Math.min(on.at, performance.now() - EATS.takes + RAISES); }
      if (!food) return;
      let last = { x: 0, z: 0 };
      const at = () => { const p = game.people.get(who)?.shown; if (p) last = { x: p.x, z: p.z }; return last; };
      elementsOf(game).life.push(fx => fx.lift('life', at, 6, 1100));
    },
    frame(now, elapsed) {
      lamps.length = 0;
      for (const { id, shown } of game.people.values()) { const { glows = 0 } = buffsOf(game, id); if (glows) lamps.push({ x: shown.x, y: 0.7, z: shown.z, wide: glows * GLOWS * (1 + 0.03 * Math.sin(now / 420)), color: LAMPLIGHT.mint }); }
      shimmer.frame(game, now); guide.frame(game, now, Math.min(elapsed, 100), lamps);
      moons.place(moonsUp(now)); bits.frame(Math.min(100, elapsed) / 1000);
      for (const [who, { food, at }] of eating) {
        const person = game.people.get(who), ms = now - at;
        if (!person || ms > EATS.takes) { eating.delete(who); if (person) person.shows = null; continue; }
        person.shows = food;
        if (fight.busy(who, now)) continue;
        const k = clamp(Math.min(ms, EATS.takes - ms) / RAISES), was = person.pose, bite = Math.max(0, Math.sin(ms / BITE * Math.PI * 2)) * k;
        person.pose = { ...was, lean: (was?.lean ?? 0) + 0.06 * bite, arms: [was?.arms?.[0] ?? { up: 0, out: 0 }, { up: 1.32 * k - 0.07 * bite, out: 0 }] };
      }
    },
  };
}

export const food = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
