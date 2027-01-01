// Uses the Golden Thread in your hand, which takes three seconds: any step, dash or blow stops it, and then you keep it. How it looks is in view/features/golden-thread.ts. Pointing at your level tells which one you have (levels.ts).
import type { ThreadNews } from '../../../rules/features/golden-thread';
import { THREAD, threadLevel, threadOf } from '../../../rules/golden-thread';
import { ITEMS } from '../../../rules/items';
import type { Move } from '../../../rules/land';
import { dashOf } from '../../dash';
import { fightOf } from '../../fight';
import { beginSewing, forgetThreads, hearThreads, mySewing, nextCost, onlyNext, sewing, stopSewing, threadsGive, threadsUsed, tidyThreads, whyNot } from '../../threads';
import { moments } from '../moments';
import { picture } from '../pictures';
import { spelled } from '../spelled';
import type { Offer, StartScreen } from './screen';
import './golden-thread.css';

/** How long to wait for the server's word once it should be done, in milliseconds. */
const WAITS = 1500;
/** Whoever still holds the direction they came from goes on, up to this much of a turn: the cosine of 60 degrees. */
const SAME = 0.5;

/** The closer view of yourself while nobody is near who could hurt you, and how long it stays once it is done, in milliseconds. */
const VIEW = { wide: 7, deep: 8.4, pace: 700 } as const, STAYS = 1000, NEAR = 14;

export const thread: StartScreen = app => {
  const { game } = app, fight = fightOf(game);
  /** Which way you walked as you began. undefined until the first step after that is asked for, and null once you stood still. */
  let held: Move | null | undefined;
  let looks = false;
  const back = () => { if (looks) app.look(null); looks = false; };
  /** Comes closer, and goes back by itself. */
  function views(now: number) {
    const mine = sewing.get(game.you), { x, z } = game.drawnAt, wants = !!mine && !mine.let && (!mine.done || now - mine.done < STAYS) && (looks || ![...fight.imps.values()].some(i => Math.hypot(i.x - x, i.z - z) < NEAR) && !fight.boss);
    if (!wants) { back(); return; }
    if (!looks) { looks = true; app.look({ x, z, ...VIEW }); }
  }
  const inHand = () => (app.held && threadLevel(app.held) && game.bag[app.held] ? app.held : null);
  const use = () => {
    if (mySewing(game) || fight.isDown) return;
    held = undefined; beginSewing(game.you, threadsUsed() + 1); app.ask('thread', { sew: true });
  };
  const stop = () => { if (!mySewing(game)) return; stopSewing(game.you, true); app.ask('thread', { stop: true }); };
  THREAD_USE.run = use;
  return {
    welcome() { back(); forgetThreads(); },
    changed() { onlyNext(game); },
    offer(): Offer | null {
      const item = inHand(), at = { x: game.drawnAt.x, y: 1.9, z: game.drawnAt.z };
      // So that E does nothing else meanwhile.
      if (mySewing(game)) return { word: '', name: '', far: 0, at, sign: nothing, use() {} };
      return item && whyNot(item) === null ? { word: 'Sew it into you', name: ITEMS[item].name, far: 0, at, use } : null;
    },
    spare() { const item = inHand(), why = item && whyNot(item); if (why) app.say(why); },
    steer(move) {
      if (!mySewing(game)) return move;
      if (held === undefined) held = move;
      if (!move) { held = null; return null; }
      if (held && move.dx * held.dx + move.dz * held.dz > SAME * Math.hypot(move.dx, move.dz) * Math.hypot(held.dx, held.dz)) return null;
      stop();
      return move;
    },
    frame(now) {
      views(now); tidyThreads(now);
      const mine = mySewing(game); if (!mine) return;
      const swing = fight.swings.get(game.you);
      if (fight.isDown || dashOf(game).active || swing && swing.at > mine.since || fight.charging.has(game.you) || game.land.nets.has(game.position) || now - mine.since > THREAD.takes + WAITS) stop();
    },
    news(news) {
      const level = hearThreads(game, news as ThreadNews); if (level === null) return;
      const item = threadOf(level);
      // Once the light on you has settled.
      setTimeout(() => moments.tell({ title: 'You grew stronger', rows: [{ picture: picture(item, false, true), name: `Level ${level} Golden Thread`, text: `Level ${level + 1} takes ${spelled(nextCost())} golden silk`, gains: [{ name: 'Health, damage and healing', value: threadsGive(level) }] }] }), 900);
    },
  };
};
/** An empty sign, for while the thread is at work: what shows is the thread itself. */
const nothing = document.createElement('i');
/** For the button in the bag, which closes the bag first. */
export const THREAD_USE = { run() {} };
