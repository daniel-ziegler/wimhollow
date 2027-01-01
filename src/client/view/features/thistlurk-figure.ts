// How the Thistlurk looks: a round green head with a ring of golden petals, on four roots. Its petals close over its face to a bud, and open wide when it attacks.
// Its flower looks along +z of its own, so that it can face you, face the sky as a bud, and lie flat while it whirls.
import * as THREE from 'three';
import type { Core } from './cores';
import type { Spots } from './rank-looks';
import { kindOf } from '../../../rules/features/kinds';
import { isScary } from '../../../rules/features/kinds/dread';
import { BACK, leapOf, LURK, opensFor, restsFor, SHUT, stillFor, THISTLURK } from '../../../rules/features/kinds/thistlurk';
import { clamp, mix, out3, smooth } from '../../../rules/numbers';
import type { SeenImp } from '../../fight';
import { even, petal, type Egg } from '../face';
import { Model, tube } from '../model';
import { ball, Beast, faceOn, hump, join, O, onFace, part, past, put, TAU, type P } from './beast';
import { wayDone } from './closer-strip';
import type { Strip } from './figures';
import { tells } from '../../../rules/features/kinds/tells';
import { CLOSERS } from '../../../rules/features/kinds/closers';
import { reactsFor, whiteAt } from './reacts';

const GREEN = 0x5f9a4c, LEAF = 0x4b8643, ROOT = 0x3f7040, BROW = 0x35603a, GOLD = [0xffc93f, 0xf0962f] as const, TIP = 0xd4682a, BLUSH = 0xf28a5e;
const HEAD: Egg = { at: [0, 0, 0.03], size: [0.235, 0.225, 0.17] }, PETALS = 13, STANDS = 0.42;
/** How it rears up before a whirl that has no mark: how much higher its flower is, how far it leans back, where the flower looks, and how much larger it gets. The times are in milliseconds. */
const REARS = { high: 0.62, back: 0.34, tilt: -1.12, grown: 1.2 }, DIPS = 110, RISES = 190;
type Look = 'calm' | 'cross' | 'ouch';

function shapes() {
  const head = new Model(), stem = new Model(), root = new Model();
  head.parts.push(even(part(put(ball(24, 18), HEAD.at, O, HEAD.size), GREEN), 0.7));
  // The prickly cup that it sits in.
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; head.add(petal(6, 5), LEAF, [Math.sin(a) * 0.1, Math.cos(a) * 0.1, -0.12], [0.35, 0, -a], [0.055, 0.19, 0.03]); }
  stem.add(tube([[0, 0, -0.02], [0.02, 0.14, 0], [0, 0.3, 0]], t => 0.06 - 0.015 * t, 8, 8), ROOT);
  for (const [a, y, long] of [[1.2, 0.06, 0.3], [-1.5, 0.1, 0.27], [3.0, 0.08, 0.24]] as const) stem.add(petal(8, 6), LEAF, [Math.sin(a) * 0.03, y, Math.cos(a) * 0.03], [0.95, a, 0], [0.085, long, 0.028]);
  // One root, from the stem down to the ground and out along +z.
  root.add(tube([[0, 0.02, 0], [0, 0.07, 0.13], [0, -0.05, 0.25], [0, -0.14, 0.27]], t => 0.048 - 0.02 * t, 10, 7), GREEN);
  const leaf = (color: number) => { const s = new Model(); s.add(petal(8, 7), color, O, O, [0.075, 0.34, 0.035]).mark(petal(6, 5), TIP, [0, 0.03, 0.018], O, [0.018, 0.22, 0.022]); return join(s.parts); };
  const face = (look: Look) => join([...faceOn(HEAD, look, { apart: 0.088, eyes: 0.03, w: 0.062, h: 0.075, brow: BROW, blush: BLUSH, cheek: [0.15, -0.06, 0.036] }), ...onFace(HEAD, look === 'cross' ? 'grin' : look === 'ouch' ? 'oh' : 'smile', -0.085, 0.034)]);
  return { head: join(head.parts), stem: join(stem.parts), root: join(root.parts), petals: [leaf(GOLD[0]), leaf(GOLD[1])], calm: face('calm'), cross: face('cross'), ouch: face('ouch') };
}
let made: ReturnType<typeof shapes> | null = null;

