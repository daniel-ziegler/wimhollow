// How each kind of enemy looks. A kind draws itself in a file of its own, by its state, and has a line here.
import { grownIn } from '../../../rules/features/kinds/drizzlepot-rage';
import { APART, query } from '../../address';
import type * as THREE from 'three';
import { BODIES } from '../../makings/matter';
import { kindOf, type ImpKind } from '../../../rules/features/kinds';
import { REMADE } from '../../../rules/features/kinds/remade';
import type { TierId } from '../../../rules/features/kinds/ranks';
import { windOf } from '../../../rules/features/imps';
import { clamp } from '../../../rules/numbers';
import type { SeenImp } from '../../fight';
import type { Walker } from '../land';
import { fuse, fuseSlowly } from '../fused';
import { BellstiltFigure } from './bellstilt-figure';
import type { Core } from './cores';
import { growAhead, type Spots } from './rank-looks';
import { barkStrip, BarkguardFigure, tallOfBark } from './barkguard-figure';
import { closerStrip, closing } from './closer-strip';
import { CubFigure, pawStrip } from './cub';
import { FleecerFigure, leapStrip } from './fleecer-figure';
import { prismStrip, PrismhornFigure, tallOfPrism } from './prismhorn-figure';
import { HogFigure } from './hogs';
import { HiveFigure } from './hive-figure';
import { HuffballFigure, huffStrip, tallOfHuff } from './huffball-figure';
import { ImpFigure, slashStrip } from './imp';
import type { Hand } from './throws';
import { grumpeakStrip, GrumpeakFigure } from './grumpeak-figure';
import { BlarebellFigure } from './blarebell-figure';
import { MenderFigure } from './mender-figure';
import { MoletainFigure } from './moletain-figure';
import { OompawFigure } from './oompaw-figure';
import type { StripLook } from './strip';
import { DrizzlepotFigure } from './supporter-figures';
import { slamStrip, tallOfTotter, TotterFigure } from './totter';
import { ToadFigure } from './toad-figure';
import { ThistlurkFigure, whirlStrip } from './thistlurk-figure';
import { WhirlFigure } from './whirl-figure';
import { WoolgatherFigure } from './woolgather-figure';

