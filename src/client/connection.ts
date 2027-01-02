import { BEAT_MS, HEARTBEAT_MS } from '../rules/config';
import type { WorldName } from '../rules/lands';
import { Drops } from './drops';
import { KNOCKS } from '../rules/together';
import { CLOSE, type ClientMessage, type ServerMessage } from '../rules/protocol';

export type Ending = 'elsewhere' | 'idle' | 'full' | 'outside' | 'fresh' | 'gone' | 'removed';
interface Events {
  message(message: ServerMessage): void;
  /** Dropped, and trying again. */
  waiting(): void;
  /** Stopped for good, until the player does something. */
  ended(why: Ending, /** What the server said about it. */ said: string): void;
}

/** How long to wait for a world that is still starting. A large one takes several seconds, longer online, and asking again doesn't make it faster. */
const START_MS = 60_000;
/** How long to wait for the word that everything is saved. */
const SAFE_MS = 6000;

/** Keeps a connection to the world, reconnecting by itself. */
export class Connection {
  private socket: WebSocket | null = null;
  private failures = 0;
  private retry = 0;
  private lastHeard = 0;
  private lastSent = 0;
  private lastCheck = 0;
  private stopped = false;
  private resting = false;
  private openedAt: number | null = null;
  /** The server took us in. A friends' world that was asleep only starts once it knows who is there. */
  private inside = false;
  /** Waits for the word that everything is saved. */
  private safe: (() => void) | null = null;
  private readonly drops = new Drops();
  private readonly watch: number;

  constructor(private readonly world: WorldName, private readonly name: string, private readonly events: Events,
    /** Where you are, once you have been in the world. */
    private readonly at: () => { x: number; z: number } | null = () => null,
    /** A world for friends instead of one that has a name (friends.ts). */
    private readonly friends: { readonly id: string; readonly secret: string } | null = null,
    /** The key of the camps for several people (/?test=together), which are a room of their own. */
    private readonly key: string | null = null) {
    this.watch = window.setInterval(() => this.check(), 1000);
    // Phones freeze pages in the background, so look at once when the page or the network comes back.
    document.addEventListener('visibilitychange', this.wake);
    window.addEventListener('online', this.wake);
    window.addEventListener('offline', this.cut);
    this.open();
  }

  send(message: ClientMessage): boolean {
    if (this.socket?.readyState !== WebSocket.OPEN) return false;
    this.socket.send(JSON.stringify(message));
    this.lastSent = performance.now();
    return true;
  }

  /** Goes out of the world. Whether the server said that everything is saved. */
  leave(): Promise<boolean> {
    return new Promise(done => {
      if (!this.inside || !this.send({ t: 'leave' })) { done(false); return; }
      const late = window.setTimeout(() => { this.safe = null; done(false); }, SAFE_MS);
      this.safe = () => { this.safe = null; clearTimeout(late); this.stop(); done(true); };
    });
  }

  /** Goes out of the world until `again`, so that nothing happens to you there while you can't see it. Everything is saved, and the others hear that you are coming back. */
  rest() {
    if (this.stopped || this.resting) return;
    this.resting = true;
    clearTimeout(this.retry);
    if (this.inside) this.send({ t: 'leave', back: true });
    const old = this.socket;
    this.socket = null; this.inside = false;
    old?.close();
  }
  again() { if (!this.resting) return; this.resting = false; if (!this.stopped) this.open(); }

  stop() {
    this.stopped = true;
    clearInterval(this.watch);
    clearTimeout(this.retry);
    document.removeEventListener('visibilitychange', this.wake);
    window.removeEventListener('online', this.wake);
    window.removeEventListener('offline', this.cut);
    this.socket?.close();
    this.socket = null;
  }

  private wake = () => {
    if (document.hidden || this.stopped || this.resting) return;
    if (this.socket) this.check();
    else { clearTimeout(this.retry); this.open(); }
  };

  /** The network is gone. A socket doesn't notice that by itself, and people would play on for 15 seconds in a world that no longer hears them. */
  private cut = () => { if (this.socket && !this.stopped) this.lost(0, 'The network went away'); };

  private check() {
    const now = performance.now(), pause = now - this.lastCheck;
    this.lastCheck = now;
    if (!this.socket) return;
    const starting = !this.inside && (this.friends !== null || this.socket.readyState === WebSocket.CONNECTING);
    // While the page was busy making the land it couldn't hear anything either. What came meanwhile is heard right after this. A longer pause is a page that was put away.
    if (pause > BEAT_MS / 2 && pause < 30_000 && !starting) this.lastHeard = Math.max(this.lastHeard, now - BEAT_MS);
    if (now - this.lastHeard > (starting ? START_MS : BEAT_MS * 2.5)) { this.lost(0, starting ? 'The world did not start' : 'Heard nothing'); return; }
    if (this.inside && now - this.lastSent > HEARTBEAT_MS) this.send({ t: 'here' });
  }

