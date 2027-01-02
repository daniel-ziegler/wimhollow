// How strangers play the alpha, from those who ticked the box for it (docs/plays.md): what a browser sends, what the server accepts, and the sums for whoever reads them.
// Nothing here names anyone. Whoever adds something changes the privacy text in client/ui/small-print.ts in the same pull request.
import { shareOf, STUTTER_MS, type Counts } from './speeds';

export const PLAYS_PATH = '/api/plays';
/** Deletes all that one random number sent, when its player takes the tick away. */
export const PLAYS_FORGET_PATH = `${PLAYS_PATH}/forget`;
/** Letters in one message. */
export const MOST_PLAY = 30_000;
export const KEPT_DAYS = 90;
/** How many messages are kept, and how many are taken in a day. One is about two minutes of play. */
export const PLAYS_KEPT = 40_000, PLAYS_A_DAY = 10_000;
/** Places are counted in squares of this many tiles. */
export const SPOT = 16;

/** What can happen, each with what it was about: a kind of enemy, a recipe, a puzzle, or the words of a goal, which are the game's own.
 * level: which one they came to. got: an item that the game showed them as new. wants, took: the patch they picked to get next, and one that came like that. board: opened the patchwork. sewing: seconds that it was open. sewn: put this patch on it. moved: changed anything about the patches on it. chain: this patch was set off by another.
 * lost: what took their last heart, a kind of enemy, a boss, `poison`, `own` or `other`. xp: points of it, by what they were for, and whether a friend was near, such as "fight together" or "puzzle alone". near: seconds with a friend near. These, and what someone lost to, only from whoever agreed to the newest wording (`consent.all`). */
export const DEEDS = ['goal', 'beat', 'boss', 'lost', 'puzzle', 'built', 'made', 'level', 'got', 'wants', 'took', 'board', 'sewing', 'sewn', 'moved', 'chain', 'xp', 'near'] as const;
/** So many of `when` in one message. */
export const MOST_WHEN = 40;
/** What someone did with their patchwork, in the order in which it happened (client/board-watch.ts). Pieces and boards are as pack() in patchwork.ts gives them: [item, x, y, turn].
 * board: the whole board, when the server first says it. open: by which key or button, the board, and the numbers that the window shows. close: after so many seconds, and the same two.
 * set: pieces that went away, pieces that came, and 1 if the window was open. So a move or a turn is one that went and came. spaces: the pockets changed. same: the server left the board as it was. back: a piece was dragged and let go without changing anything.
 * offer: the patches to pick from. rest: the mouse was on one of them for so many milliseconds. press: pressed one of them, or a button of the window. wants, took: as in DEEDS.
 * practice: starts, done, skip or ends. fight: 1 as one begins and 0 as it is over. lost: lost all hearts. */
export const BOARD_CODES = ['board', 'open', 'close', 'set', 'spaces', 'same', 'back', 'offer', 'rest', 'press', 'wants', 'took', 'practice', 'fight', 'lost'] as const;
export type BoardCode = (typeof BOARD_CODES)[number];
export type Plain = null | number | string | Plain[] | { [key: string]: Plain };
/** Seconds of play since the message before come first. */
export type BoardEntry = [seconds: number, what: BoardCode, ...more: Plain[]];
/** So many entries and letters of them make a message go out early. */
export const MOST_BOARD = 300, MOST_BOARD_LETTERS = 12_000;
export type Deed = (typeof DEEDS)[number];
/** About two minutes of play. */
export interface Play {
  /** The random number of this browser, and one for each time the game was opened. part: counts up from 0. */
  who: string; run: string; part: number;
  build: string; land: string;
  /** Only the kind, such as "Chrome on Windows". */
  browser: string; chip: string;
  /** How long they played, and how much of that the pictures below are from. */
  seconds: number; timed: number; gaps: Counts;
  /** Corner of the square, and the seconds in it. */
  places: [x: number, z: number, seconds: number][];
  /** Where they were at the end of it, and the goal they had. */
  at: [x: number, z: number]; goal: string;
  did: [what: Deed, id: string, times: number][];
  /** When and where something happened for the first time since the game was opened, and every time for lost hearts and bosses. Seconds of play since the message before. */
  when?: [seconds: number, what: Deed, id: string, x: number, z: number][];
  board?: BoardEntry[];
  /** In worlds on the server: how evenly its news came. */
  link?: Link;
}
/** All times in milliseconds. late: how much later than the quickest ones its steps came, and how many of each. back: how long until the server had taken a step of yours and you knew it, in the middle, one in twenty, and the longest.
 * slow: how far the world itself fell behind. shown: how much longer than usual friends were shown behind, at most. put: how often you were put elsewhere than your own steps had. breaks: how often the connection broke. */
export interface Link { late: Counts; back: [middle: number, slow: number, longest: number]; slow: number; shown: number; put: number; breaks: number }
export interface KeptPlay extends Play { came: number }

const NUMBER = /^[0-9a-f]{24}$/;

