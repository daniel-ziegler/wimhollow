// The Emberwood Greatbow on the ground. While its owner draws, two thin lines show the arrow's way and part around every enemy on it, as the grain of wood does around a knot, so that people see when a row is good. Only for oneself.
// After its right click, which everyone sees: the arrow cracks the ground open and tips of birch roots come up along its way. Then they shoot out to both sides, drag everyone onto the line, and close around their feet.
// Its arrows are in bow.ts, how it is drawn in bow-pose.ts, and its rules in rules/features/greatbow.ts.
import * as THREE from 'three';
import { BOW } from '../../../rules/features/bow';
import { WEAPONS } from '../../../rules/features/combat';
import type { GreatbowNews } from '../../../rules/features/greatbow';
import { kindOf } from '../../../rules/features/kinds';
import { clamp, out3 } from '../../../rules/numbers';
import { fightOf, msOf } from '../../fight';
import type { Game } from '../../game';
import { actor } from '../../others';
import { Ribbon } from '../../pack/vine';
import { BIRCHBARK, CHARRED } from '../gear/emberwood-greatbow';
import { bare, join, piece, rod } from '../gear/pieces';
import { Batch } from '../ink';
import type { Three } from '../soft';
import { Bits } from './bits';
import { looseAt } from './bow-pose';
import type { FeatureView, Scene } from './scene';

/** The lines begin so far from their owner, fade out toward their end, and lie so high. apart: how far they are from each other, and parts: around an enemy, over so much of the way. All in tiles. */
const AIM = { starts: 0.9, high: 0.05, shows: 20, apart: 0.045, parts: 0.46, over: 0.62 }, WIDE = BOW.heavy.wide;
const GRAIN = ['#4a3a42', '#efe6d8', '#fffdf6'], CRACK = ['#5a4436', '#3a2a28', '#292029'], SOIL = [0x8a6a4c, 0x6d523d, 0xa98a66], DOWN = new THREE.Vector3(0, -1, 0);
/** first, every, most: where tips of roots come up along the way, in tiles. shoots: how long a root takes to reach somebody, and sinks: to be gone, in milliseconds. short: with less than that to go, only what is around the feet is left, in tiles. */
const TIPS = { first: 1.3, every: 0.62, most: 14 }, ROOT = { shoots: 85, sinks: 190, short: 0.6 };

/** A root from 0 to 1 along +z. It comes up out of the ground, winds a little, and ends in a black point. */
function rootShape(): THREE.BufferGeometry {
  const at = (t: number): Three => [0.045 * Math.sin(t * 7) * Math.sin(t * Math.PI), -0.06 + 0.26 * Math.sin(t * Math.PI * 0.86) ** 0.8, t], points = Array.from({ length: 10 }, (_, i) => at(i / 9)), thick = (t: number) => 0.078 - 0.056 * t;
  /** A thinner one that leaves it. */
  const fork = (t: number, side: number, long: number) => { const [x, y, z] = at(t); return rod([[x, y, z], [x + side * 0.1, y - 0.02, z + long * 0.5], [x + side * 0.2, -0.05, z + long]], u => thick(t) * 0.62 * (1 - u * 0.7), CHARRED.LIT, 7, 6); };
  return join([rod(points, thick, BIRCHBARK.PALE, 22, 7), fork(0.3, 1, 0.24), fork(0.52, -1, 0.2),
    // Dark marks run half around it, as on the trunk of a birch.
    ...[0.1, 0.2, 0.27, 0.4, 0.47, 0.6, 0.7].map((t, i) => { const [x, y, z] = at(t); return bare(piece(new THREE.TorusGeometry(thick(t) * 1.02, 0.007 + 0.006 * (i % 2), 4, 9, Math.PI * (0.55 + 0.25 * (i % 3))), CHARRED.COAL, [x, y, z], [0, 0, i * 1.3])); }), rod([at(0.8), at(0.9), at(1)], t => 0.036 * (1 - t * 0.8), CHARRED.COAL, 5, 6)]);
}
/** Four roots of different sizes that come up around feet at a distance of 1 and close over them. */
function claspShape(): THREE.BufferGeometry {
  return join(([[0.3, 1, 0.5], [1.75, 0.72, -0.4], [3.35, 1.08, 0.45], [4.9, 0.8, 0.55]] as const).flatMap(([a, tall, bends]) => {
    const on = (turn: number, out: number, up: number): Three => [Math.sin(a + turn * bends) * out, up * tall, Math.cos(a + turn * bends) * out];
    return [rod([on(0, 1.02, -0.12), on(0.25, 1.12, 0.08), on(0.75, 1.02, 0.22), on(1.4, 0.82, 0.29)], t => 0.1 * (1 - t * 0.5), BIRCHBARK.PALE, 12, 7), rod([on(1.4, 0.82, 0.29), on(1.9, 0.64, 0.24)], t => 0.05 * (1 - t * 0.8), CHARRED.COAL, 4, 6),
      ...[0.45, 0.8, 1.1].map(t => bare(piece(new THREE.SphereGeometry(1, 8, 5), CHARRED.COAL, on(t, 1.17 - t * 0.12, 0.09 + t * 0.17), [0, a + t * bends, 0], [0.018, 0.05, 0.04])))];
  }));
}
const tipShape = () => join([rod([[0, -0.1, 0], [0.02, 0.12, 0], [0.09, 0.26, 0]], t => 0.055 * (1 - t * 0.5), BIRCHBARK.PALE, 6, 6), rod([[0.09, 0.26, 0], [0.18, 0.33, 0]], t => 0.028 * (1 - t * 0.8), CHARRED.COAL, 3, 6)]);

