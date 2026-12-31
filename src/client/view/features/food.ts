// Someone eats: the food goes to their mouth, they take a few bites, and fireflies rise from them. Whoever ate something that glows shines in the dark, and food-lights.ts has what else food shows.
import * as THREE from 'three';
import type { FoodNews } from '../../../rules/features/food';
import { EATS, type FoodId } from '../../../rules/food';
import { clamp } from '../../../rules/numbers';
import { elementsOf } from '../../elements';
import { fightOf } from '../../fight';
import { shareOf } from '../../others';
import type { Game } from '../../game';
import { buffsOf, LED } from '../../fed';
import { HarvestMoon } from '../harvest-moon';
import { aboveYou } from '../mountain/ground';
import { BUFFS, GLOWS } from '../../../rules/food';
import { Guide, Shimmer } from '../food-lights';
import { LAMPLIGHT, type Lamp } from '../sky';
import type { FeatureView, Scene } from './scene';

/** In milliseconds: the hand on its way up or down, and one bite. */
const RAISES = 260, BITE = 420;
/** Of the harvest moon: how much of it shows in a fight, and how far it lights up the ground at night, in tiles. */
const MOON = { fight: 0.35, wide: 3.4 };

function live(game: Game): Scene {
  const eating = new Map<number, { food: FoodId; at: number }>(), fight = fightOf(game), group = new THREE.Group(), lamps: Lamp[] = [];
  const shimmer = new Shimmer(), guide = new Guide(() => LED.add(game));
  const moons = new Map<number, HarvestMoon>(), dropMoon = (id: number) => { const moon = moons.get(id); if (moon) { group.remove(moon.mesh); moon.dispose(); moons.delete(id); } }; let calm = 1;
  group.add(...shimmer.meshes, guide.mesh);
  /** It is for gathering, so in a fight only a little of it is left. */
  function moonsUp(now: number, passed: number) {
    calm += ((fight.inCombat ? MOON.fight : 1) - calm) * (1 - Math.exp(-passed / 300));
    for (const id of moons.keys()) if (!game.people.has(id)) dropMoon(id);
    for (const { id, shown: { x, z } } of game.people.values()) {
      const { bounty = 0 } = buffsOf(game, id); let moon = moons.get(id); if (!moon) { if (!bounty) continue; moons.set(id, moon = new HarvestMoon()); group.add(moon.mesh); }
      const light = moon.frame(bounty, BUFFS.bounty.raw, { x, y: aboveYou(x, z), z }, calm * shareOf(id), now); if (light === null) { dropMoon(id); continue; }
      lamps.push({ x, y: 1, z, wide: MOON.wide * light, color: LAMPLIGHT.gold });
    }
  }
  return {
    group, lamps, grounded: true, early: true,
    first() { return [new HarvestMoon().mesh]; },
    welcome() { eating.clear(); [...moons.keys()].forEach(dropMoon); guide.forget(); },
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
      moonsUp(now, Math.min(100, elapsed));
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
