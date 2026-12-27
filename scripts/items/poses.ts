// How each item is turned for its picture. turn: around x, y and z. from: how far from above it is seen, in radians.
import type { ItemId } from '../../src/rules/items';

export const POSES: { readonly [I in ItemId]?: { turn?: readonly [number, number, number]; from?: number } } = {
  bloom_staff: { turn: [0.25, 0.2, -0.72], from: 0.15 }, harvest_sickle: { turn: [0, 0.25, -0.5], from: 0.1 }, acorn_maul: { turn: [0, -0.2, -0.5], from: 0.1 },
  acorn_shield: { turn: [0, -0.42, 0.08], from: 0.12 }, glow_lantern: { turn: [0, 0.35, 0.06], from: 0.2 },
  pincushion: { turn: [0.12, 0.3, 0.08], from: 0.42 }, swallowtail: { turn: [0, 0.2, -0.6], from: 0.1 }, thorn_sword: { turn: [0, 0.2, -0.75], from: 0.05 }, greatsword: { turn: [0, 0.2, -0.75], from: 0.05 }, moonsliver: { turn: [0, 0.2, -0.75], from: 0.05 }, frostfang: { turn: [0, 0.2, -0.75], from: 0.05 }, bellringer: { turn: [0, -0.3, -0.5], from: 0.1 }, ramhorn_bow: { turn: [0, 0.2, -0.6], from: 0.05 }, cloud_staff: { turn: [0, 0.2, -0.6], from: 0.12 }, storm_staff: { turn: [0, 0.2, -0.6], from: 0.12 }, edelweiss_spear: { turn: [0, 0.3, -0.78], from: 0.05 }, willow_bow: { turn: [0, 0.2, -0.6], from: 0.05 }, spool_quiver: { turn: [0.1, 0.3, -0.28], from: 0.25 }, fiddlehead: { turn: [0, 0.2, -0.12], from: 0.08 },
  clover_boots: { turn: [0, 0.85, 0], from: 0.32 }, lightning_pendant: { turn: [0, -0.2, 0], from: 0.05 }, life_pendant: { turn: [0, -0.2, 0], from: 0.05 },
  needle: { turn: [0, 0, -0.6], from: 0.05 },
  planter: { turn: [0, 0.75, 0], from: 0.6 }, garden_plot: { turn: [0, 0.75, 0], from: 0.7 },
};
