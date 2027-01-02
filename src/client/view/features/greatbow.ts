// The light around the Emberwood Greatbow. While its owner draws, the arrow's way shows in the air, exactly where it will fly, as if a spirit foresaw it: hardly there at first, and a little brighter toward the release. Only for oneself, and it says nothing about who is on it: Tobias didn't want it to look like a sign of the interface.
// After its right click, which everyone sees: a line of light runs along the ground behind the arrow, much brighter. Then it draws a breath from both sides, which takes everyone along onto the line, and glows on for as long as it holds them.
// All of that light is in view/ether.ts. Its arrows are in bow.ts, how it is drawn in bow-pose.ts, and its rules in rules/features/greatbow.ts.
import * as THREE from 'three';
import { BOW } from '../../../rules/features/bow';
import { WEAPONS } from '../../../rules/features/combat';
import { DRAG } from '../../../rules/features/imps';
import { ROOTS, type GreatbowNews } from '../../../rules/features/greatbow';
import { clamp } from '../../../rules/numbers';
import { fightOf, msOf } from '../../fight';
import type { Game } from '../../game';
import { actor } from '../../others';
import { Ether } from '../ether';
import { EYE, GREAT_HIGH, greatTip } from './bow';
import { looseAt } from './bow-pose';
import type { FeatureView, Scene } from './scene';

/** The way ahead is so long at most, in tiles. faint and clear: how much of it shows at first, and as the arrow leaves. from: when it begins, as a part of the draw. goes: how long it takes to be gone once the arrow is off, in milliseconds. */
const AIM = { shows: 17, wide: 0.42, faint: 0.12, clear: 0.42, from: 0.3, goes: 110 }, DOWN = new THREE.Vector3(0, -1, 0);
/** The line of the right click. goes: how long it takes to fade, in milliseconds. */
const WAY = { most: 20, high: 0.06, wide: 0.6, goes: 420 };
/** When the breath sets in before they have everyone, in milliseconds. It reaches the line together with whoever it takes along. */
const BREATH = { before: 60, high: 0.08 }, TAKES = BREATH.before + ROOTS.drags + DRAG.ms * 0.85, NEAR = 0.7;

/** at: when the arrow left. until: how long the line holds somebody, as this browser's clock has it. */
interface Way { id: number; by: number; x: number; z: number; sin: number; cos: number; far: number; wide: number; at: number; comes: number; grabbed: boolean; until: number; line: Ether; drawn: Ether }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), path = new Ether('path'), ways: Way[] = [], idle: Pick<Way, 'line' | 'drawn'>[] = [];
  group.add(path.mesh);
  let shown = 0, near = 0, last = 0;
  const from = new THREE.Vector3(), to = new THREE.Vector3(), mix = (a: number, b: number, t: number) => a + (b - a) * t, on = (x: number, z: number, sin: number, cos: number, d: number, high: number, out: THREE.Vector3) => out.set(x + sin * d, high, z + cos * d);
  const drop = (w: Way) => { w.line.mesh.visible = w.drawn.mesh.visible = false; idle.push(w); ways.splice(ways.indexOf(w), 1); };
  /** While you draw. It begins at the tip on the string, and ends where the arrow will. */
  const aims = (now: number) => {
    const swing = fight.swings.get(game.you), ms = swing ? msOf(swing, now) : 0, goes = swing ? looseAt(swing.weapon, swing.move) : 1, draws = swing?.weapon === 'emberwood_greatbow' && fight.busy(game.you, now) && !fight.down.has(game.you) && ms < goes;
    const tip = draws ? greatTip(game, from) : null;
    if (swing && tip) {
      near = clamp((ms / goes - AIM.from) / (1 - AIM.from)); shown = mix(AIM.faint * Math.min(1, near * 5), AIM.clear, near ** 2.2);
      const { x, z } = game.position, sin = Math.sin(swing.dir), cos = Math.cos(swing.dir), reach = Math.min(AIM.shows, WEAPONS.emberwood_greatbow.reach * fight.bigOf(game.you));
      let far = 0; while (far < reach && !game.land.stopsShot(x + sin * (far + 0.2), z + cos * (far + 0.2), 0.06, true)) far += 0.2;
      on(x, z, sin, cos, far, GREAT_HIGH, to);
    } else shown = Math.max(0, shown - (now - last) / AIM.goes * AIM.clear);
    path.show(from, to, AIM.wide, EYE, { much: shown, seed: 3, now, on: 0, speed: near });
  };
  return {
    group, early: true, first: () => [new Ether('path').mesh, new Ether('line').mesh, new Ether('drawn').mesh],
    welcome() { for (const w of [...ways]) drop(w); },
    news(news) {
      const m = news as GreatbowNews, now = performance.now();
      if (m.t === 'way') {
        const pair = idle.pop() ?? { line: new Ether('line', 1), drawn: new Ether('drawn', 2) }; group.add(pair.line.mesh, pair.drawn.mesh);
        ways.push({ id: m.id, by: m.by, x: m.x, z: m.z, sin: Math.sin(m.dir), cos: Math.cos(m.dir), far: Math.min(m.far, WAY.most), wide: m.wide, at: now, comes: m.comes, grabbed: false, until: now + m.comes + 200, line: pair.line, drawn: pair.drawn });
        return;
      }
      const w = ways.find(o => o.id === m.id); if (!w) return;
      w.grabbed = true; w.until = Math.max(now + 200, ...m.imps.map(([, holds]) => now + holds));
      const middle = Math.min(w.far, 5); fight.note({ t: 'bow', does: 'roots', by: w.by, x: w.x + w.sin * middle, z: w.z + w.cos * middle, dir: 0, n: m.imps.length });
    },
    frame(now) {
      aims(now); last = now;
      for (const w of [...ways]) {
        const left = clamp((w.until + WAY.goes - now) / WAY.goes); if (left <= 0) { drop(w); continue; }
        actor(w.by);
        const { x, z, sin, cos } = w, since = now - w.at - w.comes, seed = w.id % 97 * 3.1, breath = clamp((since + BREATH.before) / TAKES);
        // It flares up as the breath arrives, and is calm while it holds them.
        const flares = breath < 1 ? breath ** 2 : Math.exp(-(since + BREATH.before - TAKES) / 240);
        w.line.show(on(x, z, sin, cos, 0.6, WAY.high, from), on(x, z, sin, cos, w.far, WAY.high, to), WAY.wide, DOWN, { much: (0.85 + 0.6 * flares) * left ** 1.5, seed, now, on: (now - w.at) / 1000 * BOW.heavy.speed, speed: 0.35 + 0.65 * flares, near: NEAR });
        w.drawn.show(on(x, z, sin, cos, 0.3, BREATH.high, from), on(x, z, sin, cos, w.far, BREATH.high, to), w.wide * 1.15, DOWN, { much: breath < 1 ? 0.9 * Math.min(1, breath * 5) * Math.min(1, (1 - breath) * 6) : 0, seed, now, on: 1.05 - 1.05 * breath ** 1.7, speed: 0, near: NEAR });
        actor(null);
      }
    },
  };
}
export const greatbow = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
