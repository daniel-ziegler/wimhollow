// Writes down how the alpha runs and how it is played, for whoever agreed (consent.ts), and sends it about every two minutes (rules/plays.ts). It only listens and counts. After any error it stops for good.
import { isItemId } from '../rules/items';
import { isPatch, type Packed } from '../rules/patchwork';
import { browserKind, chipKindName, MOST_WHEN, PLAYS_PATH, SPOT, type Deed, type Play } from '../rules/plays';
import type { ClientMessage, ServerMessage } from '../rules/protocol';
import { stepOf } from '../rules/speeds';
import type { ThingKind } from '../rules/things';
import { BoardWatch, boardShows } from './board-watch';
import { consent, forget, newNumber } from './consent';
import { fightOf } from './fight';
import type { Game } from './game';
import { goalsLeft } from './goals';
import { LinkWatch } from './link-watch';
import { chipName } from './speed';

const SEND_MS = 120_000, LEAST_MS = 3000, LOOK_MS = 2000, MOST_WAITING = 5;
/** The computer slept or the browser stopped the page. */
const PAUSE_MS = 10_000;
/** A friend within so many tiles is near: about as far as people see. */
const NEAR = 20;
const BUILT: readonly ThingKind[] = ['workbench', 'planter', 'cooking_fire', 'storage_chest', 'lantern', 'spirit_lamp', 'wall', 'floor', 'stairs', 'roof', 'door', 'stone_wall', 'stone_gate', 'rain_chain', 'furniture'];

export class PlayWatch {
  private run = newRun();
  private part = 0;
  private ms = 0; private timed = 0; private looked = 0;
  private gaps = new Map<number, number>();
  private places = new Map<string, [number, number, number]>();
  private did = new Map<string, [Deed, string, number]>();
  /** The goal they have now, and all since the page opened. */
  private goal = ''; private readonly goals = new Set<string>();
  private down = false; private fights = false;
  private when: NonNullable<Play['when']> = [];
  /** What already happened since the page opened, so that only the first time is written down with its moment. */
  private readonly before = new Set<string>();
  /** Their patches as the server last said, and what they pick. Null until it has. */
  private sewn: Map<string, number> | null = null; private sewnAs = '';
  private picks: { pick: unknown; took: unknown[] } | null = null;
  private atBoard = false;
  private readonly board = new BoardWatch(() => this.ms / 1000, work => { if (consent.on) this.safely(work); }, () => this.pack());
  private link = new LinkWatch();
  private waiting: string[] = [];
  private sending: Promise<void> | null = null;
  private stopped = false;

