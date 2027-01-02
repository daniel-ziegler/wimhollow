// A world of one's own: the same Room that the server runs, in this page, with one person in it. What changes in it is kept in this browser
// within a second (keep.ts, worlds.ts), so closing the page needs no goodbye. On the outside it is like Connection.
import { TIP } from '../../rules/features/boots';
import { START } from '../address';
import { forgetFirsts } from '../firsts';
import { STEP_MS } from '../../rules/config';
import { WAS_RESET, WAS_RETURNED } from '../../rules/features/testing';
import type { Difficulty } from '../../rules/features/difficulty';
import type { Picks } from '../../rules/features/look';
import { ADVENTURES, HOME, isLandName, LANDS, type LandName } from '../../rules/lands';
import type { WorldMap } from '../../rules/map';
import { nameKey, type ClientMessage, type ServerMessage } from '../../rules/protocol';
import { beginWith, type NewWorld } from '../../server/new-world';
import { goesOn, moveLand } from '../../server/move-land';
import { Room } from '../../server/room';
import { realTime, usual } from '../pace';
import { aheadBy, clock, goAhead } from '../view/sky';
import { FORMAT, keepIn, Rows, TooNew, upgrade } from './keep';
import { bringBackCopy, copyWorld, database, firstRows, listWorlds, makeWorld, NoSaving, stayHere, takeWorld, whenWanted, writeAtLast, writeWorld, type Entry } from './worlds';
import { cover, warn } from './words';

interface Events {
  message(message: ServerMessage): void;
  say(text: string): void;
  /** It stopped for good in this page. The player has been told why. */
  ended(): void;
}

/** Under this name everything of the player's is saved, whatever they call their world, so never change it. */
const YOU = 'You', LOOK = `note look:${nameKey(YOU)}`;
/** How soon a change is saved, and how soon it is tried again when that didn't work, in milliseconds. */
const SOON_MS = 300, AGAIN_MS = 5000;
const FIRST_TITLE = 'My world';
const again = () => location.reload(), toStart = () => location.assign(START);
const newHolder = () => [...crypto.getRandomValues(new Uint8Array(8))].map(n => n.toString(16).padStart(2, '0')).join('');

export class Solo {
  private readonly holder = newHolder();
  private entry: Entry | null = null;
  private rows = new Rows();
  private room: Room | null = null;
  private guest: ReturnType<Room['connect']> | null = null;
  private steps = 0;
  private soon = 0;
  private saving: Promise<void> | null = null;
  /** What is on its way into the storage. */
  private sent: Iterable<string> = [];
  private db: IDBDatabase | null = null;
  private over = false;
  /** They go although it couldn't be saved, so the browser needn't ask once more. */
  private givenUp = false;
  /** Since when nothing could be saved, and how often it was tried. */
  private failing: { since: number; tries: number } | null = null;
  private last = performance.now();

  /** map: the land that the page has already made, and its name. */
  constructor(private readonly id: string, private readonly map: WorldMap, private readonly mapName: LandName, /** What new worlds begin on. */ private readonly landName: LandName, private readonly events: Events, /** What a new world begins with, if the build worked it out. */ private readonly begins: NewWorld | null = null) {
    void this.open().catch((error: unknown) => this.refused(error));
  }

  /** How hard fights are, for the menu. */
  get difficulty(): Difficulty { return this.room?.difficulty ?? 'normal'; }
  set difficulty(to: Difficulty) { if (this.room && !this.over) this.room.difficulty = to; }

  send(message: ClientMessage): boolean {
    if (!this.guest || this.over) return false;
    this.guest.message(JSON.stringify(message));
    return true;
  }

  private async open() {
    const id = this.id || (await listWorlds())[0]?.id || (await makeWorld({ title: FIRST_TITLE })).id, opened = await takeWorld(id, this.holder);
    const { entry } = opened, rows = new Rows(opened.rows);
    // Loading the page again comes back to the same one.
    const address = new URL(location.href);
    if (address.searchParams.get('solo') !== id) { address.searchParams.set('solo', id); history.replaceState(null, '', address); }
    // Nothing of this is saved before all of it worked, and then it goes in together. So a world that can't be brought along stays as it was.
    const stood = rows.get('land', 'name');
    if (stood !== undefined && !isLandName(stood)) throw new TooNew(`No land ${String(stood)}`);
    upgrade(rows, entry.format);
    if (stood !== undefined && (entry.format !== FORMAT || stood !== this.landName)) await copyWorld(opened, 'Before an update').catch((error: unknown) => console.error('No copy of the world was kept', error));
    this.db = await database();
    this.entry = entry; this.rows = rows;
    goAhead(entry.ahead);
    stayHere(id); whenWanted(id, this.holder, () => this.leaveTo());
    this.begin();
    void navigator.storage?.persist?.().catch(() => false);
  }

