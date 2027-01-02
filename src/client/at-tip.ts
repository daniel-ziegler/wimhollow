// What a dash sets off shows right at its tip. The server lets it go off a little before whoever dashes is there (TIP in rules/features/boots.ts), so that its word is here in time, and whatever comes too early waits here until they are seen to arrive.
import { DASH, STEP_MS } from '../rules/config';
import type { ServerMessage } from '../rules/protocol';
import { dashOf } from './dash';
import type { Game } from './game';

/** How long a dash takes, and how much later than the news of it a friend is seen to begin one (LATER in view/features/dash.ts). */
const TAKES = DASH.steps.length * STEP_MS, LATER = 2.5 * STEP_MS;
/** Only what happens in one moment may wait. What says how things are now, such as health or energy, would undo newer news if it came later. */
const waits = (feature: string, news: Record<string, unknown>, yours: boolean): boolean =>
  feature === 'buckle' || (feature === 'combat' && ('kicked' in news || 'stung' in news)) || (feature === 'between' && ('moment' in news || 'chain' in news))
  // A ghost of yours strikes by the server's clock, so it goes along with its numbers. Those of friends show none.
  || (feature === 'echoes' && !yours);

export class AtTip {
  /** When friends began the dash that hasn't come to its tip yet. */
  private readonly began = new Map<number, number>();
  private held: { at: number; message: ServerMessage }[] = [];
  /** Whose dash the news belongs to that comes now, and when that one is seen to end. */
  private now: { yours: boolean; at: number } | null = null;
  constructor(private readonly game: Game) {}

  /** Whether this one waits. Then `due` gives it back. */
  keeps(message: ServerMessage, now: number): boolean {
    if (message.t === 'welcome') { this.held = []; this.now = null; this.began.clear(); return false; }
    if (message.t !== 'news') return false;
    const { feature } = message, news = message.news as Record<string, unknown>, { you } = this.game;
    if (feature === 'dash') {
      if (typeof news.dash === 'number' && news.dash !== you) this.began.set(news.dash, now);
      if (typeof news.tip === 'number') { const who = news.tip, yours = who === you; this.now = { yours, at: yours ? dashOf(this.game).tip(now) : (this.began.get(who) ?? -1e9) + LATER + TAKES }; this.began.delete(who); }
      if ('tipped' in news) this.now = null;
      return false;
    }
    if (!this.now || this.now.at <= now || !waits(feature, news, this.now.yours)) return false;
    this.held.push({ at: this.now.at, message }); return true;
  }
  /** What has waited long enough, in the order in which it came. */
  due(now: number): ServerMessage[] {
    if (!this.held.length) return [];
    const due = this.held.filter(h => h.at <= now); if (due.length) this.held = this.held.filter(h => h.at > now);
    return due.map(h => h.message);
  }
}