  constructor(private readonly game: Game, private readonly gl: WebGL2RenderingContext) {
    consent.changed = () => { this.waiting = []; this.clear(); this.run = newRun(); this.part = 0; this.goals.clear(); this.goal = ''; this.before.clear(); this.atBoard = false; this.board.forget(); return this.sending ?? Promise.resolve(); };
    // Phones may close a page out of sight without another word.
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.safely(() => this.pack()); });
    window.addEventListener('pagehide', () => this.safely(() => this.pack()));
    void forget();
  }

  /** Before the game itself hears it, so that it can be told what is new. */
  hear(message: ServerMessage) { if (consent.on) this.safely(() => { this.link.hear(message, performance.now(), this.game.waits); this.take(message); }); }
  /** Everything that the browser asks of the server. */
  says(message: ClientMessage) { if (consent.on) this.safely(() => this.link.says(message, performance.now())); if (message.t === 'ask' && message.feature === 'patchwork' && consent.on) this.board.asks(); }
  private take(message: ServerMessage) {
    const { game } = this;
    if (message.t === 'thing') {
      const { thing } = message, before = game.land.things.get(thing.id);
      if (!before && BUILT.includes(thing.kind)) this.note('built', thing.kind);
      if ((thing.kind === 'garden' || thing.kind === 'cairns') && thing.state.solved === true && before && before.state.solved !== true) this.note('puzzle', String(thing.state.board ?? thing.state.place));
    } else if (message.t === 'news') {
      const m = message.news as Record<string, unknown>;
      if (message.feature === 'combat') {
        if (m.hp === 0 && m.by === game.you) { const imp = fightOf(game).imps.get(Number(m.hit)); if (imp && imp.hp > 0) this.note('beat', imp.kind); }
        // The blow or the poison that takes the last heart only says that none are left. `down` comes when they wake up.
        const fell = m.down === true || ((m.bit === game.you || m.drained === game.you) && m.health === 0);
        if (fell && !this.down) { this.note('lost', consent.all && typeof m.felledBy === 'string' ? m.felledBy : ''); this.board.add('lost'); }
        if (fell || m.down === false) this.down = fell;
      } else if (message.feature === 'crafting') { if (typeof m.made === 'string') this.note('made', m.made); }
      else if (message.feature === 'levels') {
        if (m.up === game.you) this.note('level', String(m.level));
        if (consent.all && typeof m.gain === 'number' && typeof m.why === 'string') this.note('xp', `${m.why} ${this.together() ? 'together' : 'alone'}`, m.gain);
      }
      else if (message.feature === 'bag') { if (typeof m.got === 'string') this.note('got', m.got); }
      else if (message.feature === 'patchPicks') this.picked(m);
      else if (message.feature === 'patchwork') { if (m.board) this.sews(m.board as Packed); if (typeof m.fights === 'boolean' && m.fights !== this.fights) { this.fights = m.fights; this.board.add('fight', m.fights ? 1 : 0); } }
      else if (message.feature === 'between') { if (m.chain) this.note('chain', String((m.chain as { item: unknown }).item)); }
      else if ((message.feature === 'bosses' || message.feature === 'toad') && m.t === 'beaten') this.note('boss', message.feature === 'toad' ? 'wartlock' : String(m.kind));
    }
  }
  private together(): boolean {
    const { people, you, position: { x, z } } = this.game;
    for (const { id, shown } of people.values()) if (id !== you && Math.hypot(shown.x - x, shown.z - z) < NEAR) return true;
    return false;
  }
  private picked({ pick, took }: Record<string, unknown>) {
    const was = this.picks, now = this.picks = { pick, took: Array.isArray(took) ? took : [] };
    if (!was) return;
    if (pick && pick !== was.pick) { this.note('wants', String(pick)); this.board.add('wants', String(pick)); }
    for (const item of now.took) if (!was.took.includes(item)) { this.note('took', String(item)); this.board.add('took', String(item)); }
  }
  /** The server sends the whole board after each change. Gear on it doesn't count, which also changes when someone puts on something else. */
  private sews(board: Packed) {
    this.board.hears(board);
    const patches = board.pieces.filter(([item]) => isItemId(item) && isPatch(item)), as = JSON.stringify(patches), was = this.sewn, now = new Map<string, number>();
    for (const [item] of patches) now.set(String(item), (now.get(String(item)) ?? 0) + 1);
    const changed = was && as !== this.sewnAs;
    this.sewn = now; this.sewnAs = as;
    if (!changed || !boardShows()) return;
    this.note('moved', '');
    for (const [item, n] of now) if (n > (was.get(item) ?? 0)) this.note('sewn', item);
  }
  private note(what: Deed, id: string, times = 1) {
    const key = `${what}|${id}`, had = this.did.get(key);
    if (had) had[2] += times; else this.did.set(key, [what, id, times]);
    if (what === 'xp' || what === 'near') return;
    if ((this.before.has(key) && what !== 'lost' && what !== 'boss') || this.when.length >= MOST_WHEN) return;
    this.before.add(key);
    const { x, z } = this.game.position;
    this.when.push([tenth(this.ms / 1000), what, id, tenth(x), tenth(z)]);
  }

  /** Call for every picture. playing: whether time goes on in the world. counts: whether the picture says how smoothly it runs. */
  frame(gap: number, playing: boolean, counts: boolean) {
    if (!consent.on || !playing || gap > PAUSE_MS) return;
    this.safely(() => {
      this.ms += gap;
      if (counts) { const step = stepOf(gap); this.timed += gap; this.gaps.set(step, (this.gaps.get(step) ?? 0) + 1); }
      if (this.ms - this.looked >= LOOK_MS) this.look();
      if (this.ms >= SEND_MS) this.pack();
    });
  }
  private look() {
    const { game: { position }, places } = this, x = Math.floor(position.x / SPOT) * SPOT, z = Math.floor(position.z / SPOT) * SPOT, key = `${x}|${z}`, place = places.get(key), took = (this.ms - this.looked) / 1000;
    if (place) place[2] += took; else places.set(key, [x, z, took]);
    this.looked = this.ms;
    this.board.look();
    if (consent.all && this.together()) this.note('near', '', Math.round(took));
    const atBoard = boardShows();
    if (atBoard) { if (!this.atBoard) this.note('board', ''); this.note('sewing', '', Math.round(took)); }
    this.atBoard = atBoard;
    const goal = goalsLeft(this.game)[0]?.text ?? '';
    if (goal === this.goal) return;
    this.goal = goal;
    if (goal && !this.goals.has(goal)) { this.goals.add(goal); this.note('goal', goal); }
  }
  private clear() { this.ms = this.timed = this.looked = 0; this.gaps = new Map(); this.places = new Map(); this.did = new Map(); this.when = []; }

  private pack() {
    const { who } = consent, { game: { position, landName } } = this;
    if (!who) return;
    if (this.ms >= LEAST_MS) {
      this.look();
      const board = this.board.take(), link = this.link.take(this.game.corrections);
      this.waiting.push(JSON.stringify({
        who, run: this.run, part: this.part++, build: __BUILD__, land: landName, browser: browserKind(navigator.userAgent), chip: chipKindName(chipName(this.gl)), seconds: tenth(this.ms / 1000), timed: tenth(this.timed / 1000),
        gaps: [...this.gaps].sort((a, b) => a[0] - b[0]), places: [...this.places.values()].map(([x, z, s]) => [x, z, tenth(s)]), at: [tenth(position.x), tenth(position.z)], goal: this.goal, did: [...this.did.values()], ...(this.when.length && { when: this.when }), ...(board.length && { board }), ...(link && { link }),
      } satisfies Play));
      if (this.waiting.length > MOST_WAITING) this.waiting.shift();
      this.clear();
    }
    this.sending ??= this.send().finally(() => { this.sending = null; });
  }
  /** `keepalive` lets it arrive after the page has closed. What the server can't be reached for waits until the next time. */
  private async send() {
    try {
      while (consent.on && this.waiting.length) {
        const body = this.waiting[0]!, { status } = await fetch(PLAYS_PATH, { method: 'POST', credentials: 'omit', keepalive: true, body, signal: AbortSignal.timeout(20_000) });
        if (status >= 500 || status === 429) break;
        this.waiting = this.waiting.filter(w => w !== body);
      }
    } catch { /* offline */ }
  }
  private safely(work: () => void) {
    if (this.stopped) return;
    try { work(); } catch (error) { this.stopped = true; this.waiting = []; console.warn('How the game is played is no longer written down', error); }
  }
}
const tenth = (n: number) => Math.round(n * 10) / 10;
/** Only once there is a yes. */
function newRun() { return consent.on ? newNumber() : ''; }