export function browserKind(agent: string): string {
  const name = /Edg/.test(agent) ? 'Edge' : /OPR\//.test(agent) ? 'Opera' : /Firefox|FxiOS/.test(agent) ? 'Firefox' : /SamsungBrowser/.test(agent) ? 'Samsung Internet' : /Chrome|CriOS/.test(agent) ? 'Chrome' : /Safari/.test(agent) ? 'Safari' : 'Another browser';
  const on = /iPhone|iPad/.test(agent) ? 'iOS' : /Android/.test(agent) ? 'Android' : /Windows/.test(agent) ? 'Windows' : /CrOS/.test(agent) ? 'ChromeOS' : /Mac OS X/.test(agent) ? 'Mac' : /Linux/.test(agent) ? 'Linux' : 'another system';
  return `${name} on ${on}`;
}
/** "ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 …)" is only "Intel UHD Graphics 620". */
export function chipKindName(name: string): string {
  const inside = /^ANGLE \([^,]+, (.+)\)$/.exec(name)?.[1] ?? name;
  return inside.replace(/^ANGLE Metal Renderer: /, '').replace(/ ?\(0x[0-9a-f]+\)/gi, '').replace(/,? (Direct3D|OpenGL|Unspecified|vs_|D3D).*$/, '').replace(/\((R|TM)\)/gi, '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Not told';
}

// ---- what the server accepts ----
type Any = Record<string, unknown>;
const parsed = (body: string): Any | null => { if (body.length > MOST_PLAY) return null; try { const all: unknown = JSON.parse(body); return typeof all === 'object' && all !== null ? all as Any : null; } catch { return null; } };
const list = (v: unknown, most: number): unknown[] => (Array.isArray(v) ? v.slice(0, most) : []);
const text = (v: unknown, most: number) => (typeof v === 'string' ? v.replace(/[^\x20-\x7e\u00a0-\u1fff\u2010-\u2027]/g, ' ').slice(0, most) : '');
const num = (v: unknown, most: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-most, Math.min(most, Math.round(v * 10) / 10)) : 0);
const plus = (v: unknown, most: number) => Math.max(0, num(v, most));

/** Only what boards are made of: numbers, and ids and numbers as the game writes them, never sentences. */
function plain(v: unknown, deep = 0): Plain {
  if (typeof v === 'number') return num(v, 1e6);
  if (typeof v === 'string') return v.replace(/[^\w .,%+-]/g, '').slice(0, 40);
  if (deep > 3 || typeof v !== 'object' || v === null) return null;
  if (Array.isArray(v)) return v.slice(0, 200).map(one => plain(one, deep + 1));
  const { spaces, pieces } = v as Any;
  return { spaces: plain(spaces, deep + 1), pieces: plain(pieces, deep + 1) };
}

/** A browser can send anything, so this builds a new one from what it recognizes. */
export function readPlay(body: string): Play | null {
  const s = parsed(body);
  if (!s || typeof s.who !== 'string' || !NUMBER.test(s.who) || typeof s.run !== 'string' || !NUMBER.test(s.run) || typeof s.part !== 'number' || !Number.isInteger(s.part) || s.part < 0 || s.part > 10_000) return null;
  const seconds = plus(s.seconds, 3600), at = list(s.at, 2), isDeed = (what: unknown): what is Deed => DEEDS.includes(what as Deed);
  const when = list(s.when, MOST_WHEN).map(w => list(w, 5)).flatMap(([t, what, id, x, z]): NonNullable<Play['when']> => (isDeed(what) ? [[plus(t, 3600), what, text(id, 80), num(x, 1e4), num(z, 1e4)]] : []));
  if (seconds <= 0) return null;
  const board = list(s.board, MOST_BOARD + 1).map(b => list(b, 8)).flatMap(([t, what, ...more]): BoardEntry[] => (BOARD_CODES.includes(what as BoardCode) ? [[plus(t, 3600), what as BoardCode, ...more.map(one => plain(one))]] : []));
  return {
    who: s.who, run: s.run, part: s.part, build: text(s.build, 40), land: text(s.land, 20), browser: text(s.browser, 40), chip: text(s.chip, 80), seconds, timed: plus(s.timed, 3600),
    gaps: list(s.gaps, 80).map(g => list(g, 2)).map(([ms, n]) => [plus(ms, 1e4), plus(n, 1e6)]),
    places: list(s.places, 60).map(p => list(p, 3)).map(([x, z, t]) => [num(x, 1e4), num(z, 1e4), plus(t, 3600)]),
    at: [num(at[0], 1e4), num(at[1], 1e4)], goal: text(s.goal, 80),
    did: list(s.did, 80).map(d => list(d, 3)).flatMap(([what, id, times]): Play['did'] => (isDeed(what) ? [[what, text(id, 80), plus(times, 1e4)]] : [])),
    ...(when.length && { when }), ...(board.length && { board }), ...(typeof s.link === 'object' && s.link !== null && { link: readLink(s.link as Any) }),
  };
}
function readLink(l: Any): Link {
  const back = list(l.back, 3);
  return { late: list(l.late, 40).map(g => list(g, 2)).map(([ms, n]) => [plus(ms, 1e5), plus(n, 1e6)]), back: [plus(back[0], 1e5), plus(back[1], 1e5), plus(back[2], 1e5)], slow: plus(l.slow, 1e6), shown: plus(l.shown, 1e4), put: plus(l.put, 1e5), breaks: plus(l.breaks, 1e4) };
}
export function readForget(body: string): string | null { const who = parsed(body)?.who; return typeof who === 'string' && NUMBER.test(who) ? who : null; }

