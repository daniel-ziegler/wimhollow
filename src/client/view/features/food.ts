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
import { PIECES, type Piece } from '../../makings/matter';
import { HarvestMoon } from '../harvest-moon';
import { aboveYou } from '../mountain/ground';
import { BUFFS, GLOWS } from '../../../rules/food';
import { Guide, Shimmer } from '../food-lights';
import { shapeOfItem } from '../items';
import { LAMPLIGHT, type Lamp } from '../sky';
import { Bits } from './bits';
import type { FeatureView, Scene } from './scene';

/** In milliseconds: the hand on its way up or down, and one bite. */
const RAISES = 260, BITE = 420;
/** Where in each bite the crumbs fall, as a share of it, and where the mouth is: ahead of the feet and up, in tiles. */
const CRUMBS = { at: 0.25, many: 5, ahead: 0.24, high: 0.8 };
const CRUMB = { ...PIECES.chip, size: [0.024, 0.04], shape: [1, 0.8, 1.2], up: [0.7, 1.5] } satisfies Piece;
/** How much is left of it after the last bite, as a share of its size, and how long the next one takes to come out, in milliseconds. */
const LEAVES = 0.45, NEXT = 180;
/** How far the hand is up, from 0 to 1, so many milliseconds after it began. */
const raised = (ms: number) => clamp(Math.min(ms, EATS.takes - ms) / RAISES);
const crumbs = new Map<FoodId, readonly number[]>();
/** A few colors of the food itself, from all over it. */
function crumbsOf(food: FoodId): readonly number[] {
  let found = crumbs.get(food);
  if (!found) {
    const { solid, glow } = shapeOfItem(food), colors = (solid ?? glow)?.getAttribute('color'), one = new THREE.Color();
    crumbs.set(food, found = colors ? Array.from({ length: 8 }, (_, i) => one.fromBufferAttribute(colors, Math.floor((i + 0.5) / 8 * colors.count)).getHex()) : [0xf0d2a0]);
  }
  return found;
}
/** Of the harvest moon: how much of it shows in a fight, and how far it lights up the ground at night, in tiles. */
const MOON = { fight: 0.35, wide: 3.4 };

function live(game: Game): Scene {
  const eating = new Map<number, { food: FoodId; at: number; began: number; bitten: number; left: number; eaten: boolean }>(), bits = new Bits(), fight = fightOf(game), group = new THREE.Group(), lamps: Lamp[] = [];
  const shimmer = new Shimmer(), guide = new Guide(() => LED.add(game));
  const moons = new Map<number, HarvestMoon>(), dropMoon = (id: number) => { const moon = moons.get(id); if (moon) { group.remove(moon.mesh); moon.dispose(); moons.delete(id); } }; let calm = 1;
  group.add(...shimmer.meshes, guide.mesh, bits.mesh);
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
    welcome() { for (const who of eating.keys()) { const p = game.people.get(who); if (p) p.left = 1; } eating.clear(); [...moons.keys()].forEach(dropMoon); guide.forget(); },
    news(news) {
      const { who, now: food, bites, stops, saved } = news as FoodNews, life = elementsOf(game).life;
      if (saved) life.push(fx => fx.lift('life', () => { const p = game.people.get(who)?.shown ?? { x: 0, z: 0 }; return { x: p.x, z: p.z }; }, 14, 1400));
      if (bites) { const now = performance.now(); eating.set(who, { food: bites, at: now - RAISES * raised(now - (eating.get(who)?.at ?? now)), began: now, bitten: 0, left: eating.get(who)?.left ?? 1, eaten: false }); }
      // The hand goes down again, from as high as it is.
      if (stops || food) { const on = eating.get(who), now = performance.now(); if (on) { on.eaten = !!food; on.at = Math.min(on.at, now - EATS.takes + RAISES * raised(now - on.at)); } }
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
      bits.frame(Math.min(elapsed, 100) / 1000);
      for (const [who, on] of eating) {
        const { food, at, began } = on;
        const person = game.people.get(who), ms = now - at;
        if (!person || ms > EATS.takes + NEXT) { eating.delete(who); if (person) { person.shows = null; person.left = 1; } continue; }
        // Each bite takes a little of it. Once it is eaten the rest goes as the hand comes down, and then the next one is in it.
        const over = ms > EATS.takes, aims = over ? (ms - EATS.takes) / NEXT : on.eaten ? (1 - raised(ms)) < 0.5 ? LEAVES : 0 : 1 - (1 - LEAVES) * Math.min(1, on.bitten * BITE / (EATS.takes - 2 * RAISES));
        on.left += (aims - on.left) * (1 - Math.exp(-Math.min(elapsed, 100) / (over ? 30 : 55)));
        person.left = on.left;
        if (over) { person.shows = null; continue; }
        person.shows = food;
        if (fight.busy(who, now)) continue;
        const k = raised(ms), chewed = now - began, was = person.pose, bite = Math.max(0, Math.sin(chewed / BITE * Math.PI * 2)) * k;
        person.pose = { ...was, lean: (was?.lean ?? 0) + 0.05 * bite, bend: (was?.bend ?? 0) + 0.16 * bite, arms: [was?.arms?.[0] ?? { up: 0, out: 0 }, { up: 1.1 * k + 0.1 * bite, out: 0 }] };
        const nth = Math.floor(chewed / BITE - CRUMBS.at) + 1;
        if (nth <= on.bitten || k < 1) continue;
        on.bitten = nth;
        const { x, z, facing } = person.shown;
        bits.fling(CRUMB, CRUMBS.many, x + Math.sin(facing) * CRUMBS.ahead, z + Math.cos(facing) * CRUMBS.ahead, facing, 1.2, 0.8, crumbsOf(food), aboveYou(x, z) + CRUMBS.high);
      }
    },
  };
}

export const food = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
