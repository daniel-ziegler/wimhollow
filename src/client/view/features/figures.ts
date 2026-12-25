// How each kind of enemy looks. A kind draws itself in a file of its own, by its state, and has a line here.
import type * as THREE from 'three';
import type { ImpKind } from '../../../rules/features/kinds';
import type { SeenImp } from '../../fight';
import { BellstiltFigure } from './bellstilt-figure';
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
  bellstilt: { make: () => new BellstiltFigure(), tall: 2.75, lane: false },
};
