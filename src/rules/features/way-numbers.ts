// The numbers of the patches that change how somebody fights, see ways.ts. A file of its own, because build.ts asks it too.
/** most: how much of a blow all Hand Mirrors together bring behind you. push: next to that of the blow in front. */
export const MIRROR = { most: 1, push: 0.6 };
/** most: how much bigger a weapon can get. bow: this part of it for bows, which would hide whoever holds them. */
export const GIANT = { most: 1, bow: 0.4 };