export class ThistlurkFigure extends Beast {
  private readonly whole; private readonly stem; private readonly flower; private readonly whirls; private readonly petals: THREE.Group[]; private readonly roots: THREE.Group[]; private readonly faces: Record<Look, THREE.Group>;
  /** Its whirl, as it runs out: the angle it ended with, how far it still turns, since when and how fast it was. */
  private out: { from: number; far: number; since: number; fast: number } | null = null;
  private stride = 0; private spread = 0; private tilt = -Math.PI / 2; private high = STANDS; private back = 0; private grown = 1;
  constructor() {
    super();
    const s = made ??= shapes();
    this.whole = this.joint(this.group);
    const stem = this.stem = this.add(s.stem, this.whole); stem.position.y = 0.14;
    this.roots = [0.7, 2.3, 4.0, 5.6].map(a => { const r = this.add(s.root, this.whole, [0, 0.15, 0]); r.rotation.y = a; return r; });
    this.flower = this.joint(this.whole, [0, STANDS, 0]); this.whirls = this.joint(this.flower);
    this.add(s.head, this.whirls);
    this.faces = { calm: this.add(s.calm, this.whirls), cross: this.add(s.cross, this.whirls), ouch: this.add(s.ouch, this.whirls) };
    this.petals = Array.from({ length: PETALS }, (_, i) => {
      const a = i / PETALS * TAU, turn = this.joint(this.whirls); turn.rotation.z = -a;
      return this.add(s.petals[i % 2]!, turn, [0, 0.18, -0.02 - 0.02 * (i % 2)]);
    });
  }
  get bare() { return Object.values(this.faces); }
  get spots(): Spots[] {
    const { flash, whirls, whole } = this;
    return [{ own: { petals: this.petals, whole: this.whole, whirls: this.whirls }, flash, head: { on: whirls, at: [0, 0.2, 0.06], wide: 0.15 }, brow: { on: whirls, at: [0.088, 0.1, 0.17], turn: 0.4 }, neck: { on: whole, at: [0, 0.2, 0], wide: 0.12 }, back: { on: whirls, at: [0, 0.05, -0.12], wide: 0.14 },
      hands: this.roots.slice(0, 2).map(on => ({ on, at: [0, -0.08, 0.27] as P, way: [0, 0.4, 1] as P })) }];
  }
  get core(): Core { return { on: this.whirls, at: [0, 0, 0], wide: 0.22 }; }
  pose(imp: SeenImp, now: number, seconds: number) {
    const { state, t } = imp, time = now / 1000 + imp.id * 1.7, sinceHit = (now - imp.hitAt) / 1000, reacts = reactsFor(imp), go = clamp(imp.speed / 2);
    this.stride += imp.speed * seconds * 4.2;
    /** spread: how far the petals are open, from 0, a bud, to 1, and further when they hang. tilt: where the flower looks, up at -PI/2 and ahead at 0. */
    let spread = 0.95, tilt = -0.42, high = STANDS + Math.abs(Math.sin(this.stride)) * 0.07 * go, spin = 0, roll = Math.sin(this.stride) * 0.12 * go, hot = 0, size = 1, squat = 1, back = 0, grown = 1, look: Look = 'calm', rush = 12;
    switch (state) {
      case 'idle': spread = 0.12; tilt = -1.35; roll += Math.sin(time * 1.3) * 0.06; break;
      // Closed. When it hides from blows it is pulled down tight, and trembles before it bursts open.
      case 'lurk': spread = 0; tilt = -Math.PI / 2; rush = 20; if (imp.form === SHUT) { const soon = clamp((t - LURK.hides + 450) / 450); squat = 0.82 + 0.1 * soon; roll = Math.sin(t * 0.07) * 0.09 * soon; hot = 0.25 * soon; } else roll = Math.sin(time * 1.3) * 0.05; break;
      case 'chase': look = 'cross'; break;
      case 'peek': {
        // It crouches and winds itself up the other way, then holds still, flat like a blade.
        const still = opensFor() - stillFor(), e = out3(clamp(t / still)), held = t > still;
        spread = 1.05 * e; tilt = mix(-0.4, -Math.PI / 2 + 0.12, smooth(e)); high = STANDS - 0.12 * e; spin = -1.6 * e; look = 'cross'; hot = held ? 0.45 : 0.12 * e; roll = held ? 0 : Math.sin(t * 0.05) * 0.04; rush = 22;
        // Without a mark it dips first, and then rears up high above its roots and leans back from where it will go, wide open.
        if (tells('thistlurk')) { const dip = Math.sin(clamp(t / DIPS) * Math.PI), up = out3(clamp((t - DIPS * 0.6) / RISES)); high = STANDS - 0.12 * dip + REARS.high * up; back = REARS.back * up; grown = 1 + (REARS.grown - 1) * up; tilt = mix(-0.4, REARS.tilt, up); hot = held ? 0.2 : 0; }
        break;
      }
      case 'slash': spread = 1.08; tilt = -Math.PI / 2 + 0.12; high = STANDS - 0.06 + 0.1 * hump(t / LURK.whirl); spin = -1.6 + t * 0.045; look = 'cross'; hot = 0.15; rush = 40; if (tells('thistlurk')) { back = -0.18; grown = 1.12; } break;
      // For whoever shoots at it, the same from much further away: it winds itself up for long, tighter and tighter, and then it is a blur.
      case 'crouch': {
        const C = CLOSERS.thistlurk, q = clamp(t / (C.wind - C.lock)), e = out3(clamp(q * 1.6)), held = q >= 1;
        spread = 1.05 * e - 0.45 * q * q; tilt = mix(-0.4, -Math.PI / 2 + 0.12, smooth(e)); high = STANDS - 0.1 * e - 0.14 * q; spin = -9.5 * q * q; look = 'cross'; hot = held ? 0.55 : 0.4 * q * q; squat = 1 - 0.14 * q; roll = held ? 0 : Math.sin(t * 0.07) * 0.1 * q; rush = 22; break;
      }
      case 'spring': spread = 1.2; tilt = -Math.PI / 2 + 0.2; high = STANDS + 0.02 + 0.08 * hump(wayDone(imp)); spin = -9.5 + t * 0.085; look = 'cross'; hot = 0.3; rush = 60; break;
      case 'tired': { const w = 1 - smooth(clamp((t - restsFor() + 250) / 250)); spread = mix(0.95, 1.32, w); tilt = -0.5 + 0.12 * w; high = STANDS - 0.07 * w + Math.sin(time * 12) * 0.012 * w; roll = Math.sin(t * 0.006) * 0.14 * w; look = w > 0.3 ? 'ouch' : 'calm'; break; }
      case 'dizzy': { const w = clamp(t / 120); spread = 1.45; tilt = -0.35 + 0.1 * Math.sin(time * 5); high = STANDS + 0.22 * hump(t / 260) - 0.06 * w; roll = Math.sin(time * 6) * 0.2; look = 'ouch'; rush = 30; break; }
      case 'hurt': { const e = reacts.bend * (1 - smooth(clamp(t / THISTLURK.hurt))); spread = 1.2; tilt = -0.4 - 0.5 * e; high += 0.1 * e; look = 'ouch'; rush = 30; break; }
      case 'dead': { const q = clamp(t / 260); spread = 1.5; tilt = -0.4 - 1.2 * q; high += 0.4 * hump(q) * reacts.fling; spin = q * 5 * reacts.fling; look = 'ouch'; size = 1 - smooth(clamp((t - 140) / 240)); break; }
      case 'sprout': size = past(clamp(t / THISTLURK.sprout)); spread = 0; tilt = -Math.PI / 2; break;
      default: look = 'cross';
    }
    // After a whirl it runs out the way it was turning, until the face is upright again. Without this it would turn back at once.
    if (state === 'slash' || state === 'spring') { const from = spin % (Math.PI * 2); this.out = { from, far: Math.PI * 2 - from + (from > Math.PI * 2 - 2.5 ? Math.PI * 2 : 0), since: now, fast: state === 'slash' ? 0.045 : 0.085 }; }
    else if (this.out && (state === 'peek' || state === 'crouch' || state === 'dead' || now - this.out.since > 900)) this.out = null;
    else if (this.out) spin = this.out.from - Math.PI * 2 + this.out.far * (1 - Math.exp(-(now - this.out.since) * this.out.fast / this.out.far));
    const ease = Math.min(1, seconds * rush), sore = sinceHit < 0.25 && !(state === 'lurk' && imp.form === SHUT);
    this.spread += (spread - this.spread) * ease; this.tilt += (tilt - this.tilt) * ease; this.high += (high - this.high) * ease;
    const jolt = sinceHit < 0.5 ? reacts.squash * Math.exp(-sinceHit * 9) * Math.cos(sinceHit * 32) : 0, tall = squat * (1 - 0.18 * jolt);
    this.group.visible = size > 0.01; this.group.position.set(imp.x, 0, imp.z); this.group.rotation.y = imp.facing; this.group.scale.setScalar(1.22 * Math.max(0.01, size));
    this.whole.scale.set(1 / Math.sqrt(tall), tall, 1 / Math.sqrt(tall)); this.back += (back - this.back) * ease; this.grown += (grown - this.grown) * ease; this.whole.rotation.set(-this.back, 0, roll); this.flower.scale.setScalar(this.grown); this.stem.scale.y = Math.max(1, 1 + (this.high - STANDS - 0.07) / 0.3);
    this.flower.position.y = this.high; this.flower.rotation.x = this.tilt; this.whirls.rotation.z = spin;
    // From along the way it looks, over its face, to flat around it and hanging back.
    this.petals.forEach((p, i) => { p.rotation.x = mix(1.72, 0.08, this.spread) - 0.05 * (i % 2) + Math.sin(time * 3 + i) * 0.03 * this.spread; });
    this.roots.forEach((r, i) => { const w = Math.sin(this.stride + (i % 2 ? Math.PI : 0)) * go; r.rotation.x = -0.35 * Math.max(0, w); r.position.y = 0.15 + 0.04 * Math.max(0, w); });
    const shown: Look = sore || look === 'ouch' ? 'ouch' : look;
    for (const [name, f] of Object.entries(this.faces)) f.visible = name === shown;
    this.light(whiteAt(imp, now), hot);
  }
}
/** The way that it whirls along. */
export function whirlStrip(imp: SeenImp): Strip | null {
  const reach = kindOf(imp).power?.reach ?? 1, strip = { long: leapOf(imp, reach), wide: LURK.wide * reach, look: 'whirl' as const };
  if (tells('thistlurk') && !isScary(imp)) return null;
  if (imp.state === 'peek') return { ...strip, fill: clamp(imp.t / (opensFor() - 60)), show: clamp(imp.t / 110), aims: true };
  return imp.state === 'slash' ? { ...strip, fill: 1, show: isScary(imp) && imp.form !== BACK ? 1 : 1 - clamp(imp.t / LURK.whirl), aims: false } : null;
}
