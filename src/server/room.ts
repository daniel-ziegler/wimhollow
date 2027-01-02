// Runs one world for everyone connected to it. Knows about connections, but not which host it runs on:
// host-cloudflare.ts supplies the sockets, the timer and the database.
import { bossesFor } from '../rules/features/bosses/worlds';
import { BEAT_MS, MAX_PLAYERS, WALK_SPEED } from '../rules/config';
import { Adventure } from '../rules/adventure';
import { difficultyOf, setDifficulty, type Difficulty } from '../rules/features/difficulty';
import type { Cleared } from '../rules/land';
import { asksReset, asksReturn } from '../rules/features/testing';
import type { WorldMap } from '../rules/map';
import { SPIRIT } from '../rules/spirit';
import { CLOSE, nameKey, parseClientMessage, type ClientMessage, type Moved, type PlayerInfo, type ServerMessage } from '../rules/protocol';
import type { Think } from '../rules/talks';
import { World, type Player } from '../rules/world';
import type { AttemptSave } from './attempt-save';
import type { AdventureSave } from './adventure-save';
import type { Save } from './save';
import type { Together } from '../client/allies/together';
import type { WildSave } from './wild-save';
import { fine } from '../rules/numbers';

/** What a save can do, whoever keeps it: a database here, the browser for a world of one's own (client/solo/keep.ts). `begins` is only for the database (begun.ts). */
export type Kept<T> = { [K in keyof T as K extends 'begins' ? never : K]: T[K] };

export interface Connection {
  send(text: string): void;
  close(code: number, reason: string): void;
}

interface Guest {
  connection: Connection;
  player: Player | null;
  connectedAt: number;
  heardAt: number;
  /** When they last did something, rather than only being connected. */
  activeAt: number;
  /** Messages they may still send. Refills over time. */
  allowance: number;
  allowanceAt: number;
  sentAck: number;
  unsaved: boolean;
  /** Where they were when last saved. Waking up at a waystone and other moves that nobody walks aren't steps of theirs, and were lost if they left before the next one. */
  savedAt?: string;
}

const HELLO_WITHIN = 10_000;
const SILENT_AFTER = 65_000; // three missed heartbeats
const IDLE_AFTER = 15 * 60_000; // lets the world pause when someone leaves a tab open
const SAVE_PLACES_EVERY = 20_000;
/** An update or an error restarts the world without a last save, so places in it are up to SAVE_PLACES_EVERY old. For this long
 * after a start, people who were in it are believed about where they were, once, and no further than they could have gone. */
const BELIEVED_FOR = 30_000, BELIEVED_WITHIN = 1.3 * WALK_SPEED * SAVE_PLACES_EVERY / 1000;
const MESSAGES_PER_SECOND = 30, MESSAGE_BURST = 60;
const LOOKS = 12;

const spotOf = (p: Player) => `${p.x} ${p.z}`;
const round = (n: number) => Math.round(n * 1000) / 1000;
const info = (p: Player): PlayerInfo => ({ id: p.id, name: p.name, look: p.look, x: p.x, z: p.z, facing: round(p.facing), ...(p.story && { story: p.story }) });

export class Room {
  private readonly world: World;
  private readonly guests = new Set<Guest>();
  private readonly adventure: Adventure | null;
  private readonly together: Together | null = null;
  private lastStep: number;
  private lastBeat: number;
  private lastSave: number;
  private readonly startedAt: number;
  /** Who has been in since this world started. Their saved places are right. */
  private readonly seen = new Set<string>();

  /** How hard fights are. Only for a world of one's own, where its one player picks: no message leads here. */
  get difficulty(): Difficulty { return this.adventure ? difficultyOf(this.adventure) : 'normal'; }
  set difficulty(to: Difficulty) { if (this.adventure) setDifficulty(this.adventure, to); }

