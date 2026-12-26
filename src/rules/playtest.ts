// What the browser, the server and scripts/playtest agree on about recording a playtest. The game itself never reads any of it.

/** Where everything about recordings lives on the server. */
export const PLAYTEST_PATH = '/api/playtest';
/** In a player's address: the playtest's own key, for people without the family code. It only lets them add to the recording. */
export const PLAYTEST_KEY = 'playtest';

/**
 * [milliseconds since 1970 by the server's clock, what, more]:
 * start: this page began to record, and how the world was then. hear: a message from the rules, as in protocol.ts. say: one to them, without the steps.
 * at [x, z, facing, tall, mouse x, mouse z]: where you are, how many tiles the view is high and where the mouse points, up to 4 times a second. others: everyone else, once a second.
 * ui: what changed on the screen since the last one, with null for what went away. using: what E would do. key and press: what was pressed.
 * pace: pictures in the last seconds. slow: one that took this many milliseconds. error, page (hidden, shown), link (lost, ended): as they say.
 * mark: the sound that lines a recording up with audio began, on this device. full: too much, only the most important goes on.
 */
export type PlayEvent = [at: number, what: 'start' | 'hear' | 'say' | 'at' | 'others' | 'ui' | 'using' | 'key' | 'press' | 'pace' | 'slow' | 'error' | 'page' | 'link' | 'mark' | 'full', more: unknown];

/** What a page hears back each time. id: the playtest that is on. number: which player this device is in it. now: the server's clock. */
export interface PlaytestState { id: number | null; now: number; number?: number }
export interface PlaytestDevice { number: number; name: string; alone: boolean; touch: boolean; /** When the last part came. */ last: number }
export interface PlaytestInfo {
  id: number; started: number; stopped: number | null; letters: number; devices: PlaytestDevice[];
  /** When the lining-up sound was played on the control page. */
  marks: number[];
}
/** key: only while it is on. */
export interface PlaytestList { now: number; on: (PlaytestInfo & { key: string }) | null; past: PlaytestInfo[] }

/** The first line of a recording's file. Every line after it is a PlaytestPart. */
export interface PlaytestHead { format: 'wimhollow-playtest-1'; about: string; made: number; playtest: PlaytestInfo }
/** run: one page from when it began to record until it closed. content: PlayEvents, one on each line, or `gz:` and the same, made smaller, in base64. */
export interface PlaytestPart { number: number; run: string; part: number; came: number; content: string }
export const PACKED = 'gz:';

/** The most letters in one part. */
export const MOST_IN_PART = 1_000_000;

/** The sound that lines a recording up with audio: tones that no sound in the game has, one after another. Hertz, and seconds for each. */
export const CHIRP = { tones: [1130, 1690, 1390, 2110, 1130, 2110, 1390, 1690], each: 0.16 } as const;
