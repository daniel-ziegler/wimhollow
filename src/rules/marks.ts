// What was answered of the list of things to try (client/one-list.ts), as marks such as "daggers 5": the line and its round. The server keeps them, so that an answer counts on every device (server/mark-save.ts).
export const MARKS_PATH = '/api/marks';
export const isMark = (mark: unknown): mark is string => typeof mark === 'string' && /^[\w-]{1,40} \d{1,3}$/.test(mark);
/** did: answered. undid: the answer was taken back. */
export interface Marks { did: string[]; undid: string[] }
/** Several times what all lists have together. */
export const MOST_MARKS = 1500;

/** A browser can send anything, so this takes only what has the right shape. */
export function readMarks(body: string): (Marks & { who: string }) | null {
  let sent: Record<string, unknown>;
  try { const all: unknown = JSON.parse(body); if (typeof all !== 'object' || all === null) return null; sent = all as Record<string, unknown>; } catch { return null; }
  const { who, did, undid } = sent, fine = (all: unknown): all is string[] => Array.isArray(all) && all.length <= MOST_MARKS && all.every(isMark);
  return typeof who === 'string' && /^\S.{0,39}$/u.test(who) && fine(did) && fine(undid) ? { who: who.toLowerCase(), did, undid } : null;
}