  private open() {
    this.lastHeard = performance.now(); this.openedAt = null; this.inside = false;
    const at = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`, socket = this.key !== null ? new WebSocket(`${at}/api/together`, [KNOCKS, this.key]) : new WebSocket(`${at}/api/world?${this.friends ? `friends=${this.friends.id}` : `name=${this.world}`}`);
    this.socket = socket;
    socket.onopen = () => { this.lastHeard = this.openedAt = performance.now(); const at = this.at(); const hello = { t: 'hello', name: this.name, ...(at && { at: { x: at.x, z: at.z } }), packs: 1 } as Extract<ClientMessage, { t: 'hello' }>;
      // In what is said and not in the address, because addresses are written down in many places.
      this.send(this.friends ? { ...hello, secret: this.friends.secret } as ClientMessage : hello); };
    socket.onmessage = event => {
      if (this.socket !== socket) return;
      this.lastHeard = performance.now();
      const said = JSON.parse(event.data) as ServerMessage | ServerMessage[];
      // What the world said at one moment comes together (server/packs.ts).
      for (const message of Array.isArray(said) ? said : [said]) {
        if (this.socket !== socket) return;
        if (message.t === 'safe') { this.safe?.(); continue; }
        if (message.t === 'welcome') { this.inside = true; this.failures = 0; this.drops.back(); }
        // One that fails doesn't take those after it along.
        try { this.events.message(message); } catch (error) { reportError(error); }
      }
    };
    socket.onclose = event => {
      if (this.socket !== socket) return;
      if (event.code === CLOSE.elsewhere) this.end('elsewhere');
      else if (event.code === CLOSE.idle) this.end('idle');
      else if (event.code === CLOSE.full) this.end('full');
      else if (event.code === CLOSE.fresh) this.end('fresh', event.reason);
      else if (event.code === CLOSE.gone) this.end('gone');
      else if (event.code === CLOSE.removed) this.end('removed');
      else this.lost(event.code, event.reason);
    };
  }

  private end(why: Ending, said = '') { this.stop(); this.events.ended(why, said); }

  private lost(code: number, said: string) {
    this.drops.broke(code, said, this.openedAt === null ? null : performance.now() - this.openedAt);
    const old = this.socket;
    this.socket = null;
    old?.close();
    this.events.waiting();
    const delay = Math.min(10_000, 400 * 2 ** this.failures++) * (0.7 + Math.random() * 0.6);
    this.retry = window.setTimeout(() => void this.reopen(), delay);
  }

  /** A refused WebSocket doesn't say why, so after a few failures ask whether our pass still works. */
  private async reopen() {
    if (this.failures >= 3 && !this.friends && this.key === null) {
      const state = await status();
      if (this.stopped || this.resting || this.socket) return;
      if (state === 'outside' || state === 'not-set-up') { this.end('outside'); return; }
    }
    this.open();
  }
}

/** starting: the network is there, but no proper answer came. While a world starts, which takes seconds after each update and longer on new land, the front door can't answer either. unreachable: no network. */
export type DoorState = 'inside' | 'outside' | 'not-set-up' | 'wrong-code' | 'wait' | 'starting' | 'unreachable';
/** What went wrong with the last question, for the report. */
export let trouble = '';

async function ask(path: string, init?: RequestInit): Promise<DoorState> {
  const asked = performance.now();
  let response: Response;
  try { response = await fetch(path, { ...init, signal: AbortSignal.timeout(10_000) }); } catch (error) {
    trouble = `${path}: ${String(error)} after ${Math.round(performance.now() - asked)} ms`;
    return error instanceof DOMException && error.name === 'TimeoutError' ? 'starting' : 'unreachable';
  }
  const text = await response.text().catch(String);
  try { const { state } = JSON.parse(text) as { state?: DoorState }; if (state) return state; } catch { /* a page about an error */ }
  trouble = `${path}: ${response.status} ${text.replace(/<[^>]*>|\s+/g, ' ').slice(0, 160)}`;
  return 'starting';
}
export const status = () => ask('/api/status');
export const enter = (code: string) => ask('/api/enter', { method: 'POST', body: JSON.stringify({ code }), headers: { 'Content-Type': 'application/json' } });
