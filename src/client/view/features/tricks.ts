// On trial in the lab (rules/element-tricks.ts): everyone's shadow over the ground, under the enemy that it is after (shadow-pool.ts). The figure beside it is drawn by echoes.ts.
import * as THREE from 'three';
import { TRICKS } from '../../../rules/element-tricks';
import type { TricksNews } from '../../../rules/features/tricks';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { NOTHING, targetOf, tricksOf } from '../../tricks';
import { heightAt } from '../mountain/ground';
import type { FeatureView, Scene } from './scene';
import { ShadowPool } from './shadow-pool';

/** How far the picture moves with the strongest burst, in tiles, and for how long, in milliseconds. */
const KICK = { far: 0.16, lasts: 170 } as const;

function live(game: Game): Scene {
  const group = new THREE.Group(), mine = tricksOf(game), fight = fightOf(game); if (!TRICKS.on) return { group };
  const pools = new Map<number, ShadowPool>(), nudge = { x: 0, z: 0 }, calm = matchMedia('(prefers-reduced-motion: reduce)'); let kicked = -Infinity, hard = 0, way = 0;
  return {
    group, nudge, grounded: true, early: true, first: () => { const one = new ShadowPool(); for (const mesh of one.group.children) mesh.visible = true; return [...one.group.children]; },
    welcome() { mine.now = NOTHING; mine.ones.clear(); for (const p of pools.values()) p.dispose(); pools.clear(); },
    news(news) { mine.now = news as unknown as TricksNews; },
    frame(now, elapsedMs) {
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
