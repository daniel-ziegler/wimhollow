// The new version of the Grumblehive, with the same name. It throws a few times in a row, more often the higher its tier is, at you and ahead of you, and then has to dip for
// a long time. When it swells up, a heavy blow bursts it, and its honey glues its own friends to the ground.
import { CROWDED, HIVE, thrower, type Hive } from './hive';
import { isHeavy } from './kind';
import { REMADE } from './remade';

/** The numbers of today's, but for these. They can change while it is there, in the combat lab. */
export const GLUE: Hive & Required<Pick<Hive, 'every' | 'volley' | 'fair' | 'bursts'>> = {
  ...CROWDED, swells: 1100, every: 4200, volley: { many: { grunt: 2, scrapper: 2, veteran: 2, elite: 3, master: 3, champion: 4 }, apart: 330, damage: 8, ahead: 0.9 }, fair: { from: 'veteran', every: 5200, apart: 560, flies: 850, lasts: 3500, rest: 900, damage: 13 }, bursts: { reach: 3.2, glued: 2200, dazed: 1800 },
};
export const GLUES = { hp: 48 };
export const GLUEHIVE = Object.defineProperties({
  ...HIVE, think: thrower(GLUE),
  // So that a weapon with an element can burst it too, see feelsAll in lighter.ts.
  takes: (_imp, _angle, { damage }) => damage,
  struck: (imp, _angle, was, hit) => {
    if (was === 'swell' && isHeavy(hit)) { imp.memory.burst = 1; return 'dizzy'; }
    return was === 'swell' || was === 'scoot' || was === 'dizzy' ? true : null;
  },
} satisfies typeof HIVE, { hp: { get: () => GLUES.hp, enumerable: true } });
/** The numbers that Grumblehives go by now, today's or the new ones. */
export const hiveNow = (): Hive => (REMADE.on ? GLUE : CROWDED);