  /** The browser keeps nothing. Whoever wants to can still play. */
  private playUnsaved() {
    this.rows = new Rows();
    warn('This world isn’t being saved. It is gone when you close this page.');
    this.begin();
  }

  private begin() {
    const { rows, landName, begins } = this, isNew = rows.get('land', 'name') === undefined, { save, wild, adventure, db } = keepIn(rows, landName);
    const landOf = (name: LandName) => (name === this.mapName ? this.map : LANDS[name]());
    const map = moveLand(db, goesOn(wild.land, landName), wild, save, adventure, landOf) ?? landOf(wild.land);
    // Working out where everything lies takes seconds, so a new world begins with what the build made. Without it, or if it is of no use, the rules do it.
    if (isNew && begins) try { beginWith(begins, HOME, db, wild, adventure); } catch (error) { console.warn('What was made ahead was no use, so it is made here', error); }
    const extra = { ...ADVENTURES[HOME]!, save: adventure, random: Math.random, solo: true, moment: clock, watch: () => performance.now(), failed: (what: string, error: unknown) => console.error(`Error in ${what}`, error), startOver: () => void this.startOver(), bringBack: () => void this.bringBack() };
    TIP.ahead = 1; // what the rules say is here at once
    this.room = new Room(map, save, () => Date.now(), wild, extra);
    this.enter();
    this.last = performance.now();
    this.steps = window.setInterval(() => this.step(), STEP_MS);
    if (!this.entry) return;
    rows.heard = () => { this.soon ||= window.setTimeout(() => { this.soon = 0; void this.keep(); }, this.failing ? AGAIN_MS : SOON_MS); };
    if (rows.waiting) rows.heard();
    document.addEventListener('visibilitychange', this.hidden);
    window.addEventListener('pagehide', this.closed);
    // A page that a browser put away whole and shows again was already left.
    window.addEventListener('pageshow', event => { if (event.persisted) again(); });
    window.addEventListener('beforeunload', event => { if (this.failing && !this.over && !this.givenUp) event.preventDefault(); });
  }

  private enter() {
    this.guest = this.room!.connect({ send: text => this.events.message(JSON.parse(text) as ServerMessage), close: () => { console.error('The rules sent the player out'); setTimeout(() => { if (!this.over) this.enter(); }); } });
    this.guest.message(JSON.stringify({ t: 'hello', name: YOU } satisfies ClientMessage));
  }

  private step() {
    const now = performance.now();
    // Behind the menu the page's clock stands still, and so does the world.
    if (!usual() && now - this.last < STEP_MS - 1) return;
    if (this.entry && !document.hidden) this.entry.spent += Math.min(1000, now - this.last);
    this.last = now;
    this.room!.step();
  }

  // ---- saving ----
  private keep(): Promise<void> {
    if (!this.entry || this.over) return Promise.resolve();
    // One after the other. Whoever asks while one is on its way gets one after it, with what came since.
    if (this.saving) return this.saving.then(() => (this.rows.waiting ? this.keep() : undefined));
    return this.saving = this.write(this.entry).finally(() => { this.saving = null; this.sent = []; if (this.rows.waiting) this.rows.heard(); });
  }
  private async write(entry: Entry) {
    const changed = this.rows.take(), look = changed.get(LOOK);
    this.sent = [...changed.keys()];
    try {
      await writeWorld(entry.id, this.holder, changed, { played: realTime(), spent: Math.round(entry.spent), ahead: aheadBy(), format: FORMAT }, look ? JSON.parse(look) as Picks : undefined);
      if (this.failing) { this.failing = null; warn(null); if (!this.over) this.events.say('Your world is saved again.'); }
    } catch (error) {
      this.rows.again(changed.keys());
      if (error instanceof NoSaving && (error.why === 'elsewhere' || error.why === 'gone')) { this.refused(error); return; }
      console.error('The world could not be saved', error);
      this.failing ??= { since: realTime(), tries: 0 };
      // Once can be a hiccup, but a full browser stays full.
      if (++this.failing.tries < 2 && !(error instanceof NoSaving && error.why === 'full')) return;
      const at = new Date(this.failing.since).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      warn(error instanceof NoSaving && error.why === 'full' ? `Not saved since ${at}: your browser has no room left. Free some space on this device and leave this page open. It saves by itself as soon as it can.`
        : `Not saved since ${at}: your browser isn’t letting the game save. Leave this page open. It keeps trying by itself.`);
    }
  }
  /** Phones may end a page that is out of sight at any time, without a word. */
  private hidden = () => { if (document.hidden && !this.over) { this.room?.savePlaces(); void this.keep(); } };
  private closed = () => {
    if (this.over || !this.db) return;
    this.guest?.closed();
    this.stop();
    // What is just being saved may be cut off, so it goes again.
    this.rows.again(this.sent);
    if (this.rows.waiting) try { writeAtLast(this.db, this.entry!.id, this.rows.take()); } catch (error) { console.error('The last moments were not saved', error); }
  };

