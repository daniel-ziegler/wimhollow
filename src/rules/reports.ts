// What players tell us from the game, feedback and problems alike (docs/reports.md): what a browser sends and what the server accepts. Strangers send these, without the family code, so there is nothing in them but what is listed here.
// Notes to Claude (notes.ts) are something else: those are for the team, on the prototype.

export const REPORTS_PATH = '/api/reports';
/** Where the team marks one as done. */
export const REPORT_DONE_PATH = `${REPORTS_PATH}/done`;
/** Where a picture that belongs to one goes, with the key that the report got, and where the team sees it, by its number. */
export const REPORT_PICTURE_PATH = `${REPORTS_PATH}/picture`;
/** Pictures with one report, bytes in each, and pixels along its longer side. The browser makes them this small (client/ui/shots.ts). */
export const MOST_PICTURES = 3, MOST_PICTURE = 600_000, WIDEST = 1600;
/** How long after a report its pictures can still come, for whoever tries again. */
export const PICTURES_WITHIN_MS = 60 * 60_000;
/** How much all pictures may take, in letters of base64. After that the oldest go, and their words stay. */
export const KEEPS_PICTURES = 200_000_000;
/** Letters in all that someone writes, in one of the lines of the form, and in the whole message. */
export const MOST_WORDS = 2000, MOST_LINE = 350, MOST_REPORT = 8000;
/** The beginnings of sentences in the form, in this order. People finish any of them. What stands after the gap is optional. */
export const STARTERS: readonly { readonly begins: string; readonly ends?: string }[] = [
  { begins: 'I liked' }, { begins: 'I found', ends: 'confusing' }, { begins: 'I wish' }, { begins: 'Something broke when' }, { begins: 'Anything else:' },
];
/** Stands first when it was written on the screen at the end of the game. */
export const FINISHED = 'Finished the playtest.';
/** What is sent of the form: only the sentences that somebody finished, one below the other. */
export function sentences(lines: readonly string[], finished: boolean): string {
  const said = STARTERS.flatMap(({ begins, ends }, i) => { const words = lines[i]?.trim(); return words ? [`${begins} ${words}${ends ? ` ${ends}` : ''}`] : []; });
  return said.length ? [...(finished ? [FINISHED] : []), ...said].join('\n\n') : '';
}
/** How many one network can send in how long, and how many are taken from everyone in a day. */
export const OFTEN = { from: 5, withinMs: 10 * 60_000, aDay: 300 } as const;
/** How many are kept. After that the oldest go. */
export const KEEPS = 5000;
/** How many the team's page gets at once. */
export const AT_ONCE = 100;

/** All that is sent. Whoever adds something here changes what the form says about it (client/ui/report.ts), and the game's privacy text. */
export interface Report { text: string; /** Where they were, in whole tiles. */ x: number; z: number; world: string; /** The version of the game. */ build: string }
export interface KeptReport extends Report { id: number; /** When it came, by the server's clock. */ came: number; done: boolean; /** The numbers of its pictures. */ pictures: number[] }

/** Without letters that show nothing or turn the reading direction around. Lines stay lines. */
const plain = (text: string) => text.replace(/\r\n?/g, '\n').replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
const parsed = (body: string): Record<string, unknown> | null => { if (body.length > MOST_REPORT) return null; try { const all: unknown = JSON.parse(body); return typeof all === 'object' && all !== null ? all as Record<string, unknown> : null; } catch { return null; } };

/** A browser can send anything, so this takes only what has the right shape, and leaves out whatever else came along. */
export function readReport(body: string): Report | null {
  const { text, x, z, world, build } = parsed(body) ?? {};
  if (typeof text !== 'string' || text.length > MOST_WORDS || typeof x !== 'number' || typeof z !== 'number' || !(Math.abs(x) < 10_000) || !(Math.abs(z) < 10_000)) return null;
  if (typeof world !== 'string' || !/^[\w-]{1,40}$/.test(world) || typeof build !== 'string' || !/^[\w-]{1,40}$/.test(build)) return null;
  const words = plain(text);
  return words ? { text: words, x: Math.floor(x), z: Math.floor(z), world, build } : null;
}
/** Whether this is a JPEG from its first byte to its last, and no larger than our own page makes them. Nothing else is ever kept or shown as a picture. */
export function isPicture(bytes: Uint8Array): boolean {
  const end = bytes.length, two = (at: number) => bytes[at]! * 256 + bytes[at + 1]!;
  if (end < 100 || end > MOST_PICTURE || two(0) !== 0xffd8 || two(end - 2) !== 0xffd9) return false;
  let sized = false;
  // One part after the other, each with its length, until the picture itself begins.
  for (let at = 2; at + 9 < end;) {
    const mark = bytes[at + 1]!, long = two(at + 2);
    if (bytes[at] !== 0xff || mark < 0xc0 || mark === 0xff || (mark >= 0xd0 && mark <= 0xd9) || long < 2) return false;
    if (mark === 0xda) return sized;
    if (mark <= 0xcf && mark !== 0xc4 && mark !== 0xc8 && mark !== 0xcc) {
      const high = two(at + 5), wide = two(at + 7);
      if (!high || !wide || high > WIDEST || wide > WIDEST) return false;
      sized = true;
    }
    at += 2 + long;
  }
  return false;
}
export function readDone(body: string): { id: number; done: boolean } | null {
  const { id, done } = parsed(body) ?? {};
  return typeof id === 'number' && Number.isSafeInteger(id) && id > 0 && typeof done === 'boolean' ? { id, done } : null;
}

/** The prototype's address for the test copy of the branch `alpha`, or empty for any other. The alpha's own address is on another account, so nothing there says where the prototype is. */
export const prototypeOfAlpha = (host: string): string => { const team = /^alpha-(wimhollow\.[a-z0-9-]+\.workers\.dev)$/.exec(host)?.[1]; return team ? `https://prototype-${team}` : ''; };
