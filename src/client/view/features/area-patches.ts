// On trial in the lab (rules/features/area-patches.ts): the flames that a Candle throws with a Finisher, one after another, so that people can count them. The ring of a Star Lantern is drawn as any other ring of light.
import * as THREE from 'three';
import type { AreaNews } from '../../../rules/features/area-patches';
import { elementsOf } from '../../elements';
import { fightOf } from '../../fight';
import type { FeatureView } from './scene';

/** They light up in an open circle around whoever threw them, behind and beside them, and then fly one after another. flies, lit: how long it flies, and how long before that it is seen standing there, in milliseconds. wide: how far from them, in tiles. open: the part of the circle towards the enemy that stays free. */
const LOOK = { flies: 170, lit: 300, wide: 1.4, open: 0.34, high: 0.45, size: 0.9 };
export const areaPatches = {
  live(game) {
    const elements = elementsOf(game), fight = fightOf(game);
    let waiting: { at: number; draw: () => void }[] = [];
    return {
      group: new THREE.Group(),
      news(news) {
        const { by, to } = news as unknown as AreaNews, now = performance.now();
        const p = game.people.get(by)?.shown ?? { x: to[0]!.at[1], z: to[0]!.at[2] }, ahead = Math.atan2(to[0]!.at[1] - p.x, to[0]!.at[2] - p.z);
        for (const [i, { at: [id, x, z], ms }] of to.entries()) {
          const part = to.length === 1 ? 0.25 : i / (to.length - 1), way = ahead + Math.PI * 2 * (LOOK.open / 2 + part * (1 - LOOK.open)), spot = { x: p.x + Math.sin(way) * LOOK.wide, z: p.z + Math.cos(way) * LOOK.wide };
          const there = () => { const imp = id ? fight.imps.get(id) : undefined; return { x: imp?.x ?? x, y: 0.7, z: imp?.z ?? z }; }, all = LOOK.lit + LOOK.flies, begins = now + Math.max(0, ms - all);
          waiting.push({ at: begins, draw: () => elements.drawn.push({ element: 'fire', ms: all + 400, draw: fx => {
            fx.held('fire', () => {
              // Standing, its flame points up. Then it turns towards whom it is for.
              const age = performance.now() - begins, to = there(), go = Math.max(0, age - LOOK.lit) / LOOK.flies, part = Math.min(1, go * go), far = Math.hypot(to.x - spot.x, to.z - spot.z) || 1, lean = Math.min(1, go * 4);
              return go >= 1 ? null : { at: { x: spot.x + (to.x - spot.x) * part, y: LOOK.high + Math.sin(age / 60) * 0.04 * (1 - part), z: spot.z + (to.z - spot.z) * part }, way: { x: (to.x - spot.x) / far * lean, y: lean - 1, z: (to.z - spot.z) / far * lean }, by: Math.min(1, age / 90) };
            }, LOOK.size, all);
          } }) });
        }
      },
      frame(now) { if (!waiting.length) return; for (const w of waiting) if (w.at <= now) w.draw(); waiting = waiting.filter(w => w.at > now); },
    };
  },
} satisfies FeatureView;
