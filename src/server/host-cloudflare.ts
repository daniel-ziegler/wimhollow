// The Cloudflare side: one Durable Object holds the world. It is the only copy, so everyone always meets in it.
// To move to another host, replace this file and index.ts.
import { DurableObject } from 'cloudflare:workers';
import { STEP_MS } from '../rules/config';
import { ATTEMPTS_PATH } from '../rules/attempts';
import { WAS_RESET, WAS_RETURNED } from '../rules/features/testing';
import { ADVENTURES, HOME, isLandName, isWorldName, LANDS, WORLDS, type LandName, type WorldName } from '../rules/lands';
import { openAttempts } from './attempt-save';
import { SaveError } from '../rules/adventure';
import type { WorldMap } from '../rules/map';
import type { Think } from '../rules/talks';
import { AdventureSave } from './adventure-save';
import { thinkWith } from './claude';
import { Health, HEALTH_PATH } from './health';
import type { Env } from './index';
import { landFile, readLand } from './land-file';
import { moveLand } from './move-land';
import { beginWith, isNew, newWorldFile, type NewWorld } from './new-world';
import { Room } from './room';
import { Save, type Database, type Row } from './save';
import { bringBack, startOver } from './start-over';
import { WildSave } from './wild-save';

/** Cloudflare's clock stands still while code runs and only goes on when something was waited for. */
const clockGoesOn = () => scheduler.wait(0);

/** The land that everyone plays on, for all worlds that run in this process: Cloudflare can put many into one, with 128 MB for all of them. Nothing changes a land. */
const sharedLands = new Map<LandName, WorldMap>();