export interface Figure {
  readonly group: THREE.Group;
  /** Puts it where the imp is, in the pose of its state. now is in milliseconds, seconds since the last picture. */
  pose(imp: SeenImp, now: number, seconds: number): void;
  /** What of it touches the ground, for one that stands on legs and carries its body above the plants. */
  readonly steps?: readonly Walker[];
  /** Its faces, which stay clear when something else covers the body. */
  readonly bare?: readonly THREE.Object3D[];
  /** Told which step of the ladder it is on, for a figure that has tones of its own for each. */
  coated?(tier: TierId): void;
  /** Where the looks of a step grow, once for each body. */
  readonly spots: readonly Spots[];
  /** Where arrows and knives stick. */
  readonly core: Core;
  /** What it is about to throw. */
  readonly hand?: Hand | null;
  dispose(): void;
}
/** The strip of ground that an attack will hit, from the middle of the enemy. fill: how close the attack is, from 0 to 1. aims: whether it still turns. */
export interface Strip { long: number; /** How far it reaches to each side. */ wide: number; /** For a swing: a fan, as far out as `long` and so far around to each side. */ arc?: number; fill: number; show: number; aims: boolean; /** How far in front of it the middle of a fan is, if that isn't where it stands. */ ahead?: number; /** What it looks like, and from which side a blow comes. */ look?: StripLook; side?: 1 | -1 }
/** What a plain jump will hit, as for an imp. */
function jumpStrip(imp: SeenImp): Strip {
  const { leap, pounce, power } = kindOf(imp), jumps = imp.state === 'pounce';
  return { long: leap, wide: 0.5 * (power ? power.size * power.reach : 1), fill: jumps ? 1 : imp.t / windOf(imp), show: jumps ? 1 - clamp(imp.t / pounce) : clamp(imp.t / 110), aims: !jumps, look: 'leap' };
}
/** wide: how far its body reaches from its middle, down where the plants are. tall: where its health floats, in tiles. tallNow: the same for a kind that changes. fluff: the colors of what flies off, from what it is made of (client/makings/matter.ts). lane: whether the ground shows the way of its jump while it winds up, or its own strip. */
export const FIGURES: Readonly<Record<ImpKind, { make(): Figure; wide: number; tall: number; tallNow?(imp: SeenImp): number; /** One touch is enough for it as it is now, so it has no health bar. */ frail?(imp: SeenImp): boolean; lane: boolean | ((imp: SeenImp) => Strip | null); fluff: readonly number[] }>> = {
  imp: { make: () => new ImpFigure(), wide: 0.42, tall: 1.3, lane: imp => closerStrip(imp) ?? (REMADE.on ? slashStrip(imp) : imp.state === 'wind' || imp.state === 'pounce' ? jumpStrip(imp) : null), fluff: BODIES.imp.colors },
  netter: { make: () => new ImpFigure(true), wide: 0.42, tall: 1.3, lane: false, fluff: BODIES.netter.colors },
  mender: { make: () => (REMADE.on ? new MenderFigure() : new ImpFigure(false, true)), wide: 0.42, tall: 1.3, tallNow: () => (REMADE.on ? 2.05 : 1.3), lane: false, fluff: BODIES.mender.colors },
  drizzlepot: { make: () => new DrizzlepotFigure(), wide: 0.45, tall: 1.5, tallNow: imp => 1.5 * grownIn(imp.form), lane: false, fluff: BODIES.drizzlepot.colors },
  cub: { make: () => new CubFigure(REMADE.on), wide: 0.44, tall: 1.3, lane: imp => (REMADE.on ? pawStrip(imp) : imp.state === 'wind' || imp.state === 'pounce' ? jumpStrip(imp) : null), fluff: BODIES.cub.colors },
  thistlurk: { make: () => new ThistlurkFigure(), wide: 0.44, tall: 1.3, lane: imp => (closing(imp) ? closerStrip(imp) : whirlStrip(imp)), fluff: BODIES.thistlurk.colors },
  huffball: { make: () => new HuffballFigure(), wide: 0.5, tall: 1.3, tallNow: tallOfHuff, lane: huffStrip, fluff: BODIES.huffball.colors },
  prismhorn: { make: () => new PrismhornFigure(), wide: 0.5, tall: 1.75, tallNow: tallOfPrism, lane: prismStrip, fluff: BODIES.prismhorn.colors },
  barkguard: { make: () => new BarkguardFigure(), wide: 0.6, tall: 1.6, tallNow: tallOfBark, lane: barkStrip, fluff: BODIES.barkguard.colors },
  hive: { make: () => new HiveFigure(), wide: 0.55, tall: 1.75, lane: false, fluff: BODIES.hive.colors },
  totter: { make: () => new TotterFigure(), wide: 0.46, tall: 2.3, tallNow: tallOfTotter, lane: imp => (closing(imp) ? closerStrip(imp) : slamStrip(imp)), fluff: BODIES.totter.colors },
  whirl: { make: () => new WhirlFigure(), wide: 0.4, tall: 1.15, lane: false, fluff: BODIES.whirl.colors },
  bellstilt: { make: () => new BellstiltFigure(), wide: 0.1, tall: 3.3, lane: false, fluff: BODIES.bellstilt.colors },
  fleecer: { make: () => (REMADE.on ? new WoolgatherFigure() : new FleecerFigure()), wide: 0.52, tall: 1.7, lane: leapStrip, fluff: BODIES.fleecer.colors },
  oompaw: { make: () => (REMADE.on ? new BlarebellFigure() : new OompawFigure()), wide: 0.54, tall: 1.95, lane: closerStrip, fluff: BODIES.oompaw.colors },
  moletain: { make: () => (REMADE.on ? new GrumpeakFigure() : new MoletainFigure()), wide: 0.85, tall: 2.35, lane: grumpeakStrip, fluff: BODIES.moletain.colors },
};

/** Whether this enemy can come up at all. A test link names those that do, unless it shows a page where people choose them. */
const comes = (kind: string) => !APART || (APART && query.has('show') && query.get('show') !== 'craft') || (query.get('foes') ?? '').split(',').some(part => part.split(/[*.]/)[0]!.trim() === kind);
const COMING = Object.entries(FIGURES).filter(([kind]) => comes(kind)) as [ImpKind, (typeof FIGURES)[ImpKind]][];
/** One of a kind with all that its steps grow. */
function* grown(kind: ImpKind): Generator<void, Figure> { const figure = FIGURES[kind].make(); yield; yield* growAhead(kind, figure.spots); yield* fuseSlowly(figure.group); return figure; }
/** What the steps grow is a third of the creatures' work, so nobody waits for it behind the loading screen: it is made in small parts while people play, and `ready` gets one of each kind. Whoever comes up before that gets theirs as they come. */
export function* grownLater(ready: (group: THREE.Group) => void): Generator<void> { for (const [kind] of COMING) ready((yield* grown(kind)).group); }
/** One of each creature, to make its shapes before anyone meets it. Asked again, each gives the same one, so the page can begin with them while it waits for the land. */
export const CREATURES: readonly (() => { readonly group: THREE.Group })[] = [
  ...COMING.map(([, f]) => () => { const figure = f.make(); fuse(figure.group); return figure; }),
  ...(APART ? [] : [() => new HogFigure(0)]), ...(comes('wartlock') ? [() => new ToadFigure()] : [])].map(make => { let made: { readonly group: THREE.Group } | null = null; return () => made ??= make(); });
