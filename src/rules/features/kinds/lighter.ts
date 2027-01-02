// New versions that are only touched up, because people like these four as they are: the thistle imp, the Totterstack, the Whirligill and the Bellstilt.
// Each keeps its look, its name and its attacks, and gets one more thing that people can use against it.
import { follow } from './aim';
import { BELLSTILT_KIND, stilted } from './bellstilt';
import { closesIn, leapsOn } from './closers';
import { IMP } from './imp';
import { inFan, isHeavy, QUICK, type Kind } from './kind';
import { moreOf } from './more';
import { LONGER, longer } from './tells';
import { TOTTER } from './totter';
import { spinner, WHIRL, WHIRLIGILL } from './whirl';

/** Everything. A kind that has this hears of every blow, also of one by a weapon with an element, which otherwise neither pushes nor stops an enemy. */
export const feelsAll: Kind['takes'] = (_imp, _angle, { damage }) => damage;

/** The imp, the plain enemy with a weapon: it runs up to someone with its thorn blade raised, slashes, draws back and slashes once more, and on higher steps again (more.ts).
 * wind: how long it shows the first slash, running up meanwhile until `near`. again: how long it shows the second, coming after you. It stands still and doesn't turn for the last `lock` of both.
 * cut: how long a slash takes, which lands at `lands` and carries it `steps` forward. far, arc: where it hits, a fan in front of it, as its blade goes: how far out, and how far around to each side, in radians. */
export const IMPS = { hp: 27, damage: 10, speed: 3.2, wind: 545, again: 370, lock: 160, near: 1.2, runs: 3.8, cut: 185, lands: 55, steps: 0.35, far: 1.7, arc: 0.65, rest: 1000 };
/** `form` while it goes for its second slash, from the left, and for a third one, from the right again. A fourth is as the second. */
export const SECOND = 1, THIRD = 2;
/** For how long before a slash it stands still, and how long it shows every one after the first. */
export const stillOf = () => IMPS.lock + longer('imp', LONGER.imp.lock);
export const againOf = () => IMPS.again + longer('imp', LONGER.imp.again);
/** How many it does in a row. */
const SLASHES = 2;
export const NEW_IMP: Kind = Object.defineProperties({
  ...IMP, form: 0,
  think(imp, step) {
    const { t, who, goal, slow, set, to, far } = step, { memory } = imp;
    follow(imp, who);
    // It lands with its blade first, and goes on fighting from there.
    if (closesIn(imp, step, { damage: IMPS.damage, push: 0.5, lands: true, done: () => { set(memory.leapt ? 'tired' : 'chase'); memory.leapt = 0; } })) return true;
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
      if (memory.cuts! >= SLASHES + moreOf('imp', imp.rank) || !who) { if (!leapsOn(imp, step)) set('tired'); } else { imp.form = memory.cuts! % 2 ? SECOND : THIRD; set('peek'); }
      return true;
    }
    if (!who) { set('chase'); return true; }
    const first = imp.state === 'wind', left = (first ? IMPS.wind * (imp.mad ? QUICK : 1) : againOf()) - t;
    if (left > stillOf()) {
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
  wind: { get: () => IMPS.wind, enumerable: true }, tired: { get: () => IMPS.rest - longer('imp', LONGER.imp.again), enumerable: true },
});
/** Where a slash hits, for the drawing too. size: how big this one is and how much further it reaches, see ranks.ts. */
export const cutOf = (size: number) => ({ far: IMPS.far * size, arc: IMPS.arc });

/** The Whirligill. One rule for every hit, whatever it is doing: it is thrown the way you strike, from where you see it, and always as far.
 * back: how many tiles by any hit, in `hop`. flies: how many by the last blow of a combo (`heavy`: one that pushes at least so much), in `flight`. That stuns the enemies it meets, and itself, for a moment (`stuns`), and into a tree or a wall it gets dizzy. Batted into nothing, it comes right back (`rallies`).
 * A hit that is `soft`, as the first two of the Wooden Staff's beam, throws it nowhere. It only flinches. */
export const TOPS = { hp: 18, damage: 12, stuns: 400, rallies: 1, back: 1.6, hop: 350, flies: 3.4, flight: 500, heavy: 2.9 };
export const NEW_WHIRL: Kind = Object.defineProperties({
  ...WHIRLIGILL, takes: feelsAll, think: spinner(TOPS),
  thrown: ({ push, soft }) => (soft ? null : push >= TOPS.heavy ? { tiles: TOPS.flies, ms: TOPS.flight, flies: true } : { tiles: TOPS.back, ms: TOPS.hop, flies: false }),
  struck: (imp, _angle, was, { push }) => {
    const { memory } = imp;
    if (was === 'wind') { memory.shoved = 1; return true; }
    // It lies there dizzy for the first hits, and then it has had enough.
    if (was === 'tired') { memory.sore = (memory.sore ?? 0) + 1; if (memory.sore < WHIRL.sore) return true; }
    memory.sore = 0;
    if (push >= TOPS.heavy || was === 'slash') return 'slash';
    if (was === 'rush' || (was === 'hurt' && memory.angry)) return true;
    memory.angry = 1;
    return 'hurt';
  },
} satisfies Kind, { hp: { get: () => TOPS.hp, enumerable: true }, damage: { get: () => TOPS.damage, enumerable: true } });

/** The Bellstilt: more clouds, and a heavy blow or `hits` in a row knock its stilts away. Then its bell `lies` on the ground, it lets out a cloud as it gets up, and no hit stops it for `safe` after that. */
export const STILTS = { hp: 52, again: 7500, petal: 15, hits: 4, lies: 1400, safe: 5000 };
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
