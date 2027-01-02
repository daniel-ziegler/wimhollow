// A large land takes seconds to make, and the server can do nothing else meanwhile. So the build makes it ahead of time and keeps
// what took long in a file (server/land-file.ts): the finished lists, and the grids that some formulas look things up in. Whoever has
// the file runs the same code, which then only sets up its formulas. Without it everything is made as always, with the same result.
import type { WorldMap } from './map';

type Grid = Uint8Array | Float32Array | Float64Array;
/** The grids of a land in the order in which they are filled. reading: they are known already, and this many of them were used. wide: how many bytes each number in them takes, noted as they are filled. */
export interface Grids { readonly reading: boolean; readonly all: Uint8Array[]; readonly wide: number[]; next: number }
let grids: Grids | null = null;

/** Whether only a land's formulas are wanted now, because its lists are known. Then a layer skips what it does only for its tiles and scenery. */
export const listsKnown = () => grids?.reading === true;

/** Fills grids that formulas look things up in, or takes them from the file. `fill` must do nothing else that a formula needs. */
export function filled(into: readonly Grid[], fill: () => void) {
  if (!grids?.reading) fill();
  for (const grid of grids ? into : []) {
    const bytes = new Uint8Array(grid.buffer, grid.byteOffset, grid.byteLength);
    if (!grids!.reading) { grids!.all.push(bytes); grids!.wide.push(grid.BYTES_PER_ELEMENT); continue; }
    const kept = grids!.all[grids!.next++];
    if (kept?.length !== bytes.length) throw new Error('This file is of another land');
    bytes.set(kept);
  }
}

/** Makes a land and keeps its grids, or makes it with those. */
export function makeWith(run: Grids, make: () => WorldMap): WorldMap {
  grids = run;
  try { return make(); } finally { grids = null; }
}
