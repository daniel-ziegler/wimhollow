// Draws the dashes of a Flit (White Spirit Pendant, rules/features/flit.ts). Whoever dashes turns to light for a moment, and where they went two bands of air part and close again from where they set off, around a faint line of light. It hurts nobody, so it is no blade. With an element from the board it has that color and a clear line, and whoever it goes through gets a few flecks of it.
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

const LOOK = tuned('white_pendant', 'The parted air', { line: 0.07, lit: 0.16, air: 0.2, opens: 0.26, high: 0.62, stays: 330, light: 0.85, bits: 4 }, { line: ['Width of the line of light', 0, 0.6], lit: ['The same with an element', 0, 0.6], air: ['Width of the torn air', 0, 1], opens: ['How far it opens, tiles', 0, 1], high: ['Height, tiles', 0.1, 1.5], stays: ['Time to close, ms', 50, 1000], light: ['Body turns to light', 0, 1], bits: ['Flecks of light', 0, 30] });
/** Each way is drawn through so many points. */
const POINTS = 16;
const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const number = (c: string) => parseInt(c.slice(1), 16), tintIn = ([edge, middle, core]: readonly string[]): { air: Tint; line: Tint } => ({ air: [new THREE.Color(core), new THREE.Color(middle)], line: [new THREE.Color(core), new THREE.Color(edge)] });
interface Cut { who: number; at: number; from: { x: number; z: number } | null; to: { x: number; z: number }; tones: readonly string[]; tints: { air: Tint; line: Tint }; line: number; flecks: number }

class FlitScene implements Scene {
  readonly group = new THREE.Group();
  private cuts: Cut[] = [];
  private readonly bits = new Bits();
  constructor(private readonly game: Game) { this.group.add(this.bits.mesh); }
  private begin(who: number, at: number, element: Element | null) {
    const tones = element ? tonesOf(element) : POWERS.white;
    this.cuts.push({ who, at, from: null, to: { x: 0, z: 0 }, tones, tints: tintIn(tones), line: element ? LOOK.lit : LOOK.line, flecks: 0 });
  }
  /** Whoever such a dash goes through gets a few flecks of its element. The stacks themselves are drawn by stacks.ts. */
  news(heard: unknown) {
    const { dir, at, element } = heard as FlitNews, tones = tonesOf(element).map(number);
    if (!still) for (const [x = 0, z = 0] of at) this.bits.throw('spore', LOOK.bits, x, z, dir, 0.8, 4.2, tones, 0.7, 0.1);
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
            return { p: new THREE.Vector3(from.x + dx * u + sx * bow, LOOK.high + (side ? 0.12 * old - 0.08 * side * Math.sin(Math.PI * u) : 0), from.z + dz * u + sz * bow), gone: far * u, age: side ? 0.1 + 0.7 * old : 0.05 + 0.4 * old, wide: (side ? LOOK.air * (1 - 0.5 * old) : cut.line * (1 - closed)) * taper };
          }), side ? 0.9 * (1 - closed) : 1, 0.35 + side * 0.17, side ? cut.tints.air : cut.tints.line, !side);
        }
      }
      // A few flecks along the way as they pass, blown forward.
      if (!still) for (; cut.flecks < 4 && far > 0.4 + cut.flecks * 0.5; cut.flecks++) { const at = 0.3 + cut.flecks * 0.5; this.bits.throw('spore', Math.ceil(LOOK.bits / 4), from.x + Math.sin(dir) * at, from.z + Math.cos(dir) * at, dir, 0.7, 2.4, cut.tones.map(number), LOOK.high, 0.18); }
      const glow = LOOK.light * (ms < 30 ? ms / 30 : Math.max(0, 1 - Math.max(0, ms - LASTS * 0.75) / 110));
      if (glow > 0.02) person.pose = { ...person.pose, glow, goneTo: number(cut.tones[1]!) };
      return true;
    });
    this.bits.frame(Math.min(0.05, elapsedMs / 1000));
  }
}
export const flit = { live: game => new FlitScene(game) } satisfies FeatureView;