  // ---- the end of it in this page ----
  /** Saves everything and ends it, for the way to the main menu. If that doesn't work the world goes on, and this says why, in words for the player. */
  async leave(): Promise<string | null> {
    if (!this.entry || !this.room) return 'This world isn’t being saved, so it is gone when you leave.';
    const saved = async () => { await this.keep(); if (this.rows.waiting && !this.over) await this.keep(); return !this.failing && !this.rows.waiting; };
    const why = 'Your browser couldn’t save the game just now. If you leave, what you did last may be lost.';
    // Once before they go out of the world, so that nothing has changed for whoever stays.
    this.room.savePlaces();
    if (!await saved() || this.over) return why;
    this.guest?.closed(); this.guest = null;
    if (!await saved() || this.over) { if (!this.over) this.enter(); return why; }
    this.stop();
    return null;
  }
  /** They want to go all the same. */
  giveUp() { this.givenUp = true; }
  private stop() {
    this.over = true;
    clearInterval(this.steps); clearTimeout(this.soon);
    document.removeEventListener('visibilitychange', this.hidden); window.removeEventListener('pagehide', this.closed);
  }
  /** Another tab opens the same world. */
  private async leaveTo() {
    if (this.over) return;
    this.guest?.closed();
    clearInterval(this.steps);
    await this.keep();
    this.refused(new NoSaving('elsewhere'));
  }
  private refused(error: unknown) {
    if (this.over) return;
    this.stop(); warn(null);
    const why = error instanceof NoSaving ? error.why : error instanceof TooNew ? 'newer' : null, said = error instanceof Error ? error.message : String(error), unsaved = this.failing !== null;
    // Without storage one can still play on in this page.
    if (why !== 'blocked' && why !== 'full') this.events.ended();
    if (why === 'elsewhere') cover('You’re playing in another tab', ['This world was opened in another tab or window, and it goes on there.', unsaved ? 'The last things you did here could not be saved.' : 'Everything up to now is saved.'], [{ label: 'Play it here instead', go: again }]);
    else if (why === 'gone') cover('This world isn’t here', [said], [{ label: 'Back to the start', go: toStart }]);
    else if (why === 'newer') cover('The game was updated', ['This world was last played in a newer version of the game than this page. Load the page again to go on. Nothing is lost.'], [{ label: 'Load the page again', go: again }]);
    else if (why === 'blocked' || why === 'full') cover('This world can’t be saved', [said], [{ label: 'Try again', go: again }, { label: 'Play without saving', go: () => { this.over = false; this.playUnsaved(); } }]);
    else {
      console.error('The world did not open', error);
      cover('This world didn’t open', ['Something went wrong in the game. Your world is still saved in this browser, just as it was.'], [{ label: 'Try again', go: again }, { label: 'Back to the start', go: toStart }]);
    }
  }

  /** The world as it began, in place of this one. A copy of this one is kept. */
  private async startOver() {
    if (!this.entry) { again(); return; }
    await this.putAway(async entry => {
      const { id } = entry, now = await takeWorld(id, this.holder);
      await copyWorld(now, 'Before a reset');
      await writeWorld(id, this.holder, new Map<string, string | null>([...now.rows.map(([key]) => [key, null] as const), ...firstRows(entry.notes)]), { ahead: 0, format: FORMAT });
      return WAS_RESET;
    });
  }
  private async bringBack() {
    await this.putAway(async ({ id }) => (await bringBackCopy(id) ? WAS_RETURNED : 'There is no earlier world. This one was never reset.'));
  }
  private async putAway(work: (entry: Entry) => Promise<string>) {
    const entry = this.entry!;
    clearInterval(this.steps);
    await this.keep();
    this.stop();
    let said: string;
    try { said = await work(entry); if (said === WAS_RESET) forgetFirsts(); } catch (error) { console.error(error); said = 'That didn’t work, so your world is as it was.'; }
    try { sessionStorage.setItem('was-reset', said); } catch { /* then it says nothing */ }
    again();
  }
}
