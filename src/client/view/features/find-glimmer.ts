// A glimmer of light that flies off from you, straight toward something that your Treasure map marks nearby, once, and is gone. It is the light of the Emberwood Greatbow (view/ether.ts), in the color of the find. Which finds, and when one is announced again: client/find-leads.ts.
import * as THREE from 'three';
import { clamp } from '../../../rules/numbers';
import { findLead, findLeads, LEAD_TONES, leadId, toldFor } from '../../find-leads';
import type { Find } from '../../finds-near';
import type { Game } from '../../game';
import { Ether } from '../ether';
import { PERSON } from '../ink';
import { aboveYou } from '../mountain/ground';
import { EYE } from './bow';
import type { FeatureView, Scene } from './scene';

/** In tiles: where it begins before your body, how long its way is at most, how far before the find it ends, and how near you are when nobody needs it. */
const WAY = { begins: 0.6, long: 7.5, before: 0.8, there: 4 } as const;
/** In milliseconds: how long its head flies, when its end follows, and when all of it is gone. */
const FLIES = 420, FOLLOWS = 680, GONE = 1550;
const hex = (color: number) => `#${color.toString(16).padStart(6, '0')}`;

interface Glimmer { light: Ether; find: Find; seed: number }
function live(game: Game): Scene {
  const group = new THREE.Group(), flying = new Map<string, Glimmer>(), from = new THREE.Vector3(), to = new THREE.Vector3();
  let fades = 1, before = 0;
  const make = () => {
    const light = new Ether('path'), { material } = light.mesh;
    // It shows through trees and rocks, or a wood would hide it, but it never lies over a person.
    material.depthTest = false; material.stencilWrite = true; material.stencilWriteMask = 0; material.stencilRef = 0; material.stencilFuncMask = PERSON; material.stencilFunc = THREE.EqualStencilFunc;
    return light;
  };
  const forget = (id: string) => { const gone = flying.get(id); if (gone) { group.remove(gone.light.mesh); gone.light.dispose(); flying.delete(id); } };
  return {
    group, first: () => [make().mesh],
    welcome() { for (const id of [...flying.keys()]) forget(id); },
    frame(now) {
      const passed = Math.min(100, now - before), on = findLead.how === 'glimmer' || findLead.how === 'both', leads = on ? findLeads(game) : [], you = game.me?.shown, clock = performance.now(); before = now;
      if (!you || (!leads.length && !flying.size)) return;
      for (const find of leads) {
        const id = leadId(find), age = toldFor(find, clock);
        if (flying.has(id) || age < 0 || age > 300) continue;
        const light = make(); group.add(light.mesh); flying.set(id, { light, find, seed: Math.abs(find.x * 0.37 + find.z * 0.61) % 50 });
      }
      // A fight puts it out at once.
      fades = leads.length ? 1 : Math.max(0, fades - passed / 150);
      for (const [id, { light, find, seed }] of flying) {
        const age = toldFor(find, clock), x = find.x - you.x, z = find.z - you.z, far = Math.hypot(x, z) || 1, long = Math.min(WAY.long, far - WAY.begins - WAY.before);
        if (age > GONE || !fades || far < WAY.there) { forget(id); continue; }
        const head = 1 - (1 - clamp(age / FLIES)) ** 3, end = clamp((age - FOLLOWS) / (GONE - FOLLOWS)) ** 1.6 * 0.8, a = WAY.begins + long * end, b = WAY.begins + long * Math.max(head, end + 0.05), ground = aboveYou(you.x, you.z);
        from.set(you.x + x / far * a, ground + 0.85, you.z + z / far * a); to.set(you.x + x / far * b, ground + 0.85, you.z + z / far * b);
        const [deep, pale] = LEAD_TONES[find.icon]!;
        light.show(from, to, 0.5, EYE, { much: fades * clamp(age / 80) * (1 - clamp((age - FOLLOWS) / (GONE - FOLLOWS))) ** 1.2, seed, now, on: 0, speed: 1, glow: hex(deep), core: hex(pale) });
      }
    },
  };
}
export const findGlimmer = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
