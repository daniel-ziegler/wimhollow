// Someone eats: the food goes to their mouth, they take a few bites, and fireflies rise from them.
import * as THREE from 'three';
import type { FoodNews } from '../../../rules/features/food';
import type { FoodId } from '../../../rules/food';
import { clamp } from '../../../rules/numbers';
import { elementsOf } from '../../elements';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { heightAt } from '../mountain/ground';
import { LAMPLIGHT, type Lamp } from '../sky';
import type { FeatureView, Scene } from './scene';

/** In milliseconds: all of it, the hand on its way up or down, and one bite. */
const EATS = 1300, RAISES = 260, BITE = 260;

function live(game: Game): Scene {
  const eating = new Map<number, { food: FoodId; at: number }>(), fight = fightOf(game);
  /** Who glows from a glowcap in their food, and until when. */
  const glowing = new Map<number, number>();
  let lamps: Lamp[] = [];
  return {
    group: new THREE.Group(), get lamps() { return lamps; },
    welcome() { eating.clear(); glowing.clear(); },
    news(news) {
      const { who, food, now, left, season } = news as FoodNews;
      if (season === 'glowcap' && left > 0) glowing.set(who, performance.now() + left); else glowing.delete(who);
      if (!now) return;
      eating.set(who, { food, at: performance.now() });
      let last = { x: 0, z: 0 };
      const at = () => { const p = game.people.get(who)?.shown; if (p) last = { x: p.x, z: p.z }; return last; };
      elementsOf(game).life.push(fx => fx.lift('life', at, 6, 1100));
    },
    frame(now) {
      lamps = [];
      for (const [who, ends] of glowing) {
        const p = game.people.get(who)?.shown;
        if (now > ends) glowing.delete(who); else if (p) lamps.push({ x: p.x, y: 0.9 + heightAt(p.x, p.z), z: p.z, wide: 4.5 * clamp((ends - now) / 1500), color: LAMPLIGHT.blue });
      }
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
