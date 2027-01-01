// The little stars that circle whoever ate a Shooting Star Pie, and fly at enemies. See rules/features/stars.ts. How they look is in view/little-stars.ts.
import * as THREE from 'three';
import { STARS, type StarNews } from '../../../rules/features/stars';
import { clamp } from '../../../rules/numbers';
import { buffsOf } from '../../fed';
import type { Game } from '../../game';
import { shareOf } from '../../others';
import { LittleStars, type LittleStar } from '../little-stars';
import { aboveYou } from '../mountain/ground';
import { LOOK_FROM, RIGHT, UP } from '../ruin/picture';
import type { FeatureView, Scene } from './scene';

/** How far from someone they circle and how high, how much higher the ring is behind them than in front, so that it leaves their face clear, how far around its streak goes (radians), how long one round takes, how long one takes to grow back, and how long it bursts. Tiles and milliseconds. */
const RING = 0.74, HIGH = 0.92, TILTS = 0.42, STREAK = 0.95, ROUND = 3000, GROWS = 500, BURSTS = 300;
/** How far behind it the streak of one that flies reaches at most, in tiles. */
const BEHIND = 1.5;
const AWAY = new THREE.Vector3(-LOOK_FROM.x, 0, -LOOK_FROM.z).normalize();

interface Shot { by: number; star: number; at: number; from: THREE.Vector3; to: THREE.Vector3; back: number }
function live(game: Game): Scene {
  const group = new THREE.Group(), drawn = new LittleStars(); group.add(drawn.mesh);
  let shots: Shot[] = [];
  const seat = ({ x, z }: { x: number; z: number }, star: number, many: number, now: number, behind = 0) => { const a = now / ROUND * Math.PI * 2 + star / many * Math.PI * 2 - behind, dx = Math.sin(a), dz = Math.cos(a); return new THREE.Vector3(x + dx * RING, aboveYou(x, z) + HIGH + TILTS * (dx * AWAY.x + dz * AWAY.z) + 0.04 * Math.sin(now / 420 + star * 2), z + dz * RING); };
  /** How far the middle of the streak lies beside the line from the star to its end, as the camera sees it. */
  const bendOf = (at: THREE.Vector3, tail: THREE.Vector3, middle: THREE.Vector3) => { const x = tail.dot(RIGHT), y = tail.dot(UP), long = Math.hypot(x, y) || 1, m = middle.clone().sub(at); return (-y * m.dot(RIGHT) + x * m.dot(UP)) / long; };
  return {
    group, early: true, first() { const own = new LittleStars(); own.show([{ at: new THREE.Vector3(), tail: new THREE.Vector3(0.1, 0, 0), bend: 0, size: 1, shown: 1, turn: 0, seed: 0 }], 0); return [own.mesh]; },
    welcome() { shots = []; },
    news(news) {
      const { by, star, x, z, back } = news as unknown as StarNews, person = game.people.get(by), now = performance.now();
      if (!person) return;
      shots = shots.filter(s => s.by !== by || s.star !== star);
      shots.push({ by, star, at: now, from: seat(person.shown, star, Math.max(1, buffsOf(game, by).stars ?? 3), now), to: new THREE.Vector3(x, aboveYou(x, z) + 0.55, z), back: now + back });
    },
    frame(now) {
      const stars: LittleStar[] = [];
      for (const { id, shown } of game.people.values()) {
        const many = buffsOf(game, id).stars ?? 0;
        for (let star = 0; star < many; star++) {
          const shot = shots.find(s => s.by === id && s.star === star), grown = shot ? clamp((now - shot.back + GROWS) / GROWS) : 1; if (grown <= 0) continue;
          const at = seat(shown, star, many, now), reach = STREAK * grown, tail = seat(shown, star, many, now, reach).sub(at);
          stars.push({ at, tail, bend: bendOf(at, tail, seat(shown, star, many, now, reach / 2)), size: grown * (1 + 0.5 * Math.sin(Math.PI * grown)), shown: shareOf(id), turn: 0.18 * Math.sin(now / 620 + star * 2), seed: (id * 0.37 + star * 0.31) % 1 });
        }
      }
      // One that shoots leaves the ring as fast as it flies, straight at the enemy, and is gone in a burst there.
      for (const { by, star, at, from, to } of shots) {
        const ms = now - at, k = ms / STARS.flies, shown = shareOf(by), seed = star * 0.31; if (ms > STARS.flies + BURSTS) continue;
        if (k < 1) { const here = from.clone().lerp(to, clamp(k)), tail = from.clone().sub(here); if (tail.length() > BEHIND) tail.setLength(BEHIND); stars.push({ at: here, tail, bend: 0, size: 1.3, shown, turn: now * 0.012, seed }); }
        else { const lands = clamp((ms - STARS.flies) / BURSTS); stars.push({ at: to, tail: new THREE.Vector3(), bend: 0, size: 1.15, shown, turn: 0.3 + star, seed, lands: Math.max(0.01, lands) }); }
      }
      shots = shots.filter(s => now < s.back); drawn.show(stars, now);
    },
  };
}
export const stars = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
