// The numbers of the patches that change how somebody fights, see ways.ts. A file of its own, because build.ts asks it too.
/** most: how much of a blow all Hand Mirrors together repeat. push: next to that of your own blow. */
export const MIRROR = { most: 1, push: 0.6, /** How far past an enemy's body the arrow of a bow's ghost still hits it, in tiles. */ wide: 0.15, /** A staff's ghost shows this often at most, in milliseconds. */ again: 900 };
/** The Grasshopper's last blow, for whoever attacks while they still dash: the dash is its wind-up, so this part of the whole movement is over already when it begins. most: no more than this part of the way to the hit. */
export const OPENER = { into: 0.22, most: 0.5 };
/** How far in it begins, in milliseconds of its own movement. */
export const intoOf = ({ time, contact }: { time: number; contact: number }): number => Math.round(Math.min(time * OPENER.into, contact * OPENER.most));
/** most: how much bigger a weapon can get. bow: this part of it for bows, which would hide whoever holds them. */
export const GIANT = { most: 1, bow: 0.4 };
/** The second time of a piece that does everything twice (the Twin Cherry): how much later, and how strong. */
export const TWICE = { after: 260, part: 0.3 } as const;
/** What a blow comes to with that. Whatever strikes only once gets the second time on top. */
export const twiceOf = (twice?: boolean) => (twice ? 1 + TWICE.part : 1);
