// The ending on land with the larger market: what Wim says on the way back there, the moment when half of the city rebuilds itself, what he says about it, and then the last screen (ui/finished.ts).
// The rules are in rules/features/mending.ts, and what flies and shines in view/features/mending.ts.
import { GATE, fromMarket } from '../../market-place';
import { MENDED, MENDS, type MendNews } from '../../../rules/features/mending';
import { between as smooth } from '../../../rules/numbers';
import type { WimLineId } from '../../../rules/wim-lines';
import { query } from '../../address';
import { companionOf } from '../../companion';
import { hearMending, mendsFor, mendStageOf, seeMending } from '../../mending';
import { memorySaid } from '../../memory';
import { heightAt } from '../../view/mountain/ground';
import { WIDE } from '../../view/market/mend';
import { wimRows } from '../../wim-lines';
import { finishedScreen, type Finished } from '../finished';
import { mendSounds } from './mending-sounds';
import type { StartScreen } from './screen';
import { shardMoment } from './shard';
import './mending.css';

/** When each line begins, in milliseconds: on the way, as he feels the power, and once half of the city stands. More lines follow each other after `more`. */
const SAYS = { way: [300, 4700], wakes: [500, 2300, 4700], done: [600, 3000, 6000, 9200, 12_400] } as const, MORE = 3200;
/** So long after his last line the last screen opens, and so long whoever comes later looks around first. */
const AFTER = 3800, LOOKS = 900;
/** How far from the gate he speaks of it on the way, in tiles. */
const ON_THE_WAY = 42;
const RIGHT = { x: 0.7431, z: -0.6691 }, DOWN = { x: 0.6691, z: 0.7431 };

export const mending: StartScreen = app => {
  const { game } = app, wim = companionOf(game), sounds = mendSounds(), shard = shardMoment(app, sounds, () => hearMending(game, 'ready'));
  /** What he is saying: which lines, since when, and how many of them already. */
  let says: { rows: readonly string[]; at: readonly number[]; from: number; said: number; then: (() => void) | null } | null = null;
  let runs = false, wide = false, wayTold = false, last: Finished | null = null;
  const say = (line: WimLineId, at: readonly number[], from: number, then: (() => void) | null = null) => { says = { rows: wimRows(line), at, from, said: 0, then }; };
  const free = () => { runs = false; wim.holds = null; wim.telling = false; document.body.classList.remove('mending'); if (wide) app.look(null); wide = false; };
  const screen = () => last ??= finishedScreen(['Half of the old city stands again.', 'Far off, among the flowers, something turns over in its sleep.'], () => { wim.telling = false; });
  /** The ending is over, once for each person, right after Wim's last line. Whatever comes after the story begins here. */
  const ended = () => { screen().open(); app.ask('mending', { last: true }); };
  /** From the rebuilding until the last screen closes he speaks by himself, near you, and nobody has to press anything. */
  const closes = (from: number) => { wim.telling = true; say('mend.done', SAYS.done, from, ended); };
  const still = () => runs || last?.shown === true;
  return {
    welcome() { shard.stop(); hearMending(game, null); seeMending(game, null); says = null; free(); last?.hide(); sounds.stop(); /* /?stage=ending&finished */ if (query.has('finished') && game.land.map.market === 'large') ended(); },
    news(news) {
      const { stage, now, since } = news as MendNews;
      // Whoever saw the Tollstorm fall first sees Wim take its power, and only then feels called back there.
      if (stage === 'ready' && now && shard.begins()) return;
      shard.stop();
      hearMending(game, stage);
      if (since !== undefined && since < MENDED) {
        seeMending(game, since); runs = wim.telling = true; wayTold = true; document.body.classList.add('mending');
        window.dispatchEvent(new Event('blur')); // lets go of every key and press
        say('mend.wakes', SAYS.wakes, performance.now() - since);
        if (since < 1000) sounds.wakes();
      } else if (stage === 'done' && now) closes(Math.max(performance.now() + LOOKS, memorySaid(game)));
    },
    frame(now, elapsedMs) {
      shard.frame(now, elapsedMs);
      const { x, z } = game.position;
      if (runs) {
        const ms = mendsFor(game, now) ?? Infinity, wave = ms - MENDS.wakes, floor = heightAt(GATE.x, GATE.z), up = smooth(3400, 6000, ms), shakes = ms > 1000 && wave < 0 ? 0.05 * smooth(1000, 5000, ms) : 0, over = fromMarket(1.3 * (1 - up), 3.6 - 2.3 * up);
        wim.holds = {
          x: over.x + Math.sin(now * 0.031) * shakes, z: over.z, y: floor + 1.4 + 1.55 * up + 0.5 * smooth(0, 3000, wave) + 0.12 * Math.sin(now * 0.0021) + Math.sin(now * 0.037) * shakes,
          size: 1 + 1.1 * smooth(1600, MENDS.wakes, ms) + 1 * smooth(1000, 7000, wave) - 2.1 * smooth(MENDS.builds, MENDS.builds + MENDS.fades, wave),
        };
        if (wave >= 0) sounds.builds(wave);
        // The view goes back while the wave runs out, and returns as the last light fades.
        const shows = wave > 200 && wave < MENDS.builds + 1200;
        if (shows && !wide) { const middle = fromMarket(0, -4.5); app.look({ ...middle, wide: WIDE.wide, deep: WIDE.deep, pace: 2600 }); wide = true; }
        if (!shows && wide && wave > 0) { app.look({ x, z, wide: 4, deep: 24, pace: 1100 }); wide = false; }
        if (ms >= MENDED) { app.look(null); free(); closes(now); }
      } else if (!wayTold && mendStageOf(game) === 'ready' && game.land.inMarket(x, z)) {
        const dx = x - GATE.x, dz = z - GATE.z;
        if (Math.hypot(dx, dz) < ON_THE_WAY && Math.abs(dx * RIGHT.x + dz * RIGHT.z) < 30 && dx * DOWN.x + dz * DOWN.z < ON_THE_WAY) { wayTold = true; say('mend.way', SAYS.way, now); }
      }
      if (!says) return;
      const { rows, at, from, said, then } = says, ms = now - from, due = (i: number) => at[i] ?? at[at.length - 1]! + MORE * (i - at.length + 1);
      if (said < rows.length) { if (ms >= due(said) && (wim.here || ms > due(said) + 4000)) { wim.cries(rows[said]!); says.said++; } } else if (ms > due(rows.length - 1) + AFTER) { says = null; then?.(); }
    },
    still, press: still, second: still, key: still,
  };
};
