// On trial in the lab (rules/element-tricks.ts): the light of Radiance on the body of everyone who has its buff (the light itself is shared-light.ts), and everyone's shadow over the ground, under the enemy that it is after (shadow-pool.ts). The figure beside it is drawn by echoes.ts.
import * as THREE from 'three';
import { TRICKS } from '../../../rules/element-tricks';
import type { TricksNews } from '../../../rules/features/tricks';
import type { Gift } from '../../../rules/shared-gifts';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { NOTHING, targetOf, tricksOf } from '../../tricks';
import { lightUp } from '../body-light';
import { heightAt } from '../mountain/ground';
import type { FeatureView, Scene } from './scene';
import { ShadowPool } from './shadow-pool';

/** How far the picture moves with the strongest burst, in tiles, and for how long, in milliseconds. */
const KICK = { far: 0.16, lasts: 170 } as const;

/** The light of a Radiance that somebody has on their body: how much between two lights and as one comes, how long that takes to settle, and how long before its end it goes, in milliseconds. */
const LIT = { stays: 0.62, settles: 420, goes: 700 } as const;
/** How much a gift does, from 0 to 1, for how large its light is. What a weapon gives by itself comes to about a third, and with a few patches to share to more than half. */
const givesOf = (g: Gift) => 1 - Math.exp(-((g.stronger ?? 0) + (g.quicker ?? 0) + (g.crits ?? 0) + (g.guards ?? 0) + (g.heals ?? 0) / 20) / 0.15);
function live(game: Game): Scene {
  const group = new THREE.Group(), mine = tricksOf(game), fight = fightOf(game); if (!TRICKS.on) return { group };
  const pools = new Map<number, ShadowPool>(), nudge = { x: 0, z: 0 }, calm = matchMedia('(prefers-reduced-motion: reduce)'); let kicked = -Infinity, hard = 0, way = 0;
  /** Who has some of the light, since when, and how much of it shows. */
  const lit = new Map<number, { at: number; much: number }>();
  return {
    group, nudge, grounded: true, early: true, first: () => { const one = new ShadowPool(); for (const mesh of one.group.children) mesh.visible = true; return [...one.group.children]; },
    welcome() { mine.now = NOTHING; mine.ones.clear(); for (const p of pools.values()) p.dispose(); pools.clear(); },
    news(news) { const m = news as unknown as TricksNews; if (m.t === 'light') { if (m.by === game.you) mine.light = { glow: m.glow, touched: m.touched, at: performance.now() }; return; }
      mine.now = m; },
    frame(now, elapsedMs) {
      for (const { who } of mine.now.gifts) if (!lit.has(who)) lit.set(who, { at: now, much: 0 });
      for (const [who, own] of lit) {
        const has = mine.now.gifts.find(g => g.who === who), flare = Math.max(0, 1 - (now - Math.max(own.at, mine.reached.get(who) ?? 0)) / LIT.settles), to = has ? LIT.stays + (1 - LIT.stays) * flare : 0;
        own.much += (to - own.much) * (1 - Math.exp(-Math.min(100, elapsedMs) / (has ? 60 : LIT.goes / 3)));
        const light = lightUp(who); light.strong = own.much; if (has) { const gives = givesOf(has.gift); light.gives = light.gives === undefined ? gives : light.gives + (gives - light.gives) * (1 - Math.exp(-Math.min(100, elapsedMs) / 150)); }
        if (!has && own.much < 0.02) { light.strong = 0; light.gives = undefined; lit.delete(who); }
      }
      for (const s of mine.now.shadows) if (!pools.has(s.by)) { const p = new ShadowPool(); pools.set(s.by, p); group.add(p.group); }
      for (const h of fight.harmed) if (h.from === 'shadow') {
        const power = pools.get(h.by)?.strikes(h.much) ?? 0;
        if (power) fight.note({ t: 'reaps', by: h.by, x: h.x, z: h.z, much: power });
        if (power && h.by === game.you) { kicked = now; hard = power; way = Math.atan2(h.x - game.position.x, h.z - game.position.z); }
      }
      for (const [by, p] of pools) {
        const s = mine.now.shadows.find(o => o.by === by), at = s && targetOf(game, s), from = mine.ones.get(by);
        p.frame(s && at ? { ...at, y: heightAt(at.x, at.z), many: s.many, from: from ?? at, drawn: from?.drawn ?? 0 } : null, elapsedMs);
        if (!s && p.gone) { p.dispose(); pools.delete(by); }
      }
      const t = (now - kicked) / KICK.lasts, far = t < 1 && !calm.matches ? KICK.far * hard * Math.sin(Math.PI * Math.sqrt(t)) * (1 - t) : 0; nudge.x = Math.sin(way) * far; nudge.z = Math.cos(way) * far;
    },
  };
}
export const tricks = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
