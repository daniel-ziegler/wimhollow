// The Blarebell, the new version of the Oompaw: a bulb that walks on its roots, with a big orange flower for a horn. It fights as the Oompaw does, but one blast
// is no longer most of your health. The flower swells while it breathes in, and just before the blast it is wide open: a blow right into it stuffs the blast back.
// With a Grumpeak it plays along: it blows off a stone, or off the Grumpeak itself, and the blast comes from another side.
// Up to twice, and each time the blast gets bigger and stronger and goes further. It takes the stone that is closest to you, whenever that is closer than it is itself.
// Its burst of air stings a little too, so standing beside it and swinging isn't the answer to everything.
import { blower, HORN, OOMPAW, type Horn } from './oompaw';
import { REMADE } from './remade';

/** The numbers of the Oompaw, but for these. They can change while it is there, in the combat lab. */
export const BLARE: Horn & Required<Pick<Horn, 'further' | 'bounces' | 'grows' | 'longer' | 'hits' | 'parry' | 'gust' | 'turns' | 'trick' | 'trots' | 'order'>> = {
  ...HORN, blast: { ...HORN.blast, from: 11.5, warns: 855, lock: 260, again: 1300 }, toot: { ...HORN.toot, again: 6000 }, slide: { ...HORN.slide }, plug: { ...HORN.plug },
  further: 1.4, bounces: 2, grows: 0.1, longer: 0.2, hits: { damage: 32 }, parry: 180, gust: 14, turns: true, trick: { chance: 1, sooner: 700, waits: 1800, sidles: 2.6 }, trots: 2.4, order: { backs: 1.8, ready: 200 },
};
export const BLARES = { hp: 130 };
/** How much of a push it feels while it breathes in and blows. */
const STANDS = 0.35;
const TAU = Math.PI * 2, apart = (a: number) => Math.abs(((a + Math.PI) % TAU + TAU) % TAU - Math.PI);
export const BLAREBELL = Object.defineProperties({
  // takes: so that a weapon with an element can stuff it too, see feelsAll in lighter.ts.
  // strikesBack: back to its order, and so never a burst of air before that has rested.
  ...OOMPAW, strikesBack: 'chase', keepsLooking: true, finishes: new Set(['brace', 'wind', 'crouch']), takes: (_imp, _angle, { damage }) => damage, think: blower(BLARE), one: 'Blarebell', many: 'Blarebells', some: 'A Blarebell',
  // memory.open: the flower is wide open. From the front only.
  struck: (imp, angle, was, hit, gear, full) => {
    if (was === 'wind' && !hit.light && imp.memory.open && apart(angle + Math.PI - imp.facing) < 1.05) return 'plug';
    // Whatever it has begun it finishes, and hardly moves, so that four people around it don't throw it from one thing into the next. Being stunned still stops it.
    if (was === 'wind' || was === 'blow' || was === 'brace') { imp.vx *= STANDS; imp.vz *= STANDS; return true; }
    return OOMPAW.struck!(imp, angle, was, hit, gear, full);
  },
} satisfies typeof OOMPAW, {
  hp: { get: () => BLARES.hp, enumerable: true }, wind: { get: () => BLARE.blast.warns, enumerable: true }, range: { get: () => BLARE.blast.from, enumerable: true },
});
/** The numbers that Oompaws go by now, today's or the new ones. */
export const hornNow = (): Horn => (REMADE.on ? BLARE : HORN);
