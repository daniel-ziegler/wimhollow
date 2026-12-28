// The way with springs: today's swings stay as they are, and every part of the body goes after them with a weight of its own.
// The hips lead, the blade drags and swings past its end, the head comes last and the feet hold on. Nothing has to be drawn, so this works for every weapon at once.
import { PARTS, type Body, type PartOf } from './body';

/** quick: how soon a part gets there, in 1/seconds. firm: how little it swings past, 1 is not at all. ahead: how much earlier than today it sets off, in milliseconds. */
interface Weight { quick: number; firm: number; ahead: number }
const BODY: Weight = { quick: 40, firm: 0.42, ahead: 34 }, BLADE: Weight = { quick: 75, firm: 0.42, ahead: 12 }, ARM: Weight = { quick: 70, firm: 0.5, ahead: 18 }, HEAD: Weight = { quick: 26, firm: 0.5, ahead: 20 }, SOFT: Weight = { quick: 28, firm: 0.4, ahead: 10 }, FEET: Weight = { quick: 45, firm: 0.9, ahead: 25 };
const WEIGHTS: Partial<Record<PartOf, Weight>> = { twist: BODY, lean: BODY, drop: { ...BODY, firm: 0.35 }, bend: BODY, yaw: BLADE, elev: BLADE, roll: { quick: 90, firm: 1, ahead: 12 }, far: ARM, armYaw: ARM, armElev: ARM, headYaw: HEAD, headLean: HEAD, headSide: HEAD, lz: FEET, rz: FEET, glow: { quick: 200, firm: 1, ahead: 5 }, hop: { quick: 200, firm: 1, ahead: 5 } };
/** In quick stabs these parts follow softly and never swing past, so that quick stabs one after the other don't shake the body back and forth. */
const CALM: Weight = { quick: 36, firm: 0.85, ahead: 42 }, CALMER: ReadonlySet<PartOf> = new Set(['twist', 'lean', 'drop', 'bend', 'side', 'x', 'z', 'give', 'headYaw', 'headLean', 'headSide']);
/** The same for the lunges, which throw the whole body and still land softly, and for the weapon in every stab, so that its point goes out and back in one line and doesn't shake at the end. */
const LUNGING: Weight = { quick: 40, firm: 0.78, ahead: 36 }, STABS: Weight = { quick: 78, firm: 0.75, ahead: 20 }, STABBED: ReadonlySet<PartOf> = new Set(['yaw', 'elev', 'far', 'armYaw', 'armElev']);
const STEP = 3, LONG = 1500;

/** What today's swing leaves out, made up from how it moves: turning throws the weight to the outside, and the free arm out to keep the balance. */
function lively(now: Body, later: Body, ms: number): Body {
  const turns = (later.twist - now.twist) / ms * 1000, swings = Math.max(-60, Math.min(60, (later.yaw - now.yaw) / ms * 1000)), pulls = Math.min(1, Math.abs(swings) / 45), push = (later.drop - now.drop) / ms * 1000;
  return { ...now, side: -now.twist * 0.09 - turns * 0.006, x: Math.sin(now.yaw) * (1.2 + 2.6 * pulls), z: (now.lean * 5) + Math.cos(now.yaw) * 2.6 * pulls, give: Math.max(-0.16, Math.min(0.16, -push * 0.0012 + now.drop * 0.012)),
    headYaw: 0, headLean: 0, headSide: turns * 0.008, freeYaw: 1.1 + now.twist * 1.1, freeElev: -0.5 + pulls * 0.55, freeFar: 1.05, free: 1, lturn: now.twist * 0.35, rturn: now.twist * 0.35 };
}

const kept = new WeakMap<Body, Body[]>();
/** sped: how fast each part moves as it begins, for each second, or null if it stands still. target: today's swing at a moment. `from` is the same list for the whole swing, so all of it is worked out only once. */
export function springAt(ms: number, from: Body, target: (ms: number) => Body, sped: Body | null = null, stab: 'quick' | 'lunge' | null = null): Body {
  let all = kept.get(from);
  if (!all) {
    kept.set(from, all = [{ ...from, free: from.free || 0, freeYaw: from.free ? from.freeYaw : 1.1, freeElev: from.free ? from.freeElev : -0.5 }]);
    const goal: Body[] = [];
    for (let at = 0; at <= LONG + 80; at += STEP) goal.push(lively(target(at), target(at + 6), 6));
    const speed = Object.fromEntries(PARTS.map(p => [p, sped?.[p] ?? 0])) as Body, dt = STEP / 1000;
    for (let i = 0; i < LONG / STEP; i++) {
      const was = all[i]!, next = {} as Body;
      for (const p of PARTS) { const { quick, firm, ahead } = stab && CALMER.has(p) ? (stab === 'quick' ? CALM : LUNGING) : stab && STABBED.has(p) ? STABS : WEIGHTS[p] ?? SOFT, to = goal[Math.min(goal.length - 1, i + Math.round(ahead / STEP))]![p]; speed[p] += ((to - was[p]) * quick * quick - 2 * firm * quick * speed[p]) * dt; next[p] = was[p] + speed[p] * dt; }
      all.push(next);
    }
  }
  const at = Math.max(0, Math.min(all.length - 1.001, ms / STEP)), i = Math.floor(at), a = all[i]!, b = all[i + 1]!, out = {} as Body;
  for (const p of PARTS) out[p] = a[p] + (b[p] - a[p]) * (at - i);
  return out;
}
