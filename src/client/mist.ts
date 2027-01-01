// What the mist does to people: how far it has closed around you, and who sleeps on the ground outside it. The drawing and the screen share it.
import { MIST, mistFor } from '../rules/features/mist';
import { STEP_MS } from '../rules/config';
import type { Game } from './game';

/** How thick the mist is when it begins to close around you. It is shut at 1, which is just where the rules take you out. */
const CLOSES = 0.48;
/** In milliseconds: how long you wait in the white for the server to say that you fell asleep, before you may walk again. */
const PATIENCE = 1500;
/** In milliseconds. Outside it stays shut for a moment and then opens slowly, like eyes. */
const HOLD = 1600, OPEN = 1900;
/** Others are drawn a moment behind the news. */
const LATER = 2.5 * STEP_MS;

export class MistAround {
  /** 0 is clear, and at 1 there is nothing but mist. */
  cover = 0;
  /** Who has the light of the Wartlock, by their number. */
  light: ReadonlySet<number> = new Set();
  /** When a light cleared the mist on the mountain, or null while it is there. It was long ago for whoever came later. */
  clearedAt: number | null = null;
  /** Whose light that was. The mist opens from there. */
  clearedBy: number | null = null;
  clears(who: number, now: number) { this.clearedAt = now; this.clearedBy = who; }
  /** When each person fell asleep. */
  readonly asleep = new Map<number, number>();
  /** When it shut around you, until the server says that you sleep. */
  private shut: number | null = null;
  constructor(private readonly game: Game) {}

  fell(who: number, now: number) { this.asleep.set(who, who === this.game.you ? now : now + LATER); if (who === this.game.you) this.shut = null; }
  /** Where everyone with a light stands, as you see them. You too: `game.position` goes in steps, so a light drawn there would shake. */
  get lights() { const { people } = this.game; return [...this.light].flatMap(id => { const at = people.get(id)?.shown; return at ? [at] : []; }); }
  /** Whether you carry the light, and the mist is still there to be cleared with it. */
  get carries() { return this.clearedAt === null && this.light.has(this.game.you); }
  /** Whether you still have to get the light: from the Mender, or on older land from the temple of the ruined market. */
  get waits() { const { market, mountain } = this.game.land.map; return Boolean(market && mountain && this.told) && this.clearedAt === null && !this.light.has(this.game.you); }
  /** Whether Wim has told you that the mist is in the north. The goal says so from then on. null: the rules haven't said. */
  north: boolean | null = null;
  /** Whether the rules have said who has it. */
  told = false;
  clear() { this.told = false; this.north = null; this.asleep.clear(); this.shut = null; }
  /** Whether there is nothing to see but white. */
  get white() { return this.cover >= 1; }
  /** Whether you sleep, or are not quite up yet. It begins the moment everything is white, so nobody turns around in there. */
  still(now: number) { return (this.shut !== null && now - this.shut < PATIENCE) || this.sleeps(now); }
  private sleeps(now: number) { return now - (this.asleep.get(this.game.you) ?? -Infinity) < MIST.sleep; }
  frame(now: number) {
    const { position, land, me, you } = this.game, k = me ? (mistFor(land.map, position.x, position.z, this.clearedAt !== null ? null : land.map.mountain ? this.lights : []) - CLOSES) / (1 - CLOSES) : 0;
    const opening = 1 - (now - (this.asleep.get(you) ?? -Infinity) - HOLD) / OPEN;
    if (k >= 1 && !this.sleeps(now)) this.shut ??= now;
    else if (this.shut !== null && now - this.shut > PATIENCE) this.shut = null;
    // You may be put down outside a moment before you hear that you sleep: it stays white until then.
    this.cover = this.shut !== null ? 1 : Math.min(1, Math.max(0, k, opening));
  }
}

const around = new WeakMap<Game, MistAround>();
export function mistOf(game: Game): MistAround {
  let mist = around.get(game);
  if (!mist) around.set(game, mist = new MistAround(game));
  return mist;
}
