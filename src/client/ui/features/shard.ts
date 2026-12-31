// What happens after the Tollstorm fell: its power shard floats there, Wim flies up to it, takes it in, comes back to you and says that something calls him. Only then does the goal to go back to the market come up.
// Everyone who was there sees it with their own Wim, and can walk on meanwhile. Whoever goes far away, or can't see Wim, gets the goal without the rest.
import { BOSS } from '../../../rules/features/bosses';
import { between as smooth } from '../../../rules/numbers';
import { companionOf } from '../../companion';
import { dropShard, FORMS, HIGH, leaveShard, shardOf, TAKES } from '../../shard';
import { heightAt } from '../../view/mountain/ground';
import { wimText } from '../../wim-lines';
import { showing } from '../showing';
import { isCovered, isHiding } from './companion';
import type { mendSounds } from './mending-sounds';
import type { App } from './screen';

/** Nothing covers the screen for so long before Wim sets off, in milliseconds, so that what you got shows first. */
const CLEAR = 700;
/** In tiles: how far you can go until it ends without you, until the view no longer goes there, and how near Wim is to you when he speaks. */
const LOSES = 26, LOOKS = 11, SPEAKS = 4.5;
/** At the longest it waits for Wim for so long, in milliseconds. */
const WAITS = 9000;
/** So long the last of his words has been there when the goal is on its way, in milliseconds. It takes another two and a half seconds itself. */
const READ = 4200;
/** Down the screen, along the ground. */
const DOWN = { x: 0.6691, z: 0.7431 };

/** done: Wim has said it. */
export function shardMoment(app: App, sounds: ReturnType<typeof mendSounds>, done: () => void) {
  const { game } = app, wim = companionOf(game);
  let clear = 0, waited = 0, said: number | null = null, formed = false, taking = false, looks = false, from = { x: 0, y: 0, z: 0 };
  const lookBack = () => { if (looks) app.look(null); looks = false; };
  const stop = () => { if (!shardOf(game)) return; dropShard(game); wim.holds = null; wim.telling = false; lookBack(); };
  const end = () => { stop(); done(); };
  return {
    /** Whether there is a shard to see, so that everything else about it waits. */
    begins(): boolean {
      if (!leaveShard(game, BOSS.shares + 4)) return false;
      clear = waited = 0; said = null; formed = taking = false;
      return true;
    },
    stop,
    frame(now: number, elapsedMs: number) {
      const shard = shardOf(game);
      if (!shard) return;
      // He flies while a small moment at the side still says what you got, but his words wait for it.
      const ms = Math.min(elapsedMs, 100), me = game.position, away = Math.hypot(me.x - shard.x, me.z - shard.z), covered = shard.takes !== null && shard.takes >= TAKES.calm ? isCovered() : showing.big || isHiding();
      if (away > LOSES) { end(); return; }
      if (!formed && now - shard.fell > FORMS.from) { formed = true; sounds.forms(); }
      if (now - shard.fell < FORMS.to || covered) { clear = 0; return; }
      if (shard.takes === null) {
        clear += ms; waited += ms;
        if (waited > WAITS) { end(); return; }
        if (clear < CLEAR || !wim.here) return;
        shard.takes = waited = 0; from = { ...wim.at };
        wim.hush(); wim.telling = true;
        if (away < LOOKS) { app.look({ x: shard.x - DOWN.x * 0.4, z: shard.z - DOWN.z * 0.4, wide: 13, deep: 10, pace: 550 }); looks = true; }
      }
      const t = shard.takes += ms;
      if (looks && away > LOOKS + 1) lookBack();
      if (t < TAKES.calm) {
        // He goes to the side of it that you see, looks at it from below, and then floats up to it.
        const go = smooth(0, TAKES.there, t), up = smooth(TAKES.there, TAKES.up, t), into = smooth(TAKES.up, TAKES.all - 500, t), over = heightAt(shard.x, shard.z) - heightAt(me.x, me.z);
        const gap = 1.25 - 0.35 * up - 0.75 * into, side = 0.5 * Math.sin(up * Math.PI), shakes = 0.05 * smooth(TAKES.up, TAKES.all, t) * (t < TAKES.all ? 1 : 0);
        const there = { x: shard.x + DOWN.x * gap + DOWN.z * side, z: shard.z + DOWN.z * gap - DOWN.x * side, y: over + 0.95 + (HIGH - 0.75) * up + 0.15 * into };
        const swells = 0.75 * smooth(TAKES.up, TAKES.all, t) + 0.6 * smooth(TAKES.all, TAKES.all + 130, t) - 1.2 * smooth(TAKES.all + 130, TAKES.calm, t);
        wim.holds = {
          x: from.x + (there.x - from.x) * go + Math.sin(now * 0.041) * shakes, z: from.z + (there.z - from.z) * go, y: from.y + (there.y - from.y) * go + 0.05 * Math.sin(now * 0.004) + Math.sin(now * 0.053) * shakes, size: 1 + swells,
        };
        if (!taking && t > TAKES.up) { taking = true; sounds.takes((TAKES.all - TAKES.up) / 1000); }
        return;
      }
      if (wim.holds) { wim.holds = null; lookBack(); }
      if (said === null) {
        waited += ms;
        if (waited > WAITS) { end(); return; }
        if (Math.hypot(wim.at.x - me.x, wim.at.z - me.z) < SPEAKS && wim.tellsNow('mend.calls')) said = 0;
      } else if ((said += ms) > READ + wimText('mend.calls').length * 10) end();
    },
  };
}
