// The gate at the end of a camp, as the server last told it (`way` in rules/features/camp-grounds/stage.ts): the small map shows it once it is open, and before that the last ones who keep it shut.
interface Spot { readonly x: number; readonly z: number }
/** How far from the gate all this still matters, and how close someone comes to it before they have found it, in tiles. */
const NEAR = 90, FOUND = 2.8;
export const campWay: { gate: Spot | null; open: boolean; last: readonly Spot[]; /** When it opened while you were there, by `performance.now()`. */ since: number } = { gate: null, open: false, last: [], since: 0 };
export function forgetWay() { campWay.gate = null; campWay.open = false; campWay.last = []; campWay.since = 0; }
export function hearWay({ gate, open, last }: { gate: Spot; open: boolean; last: readonly Spot[] }): boolean {
  const same = campWay.gate?.x === gate.x && campWay.gate.z === gate.z, opens = same && open && !campWay.open;
  if (opens) campWay.since = performance.now();
  campWay.gate = gate; campWay.open = open; campWay.last = open ? [] : last;
  return opens;
}
/** Whether the open gate is still to be found by whoever stands there. Once they were at it, it needs no sign any more. */
export function leadsOn(me: Spot): Spot | null {
  const { gate, open } = campWay;
  if (!gate) return null;
  const off = Math.hypot(gate.x - me.x, gate.z - me.z);
  if (off > NEAR || (open && off < FOUND)) forgetWay();
  return campWay.gate && campWay.open ? gate : null;
}
