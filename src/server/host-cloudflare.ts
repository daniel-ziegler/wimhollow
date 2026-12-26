// The Cloudflare side: one Durable Object holds the world. It is the only copy, so everyone always meets in it.
// To move to another host, replace this file and index.ts.
import { DurableObject } from 'cloudflare:workers';
import { STEP_MS } from '../rules/config';
import { ATTEMPTS_PATH } from '../rules/attempts';
import { ADVENTURES, isWorldName, LANDS, WORLDS, type WorldName } from '../rules/lands';
import { openAttempts } from './attempt-save';
import type { Think } from '../rules/talks';
import { AdventureSave } from './adventure-save';
import { thinkWith } from './claude';
import type { Env } from './index';
import { moveLand } from './move-land';
import { Room } from './room';
import { Save, type Database, type Row } from './save';
import { startOver } from './start-over';
import { WildSave } from './wild-save';

export class WorldHost extends DurableObject<Env> {
  private room: Room;
  private readonly world: WorldName;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const { storage } = ctx;
    const db: Database = {
      run: (sql, ...values) => storage.sql.exec(sql, ...values).toArray() as Row[],
      together: work => storage.transactionSync(work),
    };
    // Cloudflare can start a world without telling it its name. Find it by its id then, so that no world opens another one's save.
    const name = ctx.id.name ?? Object.keys(WORLDS).find(known => env.WORLD.idFromName(known).equals(ctx.id));
    if (!isWorldName(name)) throw new Error('No such world');
    this.world = name;
    this.room = this.open(name, db);
  }

  private open(name: WorldName, db: Database): Room {
    const wild = name === 'main' ? undefined : new WildSave(db, WORLDS[name]);
    const adventure = ADVENTURES[name] && { save: new AdventureSave(db), ...ADVENTURES[name], random: Math.random, attempts: openAttempts(db), think: ADVENTURES[name].gear ? this.think() : undefined, startOver: () => this.startOver(name, db) };
    const save = new Save(db);
    if (wild) moveLand(db, WORLDS[name], wild, save, adventure?.save);
    return new Room(LANDS[wild?.land ?? WORLDS[name]](), save, () => Date.now(), wild, adventure);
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
    const old = this.room;
    this.room = this.open(name, db);
    old.end();
  }

  /** index.ts has already checked the pass. Nothing else can reach this. */
  override async fetch(request: Request): Promise<Response> {
    if (new URL(request.url).pathname === ATTEMPTS_PATH) return Response.json(this.room.attempts(this.world), { headers: { 'Cache-Control': 'no-store' } });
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
    if (this.room.empty) { if (this.timer !== undefined) clearInterval(this.timer); this.timer = undefined; }
    else this.timer ??= setInterval(() => this.safely(() => { this.room.step(); this.runTimer(); }), STEP_MS);
  }

  /** After an unexpected error, memory and save may differ. Restart from the save, and browsers reconnect. */
  private safely(work: () => void) {
    try { work(); } catch (error) {
      console.error('World error, restarting from the save', error);
      this.ctx.abort('World error');
    }
  }
}
