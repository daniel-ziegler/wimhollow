// New versions that are only touched up, because people like these four as they are: the thistle imp, the Totterstack, the Whirligill and the Bellstilt.
// Each keeps its look, its name and its attacks, and gets one more thing that people can use against it.
import { BELLSTILT_KIND, stilted } from './bellstilt';
import { IMP } from './imp';
import { isHeavy, QUICK, type Kind } from './kind';
import { TOTTER } from './totter';
import { spinner, WHIRLIGILL } from './whirl';

/** Everything. A kind that has this hears of every blow, also of one by a weapon with an element, which otherwise neither pushes nor stops an enemy. */
export const feelsAll: Kind['takes'] = (_imp, _angle, { damage }) => damage;

/** The imp, the plain enemy with a weapon: it runs up to someone with its thorn blade raised, slashes, draws back and slashes once more.
 * wind: how long it shows the first slash, running up meanwhile until `near`. again: how long it shows the second, coming after you. It stands still and doesn't turn for the last `lock` of both.
 * cut: how long a slash takes, which lands at `lands` and carries it `steps` forward. long, wide: where it hits, a strip from its middle with round ends. */
export const IMPS = { hp: 27, damage: 10, speed: 3.2, wind: 680, again: 460, lock: 180, near: 1.2, runs: 3.6, cut: 230, lands: 70, steps: 0.35, long: 1.1, wide: 0.7, rest: 1000 };
/** `form` while it goes for its second slash. */
export const SECOND = 1;
export const NEW_IMP: Kind = Object.defineProperties({
  ...IMP, form: 0,
  think(imp, step) {
    const { t, who, goal, slow, set, to, far } = step, { memory } = imp;
    if (imp.state !== 'peek' && imp.state !== 'slash') imp.form = 0;
    // In a raid it jumps at walls and plants, as every imp did.
    if (imp.state === 'wind' ? imp.barrier !== null || (!who && goal !== null) : imp.state !== 'peek' && imp.state !== 'slash') return false;
    if (imp.state === 'slash') {
      slow(7);
      if (t >= IMPS.lands && memory.cut !== imp.since) {
        memory.cut = imp.since;
        const { long, wide } = cutOf(step.size * step.reach), sin = Math.sin(imp.dir), cos = Math.cos(imp.dir);
        for (const p of step.adventure.players.values()) {
          const dx = p.x - memory.fromX!, dz = p.z - memory.fromZ!, along = Math.max(0, Math.min(long, dx * sin + dz * cos));
          if (Math.hypot(dx - sin * along, dz - cos * along) < wide && step.may(p) && step.sees(p)) step.hurt(p, IMPS.damage, imp.form === SECOND ? 1 : 0.3);
        }
      }
      if (t < IMPS.cut) return true;
      if (imp.form === SECOND || !who) set('tired'); else { imp.form = SECOND; set('peek'); }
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
    memory.fromX = imp.x; memory.fromZ = imp.z;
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
export const cutOf = (size: number) => ({ long: IMPS.long * size, wide: IMPS.wide * size });

/** The Whirligill: a heavy blow while it spins bats it away, and it bowls over the enemies it meets. */
export const TOPS = { hp: 18, damage: 12, batted: 20 };
export const NEW_WHIRL: Kind = Object.defineProperties({
  ...WHIRLIGILL, takes: feelsAll, think: spinner(TOPS),
  struck: (imp, angle, was, hit, gear, full) => {
    if (was !== 'rush' || !isHeavy(hit)) return WHIRLIGILL.struck!(imp, angle, was, hit, gear, full);
    imp.dir = angle; imp.memory.met = 0; imp.memory.sore = 0;
    return 'slash';
  },
} satisfies Kind, { hp: { get: () => TOPS.hp, enumerable: true }, damage: { get: () => TOPS.damage, enumerable: true } });

/** The Bellstilt: more clouds, and a heavy blow or `hits` in a row knock its stilts away. Then its bell `lies` on the ground, and no hit stops it for `safe` after that. */
export const STILTS = { hp: 38, again: 7500, petal: 19, hits: 4, lies: 2400, safe: 5000 };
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