  constructor(map: WorldMap, private readonly save: Kept<Save>, private readonly now: () => number, private readonly wild?: Kept<WildSave>,
    /** startOver: makes the whole world new, and calls end() here. bringBack: the same with the world from before the last reset. failed: hears of errors in one feature, which then stop nothing else. */
    private readonly extra?: { save: Kept<AdventureSave>; testing: boolean; gear?: boolean; intro?: boolean; random: () => number; attempts?: AttemptSave; think?: Think; failed?: (what: string, error: unknown) => void; startOver?: () => void; /** no: hears why, if it can't. */ bringBack?: (no: (why: string) => void) => void; /** Only one person ever comes in, from the same page. They may rest as long as they like. */ solo?: boolean; /** The time of day, where it isn't everyone's. */ moment?: () => number; /** Where it runs in the page, see AdventureHost. */ watch?: () => number; /** How many can be in it at once, where it isn't MAX_PLAYERS. */ most?: number; /** Only on the page where several people fight the camps together. */ together?: (world: World, adventure: Adventure, tell: (message: ServerMessage) => void) => Together }) {
    this.enter();
    this.world = new World(map, save.objects(), save.nextObjectId(), wild?.changes());
    this.adventure = extra ? new Adventure(this.world, extra.save.load(), {
      now, moment: extra.moment, watch: extra.watch, random: extra.random, keep: extra.save, attempts: extra.attempts, think: extra.think, failed: extra.failed,
      cleared: chunks => this.shareCleared(chunks),
      felled: id => this.shareFelled(id),
      grown: ids => { for (const id of ids) this.wild?.regrow(id); this.sendAll({ t: 'grown', ids }); },
      tell: (message, to) => {
        this.together?.hear(message);
        if (!to) { this.sendAll(message); return; }
        for (const guest of this.guests) if (guest.player === to) this.send(guest, message);
      },
    }, extra.testing, extra.gear, extra.intro) : null;
    this.together = this.adventure && extra?.together ? extra.together(this.world, this.adventure, message => this.sendAll(message)) : null;
    this.lastStep = this.lastBeat = this.lastSave = this.startedAt = now();
  }

  /** Several worlds can run in one process, and only those with gear have the newer kind (rules/spirit.ts). Which fights the bosses have goes by the world too (rules/features/bosses/worlds.ts). So this comes first wherever something reaches the rules. */
  private enter() { SPIRIT.on = this.extra?.gear === true; bossesFor(this.extra?.solo === true); }

  get empty() { return this.guests.size === 0; }

  connect(connection: Connection): { message(data: unknown): void; closed(): void } {
    const now = this.now();
    if (this.empty) this.lastStep = this.lastBeat = this.lastSave = now;
    const guest: Guest = {
      connection, player: null, connectedAt: now, heardAt: now, activeAt: now,
      allowance: MESSAGE_BURST, allowanceAt: now, sentAck: 0, unsaved: false,
    };
    this.guests.add(guest);
    if (this.guests.size > MAX_PLAYERS * 2) this.drop(guest, CLOSE.full, 'The world is full');
    return {
      message: data => { if (this.guests.has(guest)) this.receive(guest, data); },
      closed: () => this.drop(guest),
    };
  }

  /** Call every STEP_MS while anyone is connected. */
  step() {
    this.enter();
    const now = this.now();
    this.together?.step();
    const moved = this.world.step(now - this.lastStep);
    this.lastStep = now;
    this.adventure?.step();
    const beat = now - this.lastBeat >= BEAT_MS;
    if (beat) this.lastBeat = now;

    if (moved.length || beat) {
      const list = moved.map((p): Moved => (p.story ? [p.id, fine(p.x), fine(p.z), round(p.facing), p.story] : [p.id, fine(p.x), fine(p.z), round(p.facing)]));
      const common = JSON.stringify({ t: 'tick', tick: this.world.tick, moved: list } satisfies ServerMessage);
      for (const guest of this.guests) {
        if (!guest.player) continue;
        if (guest.player.ack === guest.sentAck) { this.sendText(guest, common); continue; }
        guest.sentAck = guest.player.ack;
        guest.unsaved = true;
        this.send(guest, { t: 'tick', tick: this.world.tick, moved: list, ack: guest.sentAck });
      }
    }

    if (now - this.lastSave >= SAVE_PLACES_EVERY) {
      this.lastSave = now;
      for (const guest of this.guests) this.savePlace(guest);
    }
    if (!this.extra?.solo) for (const guest of this.guests) {
      if (!guest.player && now - guest.connectedAt > HELLO_WITHIN) this.drop(guest, CLOSE.badMessage, 'No hello');
      else if (now - guest.heardAt > SILENT_AFTER) this.drop(guest, 1001, 'Lost contact');
      else if (now - guest.activeAt > IDLE_AFTER) this.drop(guest, CLOSE.idle, 'Idle');
    }
  }

