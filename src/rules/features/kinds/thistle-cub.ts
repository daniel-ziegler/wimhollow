// The thistle cub as people know it: it runs after you, faster than you walk, and slashes without stopping, on higher steps several times in a row (more.ts). Its newer version no longer cares whether you look at it,
// and shows each slash a little longer, with the ground that it will hit. A miss only makes it try again sooner.
import { follow, soonAt } from './aim';
import { CUB, prowlers } from './cub';
import { isScary, SIGNS } from './dread';
import { inFan, type Kind } from './kind';
import { moreOf } from './more';
import { endsBig, LONGER, longer, rounds } from './tells';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. A walk is 4.4.
 * near: how near someone has to be for it to come. runs: how fast it comes after you, and `chases` how fast it still does with its paw raised.
 * start: it raises its paw this near, for `wind`, and doesn't turn for the last `lock`. The slash lands at `lands`. far, arc: where it hits, a fan in front of it: how far out, and how far around to each side, in radians.
 * rest: how long it catches its breath after a hit, and `again` after a miss. */
export const CHASE = { hp: 20, damage: 15, near: 7.5, runs: 5.3, chases: 5.2, start: 2, wind: 330, lock: 100, lands: 60, slash: 300, far: 2.1, arc: 0.95, rest: 850, again: 380 };
/** Where it hits, for the drawing too. size: how big this one is and how much further it reaches, see ranks.ts. */
export const pawOf = (size: number, form = 0) => (form === REND ? { far: CHASE.far * size * SIGNS.cub.far, arc: SIGNS.cub.arc } : { far: CHASE.far * size, arc: CHASE.arc });
/** `form` for the last slash of an Elite, which tears far ahead, and for its slashes before that, which it draws back for longer (dread.ts). */
export const REND = 1, DRAWN = 2;
/** How long it shows a slash. */
export const warnOf = (form: number) => CHASE.wind + (form === REND ? SIGNS.cub.shows + longer('cub', LONGER.cub.rend) : form === DRAWN ? SIGNS.cub.longer + longer('cub', LONGER.cub.drawn) : longer('cub', LONGER.cub.wind));
/** For how long before it lands it doesn't turn any more. */
export const lockOf = (form: number) => (form === REND ? SIGNS.cub.lock + longer('cub', LONGER.cub.lock) : CHASE.lock);
const harmOf = (form: number) => CHASE.damage * (form === REND ? SIGNS.cub.hits : form === DRAWN ? SIGNS.cub.quick : 1);

export const THISTLE_CUB: Kind = Object.defineProperties({
  ...CUB,
  think(imp, step) {
    const { t, who, goal, set, slow, turn, go, to, far, sees } = step, { memory } = imp, { prey } = prowlers(step, CHASE.near);
    const leave = () => { imp.target = null; memory.angry = 0; imp.row = 0; imp.mad = false; set(goal ? 'chase' : 'idle'); };
    follow(imp, who);
    switch (imp.state) {
      case 'idle': {
        const seen = prey();
        if (!seen) return false;
        imp.target = seen.id; memory.angry = 1; set('chase');
        return true;
      }
      case 'peek':
        if (!who) { leave(); return true; }
        if (t < warnOf(imp.form) - lockOf(imp.form)) {
          const soon = soonAt(imp, who, CHASE.lock + CHASE.lands + 50);
          imp.dir = soon.dir;
          // Before it tears it digs its paws in and only creeps on, so that a step aside is enough.
          if (soon.far > 0.9 * step.size) go(CHASE.chases * (imp.form === REND ? SIGNS.cub.creeps : 1), imp.dir); else slow(14);
        } else slow(12);
        imp.facing = imp.dir;
        if (t >= warnOf(imp.form)) { imp.bitten = false; memory.cut = 0; memory.fromX = imp.x; memory.fromZ = imp.z; if (imp.form === REND) { imp.vx = Math.sin(imp.dir) * SIGNS.cub.lunge; imp.vz = Math.cos(imp.dir) * SIGNS.cub.lunge; } set('slash'); }
        return true;
      case 'slash':
        slow(9);
        if (!memory.cut && t >= CHASE.lands) {
          memory.cut = 1;
          const fan = pawOf(step.size * step.reach, imp.form), from = { x: memory.fromX!, z: memory.fromZ! };
          for (const p of step.adventure.players.values()) if (inFan(from, imp.dir, fan, p) && step.may(p) && sees(p) && step.hurt(p, harmOf(imp.form))) imp.bitten = true;
        }
        if (t >= CHASE.slash && who && memory.cuts! < moreOf('cub', imp.rank)) { memory.cuts!++; imp.form = isScary(imp) && memory.cuts === moreOf('cub', imp.rank) && endsBig(imp) ? REND : isScary(imp) ? DRAWN : 0; imp.dir = to(who); set('peek'); return true; }
        if (t >= CHASE.slash) { memory.rests = (imp.bitten ? CHASE.rest : CHASE.again) - longer('cub', LONGER.cub.wind); set('tired'); }
        return true;
      case 'tired':
        slow(9);
        if (t >= (memory.rests ?? CHASE.rest)) set('chase');
        return true;
      case 'chase': {
        if (!who) {
          if (memory.angry) { leave(); if (!goal) return true; }
          // On its way to a wall or a chest, whoever comes near is more fun.
          const seen = t > 150 ? prey() : null;
          if (seen) imp.target = seen.id;
          return seen !== null;
        }
        memory.angry = 1;
        // Someone behind a wall: it breaks through, as imps do.
        if (!sees(who)) return false;
        turn(to(who), 14);
        if (far(who) < CHASE.start * step.reach) {
          imp.dir = to(who); memory.cuts = 0; imp.form = isScary(imp) ? DRAWN : 0; set('peek');
          if ((imp.state as string) === 'peek') rounds(imp);
          // Others are at it, so it runs around you until it is its turn.
          if (imp.state === 'chase') go(3, to(who) + (imp.id % 2 ? 1.7 : -1.7));
        } else go(CHASE.runs, to(who));
        return true;
      }
      default: return false;
    }
  },
} satisfies Kind, { hp: { get: () => CHASE.hp, enumerable: true }, damage: { get: () => CHASE.damage, enumerable: true }, speed: { get: () => CHASE.runs, enumerable: true }, tired: { get: () => CHASE.rest, enumerable: true } });
