// The light around the Emberwood Greatbow. While its owner draws, the arrow's way shows in the air, exactly where it will fly, as if a spirit foresaw it: hardly there at first, and a little brighter toward the release. Only for oneself, and it says nothing about who is on it: Tobias didn't want it to look like a sign of the interface.
// After its right click, which everyone sees: light streams in to the tip as it is drawn, and a line of light runs along the ground behind the arrow. All of it is brighter and of a deeper color than the left click, and no way shows ahead of it. Then two curtains of light close in from both sides and sweep everyone onto the line, where they meet and leap up. Light wells up from below around everyone whom it holds, for exactly as long as it does.
// All of that light is in view/ether.ts. Its arrows are in bow.ts, how it is drawn in bow-pose.ts, and its rules in rules/features/greatbow.ts.
import * as THREE from 'three';
import { BOW } from '../../../rules/features/bow';
import { WEAPONS } from '../../../rules/features/combat';
import { DRAG } from '../../../rules/features/imps';
import { ROOTS, type GreatbowNews } from '../../../rules/features/greatbow';
import { clamp } from '../../../rules/numbers';
import { kindOf } from '../../../rules/features/kinds';
import { fightOf, msOf, SUCKED, suckedBy } from '../../fight';
import type { Game } from '../../game';
import { actor, isOther } from '../../others';
import { DEEP_LIGHT, Ether } from '../ether';
import { EYE, GREAT_HIGH, greatTip, RIGHT, UP } from './bow';
import { looseAt } from './bow-pose';
import type { FeatureView, Scene } from './scene';

/** The way ahead is so long at most, in tiles. faint and clear: how much of it shows at first, and as the arrow leaves. from: when it begins, as a part of the draw. goes: how long it takes to be gone once the arrow is off, in milliseconds. */
const AIM = { shows: 17, wide: 0.42, faint: 0.12, clear: 0.42, from: 0.3, goes: 110 }, DOWN = new THREE.Vector3(0, -1, 0), SIDE = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.733);
/** The line of the right click. goes: how long it takes to fade, in milliseconds. */
const WAY = { most: 20, high: 0.06, wide: 0.85, goes: 420 };
/** The curtain of light that leaps up from that line as everyone comes onto it. high: in tiles. leaps: how long it takes up, and falls: how fast it sinks again, in milliseconds. stays: how much of it stands while the line holds somebody. */
const VEIL = { high: 3.1, leaps: 110, falls: 380, stays: 0.3 };
/** The two curtains that close in on that line. high: in tiles, and low: how much of that they have as they set off. */
const CLOSES = { high: 2.3, low: 0.5, much: 1.5 };
/** The light from below on everyone it holds. wide: how far it goes on the ground beyond their body, and up: how high it reaches on them, both in tiles for each tile that they are wide, plus so much. comes and goes: in milliseconds. others: how much of it shows of a friend's, which tells you too who stays where they are. */
const HOLDS = { wide: 1.5, more: 0.5, up: 1.7, taller: 0.5, comes: 110, goes: 90, flares: 260, others: 0.7 };
/** The light that streams to the tip of the arrow while the right click is drawn. wide: how far out it begins, in tiles. */
const GATHERS = { wide: 1.15, goes: 90 };
/** When the breath sets in before they have everyone, in milliseconds. It reaches the line together with whoever it takes along. */
const BREATH = { before: 60, high: 0.08 }, TAKES = BREATH.before + ROOTS.drags + DRAG.ms * SUCKED, NEAR = 0.7;

