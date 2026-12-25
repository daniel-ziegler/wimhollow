import type * as THREE from 'three';
import type { FeatureName } from '../../../rules/features';
import type { ThingKind, ThingState } from '../../../rules/things';
import type { Game } from '../../game';

/** Whether a wall or door stands on the next tile that way: (1, 0) is one tile toward +x. */
export type Beside = (dx: number, dz: number) => boolean;

/** How one kind of thing is drawn. All things that look the same are drawn in one go, so hundreds are fine. */
export interface ThingShape {
  /** A word for how it looks in this state, like 'open'. null hides it. Leave it out if it always looks the same. */
  look?(state: ThingState, beside: Beside): string | null;
  /** How many quarter turns to draw it with. Usually that's the `turn` in its state. */
  turn?(state: ThingState, beside: Beside): number;
  /** Its shape for each look, standing at 0,0 and facing +z. Runs once for each look. `glow` is drawn bright, also in the dark. */
  draw(look: string): { solid?: THREE.BufferGeometry; glow?: THREE.BufferGeometry };
}

/** For what isn't a thing with a state: enemies, swings, sparks. */
export interface Scene {
  /** Add your meshes to it. */
  readonly group: THREE.Group;
  /** You arrived, or came back after losing the connection. Forget what you knew. */
  welcome?(): void;
  /** Your rules file sent this with adventure.news(). */
  news?(news: unknown): void;
  /** Runs for every picture drawn. */
  frame?(now: number, elapsedMs: number): void;
}

/** One feature's drawing. It reads the game and never changes it. */
export interface FeatureView {
  shapes?: { readonly [K in ThingKind]?: ThingShape };
  live?(game: Game): Scene;
}
export type FeatureViews = { readonly [F in FeatureName]?: FeatureView };
