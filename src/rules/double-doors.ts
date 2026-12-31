// Two doors right beside each other in one line are a double door: they open and shut together and look like one. A third one is a door by itself, and with a fourth it makes the next pair.
// Nothing of it is saved. It follows from where the doors stand, the older ones first, so a pair stays one when another door is put beside it.
import { styleOf } from './house';
import type { Thing } from './things';
import { endsOf, formOf, TURNS } from './wall-forms';

/** end: at which of its own two ends (endsOf in wall-forms.ts) the other one is. */
export interface Pair { door: Thing; end: 0 | 1 }
/** The other half of every door that has one, by the number of the door. */
export function pairsOf(doors: Iterable<Thing>): Map<number, Pair> {
  const all = [...doors].filter(d => d.kind === 'door').sort((a, b) => a.id - b.id), pairs = new Map<number, Pair>(), ends = new Map<string, Thing>();
  const word = (door: Thing, end: 0 | 1) => { const at = endsOf(door)[end], form = formOf(door.state); return `${at.x},${at.z},${form},${(Number(door.state.turn) || 0) % TURNS[form]},${styleOf(door.state)},${Number(door.state.story) || 0},${end}`; };
  for (const door of all) for (const end of [0, 1] as const) ends.set(word(door, end), door);
  for (const door of all) {
    if (pairs.has(door.id)) continue;
    const beside = ([0, 1] as const).flatMap(end => { const other = ends.get(word(door, end).replace(/.$/, String(1 - end))); return other && other !== door && !pairs.has(other.id) ? [{ door: other, end }] : []; }).sort((a, b) => a.door.id - b.door.id)[0];
    if (beside) { pairs.set(door.id, beside); pairs.set(beside.door.id, { door, end: beside.end ? 0 : 1 }); }
  }
  return pairs;
}
