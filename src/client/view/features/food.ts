// Someone eats: the food goes to their mouth, they take a few bites, and fireflies rise from them. Whoever ate something that glows shines in the dark, and food-lights.ts has what else food shows.
import * as THREE from 'three';
import type { FoodNews } from '../../../rules/features/food';
import type { FoodId } from '../../../rules/food';
import { clamp } from '../../../rules/numbers';
import { elementsOf } from '../../elements';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { buffsOf, LED } from '../../fed';
import { GLOWS } from '../../../rules/food';
import { Guide, Shimmer } from '../food-lights';
import { LAMPLIGHT, type Lamp } from '../sky';
import type { FeatureView, Scene } from './scene';

/** In milliseconds: all of it, the hand on its way up or down, and one bite. */
const EATS = 1300, RAISES = 260, BITE = 260;

function live(game: Game): Scene {
  const eating = new Map<number, { food: FoodId; at: number }>(), /** Who glows from a glowcap used as a spice, and until when. */ spiced = new Map<number, number>(), fight = fightOf(game), group = new THREE.Group(), lamps: Lamp[] = [];
  const shimmer = new Shimmer(), guide = new Guide(() => LED.add(game));
  group.add(...shimmer.meshes, guide.mesh);
  return {
    group, lamps, grounded: true, early: true,
    welcome() { eating.clear(); spiced.clear(); guide.forget(); },
    news(news) {
      const { who, now: food, saved, glow = 0 } = news as FoodNews, life = elementsOf(game).life;
      if (glow) spiced.set(who, performance.now() + glow); else spiced.delete(who);
      if (saved) life.push(fx => fx.lift('life', () => { const p = game.people.get(who)?.shown ?? { x: 0, z: 0 }; return { x: p.x, z: p.z }; }, 14, 1400));
      if (!food) return;
      eating.set(who, { food, at: performance.now() });
      let last = { x: 0, z: 0 };
      const at = () => { const p = game.people.get(who)?.shown; if (p) last = { x: p.x, z: p.z }; return last; };
      elementsOf(game).life.push(fx => fx.lift('life', at, 6, 1100));
    },
    frame(now, elapsed) {
      lamps.length = 0;
      for (const { id, shown } of game.people.values()) { const glows = Math.max(buffsOf(game, id).glows ?? 0, (spiced.get(id) ?? 0) > now ? 1 : 0); if (glows) lamps.push({ x: shown.x, y: 0.7, z: shown.z, wide: glows * GLOWS * (1 + 0.03 * Math.sin(now / 420)), color: LAMPLIGHT.mint }); }
      shimmer.frame(game, now); guide.frame(game, now, Math.min(elapsed, 100), lamps);
      for (const [who, { food, at }] of eating) {
        const person = game.people.get(who), ms = now - at;
        if (!person || ms > EATS) { eating.delete(who); if (person) person.shows = null; continue; }
        person.shows = food;
        if (fight.busy(who, now)) continue;
        const k = clamp(Math.min(ms, EATS - ms) / RAISES), was = person.pose, bite = Math.max(0, Math.sin(ms / BITE * Math.PI * 2)) * k;
        person.pose = { ...was, lean: (was?.lean ?? 0) + 0.06 * bite, arms: [was?.arms?.[0] ?? { up: 0, out: 0 }, { up: 1.32 * k - 0.07 * bite, out: 0 }] };
      }
    },
  };
}

export const food = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
