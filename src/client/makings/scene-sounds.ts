// Moments that had no sound of their own, or one that was borrowed from a boss: spells, small hits, gates, a beaten camp, pulled plants, a new level, an outfit. Their versions are in voices.ts, and the sound lab (?test=sound) has them under "New tonight".
export const SCENE_SOUNDS = ['claw', 'whirlwind', 'sunbeam', 'nick', 'fling', 'scratch', 'sip', 'torn', 'gate', 'storm', 'cleared', 'tug', 'out', 'level', 'sewn', 'pick', 'wear', 'ice', 'shatter', 'spool', 'stitch', 'tighten', 'threaded', 'unwound'] as const;
export type SceneSound = (typeof SCENE_SOUNDS)[number];
/** What the game plays until a new one is approved, by the name of a boss's sound. Whatever isn't here is silent until then. */
export const BORROWED: { readonly [S in SceneSound]?: string } = { gate: 'crash', storm: 'crash', ice: 'soft', shatter: 'jam' };