export class WorldHost extends DurableObject<Env> {
  /** Undefined until someone comes, so that a start that takes long counts as part of a visit. Cloudflare gives a world only 30 seconds before that. */
  private opened: Room | undefined;
  private readonly health: Health;
  /** Something went wrong, and it is about to restart from the save. */
  private over = false;
  private readonly world: WorldName;
  private readonly db: Database;
  /** Making a land takes seconds, so the one that the world stands on is kept for a reset, and while it moves the one before too. Nothing changes them. */
  private readonly lands = new Map<LandName, WorldMap>();
  /** What it begins with, if nobody was ever here. */
  private begins: NewWorld | undefined;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const { storage } = ctx;
    const db: Database = {
      run: (sql, ...values) => { try { return storage.sql.exec(sql, ...values).toArray() as Row[]; } catch (cause) { throw new SaveError('The save failed', { cause }); } },
      together: work => storage.transactionSync(work),
    };
    // Cloudflare can start a world without telling it its name. Find it by its id then, so that no world opens another one's save.
    const name = ctx.id.name ?? Object.keys(WORLDS).find(known => env.WORLD.idFromName(known).equals(ctx.id));
    if (!isWorldName(name)) throw new Error('No such world');
    this.world = name;
    this.health = new Health(storage.kv, () => Date.now());
    this.health.started();
    this.db = db;
    // Everything else waits until this is over.
    void ctx.blockConcurrencyWhile(() => this.fetchLands(name));
  }

  private get room(): Room {
    if (!this.opened) try { this.opened = this.open(this.world, this.db); } catch (error) { this.health.failed('It could not start', error); throw error; }
    return this.opened;
  }

  /** The land of this world and, if its save still stands on an older one, that too. */
  private async fetchLands(name: WorldName) {
    const saved = this.db.run("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'wild_land'").length ? this.db.run('SELECT name FROM wild_land')[0]?.name : undefined;
    const begins = ADVENTURES[name] && isNew(this.db) ? this.fetchNew(name) : undefined;
    await Promise.all([begins, ...[...new Set([WORLDS[name], ...(isLandName(saved) ? [saved] : [])])].map(land => this.fetchLand(land))]);
  }
  /** What the build made ahead for a new world (new-world.ts). Without it the world works it out by itself, which takes several seconds. */
  private async fetchNew(name: WorldName) {
    try {
      const file = await this.env.ASSETS.fetch(`https://assets${newWorldFile(name)}`, { signal: AbortSignal.timeout(5000) });
      if (file.status === 404) { await file.body?.cancel(); return; }
      if (!file.ok || !file.body) throw new Error(`Status ${file.status}`);
      this.begins = await new Response(file.body.pipeThrough(new DecompressionStream('gzip'))).json<NewWorld>();
    } catch (error) { this.health.failed('What was made ahead for a new world was no use, so it works that out again', error); }
  }
  /** The land that the build made ahead (land-file.ts). Without it the world makes its land by itself, which takes several seconds. */
  private async fetchLand(name: LandName) {
    const shared = sharedLands.get(name);
    if (shared) { this.lands.set(name, shared); return; }
    const from = Date.now();
    try {
      const file = await this.env.ASSETS.fetch(`https://assets${landFile(name)}`, { signal: AbortSignal.timeout(5000) });
      if (file.status === 404) { await file.body?.cancel(); return; }
      if (!file.ok || !file.body) throw new Error(`Status ${file.status}`);
      this.health.took('landAnswered', Date.now() - from);
      const bytes = await new Response(file.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      const unpacked = Date.now();
      this.health.took('landUnpacked', unpacked - from);
      // Another world may have been quicker.
      const land = sharedLands.get(name) ?? readLand(name, new Uint8Array(bytes));
      if (name === WORLDS[HOME]) sharedLands.set(name, land);
      this.lands.set(name, land);
      await clockGoesOn();
      this.health.took('landRead', Date.now() - unpacked);
    } catch (error) { this.health.failed('The land made ahead was no use, so the world makes it again', error); }
  }
  private landOf(name: LandName): WorldMap {
    let map = this.lands.get(name);
    if (!map) this.lands.set(name, map = LANDS[name]());
    return map;
  }

  private open(name: WorldName, db: Database): Room {
    const wild = name === 'main' ? undefined : new WildSave(db, WORLDS[name]);
    const adventure = ADVENTURES[name] && { save: new AdventureSave(db), ...ADVENTURES[name], random: Math.random, attempts: openAttempts(db), think: ADVENTURES[name].gear ? this.think() : undefined, failed: (what: string, error: unknown) => { console.error(`Error in ${what}. The rest of the world goes on`, error); this.health.failed(what, error); }, startOver: () => this.startOver(name, db), bringBack: () => this.bringBack(name, db) };
    const save = new Save(db), { begins } = this;
    this.begins = undefined;
    // Only this once: a world that was reset has its tables, and works it out by itself.
    if (begins && wild && adventure) try { beginWith(begins, name, db, wild, adventure.save); } catch (error) { if (error instanceof SaveError) throw error; this.health.failed('What was made ahead for a new world was no use, so it works that out again', error); }
    const moved = wild && moveLand(db, WORLDS[name], wild, save, adventure?.save, land => this.landOf(land));
    const stands = wild?.land ?? WORLDS[name], land = moved ?? this.landOf(stands);
    this.health.standsOn(stands, WORLDS[name]);
    for (const other of this.lands.keys()) if (other !== stands) this.lands.delete(other);
    return new Room(land, save, () => Date.now(), wild, adventure);
  }

  /** An answer comes back later. If the world was reset meanwhile, nobody waits for it, and it must not reach the new save. */
  private think(): Think | undefined {
    const think = thinkWith(this.env.ANTHROPIC_API_KEY);
    return think && ((question, done) => {
      const asked = this.room;
      think(question, answer => { if (this.room === asked) this.safely(() => done(answer)); });
    });
  }

  /** The test tools' reset. The old room is over before anyone can come in again, so nothing from it reaches the new save. */
  private startOver(name: WorldName, db: Database) {
    startOver(db, Date.now());
    this.openAgain(name, db, WAS_RESET);
  }
  private bringBack(name: WorldName, db: Database): string | null {
    const why = bringBack(db, Date.now());
    if (!why) this.openAgain(name, db, WAS_RETURNED);
    return why;
  }
  private openAgain(name: WorldName, db: Database, said: string) {
    const old = this.room;
    this.opened = this.open(name, db);
    old.end(said);
  }

  /** index.ts has already checked the pass. Nothing else can reach this. */
  override async fetch(request: Request): Promise<Response> {
    if (new URL(request.url).pathname === ATTEMPTS_PATH) return Response.json(this.room.attempts(this.world), { headers: { 'Cache-Control': 'no-store' } });
    if (new URL(request.url).pathname === HEALTH_PATH && !this.opened) { const from = Date.now(); void this.room; await clockGoesOn(); this.health.took('worldOpened', Date.now() - from); }
    if (new URL(request.url).pathname === HEALTH_PATH) return Response.json({ world: this.world, resting: this.room.empty, saveBytes: this.ctx.storage.sql.databaseSize, ...this.health.report() });
    const { 0: browser, 1: server } = new WebSocketPair();
    // Plain accept(), not Cloudflare's hibernating sockets: the timer keeps this object awake while anyone plays,
    // and with nobody connected it goes to sleep by itself.
    server.accept();
    const guest = this.room.connect(server);
    server.addEventListener('message', event => this.safely(() => guest.message(event.data)));
    const closed = () => this.safely(() => { guest.closed(); this.runTimer(); });
    server.addEventListener('close', closed);
    server.addEventListener('error', closed);
    this.runTimer();
    return new Response(null, { status: 101, webSocket: browser });
  }

  private runTimer() {
    if (this.room.empty) { if (this.timer !== undefined) clearInterval(this.timer); this.timer = undefined; this.health.rests(); }
    else this.timer ??= setInterval(() => this.safely(() => { this.health.stepped(); this.room.step(); this.runTimer(); }), STEP_MS);
  }

  /** An error inside one feature never gets here, unless the save failed (`guarded` in rules/adventure.ts). After any other, memory and save may differ. Restart from the save, and browsers reconnect. */
  private safely(work: () => void) {
    if (this.over) return;
    try { work(); } catch (error) {
      console.error('World error, restarting from the save', error);
      this.over = true;
      this.health.failed('World error, restarting from the save', error);
      // Not before that is written down.
      const restart = () => this.ctx.abort('World error');
      this.ctx.storage.sync().then(restart, restart);
    }
  }
}
