// The light that the Mender gives: a glowing ball of yarn that rolls after whoever has one, on the way that they walked, so it never has to go around anything. Its light on the ground and how it goes out in the mist are in veil.ts.
import * as THREE from 'three';
import { MENDER_AT } from '../../../rules/mender';
import type { Game } from '../../game';
import type { MistAround } from '../../mist';
import { pieceOf } from '../mender';
import { heightAt } from '../mountain/ground';

/** In tiles: its size from the middle, how far behind it rolls, from how far away it shows, and how far someone goes at once without having walked. */
const BALL = { size: 0.27, behind: 0.85, seen: 40, leap: 3 } as const;
/** From this close to her, a new one rolls out of her lap. Its way then shortens by this share every second. */
const FROM_HER = 9, COMES = 2.4;
/** Where a new one comes to rest beside whoever gets it, in tiles: to the left in the picture, and a little toward the camera. */
const ASIDE = { x: -0.5, z: 1.15 } as const;
/** How long it takes to come apart once its light is used up, in milliseconds. */
const GONE = { from: 500, to: 1300 } as const;
interface Ball { group: THREE.Group; way: { x: number; z: number }[]; behind: number; x: number; z: number }
const balls = new WeakMap<Game, Map<number, Ball>>();
/** Where the ball of this person lies, if it is there. */
export const ballOf = (game: Game, who: number): { x: number; z: number } | null => balls.get(game)?.get(who) ?? null;

const axis = new THREE.Vector3(), step = new THREE.Quaternion();
export class RollingLights {
  readonly group = new THREE.Group();
  private readonly all = new Map<number, Ball>();
  constructor(private readonly game: Game) { balls.set(game, this.all); }
  frame(mist: MistAround, now: number, elapsedMs: number) {
    const { game, all } = this, me = game.me?.shown, ago = mist.clearedAt === null ? 0 : now - mist.clearedAt, holds = ago < GONE.to;
    for (const [who, ball] of all) if (!holds || !mist.light.has(who) || !game.people.has(who)) { this.group.remove(ball.group); all.delete(who); }
    if (!me || !holds) return;
    for (const who of mist.light) {
      const at = game.people.get(who)?.shown;
      if (!at) continue;
      let ball = all.get(who);
      if (!ball) {
        const group = pieceOf('yarn', 'light');
        if (!group) return;
        // It is there at once for whoever had it before, and rolls to whoever has just got it from her.
        const near = Math.hypot(at.x - MENDER_AT.x, at.z - MENDER_AT.z) < FROM_HER, from = near ? { x: MENDER_AT.x + 1.1, z: MENDER_AT.z + 1.1 } : { x: at.x - 0.6, z: at.z - 0.6 };
        // Hers comes around to the side that the camera sees, because straight from her it would stop hidden behind whoever gets it.
        const way = near ? [{ x: at.x, z: at.z }, { x: at.x + ASIDE.x, z: at.z + ASIDE.z }, from] : [{ x: at.x, z: at.z }, from];
        ball = { group, way, behind: near ? way.slice(1).reduce((sum, b, i) => sum + Math.hypot(b.x - way[i]!.x, b.z - way[i]!.z), 0) : BALL.behind, ...from };
        all.set(who, ball); this.group.add(group);
      }
      const { way, group } = ball, last = way[0]!, went = Math.hypot(at.x - last.x, at.z - last.z);
      if (went > BALL.leap) { way.length = 0; way.push({ x: at.x, z: at.z }, { x: at.x - 0.6, z: at.z - 0.6 }); ball.x = at.x - 0.6; ball.z = at.z - 0.6; }
      else if (went > 0.12) way.unshift({ x: at.x, z: at.z });
      ball.behind += (BALL.behind - ball.behind) * (1 - Math.exp(-COMES * Math.min(elapsedMs, 100) / 1000));
      // As far back on their way as it should be.
      let left = ball.behind, a: { x: number; z: number } = at, x = way.at(-1)!.x, z = way.at(-1)!.z;
      for (let i = 0; i < way.length; i++) {
        const b = way[i]!, far = Math.hypot(b.x - a.x, b.z - a.z);
        if (far >= left) { const k = far > 0 ? left / far : 0; x = a.x + (b.x - a.x) * k; z = a.z + (b.z - a.z) * k; way.length = Math.min(way.length, i + 3); break; }
        left -= far; a = b;
      }
      const dx = x - ball.x, dz = z - ball.z, moved = Math.hypot(dx, dz);
      if (moved > 1e-4) group.quaternion.premultiply(step.setFromAxisAngle(axis.set(dz / moved, 0, -dx / moved), moved / BALL.size));
      ball.x = x; ball.z = z;
      const k = Math.min(1, Math.max(0, (ago - GONE.from) / (GONE.to - GONE.from)));
      group.visible = Math.hypot(x - me.x, z - me.z) < BALL.seen;
      group.scale.setScalar(Math.max(0.001, BALL.size * (1 - k * k))); group.position.set(x, heightAt(x, z) + BALL.size * 0.95, z);
    }
  }
}
