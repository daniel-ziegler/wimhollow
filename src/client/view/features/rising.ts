// How a puzzle comes out of the ground at its sign and goes back into it, for fence gardens and stacked stones: the round stone, the earth that flies around it, and the stone with the sign in front of it.
import * as THREE from 'three';
import { isUp, signOf, type Old } from '../../../rules/cave';
import { clamp } from '../../../rules/numbers';
import type { ThingState } from '../../../rules/things';
import { bare, DISC_VALUES, DISCS, type Disc } from '../discs';
import { Batch, inkFill, inkGlow, inkLine, line } from '../ink';
import { groundAt } from '../mountain/ground';
import { BrokenGround } from './broken-ground';
import { beacon, clods, flying, tablet, TOP, topOf } from './ancient';

const FACING_YOU = 0.733; // the way from here to the camera
const ASIDE = 0.85; // tiles that a sign goes to the left while it floats
const pop = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2);
/** Milliseconds: the earth breaks open before an old puzzle comes up or goes down (WAITS), and how long that takes. */
const RISES = { waits: 700, takes: 3000 }, SINKS = { waits: 900, takes: 2600 }, CLODS = 46;
/** When the earth inside of it jumps. */
const BREAKS = { waits: 250, takes: 650 };
/** How far up it is, from 0 to 1, a while after it began. It comes a little too high and settles. */
const rising = (ms: number) => pop(clamp((ms - RISES.waits) / RISES.takes) ** 1.7), sinking = (ms: number) => { const t = clamp((ms - SINKS.waits) / SINKS.takes); return 1 - t * t * (3 - 2 * t); };
const UP = new THREE.Vector3(0, 1, 0);
const spot = (x: number, y: number, z: number, turn: number, size: number) => new THREE.Matrix4().makeRotationY(turn).scale(new THREE.Vector3(size, size, size)).setPosition(x, y, z);