/** at: when the arrow left, and grabbed: when the roots got hold of everyone, as this browser's clock has it, or 0. */
interface Way { id: number; by: number; x: number; z: number; sin: number; cos: number; far: number; at: number; comes: number; grabbed: number; has: { imp: number; until: number; from: number; gone: number; x: number; z: number; wide: number; landed: boolean }[]; crack: Ribbon }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), lines = [0, 1].map(() => new Ribbon(GRAIN, 1, 96)), bits = new Bits();
  const root = new Batch(rootShape()), clasp = new Batch(claspShape()), tip = new Batch(tipShape()), ways: Way[] = [];
  for (const { mesh } of lines) { mesh.visible = false; group.add(mesh); }
  group.add(root.group, clasp.group, tip.group, bits.mesh);
  let shown = 0, last = 0;
  /** While you draw. */
  const aims = (now: number) => {
    const swing = fight.swings.get(game.you), ms = swing ? msOf(swing, now) : 0, draws = swing?.weapon === 'emberwood_greatbow' && fight.busy(game.you, now) && !fight.down.has(game.you) && ms < looseAt(swing.weapon, swing.move);
    shown = clamp(shown + (draws ? 1 : -1) * Math.min(100, now - last) / 110);
    for (const { mesh } of lines) { mesh.material.opacity = shown * 0.75; if (shown <= 0) mesh.visible = false; }
    if (!draws || shown <= 0) return;
    const { x, z } = game.position, sin = Math.sin(swing.dir), cos = Math.cos(swing.dir), reach = Math.min(AIM.shows, WEAPONS.emberwood_greatbow.reach * fight.bigOf(game.you)), knots: number[] = [];
    let far = AIM.starts; while (far < reach && !game.land.stopsShot(x + sin * (far + 0.2), z + cos * (far + 0.2), 0.06, true)) far += 0.2;
    for (const imp of fight.imps.values()) {
      const dx = imp.x - x, dz = imp.z - z, on = dx * sin + dz * cos;
      if (fight.standing(imp) && on > 0 && on < far && Math.abs(dx * cos - dz * sin) <= WIDE) knots.push(on);
    }
    const apart = (d: number) => knots.reduce((most, on) => Math.max(most, AIM.parts * Math.exp(-(((d - on) / AIM.over) ** 4))), AIM.apart);
    lines.forEach((line, i) => { const side = i ? 1 : -1; line.show(q => { const d = AIM.starts + (far - AIM.starts) * q, out = apart(d) * side; return new THREE.Vector3(x + sin * d + cos * out, AIM.high, z + cos * d - sin * out); }, 0, 1, q => 0.05 * (1 - q * 0.5), DOWN); });
  };
  const place = (x: number, y: number, z: number, turn: number, [sx, sy, sz]: Three) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, turn), new THREE.Vector3(Math.max(0.001, sx), Math.max(0.001, sy), Math.max(0.001, sz)));
  return {
    group,
    welcome() { for (const w of ways.splice(0)) { group.remove(w.crack.mesh); w.crack.dispose(); } },
    news(news) {
      const m = news as GreatbowNews, now = performance.now();
      if (m.t === 'way') {
        const crack = new Ribbon(CRACK, 1, 48); group.add(crack.mesh);
        ways.push({ id: m.id, by: m.by, x: m.x, z: m.z, sin: Math.sin(m.dir), cos: Math.cos(m.dir), far: Math.min(m.far, TIPS.most), at: now, comes: m.comes, grabbed: 0, has: [], crack });
        return;
      }
      const w = ways.find(o => o.id === m.id); if (!w) return;
      w.grabbed = now;
      for (const [imp, holds] of m.imps) { const who = fight.imps.get(imp); if (who) w.has.push({ imp, until: now + holds, from: now, gone: 0, x: who.x, z: who.z, wide: kindOf(who).radius * (kindOf(who).power?.size ?? 1), landed: false }); }
      const middle = Math.min(w.far, 5); fight.note({ t: 'bow', does: 'roots', by: w.by, x: w.x + w.sin * middle, z: w.z + w.cos * middle, dir: 0, n: w.has.length });
      for (let d = TIPS.first; d < w.far; d += TIPS.every * 2) for (const side of [1, -1]) bits.throw('dust', 2, w.x + w.sin * d, w.z + w.cos * d, Math.atan2(w.cos * side, -w.sin * side), 0.7, 2.2, SOIL);
    },
    frame(now, elapsed) {
      const roots: THREE.Matrix4[] = [], clasps: THREE.Matrix4[] = [], tips: THREE.Matrix4[] = [];
      aims(now); last = now;
      for (const w of [...ways]) {
        const flown = Math.min(w.far, (now - w.at) / 1000 * BOW.heavy.speed), ends = Math.max(w.grabbed ? w.grabbed + 420 : w.at + w.comes + 700, ...w.has.map(h => h.until)), left = clamp((ends - now) / 260);
        if (now > ends + 260) { group.remove(w.crack.mesh); w.crack.dispose(); ways.splice(ways.indexOf(w), 1); continue; }
        actor(w.by);
        // The crack runs along behind the arrow, a little ragged.
        w.crack.show(q => { const d = 0.8 + (flown - 0.8) * q, out = 0.05 * Math.sin(d * 5.3) + 0.03 * Math.sin(d * 11.7 + 1); return new THREE.Vector3(w.x + w.sin * d + w.cos * out, 0.03, w.z + w.cos * d - w.sin * out); }, 0, flown > 0.9 ? 1 : 0, q => (0.05 + 0.035 * Math.sin(q * w.far * 3.1) ** 2) * left, DOWN);
        actor(null);
        const since = w.grabbed ? now - w.grabbed : -1;
        for (let i = 0; i < w.far / TIPS.every; i++) {
          const wild = (Math.sin(i * 12.9) + 1) / 2, wilder = (Math.sin(i * 7.7 + 2) + 1) / 2, d = TIPS.first + (i + wild * 0.7) * TIPS.every, age = now - w.at - d / BOW.heavy.speed * 1000 - 40; if (age < 0 || d > w.far) continue;
          const side = i % 2 ? 1 : -1, fx = w.x + w.sin * d + w.cos * side * 0.06, fz = w.z + w.cos * d - w.sin * side * 0.06, turn = Math.atan2(w.cos * side, -w.sin * side) + (wilder - 0.5) * 1.1;
          // Small tips peep out at first. Then they lash out to both sides and pull back in together with everyone.
          if (since < 0) { const size = out3(clamp(age / 110)) * (0.45 + 0.6 * wild); tips.push(place(fx, 0, fz, turn - Math.PI / 2, [size, size * (0.6 + 0.4 * wilder), size])); continue; }
          const long = out3(clamp(since / ROOT.shoots)) * (1 - clamp((since - 110) / 340) ** 1.6) * (0.75 + 1.1 * wilder), thick = 0.55 + 0.35 * wild;
          if (long > 0.12) roots.push(place(fx, 0, fz, turn, [thick, thick * Math.min(1, long * 1.6), long]));
        }
        for (const h of w.has) {
          const imp = fight.imps.get(h.imp), on = !!imp && fight.standing(imp);
          if (on) { h.x = imp.x; h.z = imp.z; } else h.gone ||= now;
          const sinks = clamp(((h.gone ? Math.min(h.gone, h.until) : h.until) + ROOT.sinks - now) / ROOT.sinks); if (sinks <= 0) continue;
          const dx = h.x - w.x, dz = h.z - w.z, d = Math.max(0.5, dx * w.sin + dz * w.cos), off = dx * w.cos - dz * w.sin, gap = Math.abs(off), side = Math.sign(off) || 1, out = out3(clamp((now - h.from) / ROOT.shoots));
          // One thick root and a thinner one beside it, which leave the line a little apart and shorten as they drag.
          if (gap > ROOT.short) for (const [beside, thick] of [[-0.24, 1.15], [0.3, 0.8]] as const) {
            const fx = w.x + w.sin * (d + beside), fz = w.z + w.cos * (d + beside), tx = h.x - fx, tz = h.z - fz, long = Math.max(0.1, Math.hypot(tx, tz) - h.wide * 0.5) * out;
            roots.push(place(fx, 0, fz, Math.atan2(tx, tz), [thick, thick * sinks, long]));
          }
          else if (!h.landed && now - h.from > 120) { h.landed = true; bits.throw('dust', 5, h.x, h.z, Math.atan2(-w.cos * side, w.sin * side), 1.4, 2.4, SOIL); }
          const grows = out3(clamp((now - h.from - ROOT.shoots * 0.7) / 130)) * sinks, close = h.wide + 0.1 + 0.25 * (1 - grows);
          if (grows > 0.02) clasps.push(place(h.x, 0, h.z, h.imp * 1.7, [close, Math.min(1, 0.6 + h.wide * 0.5) * grows, close]));
        }
      }
      root.place(roots); clasp.place(clasps); tip.place(tips); bits.frame(Math.min(elapsed, 100) / 1000);
    },
  };
}
export const greatbow = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