  private receive(guest: Guest, data: unknown) {
    this.enter();
    const now = this.now();
    guest.allowance = Math.min(MESSAGE_BURST, guest.allowance + ((now - guest.allowanceAt) / 1000) * MESSAGES_PER_SECOND);
    guest.allowanceAt = now;
    const message = parseClientMessage(data);
    if ((--guest.allowance < 0 && !this.extra?.solo) || !message || (message.t === 'hello') !== (guest.player === null)) {
      this.drop(guest, CLOSE.badMessage, 'Unexpected message');
      return;
    }
    guest.heardAt = now;
    if (message.t !== 'here') guest.activeAt = now;
    if (message.t === 'hello') this.welcome(guest, message.name, message.at);
    else this.act(guest, guest.player!, message);
  }

  private act(guest: Guest, player: Player, message: Exclude<ClientMessage, { t: 'hello' }>) {
    // Only the tools for decorating send these four, and players don't have those. With them a changed browser could take away a whole forest.
    if (this.extra && !this.extra.testing && (message.t === 'place' || message.t === 'remove' || message.t === 'fell' || message.t === 'clear')) return;
    switch (message.t) {
      case 'walk':
        this.world.receive(player, message.seq, message.moves, message.face);
        break;
      case 'face':
        this.world.look(player, message.face);
        guest.unsaved = true;
        break;
      case 'place': {
        const result = this.world.place(player, message.kind, message.x, message.z);
        if (typeof result === 'string') { this.send(guest, { t: 'refused', why: result }); break; }
        this.save.addObject(result, this.now());
        this.sendAll({ t: 'placed', object: result });
        break;
      }
      case 'remove': {
        const result = this.world.remove(player, message.id);
        if (typeof result === 'string') { this.send(guest, { t: 'refused', why: result }); break; }
        this.save.deleteObject(result.id);
        this.sendAll({ t: 'removed', id: result.id });
        break;
      }
      case 'fell': {
        const why = this.world.fell(player, message.id);
        if (why) { this.send(guest, { t: 'refused', why }); break; }
        this.shareFelled(message.id);
        break;
      }
      case 'clear': {
        const result = this.world.clear(player, message.x, message.z);
        if (typeof result === 'string') { this.send(guest, { t: 'refused', why: result }); break; }
        this.shareCleared(result);
        break;
      }
      case 'use': case 'useItem': case 'ask':
        if (message.t === 'ask' && asksReset(message.feature, message.ask)) { if (this.extra?.testing) this.extra.startOver?.(); break; }
        if (message.t === 'ask' && asksReturn(message.feature, message.ask)) {
          if (this.extra?.testing) this.extra.bringBack?.(why => this.send(guest, { t: 'say', text: why }));
          break;
        }
        if (message.t === 'ask' && message.feature === 'testing' && this.together?.ask(player, message.ask)) break;
        this.adventure?.receive(player, message);
        break;
      case 'here':
        break;
      case 'leave':
        // Saved first, so that the answer is true.
        this.drop(guest, undefined, '', message.back);
        this.send(guest, { t: 'safe' });
        break;
    }
  }

  private shareFelled(id: number) { this.wild?.fell(id); this.sendAll({ t: 'felled', id }); }
  private shareCleared(chunks: Cleared[]) {
    this.wild?.clear(chunks);
    this.sendAll({ t: 'cleared', chunks });
  }

