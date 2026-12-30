import type * as THREE from 'three';
import type { FeatureName } from '../../../rules/features';
import type { Thing, ThingKind, ThingState } from '../../../rules/things';
import type { Spot } from '../../../rules/spots';
import type { Game } from '../../game';
import type { ForestView } from '../forest/forest';
import type { Walker } from '../land';
import type { Lamp } from '../sky';

/** An end of a wall or door at a corner, and which way the wall goes from there, 1 long. */
export interface WallEnd { id: number; kind: ThingKind; way: { x: number; z: number } }
/** All that end in the same corner as this wall does, itself too: 0 for its first end, 1 for its second. */
export type Beside = (end: 0 | 1) => readonly WallEnd[];

/** How one kind of thing is drawn. All things that look the same are drawn in one go, so hundreds are fine. */
export interface ThingShape {
  /** A word for how it looks in this state, like 'open'. null hides it. Leave it out if it always looks the same. `at` is where it stands, for kinds that aren't all alike. */
  look?(state: ThingState, at: Spot): string | null;
  /** For walls and doors: how far this look slides into the ground while you are in the room behind it, in tiles. See view/inside.ts. */
  sinks?(look: string): number;
  /** More looks to draw with it. `end` says at which of its ends it meets others: such a part slides down only when all that meet there do. */
  also?(thing: Thing, beside: Beside): readonly { look: string; end?: 0 | 1 }[];
  /** Its shape for each look, standing at 0,0 and facing +z. Runs once for each look. `glow` is drawn bright, also in the dark. `paint` is for a solid shape with a paint of its own. */
  draw(look: string): { solid?: THREE.BufferGeometry; glow?: THREE.BufferGeometry; paint?: THREE.Material };
}

export type Near = (x: number, z: number, radius: number) => boolean;

/** For what isn't a thing with a state: enemies, swings, sparks. */
export interface Scene {
  /** Add your meshes to it. */
  readonly group: THREE.Group;
  /** It draws everything at its real height, with `heightAt`, for what stays in one place. Otherwise the whole group is lifted to the ground that you stand on, which is wrong for anything on another level of the mountain. */
  readonly grounded?: boolean;
  /** Gets it ready soon after the page opens, so that no picture waits when it first shows. For shaders of its own. */
  readonly early?: boolean;
  /** Samples of what you make only later, such as the mark of an enemy. They are drawn once, tiny, behind the loading screen, so that no picture waits when the first real one shows. Give them the same kind of shape too, because normals, colors or colors for each instance make it another shader (view/shaders.ts). */
  first?(): readonly THREE.Object3D[];
  /** Ground of your own, such as a mound. It gets the paint of the land, so that no edge shows. Add it to the group too. */
  readonly earth?: THREE.Mesh;
  /** Shapes made with the forest's `Builder`. They get the paint of its treetops. Add them to the group too. */
  readonly leafy?: readonly THREE.Mesh[];
  /** The land appeared, or another one did. For ground that needs more of the land's paint than `earth` gives. */
  onLand?(land: ForestView): void;
  /** How far to move the whole picture right now, in tiles. For a small kick when a hit lands. */
  readonly nudge?: { x: number; z: number };
  /** The bodies that walk here and bend the plants, where they are in this picture. */
  readonly walkers?: Iterable<Walker>;
  /** What shines here in the dark, in this picture. */
  readonly lamps?: readonly Lamp[];
  /** The number of a thing whose button (E) stays away right now, because you show something in its place. */
  readonly hides?: number | null;
  /** You arrived, or came back after losing the connection. Forget what you knew. */
  welcome?(): void;
  /** Your rules file sent this with adventure.news(). */
  news?(news: unknown): void;
  /** Runs for every picture drawn. `near` says whether something this wide around a place shows now or could soon, so that what is far away can rest. */
  frame?(now: number, elapsedMs: number, near?: Near): void;
}

/** One feature's drawing. It reads the game and never changes it. */
export interface FeatureView {
  shapes?: { readonly [K in ThingKind]?: ThingShape };
  live?(game: Game): Scene;
}
export type FeatureViews = { readonly [F in FeatureName]?: FeatureView };
