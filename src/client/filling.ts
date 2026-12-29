// What someone fills right now by holding E: the screen (ui/features/fill.ts) works it out for each picture, and view/sweeps.ts draws it.
import type { Game } from './game';

/** A strip of soil, in tiles. k: how much of it is covered, from 0 to 1. shows: how clearly, from 0 to 1. back: it begins at the end toward +x or +z. */
export interface Sweep { x: number; z: number; wide: number; deep: number; k: number; shows: number; back: boolean }

const all = new WeakMap<Game, Sweep[]>();
export function sweepsOf(game: Game): Sweep[] { let list = all.get(game); if (!list) all.set(game, list = []); return list; }