  private welcome(guest: Guest, name: string, at?: { x: number; z: number }) {
    const key = nameKey(name);
    // The same name joining again is the same person on a new connection, so the newer one wins.
    for (const other of this.guests)
      if (other.player && nameKey(other.player.name) === key) this.drop(other, CLOSE.elsewhere, 'Joined from somewhere else');
    if (this.world.players.size >= (this.extra?.most ?? MAX_PLAYERS)) { this.drop(guest, CLOSE.full, 'The world is full'); return; }

    const saved = this.save.player(key);
    const stale = saved && at && !this.seen.has(key) && this.now() - this.startedAt < BELIEVED_FOR && Math.hypot(at.x - saved.x, at.z - saved.z) <= BELIEVED_WITHIN;
    this.seen.add(key);
    const player = this.world.join(name, saved?.look ?? this.save.playerCount() % LOOKS, saved ? { ...saved, ...(stale && at) } : undefined);
    guest.player = player;
    guest.unsaved = true;
    this.savePlace(guest);
    const { land } = this.world;
    this.send(guest, {
      t: 'welcome', you: player.id, tick: this.world.tick,
      players: [...this.world.players.values()].map(info), objects: [...land.objects.values()],
      ...(this.wild && { wild: { land: this.wild.land, felled: [...land.felled], cleared: [...land.cleared.values()] } }),
      ...(this.adventure && { adventure: this.adventure.welcome(player) }),
    });
    this.sendAll({ t: 'joined', player: info(player) }, guest);
    this.adventure?.joined(player);
    this.together?.joined(player);
  }

  /** For a world that was reset, or gave way to an earlier one. said: tells people which. Everyone comes back in, to the new one. Saves nothing but the attempts at puzzles, because that would land in the new world. */
  end(said: string, code: number = CLOSE.fresh) {
    this.adventure?.attempts.end();
    const guests = [...this.guests];
    this.guests.clear();
    for (const { connection } of guests) try { connection.close(code, said); } catch { /* already closed */ }
  }

  /** A few words to everyone who is in. */
  sayToAll(text: string) { this.sendAll({ t: 'say', text }); }

  /** Everyone's attempts at the puzzles, with what happened up to now. */
  attempts(world: string) { this.adventure?.attempts.flush(); return this.extra?.attempts?.all(world, this.now()) ?? null; }

  /** Whoever is in now, by the key of their name. */
  get here(): Set<string> { return new Set([...this.guests].flatMap(g => (g.player ? [nameKey(g.player.name)] : []))); }
  /** Sends one person out, if they are in. */
  sendOut(name: string, code: number, said: string) { for (const guest of [...this.guests]) if (guest.player && nameKey(guest.player.name) === nameKey(name)) this.drop(guest, code, said); }

  /** Before the page of a world of one's own may go away. */
  savePlaces() { for (const guest of this.guests) this.savePlace(guest); }

  private savePlace(guest: Guest) {
    if (!guest.player || (!guest.unsaved && guest.savedAt === spotOf(guest.player))) return;
    this.save.putPlayer(nameKey(guest.player.name), guest.player, this.now());
    guest.unsaved = false;
    guest.savedAt = spotOf(guest.player);
  }

  private drop(guest: Guest, code?: number, reason = '', away = false) {
    if (!this.guests.delete(guest)) return;
    this.enter();
    if (code !== undefined) try { guest.connection.close(code, reason); } catch { /* already closed */ }
    const player = guest.player;
    if (!player) return;
    this.world.leave(player.id);
    this.adventure?.left(player);
    this.together?.left(player);
    // After that, because whoever goes while they are down is put where they would have woken up.
    guest.unsaved = true;
    this.savePlace(guest);
    this.sendAll({ t: 'left', id: player.id, ...(away && { away: true as const }) });
  }

  private send(guest: Guest, message: ServerMessage) { this.sendText(guest, JSON.stringify(message)); }
  private sendText(guest: Guest, text: string) {
    try { guest.connection.send(text); } catch { /* closed: the host reports that separately */ }
  }
  private sendAll(message: ServerMessage, except?: Guest) {
    const text = JSON.stringify(message);
    for (const guest of this.guests) if (guest.player && guest !== except) this.sendText(guest, text);
  }
}
