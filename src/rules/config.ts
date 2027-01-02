// Numbers that the server and the browser must agree on. Change them here only.

/** One simulation step. Every movement input covers exactly one step. */
export const STEP_MS = 50;
export const WALK_SPEED = 4.4; // tiles per second
/** A dash. How often someone can dash is up to their boots, in items.ts. steps: how far each step of it goes, in tiles, so it starts fast and eases out. */
export const DASH = {
  steps: [0.8, 0.7, 0.6, 0.4],
  /** For this many steps nothing can hurt you. None for now: it may become an upgrade. */
  dodge: 0,
} as const;
/** A run in place of a dash, see Dashing.runs. steps: how many it lasts. late: so many more may pass until the last of them is here, because messages arrive unevenly. */
export const RUN = { steps: 40, late: 10 } as const;
/** What the server allows of the pull that comes with an attack: tiles in one step, tiles saved up, and tiles back per second. How far each attack pulls is in WEAPONS. */
export const PULL = { step: 3.3, most: 4, back: 3 } as const;
/** How much of their speed people keep in a puddle of honey. A dash goes right through. */
export const STICKY = 0.5;
/** The same for the deep honey that a Grumblehive drops under itself. */
export const VERY_STICKY = 0.28;
export const PLAYER_RADIUS = 0.28; // tiles

/** How far from the edge people can wade into water, in tiles, and how much slower they walk that far in. */
export const WADE = 0.7;
export const WADE_SLOW = 0.5;

/** How far away (in tiles) you can place or remove things. */
export const REACH = 5;
/** The same for walls, floors and everything else of a house. Becca asked for twice as far as before. */
export const BUILD_REACH = 10;
/** How close you must be to use something. The server allows a little more, because it hears of your steps late. */
export const USE_REACH = 2;
export const USE_SLACK = 0.8;
/** People can walk while the window of a workbench, a chest or a cooking station is open. Farther away than this it closes by itself. Well beyond USE_REACH, so that it doesn't close with the first step. */
export const LEAVE_REACH = 3.6;
export const MAX_OBJECTS = 1500;

/** A little above the 9 people expected, so a stuck connection never locks someone out. */
export const MAX_PLAYERS = 14;
export const MAX_NAME_LENGTH = 16;

/** Steps the browser packs into one message. Incoming messages are what the hosting plan counts. */
export const STEPS_PER_MESSAGE = 2;
/** The most steps one message may hold. */
export const MAX_STEPS_PER_MESSAGE = 6;
/** The browser says "still here" this often while standing still. */
export const HEARTBEAT_MS = 20_000;
/** The server says something at least this often, so the browser can notice a dead connection. */
export const BEAT_MS = 5_000;
/** How long whatever people gather takes to be back in the same spot, by day and at night. Becca chose it. A few things take longer: dawnsilver, trees and wild crops. */
export const GROWS_BACK_MS = 8 * 60_000;