/** at: when the arrow left. until: how long the line holds somebody, as this browser's clock has it. */
interface Way { id: number; by: number; x: number; z: number; sin: number; cos: number; far: number; wide: number; at: number; comes: number; grabbed: boolean; until: number; line: Ether; drawn: Ether; veil: Ether; sides: readonly [Ether, Ether]; /** How many it has, and whether they are on it by now. */ many: number; slammed: boolean }
/** Somebody whom a line holds. from: since when, as this browser's clock has it. until: for how long, by the server's. */
interface Held { by: number; from: number; until: number; pool: Ether; rises: Ether }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), path = new Ether('path'), ways: Way[] = [], idle: Pick<Way, 'line' | 'drawn' | 'veil' | 'sides'>[] = [], held = new Map<number, Held>(), spare: Pick<Held, 'pool' | 'rises'>[] = [], gathers = new Map<number, { ether: Ether; at: THREE.Vector3; much: number }>();
  group.add(path.mesh);
  const across = new THREE.Vector3(); let shown = 0, near = 0, last = 0;
  const from = new THREE.Vector3(), to = new THREE.Vector3(), from2 = new THREE.Vector3(), to2 = new THREE.Vector3(), mix = (a: number, b: number, t: number) => a + (b - a) * t, on = (x: number, z: number, sin: number, cos: number, d: number, high: number, out: THREE.Vector3) => out.set(x + sin * d, high, z + cos * d);
  const drop = (w: Way) => { for (const e of [w.line, w.drawn, w.veil, ...w.sides]) e.mesh.visible = false; idle.push(w); ways.splice(ways.indexOf(w), 1); };
  const lets = (id: number, h: Held) => { h.pool.mesh.visible = h.rises.mesh.visible = false; held.delete(id); spare.push(h); };
  /** Around the feet of everyone whom a line holds. They are seen a moment late, so it lets go of them by what this screen shows, and not by the time it is. */
  const holds = (now: number) => {
    for (const [id, h] of held) {
      const imp = fight.imps.get(id), left = h.until - fight.sees, since = now - h.from; if (!imp || imp.hp <= 0 || left <= 0) { lets(id, h); continue; }
      const { radius } = kindOf(imp), wide = radius * HOLDS.wide + HOLDS.more, high = radius * HOLDS.up + HOLDS.taller, comes = clamp(since / HOLDS.comes), flares = since < 0 ? 0 : Math.exp(-since / HOLDS.flares), much = comes * clamp(left / HOLDS.goes) * (isOther(h.by) ? HOLDS.others : 1), seed = id % 89 * 2.7, { x, z } = imp;
      h.pool.show(from2.set(x - wide, 0.05, z), to2.set(x + wide, 0.05, z), wide, DOWN, { glow: DEEP_LIGHT, much, seed, now, on: 0.55 + 0.45 * (1 - (1 - comes) ** 2), speed: flares, near: 0.25 });
      // It stands at the near rim of the body, so that it falls on whoever it holds.
      h.rises.show(from2.set(x - EYE.x * radius, 0.02, z - EYE.z * radius), to2.copy(from2).addScaledVector(UP, high), radius + 0.22, EYE, { glow: DEEP_LIGHT, much: much * 0.85, seed, now, on: 1, speed: flares, near: radius + 0.5 });
    }
  };
  /** While anybody draws the right click. */
  const gather = (now: number) => {
    for (const [who, swing] of fight.swings) {
      const ms = msOf(swing, now), goes = looseAt(swing.weapon, swing.move); if (swing.weapon !== 'emberwood_greatbow' || swing.move !== RIGHT || ms >= goes || !fight.busy(who, now) || fight.down.has(who)) continue;
      let g = gathers.get(who); if (!g) { gathers.set(who, g = { ether: new Ether('gathers', 11), at: new THREE.Vector3(), much: 0 }); group.add(g.ether.mesh); }
      if (greatTip(game, g.at, who)) g.much = 1;
      const on = clamp(ms / goes); actor(who); round(g, now, who, on, Math.min(1, on * 4)); actor(null);
    }
    for (const [who, g] of gathers) {
      const swing = fight.swings.get(who); if (swing?.weapon === 'emberwood_greatbow' && swing.move === RIGHT && msOf(swing, now) < looseAt(swing.weapon, swing.move) && fight.busy(who, now) && !fight.down.has(who)) continue;
      g.much = Math.max(0, g.much - (now - last) / GATHERS.goes); actor(who); round(g, now, who, 1, g.much); actor(null);
    }
  };
  const round = (g: { ether: Ether; at: THREE.Vector3 }, now: number, seed: number, on: number, much: number) => g.ether.show(from2.copy(g.at).addScaledVector(SIDE, -GATHERS.wide), to2.copy(g.at).addScaledVector(SIDE, GATHERS.wide), GATHERS.wide, EYE, { much: much * 1.35, seed: seed % 50, now, on, speed: 0, near: 0.4, glow: DEEP_LIGHT });
  /** While you draw the left click. It begins at the tip on the string, and ends where the arrow will. */
  const aims = (now: number) => {
    const swing = fight.swings.get(game.you), ms = swing ? msOf(swing, now) : 0, goes = swing ? looseAt(swing.weapon, swing.move) : 1, draws = swing?.weapon === 'emberwood_greatbow' && swing.move < RIGHT && fight.busy(game.you, now) && !fight.down.has(game.you) && ms < goes;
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
    group, early: true, first: () => [new Ether('path').mesh, new Ether('line').mesh, new Ether('drawn').mesh, new Ether('veil').mesh, new Ether('gathers').mesh, new Ether('pool').mesh, new Ether('rises').mesh],
    welcome() { for (const w of [...ways]) drop(w); for (const [id, h] of held) lets(id, h); },
    news(news) {
      const m = news as GreatbowNews, now = performance.now();
      if (m.t === 'way') {
        const pair = idle.pop() ?? { line: new Ether('line', 1), drawn: new Ether('drawn', 2), veil: new Ether('veil', 8), sides: [new Ether('veil', 8), new Ether('veil', 8)] as const }; group.add(pair.line.mesh, pair.drawn.mesh, pair.veil.mesh, ...pair.sides.map(s => s.mesh));
        ways.push({ id: m.id, by: m.by, x: m.x, z: m.z, sin: Math.sin(m.dir), cos: Math.cos(m.dir), far: Math.min(m.far, WAY.most), wide: m.wide, at: now, comes: m.comes, grabbed: false, until: now + m.comes + 200, line: pair.line, drawn: pair.drawn, veil: pair.veil, sides: pair.sides, many: 0, slammed: false });
        return;
      }
      const w = ways.find(o => o.id === m.id); if (!w) return;
      w.grabbed = true; w.many = m.imps.length; w.at = now - w.comes; w.until = Math.max(now + 200, ...m.imps.map(([, , until]) => now + until - fight.sees));
      fight.sucks(m.imps.flatMap(([id, pulls]) => (pulls ? [id] : [])), now + m.drags + 400);
      for (const [id, pulls, until] of m.imps) {
        const had = held.get(id); if (had) { had.until = Math.max(had.until, until); continue; }
        const pair = spare.pop() ?? { pool: new Ether('pool', 1), rises: new Ether('rises', 7) }; group.add(pair.pool.mesh, pair.rises.mesh);
        held.set(id, { by: w.by, from: now + (pulls ? TAKES - BREATH.before : m.drags), until, pool: pair.pool, rises: pair.rises });
      }
      const middle = Math.min(w.far, 5); fight.note({ t: 'bow', does: 'roots', by: w.by, x: w.x + w.sin * middle, z: w.z + w.cos * middle, dir: 0, n: m.imps.length });
    },
    frame(now) {
      aims(now); gather(now); holds(now); last = now;
      for (const w of [...ways]) {
        const left = clamp((w.until + WAY.goes - now) / WAY.goes); if (left <= 0) { drop(w); continue; }
        actor(w.by);
        const { x, z, sin, cos } = w, since = now - w.at - w.comes, seed = w.id % 97 * 3.1, breath = clamp((since + BREATH.before) / TAKES);
        // They close in exactly as everyone is drawn in between them.
        const pulled = clamp((since - ROOTS.drags) / (DRAG.ms * SUCKED)), closes = Math.max(0, suckedBy(pulled * SUCKED));
        // It flares up as the breath arrives, and is calm while it holds them.
        const flares = breath < 1 ? breath ** 2 : Math.exp(-(since + BREATH.before - TAKES) / 240);
        w.line.show(on(x, z, sin, cos, 0.6, WAY.high, from), on(x, z, sin, cos, w.far, WAY.high, to), WAY.wide, DOWN, { glow: DEEP_LIGHT, much: (1 + 0.6 * flares) * left ** 1.5, seed, now, on: (now - w.at) / 1000 * BOW.heavy.speed, speed: 0.35 + 0.65 * flares, near: NEAR });
        w.drawn.show(on(x, z, sin, cos, 0.3, BREATH.high, from), on(x, z, sin, cos, w.far, BREATH.high, to), w.wide * 1.15, DOWN, { glow: DEEP_LIGHT, much: breath < 1 ? 1.7 * Math.min(1, breath * 5) * Math.min(1, (1 - breath) * 6) : 0, seed, now, on: 1.05 - 1.05 * closes, speed: 0, near: NEAR });
        const up = since + BREATH.before - TAKES * 0.72, rises = clamp(up / VEIL.leaps), high = up <= 0 || !w.grabbed ? 0 : (1 - (1 - rises) ** 3) * (VEIL.stays + (1 - VEIL.stays) * Math.exp(-Math.max(0, up - VEIL.leaps) / VEIL.falls)) * (0.4 + 0.6 * left);
        w.veil.show(on(x, z, sin, cos, 0.6, WAY.high + VEIL.high / 2, from), on(x, z, sin, cos, w.far, WAY.high + VEIL.high / 2, to), VEIL.high / 2, across.set(cos, 0, -sin), { glow: DEEP_LIGHT, much: high > 0 ? 0.9 * left ** 1.5 : 0, seed, now, on: high, speed: 0, near: 0.2 });
        w.sides.forEach((side, i) => {
          const off = (i ? 1 : -1) * w.wide * (1 - closes), tall = CLOSES.high * (CLOSES.low + (1 - CLOSES.low) * closes), shows = !w.grabbed || pulled >= 1 ? 0 : clamp(since / ROOTS.drags);
          side.show(on(x + cos * off, z - sin * off, sin, cos, 0.6, WAY.high + tall / 2, from), on(x + cos * off, z - sin * off, sin, cos, w.far, WAY.high + tall / 2, to), tall / 2, across.set(cos, 0, -sin), { glow: DEEP_LIGHT, much: shows * CLOSES.much, seed: seed + 11 * i, now, on: 0.9 * shows, speed: 1, near: 0.2 });
        });
        if (w.grabbed && !w.slammed && pulled >= 1) { w.slammed = true; if (w.many) fight.note({ t: 'bow', does: 'slams', by: w.by, x: w.x + sin * Math.min(w.far, 5), z: w.z + cos * Math.min(w.far, 5), dir: 0, n: w.many }); }
        actor(null);
      }
    },
  };
}
export const greatbow = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