/** stone: the round stone itself, measured from its middle. Whatever stands on it goes into `body`, at its place in the land and as high above the stone's top as it is. */
export function rises({ x, z, wide, deep, stones }: Pick<Old, 'x' | 'z' | 'wide' | 'deep' | 'stones'>, stone: { solid: THREE.BufferGeometry; glow: THREE.BufferGeometry; runes: THREE.BufferGeometry }, says: readonly string[]) {
  const all = new THREE.Group(), body = new THREE.Group(), sign = new THREE.Group(), earth = clods().map(c => new Batch(c)), words = tablet(says), at = signOf({ x, z, wide, deep, ...(stones && { stones }) }), reach = topOf({ wide, deep }), top: Disc = { x, z, wide: reach, high: 0, base: 0, tilt: { x: 0, z: 0 } };
  // Not marked as solid, so the shadows of what stands on it fall on it.
  for (const [shape, paint] of [[stone.solid, inkFill()], [stone.solid, inkLine()], [stone.glow, inkGlow()], [stone.runes, inkGlow()]] as const) { const mesh = new THREE.Mesh(shape, paint); mesh.position.set(x, 0, z); body.add(mesh); }
  const place = [new THREE.Matrix4().makeRotationY(FACING_YOU).setPosition(at.x, 0, at.z)], solid = new Batch(words.solid, false, line, true), tells = new Batch(words.glow, true, line, true), mark = new Batch(words.sign, true, line, true), light = new Batch(beacon(), true, line, true);
  for (const batch of [solid, tells, mark]) batch.place(place);
  sign.add(solid.group, tells.group, mark.group, light.group);
  const broken = new BrokenGround(x, z, reach), inner = clods().map(c => new Batch(c)), soft = (from: number, to: number, ms: number) => { const t = clamp((ms - from) / (to - from)); return t * t * (3 - 2 * t); };
  all.add(broken.mesh, body, sign, ...[...earth, ...inner].map(e => e.group));
  /** Whether it was out of the ground when you last looked, and since when it moves, if you saw that. */
  let stood: boolean | null = null, movesAt: number | null = null, hid = false, showsAt = -1e9, told = 0, toldAt = 0, floats = 0;
  return {
    all, body,
    /** How high its top is over the ground around it, below 0 while it is in there. */
    get high() { return top.high; },
    /** Whether it goes up or down right now, which nobody should miss because they stand a little too far away. */
    moves: (now: number) => movesAt !== null && now - movesAt < RISES.waits + RISES.takes + 900,
    /** Whether it is all the way out of the ground and has settled. */
    stands: (now: number) => stood === true && (movesAt === null || now - movesAt >= RISES.waits + RISES.takes),
    welcome() { stood = movesAt = null; hid = false; showsAt = -1e9; },
    gone() { DISCS.delete(top); },
    /** Call it for every picture, also while nobody is near, so that nothing is played late. state: of its thing, or null while there is none. close: the view is at it. me: where you stand. */
    frame(now: number, state: ThingState | null, close: boolean, me?: { x: number; z: number }) {
      const there = state !== null, up = there && isUp(state), gone = state?.gone === true, waits = state?.waits === true;
      if (stood !== null && stood !== up) movesAt = now;
      stood = up;
      const ms = movesAt === null ? Infinity : now - movesAt, share = up ? rising(ms) : sinking(ms), moves = up ? RISES : SINKS, t = clamp((ms - moves.waits) / moves.takes), shakes = there && t > 0 && t < 1 ? 1 : 0, leans = shakes * 0.045 * (up ? 1 - t : t);
      top.base = groundAt(x, z); top.high = -TOP.deep + (TOP.high + TOP.deep) * share; top.tilt.x = leans * Math.cos(1.1 + t * 2.4); top.tilt.z = leans * Math.sin(1.1 + t * 2.4);
      body.visible = there && share > 0.001; sign.visible = there && !waits && (!gone || share > 0.001);
      // The stone pushes up through the grass once it may be there.
      if (waits) hid = true; else if (hid) { hid = false; showsAt = now; }
      if (body.visible) DISCS.add(top); else DISCS.delete(top);
      if (body.visible || DISC_VALUES.uDisc.value.x === x) DISC_VALUES.uDisc.value.set(x, z, body.visible ? top.wide : 0, top.high > 0 ? top.base + top.high : 0);
      // It leans around its own middle.
      body.rotation.set(top.tilt.z, 0, -top.tilt.x);
      const middle = new THREE.Vector3(x, 0, z).applyEuler(body.rotation);
      body.position.set(x - middle.x + Math.sin(now / 21) * 0.018 * shakes, top.base + top.high - middle.y, z - middle.z + Math.sin(now / 17) * 0.018 * shakes);
      // The stone beside it is always there, and goes down with a solved one.
      const sleeps = !up && !gone;
      sign.position.y = top.base + (gone ? -1.25 * (1 - share) : -1.25 * (1 - pop(clamp((now - showsAt - 600) / 1600))));
      if (sign.visible) {
        const leaves = up && ms < 900 ? ms / 900 : 0, comes = up ? 1 : clamp((ms - 1800) / 700);
        mark.group.visible = sleeps;
        // The words come out of the stone while the view is close, and go back into it.
        const passed = Math.min(100, now - toldAt); toldAt = now;
        told = clamp(told + (close && up ? 1 : -1) * passed / 450);
        // Whoever touched the sign still stands right in front of it, over its words. It floats up until they step aside.
        const inFront = me ? (me.x - at.x) * Math.sin(FACING_YOU) + (me.z - at.z) * Math.cos(FACING_YOU) : 0, beside = me ? Math.abs((me.x - at.x) * Math.cos(FACING_YOU) - (me.z - at.z) * Math.sin(FACING_YOU)) : 0;
        floats = clamp(floats + (told > 0 && close && up && ms > moves.waits + moves.takes && inFront > -0.2 && inFront < 2.2 && beside < 1.4 ? 1 : -1) * passed / 700);
        // Beside a fence garden it goes to the left too, because up there it would cover the edge of the round stone.
        const lifts = floats * floats * (3 - 2 * floats), aside = stones ? 0 : ASIDE * lifts;
        sign.position.y += (1.15 + Math.sin(now / 620) * 0.05) * lifts;
        sign.position.x = -aside * Math.cos(FACING_YOU); sign.position.z = aside * Math.sin(FACING_YOU);
        tells.group.visible = told > 0; tells.group.position.set(0, 0.05, 0.05).applyAxisAngle(UP, FACING_YOU).multiplyScalar(told - 1);
        light.place(sleeps || leaves ? [spot(at.x, 1.3 + Math.sin(now / 620) * 0.06 + leaves * leaves * 2.2, at.z, now / 1400 + leaves * 9, (0.94 + 0.08 * Math.sin(now / 310)) * (1 - leaves) * comes + 0.001)] : []);
      }
      // The earth is open before the first stone is through, and closes once the last one is down. Its rim and the cracks beyond it get smaller while it settles.
      // After a solved one it waits for the cave, which comes up through it (cave.ts).
      const shut = moves.waits + moves.takes + (gone ? 1200 : 0), open = !there ? 0 : up ? soft(300, 900, ms) - 0.05 * soft(2000, 3600, ms) : 0.95 * (1 - soft(shut - 350, shut + 700, ms));
      broken.show(!there ? 0 : up ? soft(0, 650, ms) - 0.2 * soft(2000, 3600, ms) : open, open, top.base);
      // The mountain's grass is gone as far as the earth is open.
      if (top.base && close && (!gone || open > 0)) bare(x, z, body.visible && top.high > -0.3 ? reach + 0.25 : (reach + 0.25) * open);
      inner.forEach((batch, k) => { batch.group.position.y = top.base; batch.place(there && up && ms < 2000 ? flying(CLODS, k, ms, BREAKS, x, z, turn => reach * Math.sqrt(Math.abs(Math.sin(turn * 78.2)))) : []); });
      earth.forEach((batch, k) => { batch.group.position.y = top.base; batch.place(there ? flying(CLODS, k, ms, moves, x, z, () => reach) : []); });
    },
  };
}
