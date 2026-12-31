// Draws the dashes of a Flit (White Spirit Pendant, rules/features/flit.ts). Whoever dashes turns to light for a moment, and where they went the air is cut open: a thin line of light with torn air on both sides of it, which spreads and closes again from where they set off. It has the color of the element that the board gives the pendant.
import * as THREE from 'three';
import type { FlitNews } from '../../../rules/features/flit';
import type { Element } from '../../../rules/patchwork';
import { clamp } from '../../../rules/numbers';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { tonesOf } from '../../makings/mix';
import { releaseOf } from '../../release';
import { tuned } from '../../tune';
import { POWERS } from '../body-light';
import type { Tint } from '../wind/looks';
import { airOf, type RibbonPoint } from '../wind/wind';
import { Bits } from './bits';
import { LASTS, LATER } from './dash';
import type { FeatureView, Scene } from './scene';

const LOOK = tuned('white_pendant', 'The cut in the air', { line: 0.2, air: 0.2, opens: 0.26, high: 0.62, stays: 330, light: 0.85, bits: 4, slash: 0.75, through: 190, stop: 55 }, { line: ['Width of the line of light', 0, 0.6], air: ['Width of the torn air', 0, 1], opens: ['How far it opens, tiles', 0, 1], high: ['Height, tiles', 0.1, 1.5], stays: ['Time to close, ms', 50, 1000], light: ['Body turns to light', 0, 1], bits: ['Flecks of light', 0, 30], slash: ['Slash through an enemy, tiles', 0, 2], through: ['How long it shows, ms', 50, 600], stop: ['Hit stop, ms', 0, 120] });
/** Each cut is drawn through so many points. */
const POINTS = 16;
const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const number = (c: string) => parseInt(c.slice(1), 16), tintIn = ([edge, middle, core]: readonly string[]): { air: Tint; line: Tint } => ({ air: [new THREE.Color(core), new THREE.Color(middle)], line: [new THREE.Color(core), new THREE.Color(edge)] });
interface Cut { who: number; at: number; from: { x: number; z: number } | null; to: { x: number; z: number }; tones: readonly string[]; tints: { air: Tint; line: Tint }; flecks: number }
/** The slash through somebody whom a cut went through. */
interface Slash { x: number; z: number; dir: number; at: number; line: Tint }

