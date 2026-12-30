// New versions that are only touched up, because people like these four as they are: the thistle imp, the Totterstack, the Whirligill and the Bellstilt.
// Each keeps its look, its name and its attacks, and gets one more thing that people can use against it.
import { follow } from './aim';
import { BELLSTILT_KIND, stilted } from './bellstilt';
import { closesIn } from './closers';
import type { Imp } from '../imps';
import { IMP } from './imp';
import { inFan, isHeavy, QUICK, type Kind } from './kind';
import { moreOf } from './more';
import { TOTTER } from './totter';
import { hopBack, spinner, WHIRL, WHIRLIGILL } from './whirl';

/** Everything. A kind that has this hears of every blow, also of one by a weapon with an element, which otherwise neither pushes nor stops an enemy. */
export const feelsAll: Kind['takes'] = (_imp, _angle, { damage }) => damage;

/** The imp, the plain enemy with a weapon: it runs up to someone with its thorn blade raised, slashes, draws back and slashes once more, and on higher steps again (more.ts).
 * wind: how long it shows the first slash, running up meanwhile until `near`. again: how long it shows the second, coming after you. It stands still and doesn't turn for the last `lock` of both.
 * cut: how long a slash takes, which lands at `lands` and carries it `steps` forward. far, arc: where it hits, a fan in front of it, as its blade goes: how far out, and how far around to each side, in radians. */
export const IMPS = { hp: 27, damage: 10, speed: 3.2, wind: 545, again: 370, lock: 160, near: 1.2, runs: 3.8, cut: 185, lands: 55, steps: 0.35, far: 1.7, arc: 0.65, rest: 1000 };
/** `form` while it goes for its second slash, from the left, and for a third one, from the right again. A fourth is as the second. */
export const SECOND = 1, THIRD = 2;
/** How many it does in a row. */
const SLASHES = 2;
export const NEW_IMP: Kind = Object.defineProperties({
  ...IMP, form: 0,
  think(imp, step) {
    const { t, who, goal, slow, set, to, far } = step, { memory } = imp;
    follow(imp, who);
    // It lands with its blade first, and goes on fighting from there.
    if (closesIn(imp, step, { damage: IMPS.damage, push: 0.5, lands: true, done: () => set('chase') })) return true;
    if (imp.state !== 'peek' && imp.state !== 'slash') imp.form = 0;
    // In a raid it jumps at walls and plants, as every imp did.
    if (imp.state === 'wind' ? imp.barrier !== null || (!who && goal !== null) : imp.state !== 'peek' && imp.state !== 'slash') return false;
    if (imp.state === 'slash') {
      slow(7);
      if (t >= IMPS.lands && memory.cut !== imp.since) {
        memory.cut = imp.since;
        const fan = cutOf(step.size * step.reach), from = { x: memory.fromX!, z: memory.fromZ! };
        for (const p of step.adventure.players.values()) if (inFan(from, imp.dir, fan, p) && step.may(p) && step.sees(p)) step.hurt(p, IMPS.damage, memory.cuts === SLASHES + moreOf('imp', imp.rank) ? 1 : 0.3);
      }
      if (t < IMPS.cut) return true;
      if (memory.cuts! >= SLASHES + moreOf('imp', imp.rank) || !who) set('tired'); else { imp.form = memory.cuts! % 2 ? SECOND : THIRD; set('peek'); }
      return true;
    }
    if (!who) { set('chase'); return true; }
    const first = imp.state === 'wind', left = (first ? IMPS.wind * (imp.mad ? QUICK : 1) : IMPS.again) - t;
    if (left > IMPS.lock) {
      imp.dir = to(who);
      if (far(who) > IMPS.near * step.size) step.go(IMPS.runs, imp.dir); else slow(14);
    } else slow(16);
    imp.facing = imp.dir;
    if (left > 0) return true;
    memory.fromX = imp.x; memory.fromZ = imp.z; memory.cuts = first ? 1 : memory.cuts! + 1;
    const push = IMPS.steps * 7;
    imp.vx = Math.sin(imp.dir) * push; imp.vz = Math.cos(imp.dir) * push;
    set('slash');
    return true;
  },
} satisfies Kind, {
  hp: { get: () => IMPS.hp, enumerable: true }, damage: { get: () => IMPS.damage, enumerable: true }, speed: { get: () => IMPS.speed, enumerable: true },
  wind: { get: () => IMPS.wind, enumerable: true }, tired: { get: () => IMPS.rest, enumerable: true },
});
/** Where a slash hits, for the drawing too. size: how big this one is and how much further it reaches, see ranks.ts. */
export const cutOf = (size: number) => ({ far: IMPS.far * size, arc: IMPS.arc });

