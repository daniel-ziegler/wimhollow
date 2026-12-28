// New versions that are only touched up, because people like these four as they are: the thistle imp, the Totterstack, the Whirligill and the Bellstilt.
// Each keeps its look, its name and its attacks, and gets one more thing that people can use against it.
import { BELLSTILT_KIND, stilted } from './bellstilt';
import { IMP } from './imp';
import { isHeavy, type Kind } from './kind';
import { TOTTER } from './totter';
import { spinner, WHIRLIGILL } from './whirl';

/** Everything. A kind that has this hears of every blow, also of one by a weapon with an element, which otherwise neither pushes nor stops an enemy. */
export const feelsAll: Kind['takes'] = (_imp, _angle, { damage }) => damage;

/** The imp: a pounce that misses leaves its thistle stuck in the ground, head first, for this long. Hits don't free it. */
export const IMPS = { hp: 27, damage: 20, stuck: 1600 };
export const NEW_IMP: Kind = Object.defineProperties({
  ...IMP,
  think(imp, { t, set }) {
    const stop = () => { imp.vx = imp.vz = 0; };
    // `plug` is its thistle in the ground.
    if (imp.state === 'pounce' && t >= IMP.pounce && !imp.bitten && !imp.barrier && imp.target !== null) { imp.row = 0; imp.mad = false; stop(); set('plug'); return true; }
    if (imp.state !== 'plug') return false;
    stop();
    if (t >= IMPS.stuck) { imp.row = 0; imp.mad = false; set('chase'); }
    return true;
  },
  struck: (_imp, _angle, was) => (was === 'plug' ? true : null),
} satisfies Kind, { hp: { get: () => IMPS.hp, enumerable: true }, damage: { get: () => IMPS.damage, enumerable: true } });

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
export const STILTS = { hp: 38, again: 6500, petal: 22, hits: 4, lies: 2400, safe: 5000 };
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
