// The Cloudflare side: one Durable Object holds the world. It is the only copy, so everyone always meets in it.
// To move to another host, replace this file and index.ts.
import { DurableObject } from 'cloudflare:workers';
import { STEP_MS } from '../rules/config';
import { ATTEMPTS_PATH } from '../rules/attempts';
import { WAS_RESET, WAS_RETURNED } from '../rules/features/testing';
import { isDifficulty } from '../rules/features/difficulty';
import { cleanName, cleanTitle, isSecret, UNLIKE_SHARED, newCode, readCode, seenName, UNUSED_DAYS, type FriendsAsk, type FriendsNo, type FriendsState } from '../rules/friends';
import { ADVENTURES, HOME, isLandName, isWorldName, LANDS, WORLDS, type LandName, type WorldName } from '../rules/lands';
import { openAttempts } from './attempt-save';
import { BOARDS_PATH, savedBoards } from './boards';
import { SaveError } from '../rules/adventure';
import type { WorldMap } from '../rules/map';
import { CLOSE, MAX_MESSAGE_LENGTH } from '../rules/protocol';
import type { Think } from '../rules/talks';
import { AdventureSave } from './adventure-save';
import { thinkWith } from './claude';
import { FriendsSave, fingerprint, randomBytes } from './friends-save';
import { Health, HEALTH_PATH } from './health';
import type { Env } from './index';
import { landFile, LandFile, readLand } from './land-file';
import { goesOn, moveLand } from './move-land';
import { beginWith, isNew, newWorldFile, type NewWorld } from './new-world';
import { Beat } from './beat';
import { packed, takesPacks } from './packs';
import { Room } from './room';
import { keepIn, Rows } from '../client/solo/keep';
import { Together } from '../client/allies/together';
import { middleOf } from '../rules/daytime';
import { BUSY_PATH, KNOCKS, TOGETHER } from '../rules/together';
import { Save, type Database, type Row } from './save';
import { bringBack, keepCopy, landBefore, startOver } from './start-over';
import { WildSave } from './wild-save';

/** Friends' worlds are named with this and their id. */
export const FRIENDS = 'friends-';
const UNUSED_MS = UNUSED_DAYS * 86_400_000;
/** How many may be at the door of one friends' world at once, before they have shown who they are, and for how long. */
const KNOCKING = 20, KNOCK_MS = 10_000;
/** Cloudflare's clock stands still while code runs and only goes on when something was waited for. */
const clockGoesOn = () => scheduler.wait(0);

/** The land that everyone plays on, for all worlds that run in this process: Cloudflare can put many into one, with 128 MB for all of them. Nothing changes a land. */
const sharedLands = new Map<LandName, WorldMap>();
/** Worlds that open at the same moment in one process fetch one after the other. Four at once took 201 MB, because each unpacked the same land before any of them could share it, and Cloudflare ends all of them above 128. Since when somebody has been at it, or 0. */
let fetching = 0;
/** One that was ended in the middle never says so, so after this long the next one goes ahead. Nobody waits longer than the second, because Cloudflare gives a world 30 seconds to open. */
const TURN_MS = 6000, MOST_WAIT_MS = 12_000;
/** A world can't wait for a promise of another one, so it looks again and again. */
async function inTurn(work: () => Promise<void>) {
  for (const from = Date.now(); fetching && Date.now() - fetching < TURN_MS && Date.now() - from < MOST_WAIT_MS;) await scheduler.wait(15);
  const mine = fetching = Date.now();
  try { await work(); } finally { if (fetching === mine) fetching = 0; }
}

