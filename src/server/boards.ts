// Everyone's patchwork as a shared world has it saved, for whoever evaluates a playtest: /api/boards, see docs/plays.md. It only reads the save, so it neither wakes nor disturbs the world.
// People are numbers here, in an order that says nothing about them. Nothing with a name in it may get into this file's answer.
import { isItemId } from '../rules/items';
import { isPatch } from '../rules/patchwork';
import type { Database, Row } from './save';

export const BOARDS_PATH = '/api/boards';
/** What the features saved under each person's key, and what it is called in the answer. */
const NOTES = { board: 'patchwork:board:', layouts: 'patchwork:layouts:', worn: 'gear:', xp: 'levels:xp:', shrines: 'levels:shrines:', picks: 'patch-picks:', teacher: 'patch-teacher:' } as const;
type Saved = { [what in keyof typeof NOTES]?: unknown };
export interface SavedBoard extends Saved { player: number; patches: Record<string, number> }
export interface SavedBoards { ended: number | null; players: SavedBoard[] }

/** back: 0 for the world as it is, 1 for the one before its last reset or move, and so on. Null if there is none. */
export function savedBoards(db: Database, back = 0): SavedBoards | null {
  const exists = (name: string) => db.run("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?", name).length > 0;
  let rows = (name: string, sql: string): Row[] => (exists(name) ? db.run(sql) : []), ended: number | null = null;
  if (back) {
    const old = exists('old_worlds') ? db.run('SELECT world, max(ended_at) AS ended FROM old_worlds GROUP BY world ORDER BY world DESC LIMIT 1 OFFSET ?', back - 1)[0] : undefined;
    if (!old) return null;
    ended = Number(old.ended);
    rows = name => db.run('SELECT content FROM old_worlds WHERE world = ? AND name = ? ORDER BY part', old.world!, name).flatMap(part => JSON.parse(String(part.content)) as Row[]);
  }
  // By a number made from the name, so that the order isn't the alphabet's.
  const keys = rows('players', 'SELECT key FROM players').map(row => String(row.key)).sort((a, b) => mixed(a) - mixed(b) || (a < b ? -1 : 1));
  const notes = new Map(rows('adventure_notes', "SELECT key, value FROM adventure_notes WHERE key LIKE 'patch%' OR key LIKE 'gear:%' OR key LIKE 'levels:%'").map(row => [String(row.key), String(row.value)]));
  const bags = rows('adventure_bags', 'SELECT player, item, count FROM adventure_bags');
  return {
    ended,
    players: keys.map((key, i) => ({
      player: i + 1,
      ...Object.fromEntries(Object.entries(NOTES).flatMap(([what, start]) => { const note = notes.get(start + key); return note === undefined ? [] : [[what, JSON.parse(note) as unknown]]; })) as Saved,
      patches: Object.fromEntries(bags.filter(({ player, item }) => player === key && isItemId(item) && isPatch(item)).map(({ item, count }) => [String(item), Number(count)])),
    })),
  };
}
const mixed = (text: string) => { let n = 2166136261; for (const c of text) n = Math.imul(n ^ c.codePointAt(0)!, 16777619); return n >>> 0; };
