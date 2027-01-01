// Chests and hiding places that open or shut while you look on, and what came out of them for you. The bag has it at once, but on the screen it still has to come out (view/features/chest-opening.ts), so its "+1" waits.
// It goes by what really changed: a chest nearby that is open now, and what came into your bag in the same moment. So any chest that anything opens is in it by itself.
import type { ItemId } from '../rules/items';
import { far } from '../rules/numbers';
import type { Thing } from '../rules/things';
import { arriving } from './arriving';
import type { Game } from './game';
import { rankOf } from './ui/find-rank';

/** In tiles: from further away nobody sees it. */
const NEAR = 22;
/** What comes into your bag this long after a chest nearby opened was in it, and only if you stand this close. In milliseconds and tiles. */
const TOGETHER = 220, REACHES = 16;
/** So many of one kind show at most, and so many things in all. Its line at the lower left has the whole number. */
const EACH = 3, MOST = 8;
/** Its line shows after this long anyway, in milliseconds. */
const AT_LAST = 6000;

export interface Opening { readonly thing: Thing; /** It shuts again, because it is full. */ readonly shuts: boolean; readonly at: number; /** Which lock it had. */ readonly lock: string; /** What comes out for you, the most special last. */ items: ItemId[] }

/** Whether things lie open in it, without a lid and a lock: what animals gather, and hiding places. */
export const isLidless = ({ kind, state }: Thing) => kind === 'hideaway' || state.wild === true;

class Opened {
  private readonly known = new Map<number, { open: boolean; lock: string }>();
  /** By the number of the chest. The drawing takes them out once they are over. */
  readonly now = new Map<number, Opening>();
  constructor(private readonly game: Game) {}

  /** You arrived: however a chest stands now, that is no news. */
  welcome() { this.known.clear(); this.now.clear(); }
  /** Finds what has opened or shut since the last look. */
  look() {
    for (const kind of ['chest', 'camp_chest', 'hideaway'] as const) for (const thing of this.game.land.ofKind(kind)) {
      const open = thing.state.open === true, lock = String(thing.state.lock ?? ''), was = this.known.get(thing.id);
      if (was?.open === open) { was.lock = lock; continue; }
      this.known.set(thing.id, { open, lock });
      // A hiding place fills up again without a sound.
      if (was && (open || kind !== 'hideaway') && far(thing, this.game.position) < NEAR) this.now.set(thing.id, { thing, shuts: !open, at: performance.now(), lock: was.lock, items: [] });
    }
  }
  /** The chest that opened just now, if you get what is in it. */
  private get source(): Opening | undefined { const now = performance.now(); return [...this.now.values()].find(o => !o.shuts && now - o.at < TOGETHER && far(o.thing, this.game.position) < REACHES); }
  get justNow() { this.look(); return this.source !== undefined; }
  /** This came into your bag. Returns whether it comes out of a chest, so that its line waits. */
  takes(item: ItemId, count: number): boolean {
    const from = this.source;
    if (!from) return false;
    const all = [...from.items, ...Array<ItemId>(Math.min(count, EACH)).fill(item)], order = ['uncommon', 'rare', 'superb', 'epic'];
    // Too many: one of each kind.
    from.items = (all.length > MOST ? [...new Set(all)].slice(-MOST) : all).sort((a, b) => order.indexOf(rankOf(a) ?? '') - order.indexOf(rankOf(b) ?? ''));
    if (!from.items.includes(item)) return false;
    arriving.set(item, performance.now() + AT_LAST);
    return true;
  }
}
const all = new WeakMap<Game, Opened>();
export function openedOf(game: Game): Opened { let one = all.get(game); if (!one) all.set(game, one = new Opened(game)); return one; }