export class WorldHost extends DurableObject<Env> {
  /** Undefined until someone comes, so that a start that takes long counts as part of a visit. Cloudflare gives a world only 30 seconds before that. */
  private opened: Room | undefined;
  private readonly health: Health;
  /** Something went wrong, and it is about to restart from the save. */
  private over = false;
  /** It is being reset, or an earlier world brought back. */
  private renewing = false;
  private readonly world: WorldName;
  /** Only in a world for friends. */
  private readonly friends: FriendsSave | null;
  /** The room where several people fight the camps (/?test=together). Nothing in it is saved. */
  private readonly together: boolean;
  private knocking = 0;
  private readonly db: Database;
  /** Making a land takes seconds, so the one that the world stands on is kept for a reset, and while it moves the one before too. Nothing changes them. */
  private readonly lands = new Map<LandName, WorldMap>();
  /** What it begins with, if nobody was ever here. */
  private begins: NewWorld | undefined;
  /** Something was written since the last look at how long that takes, and when that was. */
  private wrote = false; private timedAt = 0;
  private readonly timer = new Beat(STEP_MS, () => this.safely(() => { this.health.stepped(); this.room.step(); this.runTimer(); this.timeSaves(); }));

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const { storage } = ctx;
    const db: Database = {
      run: (sql, ...values) => { if (!sql.startsWith('SELECT')) this.wrote = true; try { return storage.sql.exec(sql, ...values).toArray() as Row[]; } catch (cause) { throw new SaveError('The save failed', { cause }); } },
      together: work => storage.transactionSync(work),
    };
    // Cloudflare can start a world without telling it its name. Find it by its id then, so that no world opens another one's save.
    const name = ctx.id.name ?? Object.keys(WORLDS).find(known => env.WORLD.idFromName(known).equals(ctx.id));
    // An alarm may come without a name too. Then only a friends' world has these tables.
    const friends = name === undefined || name.startsWith(FRIENDS) ? new FriendsSave(db) : null;
    this.together = name === TOGETHER;
    if (this.together) { this.friends = null; this.world = 'isles'; this.health = new Health(storage.kv, () => Date.now()); this.db = db; return; }
    if (!isWorldName(name) && !(friends && (name || friends.world))) throw new Error('No such world');
    this.friends = friends;
    this.world = isWorldName(name) ? name : friends!.world?.world ?? HOME;
    this.health = new Health(storage.kv, () => Date.now());
    this.db = db;
    // Whoever asks for a friends' world that isn't there leaves nothing behind.
    if (friends && !friends.world) return;
    this.health.started();
    // Everything else waits until this is over.
    void ctx.blockConcurrencyWhile(() => this.fetchLands(this.world));
  }

  private get room(): Room {
    if (!this.opened) try { this.opened = this.open(this.world, this.db); } catch (error) { this.health.failed('It could not start', error); throw error; }
    return this.opened;
  }

  /** The land of this world and, if its save still stands on an older one, that too. */
  private fetchLands(name: WorldName) { return inTurn(() => this.fetchAll(name)); }
  private async fetchAll(name: WorldName) {
    const saved = this.db.run("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'wild_land'").length ? this.db.run('SELECT name FROM wild_land')[0]?.name : undefined;
    const begins = ADVENTURES[name] && isNew(this.db) ? this.fetchNew(name) : undefined;
    // One after the other, because two lands on their way at once take more memory than there is.
    for (const land of new Set(isLandName(saved) ? [goesOn(saved, WORLDS[name]), saved] : [WORLDS[name]])) await this.fetchLand(land);
    await begins;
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
    if (this.lands.has(name)) return;
    const shared = sharedLands.get(name);
    if (shared) { this.lands.set(name, shared); return; }
    const from = Date.now();
    try {
      const file = await this.env.ASSETS.fetch(`https://assets${landFile(name)}`, { signal: AbortSignal.timeout(5000) });
      if (file.status === 404) { await file.body?.cancel(); return; }
      if (!file.ok || !file.body) throw new Error(`Status ${file.status}`);
      this.health.took('landAnswered', Date.now() - from);
      const coming = new LandFile();
      for await (const piece of file.body.pipeThrough(new DecompressionStream('gzip'))) coming.take(piece as Uint8Array);
      const unpacked = Date.now();
      this.health.took('landUnpacked', unpacked - from);
      // Another world may have been quicker.
      const land = sharedLands.get(name) ?? readLand(name, coming);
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

  /** Everything of it is in memory only. When the last one leaves and Cloudflare puts it to sleep, it is gone. */
  private openTogether(): Room {
    const { save, wild, adventure } = keepIn(new Rows(), WORLDS.isles);
    return new Room(LANDS[WORLDS.isles](), save, () => Date.now(), wild, { save: adventure, testing: true, gear: true, random: Math.random, moment: () => middleOf('day'), failed: (what, error) => { console.error(`Error in ${what}`, error); this.health.failed(what, error); }, together: (world, adventure, tell) => new Together(world, adventure, tell) });
  }
  private open(name: WorldName, db: Database): Room {
    if (this.together) return this.openTogether();
    const wild = name === 'main' ? undefined : new WildSave(db, WORLDS[name]);
    const { friends } = this, adventure = ADVENTURES[name] && { save: new AdventureSave(db), ...ADVENTURES[name], random: Math.random, attempts: openAttempts(db), think: ADVENTURES[name].gear ? this.think() : undefined, failed: (what: string, error: unknown) => { console.error(`Error in ${what}. The rest of the world goes on`, error); this.health.failed(what, error); }, startOver: () => this.startOver(name, db), bringBack: (no: (why: string) => void) => this.bringBack(name, db, no),
      ...(friends && UNLIKE_SHARED) };
    const save = new Save(db), { begins } = this;
    this.begins = undefined;
    // Only this once: a world that was reset has its tables, and works it out by itself.
    if (begins && wild && adventure) try { beginWith(begins, name, db, wild, adventure.save); } catch (error) { if (error instanceof SaveError) throw error; this.health.failed('What was made ahead for a new world was no use, so it works that out again', error); }
    const moved = wild && moveLand(db, goesOn(wild.land, WORLDS[name]), wild, save, adventure?.save, land => this.landOf(land), () => keepCopy(db, Date.now()));
    const stands = wild?.land ?? WORLDS[name], land = moved ?? this.landOf(stands);
    this.health.standsOn(stands, goesOn(stands, WORLDS[name]));
    for (const other of this.lands.keys()) if (other !== stands) this.lands.delete(other);
    const room = new Room(land, save, () => Date.now(), wild, adventure);
    if (friends?.world) room.difficulty = friends.world.difficulty;
    return room;
  }

  /** An answer comes back later. If the world was reset meanwhile, nobody waits for it, and it must not reach the new save. */
  private think(): Think | undefined {
    const think = thinkWith(this.env.ANTHROPIC_API_KEY);
    return think && ((question, done) => {
      const asked = this.room;
      think(question, answer => { if (this.room === asked) this.safely(() => done(answer)); });
    });
  }

  /**
   * The test tools' reset. The old room is over before anyone can come in again, so nothing from it reaches the new save.
   * A new world may begin on other land than this one stands on (`STAYED`). Making that here takes longer than Cloudflare lets a world
   * run, which then ends it with nothing saved and nobody told. So what the build made ahead is fetched first.
   */
  private startOver(name: WorldName, db: Database) {
    this.whenFetched(() => [this.fetchNew(name), this.fetchLand(WORLDS[name])], () => {
      if (!this.lands.has(WORLDS[name])) { this.begins = undefined; this.room.sayToAll('The world could not be reset just now. Nothing was lost. Please try again.'); return; }
      startOver(db, Date.now());
      this.openAgain(name, db, WAS_RESET);
    });
  }
  /** `no` hears why, if it can't. */
  private bringBack(name: WorldName, db: Database, no: (why: string) => void) {
    const land = landBefore(db);
    this.whenFetched(() => isLandName(land) ? [...new Set([land, goesOn(land, WORLDS[name])])].map(l => this.fetchLand(l)) : [], () => {
      const why = bringBack(db, Date.now());
      if (why) no(why); else this.openAgain(name, db, WAS_RETURNED);
    });
  }
  /** Nothing else happens in the world meanwhile, and a second press meanwhile does nothing. What is fetched has to begin in there: an answer to anything begun before would wait for the end of it, and the other way round. */
  private whenFetched(fetch: () => Promise<void>[], then: () => void) {
    if (this.renewing) return;
    this.renewing = true;
    void this.ctx.blockConcurrencyWhile(async () => { await Promise.all(fetch()); this.safely(then); this.renewing = false; });
  }
  private openAgain(name: WorldName, db: Database, said: string) {
    const old = this.room;
    this.opened = this.open(name, db);
    old.end(said);
  }

  /** index.ts has already checked the pass, except for a friends' world, which checks who comes by itself. Nothing else can reach this. */
  override async fetch(request: Request): Promise<Response> {
    if (this.friends) return this.knock(this.friends);
    // Without waking the room: if it sleeps, nobody is in it.
    if (this.together && new URL(request.url).pathname === BUSY_PATH) return Response.json({ busy: !!this.opened && !this.opened.empty }, { headers: { 'Cache-Control': 'no-store' } });
    // From the save alone, without waking the room.
    if (new URL(request.url).pathname === BOARDS_PATH) { const boards = savedBoards(this.db, Number(new URL(request.url).searchParams.get('back')) || 0); return Response.json(boards ?? { state: 'not-found' }, { status: boards ? 200 : 404, headers: { 'Cache-Control': 'no-store' } }); }
    if (new URL(request.url).pathname === ATTEMPTS_PATH) return Response.json(this.room.attempts(this.world), { headers: { 'Cache-Control': 'no-store' } });
    if (new URL(request.url).pathname === HEALTH_PATH && !this.opened) { const from = Date.now(); void this.room; await clockGoesOn(); this.health.took('worldOpened', Date.now() - from); }
    if (new URL(request.url).pathname === HEALTH_PATH) return Response.json({ world: this.world, resting: this.room.empty, saveBytes: this.ctx.storage.sql.databaseSize, ...this.health.report() });
    const { 0: browser, 1: server } = new WebSocketPair();
    // Plain accept(), not Cloudflare's hibernating sockets: the timer keeps this object awake while anyone plays,
    // and with nobody connected it goes to sleep by itself.
    server.accept();
    const to = packed(server), guest = this.room.connect(to);
    server.addEventListener('message', event => this.safely(() => { to.packs ||= takesPacks(event.data); guest.message(event.data); }));
    const closed = () => this.safely(() => { guest.closed(); this.runTimer(); });
    server.addEventListener('close', closed);
    server.addEventListener('error', closed);
    this.runTimer();
    return new Response(null, { status: 101, webSocket: browser, ...(this.together && { headers: { 'Sec-WebSocket-Protocol': KNOCKS } }) });
  }

  /** Cloudflare holds back what the world says until all that it saved before is safe in several places. Once a second this measures how long that takes. */
  private timeSaves() {
    const from = Date.now();
    if (!this.wrote || from - this.timedAt < 1000) return;
    this.wrote = false; this.timedAt = from;
    this.ctx.storage.sync().then(() => this.health.saved(Date.now() - from), () => { /* the save says so itself */ });
  }

  private runTimer() {
    // Nobody comes into a world again that was just deleted.
    if (!this.opened) { this.timer.stop(); return; }
    if (this.room.empty) { this.timer.stop(); this.health.rests(); }
    else this.timer.start();
  }

  // ---- a world for friends (docs/guide/friends.md) ----
  /** Someone at the door of a friends' world. Nothing starts and nobody hears of them until they have shown the secret of someone who has a character here. */
  private knock(friends: FriendsSave): Response {
    const { 0: browser, 1: server } = new WebSocketPair(), door = () => new Response(null, { status: 101, webSocket: browser });
    server.accept();
    const away = (code: number, said: string) => { try { server.close(code, said); } catch { /* already closed */ } };
    // A refused socket couldn't say why.
    if (!friends.world) { away(CLOSE.gone, 'No such world'); return door(); }
    if (this.knocking >= KNOCKING) { away(CLOSE.full, 'Too many at the door'); return door(); }
    let guest: ReturnType<Room['connect']> | undefined, asked = false, left = false, waits = true;
    const inside = () => { if (waits) { waits = false; this.knocking--; clearTimeout(late); } };
    const late = setTimeout(() => { inside(); away(CLOSE.badMessage, 'No hello'); }, KNOCK_MS);
    this.knocking++;
    const hello = async (data: unknown) => {
      let said: { t?: unknown; secret?: unknown } | null = null;
      try { if (typeof data === 'string' && data.length <= MAX_MESSAGE_LENGTH) said = JSON.parse(data); } catch { /* not ours */ }
      const { world } = friends;
      if (said?.t !== 'hello' || !isSecret(said.secret) || !world) { inside(); away(CLOSE.badMessage, 'Unexpected message'); return; }
      const print = await fingerprint(world.id, said.secret);
      inside();
      if (left || this.over) return;
      if (!friends.world) { away(CLOSE.gone, 'No such world'); return; }
      const person = friends.person(print);
      if (!person) { away(CLOSE.removed, 'No character here'); return; }
      this.safely(() => {
        const to = packed(server);
        to.packs = takesPacks(data);
        guest = this.room.connect(to);
        // The name is the one that belongs to the secret, whatever the browser says.
        guest.message(JSON.stringify({ ...said, name: person.name, secret: undefined }));
        friends.visited(Date.now());
        this.runTimer();
      });
      await this.ctx.storage.setAlarm(Date.now() + UNUSED_MS);
    };
    server.addEventListener('message', event => {
      if (guest) this.safely(() => guest!.message(event.data));
      else if (!asked) { asked = true; void hello(event.data).catch(error => { this.health.failed('Someone could not come in', error); inside(); away(1011, 'Something went wrong'); }); }
    });
    const closed = () => { left = true; inside(); if (guest) this.safely(() => { guest!.closed(); this.runTimer(); }); };
    server.addEventListener('close', closed);
    server.addEventListener('error', closed);
    return door();
  }

  /** Everything about a friends' world but playing in it. index.ts hands on what a browser sent, of which nothing is checked. */
  async askFriends(what: FriendsAsk, asks: Record<string, unknown>): Promise<{ status: number; body: object }> {
    const { friends } = this, no = (state: FriendsNo, status: number) => ({ status, body: { state } }), yes = (body: object = {}) => ({ status: 200, body: { state: 'done', ...body } });
    if (!friends || !isSecret(asks.secret) || typeof asks.id !== 'string') return no('wrong', 400);
    const print = await fingerprint(asks.id, asks.secret);
    if (what === 'make') {
      const title = cleanTitle(asks.title), name = seenName(asks.name), { id, difficulty } = asks;
      if (!title || !name || !isDifficulty(difficulty) || !isSecret(asks.key) || this.ctx.id.name !== FRIENDS + id) return no('wrong', 400);
      const key = await fingerprint(id, asks.key), code = await this.newCode(id);
      if (friends.world) return no('wrong', 400);
      friends.make({ id, title, code, difficulty, world: HOME, used: Date.now() }, { name, print });
      friends.key = key;
      this.health.started();
      await this.ctx.storage.setAlarm(Date.now() + UNUSED_MS);
      // Whoever made it comes in soon after this. They already have their code meanwhile.
      void this.ctx.blockConcurrencyWhile(() => this.fetchLands(this.world));
      this.opensSoon();
      return yes({ id, title, name, code });
    }
    const { world } = friends;
    if (!world || world.id !== asks.id) return no('no-world', 404);
    if (what === 'join') {
      const code = readCode(asks.code), name = seenName(asks.name);
      if (!code || !name) return no('wrong', 400);
      const person = friends.join(code, name, print, Date.now());
      if (typeof person !== 'string') this.opensSoon();
      return typeof person === 'string' ? no(person, person === 'no-world' ? 404 : 409) : yes({ id: world.id, title: world.title, name: person.name, host: person.host });
    }
    if (what === 'back') {
      if (!isSecret(asks.key)) return no('wrong', 400);
      const key = await fingerprint(world.id, asks.key), before = friends.person(print), host = friends.world && friends.back(key, print);
      if (!host) return no('wrong-link', 403);
      // The browser that was the host until now, and whoever this one was, unless it is the host already.
      if (!before?.host) this.safely(() => { for (const one of [host, before]) if (one) this.opened?.sendOut(one.name, CLOSE.removed, 'The host came back in another browser'); this.runTimer(); });
      return yes({ id: world.id, title: world.title, name: host.name, host: true });
    }
    const person = friends.person(print);
    if (!person) return no('not-yours', 403);
    if (what === 'state') { this.opensSoon(); return yes(this.stateFor(friends, person.host)); }
    if (!person.host) return no('not-yours', 403);
    switch (what) {
      case 'key': { if (!isSecret(asks.key)) return no('wrong', 400); const key = await fingerprint(world.id, asks.key); if (friends.world) friends.key = key; break; }
      case 'renew': await this.renew(friends); break;
      case 'difficulty': if (!isDifficulty(asks.difficulty)) return no('wrong', 400); friends.difficulty = asks.difficulty; if (this.opened) this.opened.difficulty = asks.difficulty; break;
      case 'remove': case 'again': {
        const name = cleanName(asks.name);
        if (!name) return no('wrong', 400);
        // First a new code, or they would come right back with the one that they know.
        if (what === 'remove') await this.renew(friends);
        if (!(what === 'remove' ? friends.remove(name) : friends.again(name))) return no('wrong', 400);
        this.safely(() => { this.opened?.sendOut(name, CLOSE.removed, 'The host sent this browser away'); this.runTimer(); });
        break;
      }
      case 'delete': await this.deleteWorld(friends); return yes();
    }
    return friends.world ? yes(this.stateFor(friends, true)) : no('no-world', 404);
  }
  /** Somebody who belongs here is about to come in, so the world gets up now and they wait less. If nobody comes, Cloudflare puts it to sleep again. */
  private opensSoon() { setTimeout(() => { if (this.friends?.world) this.safely(() => void this.room); }); }
  private stateFor(friends: FriendsSave, host: boolean): FriendsState {
    const { title, code, difficulty } = friends.world!, here = this.opened?.here;
    return { title, host, code: host ? code : null, difficulty, people: friends.people().map(p => ({ name: p.name, host: p.host, here: here?.has(p.key) ?? false })) };
  }
  private async newCode(id: string): Promise<string> {
    for (;;) { const code = newCode(randomBytes); if (await this.env.NOTES.getByName('friends').addCode(code, id)) return code; }
  }
  private async renew(friends: FriendsSave) {
    const { world } = friends;
    if (!world) return;
    const code = await this.newCode(world.id), old = friends.world?.code;
    // Someone else may have asked for the same meanwhile, or the world is gone.
    if (old === undefined) { await this.env.NOTES.getByName('friends').dropCode(code); return; }
    friends.renew(code);
    await this.env.NOTES.getByName('friends').dropCode(old);
  }
  /** For good. */
  private async deleteWorld(friends: FriendsSave) {
    const { world } = friends;
    if (!world) return;
    friends.forget();
    this.opened?.end('This world was deleted', CLOSE.gone);
    this.opened = undefined;
    this.runTimer();
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
    await this.env.NOTES.getByName('friends').dropCode(world.code);
  }
  /** Comes when nobody has been in a friends' world for a long time. Each visit moves it. */
  override async alarm() {
    const { friends } = this, used = friends?.world?.used;
    if (!friends || used === undefined) return;
    if (Date.now() - used < UNUSED_MS || (this.opened && !this.opened.empty)) { await this.ctx.storage.setAlarm(Math.max(used + UNUSED_MS, Date.now() + 86_400_000)); return; }
    await this.deleteWorld(friends);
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
