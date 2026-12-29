// What this browser knows about the moth and the heron. The rules keep how much each trusts you and what was said (rules/folk/talks.ts).
// The drawing (view/features/folk.ts) and the talking (ui/features/folk.ts) share it.
import type { Object3D } from 'three';
import type { FolkName, Place } from '../rules/features/folk';
import { CAST } from '../rules/folk/story';
import type { FolkNews } from '../rules/folk/talks';
import type { Game } from './game';

/** Longer than any answer takes, in milliseconds. After that the connection was lost. */
const PATIENCE = 50_000;

export class Talk {
  readonly at: Record<FolkName, Place & { high: number }> = { moth: { x: 0, z: 0, high: 1 }, heron: { x: 0, z: 0, high: 1.6 } };
  /** How they are drawn, for the faint white line. */
  figures: Record<FolkName, Object3D> | null = null;
  /** Whom you are talking to. They stand still and look at you. */
  with: FolkName | null = null;
  /** The sister has followed you all the way home, as drawn here. */
  together = false;
  /** Where the sister is drawn, while people can see her, and whether she follows you. */
  sister: (Place & { figure: Object3D }) | null = null;
  follows = false;
  trouble = '';
  private state: FolkNews = { stage: 'before', canPlan: false, busy: [], moth: { level: 0, says: CAST.moth.hello, can: [] }, heron: { level: 0, says: CAST.heron.hello, can: [] } };
  private sent: number | null = null;

  get stage() { return this.state.stage; }
  /** You could work it out from here. */
  get canPlan() { return this.state.canPlan; }
  /** The ids of what you can pick to say to them. */
  can(who: FolkName) { return this.state[who].can; }
  level(who: FolkName) { return this.state[who].level; }
  /** They look sad until things are put right. */
  isGlad(who: FolkName) { return this.stage === 'home' || (who === 'heron' && this.stage === 'lent'); }
  get busy() { return this.with !== null && (this.sent !== null || this.state.busy.includes(this.with)); }
  /** What they say right now. */
  get says() { return this.with === null ? '' : this.busy ? '…' : this.state[this.with].says; }

  news(state: FolkNews) { this.state = state; this.sent = null; this.trouble = ''; }
  open(who: FolkName) { this.with = who; this.sent = null; this.trouble = ''; }
  close() { this.with = null; this.sent = null; }
  /** You said something, and an answer will come. */
  wait() { this.sent = performance.now(); this.trouble = ''; }
  /** Whether it has just become clear that none will. */
  gaveUp(): boolean {
    if (this.sent === null || performance.now() - this.sent < PATIENCE) return false;
    this.sent = null; this.trouble = 'No answer came. Say it again?';
    return true;
  }
}

const all = new WeakMap<Game, Talk>();
export function talkIn(game: Game): Talk {
  let talk = all.get(game);
  if (!talk) all.set(game, talk = new Talk());
  return talk;
}