/** The Whirligill: a heavy blow while it spins bats it away, and it bowls over the enemies it meets. That, a tree or a wall makes it dizzy. Batted into nothing, it comes right back.
 * flies: how many tiles a heavy blow sends it, in `flight`. Any other hit while it spins makes it hop back, `most` tiles just before it reaches somebody and `least` when it is still further away or was hit a moment ago. A hit while it winds up or is dizzy shoves it `least` tiles too, so that none looks ignored. */
export const TOPS = { hp: 18, damage: 12, batted: 20, rallies: 1, flies: 3.4, flight: 500, least: 1, most: 2.2 };
/** How well timed a hit on it is, from 0 to 1: it is best when it has almost reached somebody. Where people see it, which is a little late. */
const timed = ({ memory }: Imp) => Math.max(0, Math.min(1, 1 - ((memory.gap ?? Infinity) - WHIRL.touch) / 1.2));
const HOP = 400;
export const NEW_WHIRL: Kind = Object.defineProperties({
  ...WHIRLIGILL, takes: feelsAll, think: spinner(TOPS),
  struck: (imp, angle, was, hit, gear, full) => {
    const { memory } = imp;
    if (was === 'rush' && gear && !isHeavy(hit)) {
      // Every hit throws it back, also those of a quick combo. How far depends a little on the moment.
      const again = memory.clock! < (memory.back ?? 0), far = again ? TOPS.least : TOPS.least + (TOPS.most - TOPS.least) * timed(imp);
      memory.struck = memory.clock!;
      hopBack(imp, angle, { speed: 2000 * far / HOP, time: HOP });
      return true;
    }
    if (gear && (was === 'wind' || was === 'tired')) {
      const sore = was === 'tired' ? WHIRLIGILL.struck!(imp, angle, was, hit, gear, full) : true;
      if (sore !== true) return sore;
      // As far as it slides before it stands again, see `slow` in think().
      const speed = TOPS.least * (was === 'wind' ? 13.5 : 10.5);
      imp.vx = Math.sin(angle) * speed; imp.vz = Math.cos(angle) * speed; memory.shoved = 1;
      return true;
    }
    if (was !== 'rush' || !isHeavy(hit)) return WHIRLIGILL.struck!(imp, angle, was, hit, gear, full);
    memory.flies = TOPS.flies * (0.75 + 0.25 * timed(imp));
    imp.dir = angle; imp.memory.met = 0; imp.memory.sore = 0; imp.memory.crashed = 0;
    return 'slash';
  },
} satisfies Kind, { hp: { get: () => TOPS.hp, enumerable: true }, damage: { get: () => TOPS.damage, enumerable: true } });

/** The Bellstilt: more clouds, and a heavy blow or `hits` in a row knock its stilts away. Then its bell `lies` on the ground, it lets out a cloud as it gets up, and no hit stops it for `safe` after that. */
export const STILTS = { hp: 52, again: 7500, petal: 19, hits: 4, lies: 1400, safe: 5000 };
export const NEW_BELLSTILT: Kind = Object.defineProperties({
  // Nobody makes it mad: being felled, and standing firm after that, is its own answer to many hits.
  ...BELLSTILT_KIND, takes: feelsAll, think: stilted(STILTS), temper: Infinity,
  struck: (imp, _angle, was, hit) => {
    const { memory } = imp;
    if (memory.felled) return true;
    if (isHeavy(hit) || imp.row >= STILTS.hits) { memory.felled = 1; imp.row = 0; return 'topple'; }
    // Small hits don't stop a cast that is well on its way.
    return was === 'wind' && memory.firm ? true : null;
  },
} satisfies Kind, { hp: { get: () => STILTS.hp, enumerable: true } });

/** The Totterstack is in totter.ts, because its drawing asks there: softer slams, and now and then the cap on top flies up and the second slam comes late. */
export { STACK } from './totter';
export const NEW_TOTTER: Kind = TOTTER;
