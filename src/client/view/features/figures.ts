// How each kind of enemy looks. A kind draws itself in a file of its own, by its state, and has a line here.
import type * as THREE from 'three';
import type { ImpKind } from '../../../rules/features/kinds';
import type { SeenImp } from '../../fight';
import { CubFigure } from './cub';
import { HiveFigure } from './hive-figure';
import { ImpFigure } from './imp';
import { WhirlFigure } from './whirl-figure';

export interface Figure {
  readonly group: THREE.Group;
  /** Puts it where the imp is, in the pose of its state. now is in milliseconds, seconds since the last picture. */
  pose(imp: SeenImp, now: number, seconds: number): void;
  dispose(): void;
}
/** tall: where its health floats, in tiles. fluff: the colors of what flies off when it is hit. lane: whether the ground shows the way of its jump while it winds up. */
export const FIGURES: Readonly<Record<ImpKind, { make(): Figure; tall: number; lane: boolean; fluff: readonly number[] }>> = {
  imp: { make: () => new ImpFigure(), tall: 1.3, lane: true, fluff: [0xe27fa6, 0xeda0bd, 0xc94f86, 0x8b78d8] },
  cub: { make: () => new CubFigure(), tall: 1.3, lane: true, fluff: [0xffc93f, 0xffeb94, 0xf0962f, 0xd4682a] },
  hive: { make: () => new HiveFigure(), tall: 1.75, lane: false, fluff: [0xe9ad3e, 0xf2be55, 0xf5a51f, 0xffeb94] },
  whirl: { make: () => new WhirlFigure(), tall: 1.15, lane: false, fluff: [0xe8a868, 0xf7d9a4, 0xc9834e, 0xfff3c0] },
};
