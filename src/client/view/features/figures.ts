// How each kind of enemy looks. A kind draws itself in a file of its own, by its state, and has a line here.
import { APART, query } from '../../address';
import type * as THREE from 'three';
import type { ImpKind } from '../../../rules/features/kinds';
import type { SeenImp } from '../../fight';
import type { Walker } from '../land';
import { fuse } from '../fused';
import { BellstiltFigure } from './bellstilt-figure';
import type { Core } from './cores';
import { CubFigure } from './cub';
import { FleecerFigure, leapStrip } from './fleecer-figure';
import { HogFigure } from './hogs';
import { HiveFigure } from './hive-figure';
import { ImpFigure } from './imp';
import { MoletainFigure } from './moletain-figure';
import { OompawFigure } from './oompaw-figure';
import { slamStrip, tallOfTotter, TotterFigure } from './totter';
import { ToadFigure } from './toad-figure';
import { WhirlFigure } from './whirl-figure';

export interface Figure {
  readonly group: THREE.Group;
  /** Puts it where the imp is, in the pose of its state. now is in milliseconds, seconds since the last picture. */
  pose(imp: SeenImp, now: number, seconds: number): void;
  /** What of it touches the ground, for one that stands on legs and carries its body above the plants. */
  readonly steps?: readonly Walker[];
  /** Its faces, which stay clear when something else covers the body. */
  readonly bare?: readonly THREE.Object3D[];
  /** Where arrows and knives stick. */
  readonly core: Core;
  dispose(): void;
}
/** The strip of ground that an attack will hit, from the middle of the enemy. fill: how close the attack is, from 0 to 1. aims: whether it still turns. */
export interface Strip { long: number; /** How far it reaches to each side. */ wide: number; fill: number; show: number; aims: boolean }
/** wide: how far its body reaches from its middle, down where the plants are. tall: where its health floats, in tiles. tallNow: the same for a kind that changes. fluff: the colors of what flies off when it is hit. lane: whether the ground shows the way of its jump while it winds up, or its own strip. */
export const FIGURES: Readonly<Record<ImpKind, { make(): Figure; wide: number; tall: number; tallNow?(imp: SeenImp): number; lane: boolean | ((imp: SeenImp) => Strip | null); /** How long that strip can get, if not as long as its leap. */ laneLong?: number; fluff: readonly number[] }>> = {
  imp: { make: () => new ImpFigure(), wide: 0.42, tall: 1.3, lane: true, fluff: [0xe27fa6, 0xeda0bd, 0xc94f86, 0x8b78d8] },
  cub: { make: () => new CubFigure(), wide: 0.44, tall: 1.3, lane: true, fluff: [0xffc93f, 0xffeb94, 0xf0962f, 0xd4682a] },
  hive: { make: () => new HiveFigure(), wide: 0.55, tall: 1.75, lane: false, fluff: [0xe9ad3e, 0xf2be55, 0xf5a51f, 0xffeb94] },
  totter: { make: () => new TotterFigure(), wide: 0.46, tall: 2.3, tallNow: tallOfTotter, lane: slamStrip, fluff: [0x4c9d90, 0xdfaa50, 0xd66f5e, 0xf3dcc0] },
  whirl: { make: () => new WhirlFigure(), wide: 0.4, tall: 1.15, lane: false, fluff: [0xe8a868, 0xf7d9a4, 0xc9834e, 0xfff3c0] },
  bellstilt: { make: () => new BellstiltFigure(), wide: 0.1, tall: 3.3, lane: false, fluff: [0x8fd0ec, 0x4f9ccb, 0xe4f6fb, 0xa45fdc] },
  fleecer: { make: () => new FleecerFigure(), wide: 0.5, tall: 1.95, lane: leapStrip, laneLong: 5, fluff: [0xf6ecd6, 0xeaddc2, 0xfbf4e4, 0x98a1b9] },
  oompaw: { make: () => new OompawFigure(), wide: 0.54, tall: 1.95, lane: false, fluff: [0xb5703f, 0xf0d3a2, 0xdba862, 0x7c4a35] },
  moletain: { make: () => new MoletainFigure(), wide: 0.85, tall: 2.35, lane: false, fluff: [0x725576, 0xeab6a6, 0xee8a8c, 0x8d96ab] },
};

/** Whether this enemy can come up at all. A test link names those that do, unless it shows a page where people choose them. */
const comes = (kind: string) => !APART || (query.has('show') && query.get('show') !== 'craft') || (query.get('foes') ?? '').split(',').some(part => part.split('*')[0]!.trim() === kind);
/** One of each creature, to make its shapes before anyone meets it. */
export const CREATURES: readonly (() => { readonly group: THREE.Group })[] = [
  ...Object.entries(FIGURES).filter(([kind]) => comes(kind)).map(([, f]) => () => { const figure = f.make(); fuse(figure.group); return figure; }),
  ...(APART ? [] : [() => new HogFigure(0)]), ...(comes('wartlock') ? [() => new ToadFigure()] : [])];