class FlitScene implements Scene {
  readonly group = new THREE.Group();
  private cuts: Cut[] = [];
  private slashes: Slash[] = [];
  private readonly bits = new Bits();
  constructor(private readonly game: Game) { this.group.add(this.bits.mesh); }
  private begin(who: number, at: number, element: Element | null) {
    const tones = element ? tonesOf(element) : POWERS.white;
    this.cuts.push({ who, at, from: null, to: { x: 0, z: 0 }, tones, tints: tintIn(tones), flecks: 0 });
  }
  /** Whoever was cut has a slash across their body, slanted against the way of the dash, and your own cut holds the picture for a moment as a blow does. */
  news(heard: unknown) {
    const { by, dir, at, element } = heard as FlitNews, now = performance.now(), tones = element ? tonesOf(element) : POWERS.white;
    at.forEach(([x = 0, z = 0], i) => { this.slashes.push({ x, z, dir, at: now + 12 * i, line: tintIn(tones).line }); if (!still) this.bits.throw('spore', LOOK.bits, x, z, dir, 0.8, 4.2, tones.map(number), 0.7, 0.1); });
    if (by === this.game.you) fightOf(this.game).cuts(LOOK.stop);
  }
  private slash(now: number) {
    this.slashes = this.slashes.filter(s => {
      const t = (now - s.at) / LOOK.through; if (t >= 1) return false; if (t < 0) return true;
      // It runs through in a third of its time and thins out from where it began.
      const tip = 1 - (1 - Math.min(1, t * 3)) ** 3, tail = clamp((t - 0.35) / 0.65) ** 1.4, sin = Math.sin(s.dir), cos = Math.cos(s.dir);
      airOf(this.game).ribbon(Array.from({ length: 10 }, (_, i): RibbonPoint => {
        const u = tail + (tip - tail) * i / 9, along = (u - 0.5) * 2 * LOOK.slash, side = (u - 0.5) * 0.7;
        return { p: new THREE.Vector3(s.x + sin * along + cos * side, 0.75 - (u - 0.5) * 0.7, s.z + cos * along - sin * side), gone: u * 1.5, age: 0.05 + 0.3 * t, wide: 0.24 * (1 - t * 0.6) * Math.sin(Math.PI * Math.min(1, 0.05 + 0.9 * i / 9)) ** 0.8, nearer: 0.7 };
      }), 1, 0.6, s.line, true);
      return true;
    });
  }
  frame(now: number, elapsedMs: number) {
    const { game } = this, { you, people } = game, air = airOf(game);
    for (const h of fightOf(game).happened) if (h.t === 'dash' && h.flit) this.begin(h.who, h.who === you ? now : now + LATER, releaseOf(game).flitOf(h.who, now)?.element ?? null);
    this.cuts = this.cuts.filter(cut => {
      const person = people.get(cut.who), ms = now - cut.at, old = clamp((ms - LASTS * 0.6) / LOOK.stays);
      if (!person || old >= 1) return false;
      if (ms < 0) return true;
      const { x, z } = person.shown;
      if (!cut.from) cut.from = { x, z };
      if (ms <= LASTS) cut.to = { x, z };
      const { from, to } = cut, dx = to.x - from.x, dz = to.z - from.z, far = Math.hypot(dx, dz), dir = Math.atan2(dx, dz);
      if (far > 0.25) {
        const sx = dz / far, sz = -dx / far, closed = old ** 1.5, opens = LOOK.opens * Math.min(1, far / 1.6) * Math.sin(Math.PI * Math.min(1, 0.25 + 0.75 * old)) ** 0.7;
        // side 0 is the line itself, which closes from its beginning. The air beside it bows outward and rises a little.
        for (const side of [-1, 1, 0]) {
          const begins = side ? closed * 0.5 : closed * 0.9;
          air.ribbon(Array.from({ length: POINTS }, (_, i): RibbonPoint => {
            const u = begins + (1 - begins) * i / (POINTS - 1), bow = Math.sin(Math.PI * u) * opens * side, on = i / (POINTS - 1), taper = Math.sin(Math.PI / 2 * Math.min(1, 0.03 + on * 1.25)) ** 0.9 * (on > 0.88 ? 1 - ((on - 0.88) / 0.12) ** 2 * 0.9 : 1);
            return { p: new THREE.Vector3(from.x + dx * u + sx * bow, LOOK.high + (side ? 0.12 * old - 0.08 * side * Math.sin(Math.PI * u) : 0), from.z + dz * u + sz * bow), gone: far * u, age: side ? 0.1 + 0.7 * old : 0.05 + 0.4 * old, wide: (side ? LOOK.air * (1 - 0.5 * old) : LOOK.line * (1 - closed)) * taper };
          }), side ? 0.9 * (1 - closed) : 1, 0.35 + side * 0.17, side ? cut.tints.air : cut.tints.line, !side);
        }
      }
      // A few flecks along the way as they pass, blown forward.
      if (!still) for (; cut.flecks < 4 && far > 0.4 + cut.flecks * 0.5; cut.flecks++) { const at = 0.3 + cut.flecks * 0.5; this.bits.throw('spore', Math.ceil(LOOK.bits / 4), from.x + Math.sin(dir) * at, from.z + Math.cos(dir) * at, dir, 0.7, 2.4, cut.tones.map(number), LOOK.high, 0.18); }
      const glow = LOOK.light * (ms < 30 ? ms / 30 : Math.max(0, 1 - Math.max(0, ms - LASTS * 0.75) / 110));
      if (glow > 0.02) person.pose = { ...person.pose, glow, goneTo: number(cut.tones[1]!) };
      return true;
    });
    this.slash(now);
    this.bits.frame(Math.min(0.05, elapsedMs / 1000));
  }
}
export const flit = { live: game => new FlitScene(game) } satisfies FeatureView;
