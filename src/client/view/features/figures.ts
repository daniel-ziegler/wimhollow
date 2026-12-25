// How each kind of enemy looks. A kind draws itself in a file of its own, by its state, and has a line here.
import type * as THREE from 'three';
import type { ImpKind } from '../../../rules/features/kinds';
import type { SeenImp } from '../../fight';
import { CubFigure } from './cub';
import { HiveFigure } from './hive-figure';
import { ImpFigure } from './imp';

export interface Figure {
  readonly group: THREE.Group;
  /** Puts it where the imp is, in the pose of its state. now is in milliseconds, seconds since the last picture. */
  pose(imp: SeenImp, now: number, seconds: number): void;
  dispose(): void;
}
/** tall: where its health floats, in tiles. lane: whether the ground shows the way of its jump while it winds up. */
export const FIGURES: Readonly<Record<ImpKind, { make(): Figure; tall: number; lane: boolean }>> = {
  imp: { make: () => new ImpFigure(), tall: 1.3, lane: true },
  cub: { make: () => new CubFigure(), tall: 1.3, lane: true },
  hive: { make: () => new HiveFigure(), tall: 1.75, lane: false },
};