// ---- reading it ----
export interface Computer { browser: string; chip: string; players: number; seconds: number; /** Pictures a second, and stutters a minute. */ rate: number; stutters: number; runs: 'well' | 'okay' | 'badly' }
export interface Step { goal: string; /** Players who came to it, and who had it when they last played. */ came: number; stopped: number }
export interface Summary {
  players: number; seconds: number; /** Of the player in the middle. */ usual: number;
  computers: Computer[]; steps: Step[];
  /** Squares: how long everyone was there together, how many players, and how many were last seen there. */
  places: { x: number; z: number; land: string; seconds: number; players: number; stopped: number }[];
  did: { what: Deed; id: string; times: number; players: number }[];
}
const upTo = <K, V>(all: Map<K, V>, key: K, make: () => V) => { let v = all.get(key); if (v === undefined) all.set(key, v = make()); return v; };

export function sumUp(plays: readonly KeptPlay[]): Summary {
  const inOrder = [...plays].sort((a, b) => a.came - b.came || a.part - b.part), players = new Map<string, { seconds: number; goals: string[]; last: KeptPlay }>();
  const computers = new Map<string, { browser: string; chip: string; who: Set<string>; seconds: number; timed: number; gaps: Map<number, number> }>();
  const places = new Map<string, { x: number; z: number; land: string; seconds: number; who: Set<string>; stopped: number }>(), did = new Map<string, { what: Deed; id: string; times: number; who: Set<string> }>();
  const square = (land: string, x: number, z: number) => upTo(places, `${land}|${x}|${z}`, () => ({ x, z, land, seconds: 0, who: new Set<string>(), stopped: 0 }));
  for (const p of inOrder) {
    const one = upTo(players, p.who, () => ({ seconds: 0, goals: [], last: p }));
    one.seconds += p.seconds; one.last = p;
    const on = upTo(computers, `${p.browser}|${p.chip}`, () => ({ browser: p.browser, chip: p.chip, who: new Set<string>(), seconds: 0, timed: 0, gaps: new Map<number, number>() }));
    on.who.add(p.who); on.seconds += p.seconds; on.timed += p.timed;
    for (const [ms, n] of p.gaps) on.gaps.set(ms, (on.gaps.get(ms) ?? 0) + n);
    for (const [x, z, seconds] of p.places) { const s = square(p.land, x, z); s.seconds += seconds; s.who.add(p.who); }
    for (const [what, id, times] of p.did) {
      if (what === 'goal') { if (!one.goals.includes(id)) one.goals.push(id); continue; }
      const d = upTo(did, `${what}|${id}`, () => ({ what, id, times: 0, who: new Set<string>() }));
      d.times += times; d.who.add(p.who);
    }
  }
  const steps = new Map<string, Step & { order: number }>();
  for (const { goals, last } of players.values()) {
    if (last.goal && !goals.includes(last.goal)) goals.push(last.goal);
    goals.forEach((goal, i) => { const s = upTo(steps, goal, () => ({ goal, came: 0, stopped: 0, order: 0 })); s.came++; s.order += i; if (goal === last.goal) s.stopped++; });
    square(last.land, Math.floor(last.at[0] / SPOT) * SPOT, Math.floor(last.at[1] / SPOT) * SPOT).stopped++;
  }
  const times = [...players.values()].map(p => p.seconds).sort((a, b) => a - b);
  return {
    players: players.size, seconds: times.reduce((a, b) => a + b, 0), usual: times[times.length >> 1] ?? 0,
    computers: [...computers.values()].filter(c => c.timed > 0).map(({ browser, chip, who, seconds, timed, gaps }): Computer => {
      let pictures = 0, slow = 0;
      for (const [ms, n] of gaps) { pictures += n; if (ms >= STUTTER_MS) slow += n; }
      const rate = pictures / timed, stutters = slow / timed * 60;
      // One picture in twenty is slower than `rough`.
      const rough = shareOf(gaps, 0.95);
      return { browser, chip, players: who.size, seconds, rate, stutters, runs: rate >= 45 && rough < STUTTER_MS ? 'well' : rate >= 25 ? 'okay' : 'badly' };
    }).sort((a, b) => a.rate - b.rate),
    // In the order in which people come to them.
    steps: [...steps.values()].sort((a, b) => a.order / a.came - b.order / b.came || b.came - a.came).map(({ goal, came, stopped }) => ({ goal, came, stopped })),
    places: [...places.values()].map(({ who, ...p }) => ({ ...p, players: who.size })).sort((a, b) => b.seconds - a.seconds),
    did: [...did.values()].map(({ who, ...d }) => ({ ...d, players: who.size })).sort((a, b) => b.times - a.times),
  };
}
