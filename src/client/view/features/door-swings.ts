// Doors of houses and gates of stone walls swing when somebody opens or shuts them. view/things.ts draws them standing still and leaves one out for as long as it moves here.
import * as THREE from 'three';
import { pairsOf } from '../../../rules/double-doors';
import { finishOf, isArched, skinOf, styleOf } from '../../../rules/house';
import { clamp, far } from '../../../rules/numbers';
import type { Thing } from '../../../rules/things';
import { formOf } from '../../../rules/wall-forms';
import type { Game } from '../../game';
import { baseOf } from '../decks';
import { held } from '../held';
import { AJAR, doorBeam, doorParts, type Half } from '../house';
import { Batch } from '../ink';
import { low } from '../low';
import { groundAt, yours } from '../mountain/ground';
import { join } from '../shapes';
import { storiesAway } from '../things';
import { gateParts } from '../yard';

/** In milliseconds: how long one takes to fly open, how long it swings after that, and how long it takes to fall shut. past: how far it goes past its end, as a share of the way. near: from how far away it is seen, in tiles. */
const SWINGS = { opens: 210, rests: 260, shuts: 190, past: 0.07, near: 24 } as const;
interface Parts { frame: Batch; leaf: Batch; hinge: number; turns: number; out: number }

export function doorSwings(game: Game) {
  const group = new THREE.Group(), made = new Map<string, Parts>(), places = new Map<Batch, THREE.Matrix4[]>(), were = new Map<number, boolean>();
  const swinging = new Map<number, { at: number; opens: boolean; half: Half }>();
  const batch = (shape: THREE.BufferGeometry, opens: boolean) => { const one = new Batch(shape, false, undefined, false, opens); places.set(one, []); group.add(one.group); return one; };
  const partsOf = (key: string, make: () => Parts) => { let one = made.get(key); if (!one) made.set(key, one = make()); return one; };
  let drew = false;
  /** One door or gate, as far open as it is now. */
  function draw(thing: Thing, half: Half, open: number) {
    const { kind, x, z, state, id } = thing, gate = kind === 'stone_gate', form = gate ? 0 : formOf(state), skin = gate ? '' : skinOf(thing), isLow = low.ids.has(id);
    const { frame, leaf, hinge, turns, out } = partsOf(`${kind} ${skin} ${form} ${half} ${isLow}`, () => {
      const long = form ? Math.SQRT2 : 1, parts = gate ? gateParts() : doorParts(skin, true, long, isLow, half);
      const beam = gate || isLow ? [] : [doorBeam(isArched(finishOf(state).cut!) ? skin : styleOf(state), long, half)];
      return { frame: batch(join([...parts.frame, ...beam]), !gate), leaf: batch(join(parts.leaf), !gate), hinge: parts.hinge, turns: parts.turns, out: gate ? 0 : AJAR };
    });
    const y = groundAt(x, z) + baseOf(thing) - yours.lift, place = new THREE.Matrix4().makeRotationY(Number(state.turn ?? 0) * Math.PI / 2 + (form ? Math.PI / 4 : 0)).setPosition(x, y, z);
    places.get(frame)!.push(place);
    places.get(leaf)!.push(new THREE.Matrix4().makeRotationY(turns * open).setPosition(hinge, 0, out * clamp(open)).premultiply(place));
  }
  const stop = (id: number) => { swinging.delete(id); held.free(id); };
  return {
    group,
    welcome() { for (const id of [...swinging.keys()]) stop(id); were.clear(); },
    frame(now: number) {
      let pairs: ReturnType<typeof pairsOf> | null = null;
      for (const kind of ['door', 'stone_gate'] as const) for (const thing of game.land.ofKind(kind)) {
        const open = thing.state.open === true, was = were.get(thing.id);
        if (was === open) continue;
        were.set(thing.id, open);
        // A curtain goes aside and has no hinge.
        if (was === undefined || far(thing, game.position) > SWINGS.near || (kind === 'door' && finishOf(thing.state).cut === 'curtain')) continue;
        const pair = kind === 'door' ? (pairs ??= pairsOf(game.land.ofKind('door'))).get(thing.id) : undefined;
        swinging.set(thing.id, { at: now, opens: open, half: pair ? (pair.end ? 1 : -1) : 0 });
      }
      if (!swinging.size && !drew) return;
      for (const list of places.values()) list.length = 0;
      for (const [id, { at, opens, half }] of swinging) {
        const thing = game.land.things.get(id), t = now - at;
        if (!thing || t > (opens ? SWINGS.opens + SWINGS.rests : SWINGS.shuts)) { stop(id); if (!thing) were.delete(id); continue; }
        held.hold(id);
        if (storiesAway.has(id)) continue;
        const after = (t - SWINGS.opens) / SWINGS.rests;
        draw(thing, half, !opens ? 1 - clamp(t / SWINGS.shuts) ** 2 : after < 0 ? (1 + SWINGS.past) * (1 - (1 - t / SWINGS.opens) ** 2) : 1 + SWINGS.past * (1 - after) * Math.cos(after * Math.PI * 2));
      }
      for (const [one, list] of places) one.place(list);
      drew = swinging.size > 0;
    },
  };
}
