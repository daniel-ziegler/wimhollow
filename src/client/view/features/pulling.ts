// Whoever pulls a plant out of the ground: they take hold of it once, as high as it calls for, and lean back more and more until it plops out. The plants themselves are drawn by gathering.ts and farming.ts, which ask client/pulls.ts how far out they are.
import * as THREE from 'three';
import { clamp } from '../../../rules/numbers';
import { PULL } from '../../../rules/pulling';
import type { Game } from '../../game';
import { gripOf, heave, pullsOf, RISES_MS, SINKS_MS } from '../../pulls';
import { fightOf } from '../../fight';
import { heightAt } from '../mountain/ground';
import { FIST } from '../explorer';
import { SIZE } from '../people';
import { RISES } from '../pulled';
import { Bits } from './bits';
import type { FeatureView, Scene } from './scene';

const EARTH = [0x5a3a3c, 0x94684e, 0xb98a63] as const;
const ease = (t: number) => { const k = clamp(t); return k * k * (3 - 2 * k); };
/** How long they take to get hold of it, in milliseconds. */
const GRABS = 260;
/** How far their feet are from it, in tiles, and how far they lean back at the end, in radians. Both are more for something tall. */
const STANDS = 0.46, BACK = -0.45;
const OUT = { up: 1, long: 0, lean: 0.5 };
const LONG = Math.hypot(FIST[1], FIST[2]), REST = Math.atan2(FIST[2], -FIST[1]);
/** How both arms are raised and stretched so that the hands are there, ahead of the feet and above them, while the body leans and stoops. As people.ts poses them. */
function reaching(to: { y: number; z: number }, lean: number, drop: number): { up: number; out: number } {
  const y = to.y - (21 * Math.cos(lean) - Math.sin(lean) - drop), z = to.z - (21 * Math.sin(lean) + Math.cos(lean)), out = Math.min(1.3, Math.max(0, (Math.hypot(y, z) / LONG - 1) / 0.4));
  return { up: Math.min(1.1, Math.max(0, (Math.atan2(z, -y) + lean - REST) / (1.75 - 0.25 * out))), out };
}

function live(game: Game): Scene {
  const group = new THREE.Group(), pulls = pullsOf(game), fight = fightOf(game), bits = new Bits();
  /** What has been heard of each pull, where the plant stood, and how high they hold it. */
  const pulled = new Map<number, { since: number; heard: number; x: number; z: number; grip: number; /** When they walked off. */ left?: number }>();
  let before = 0;
  group.add(bits.mesh);
  return {
    group, grounded: true,
    welcome() { pulled.clear(); },
    frame(now) {
      for (const [who, { thing, since, takes: lasts, let: gone, out }] of pulls.by) {
        const person = game.people.get(who), plant = game.land.things.get(thing);
        let mine = pulled.get(who);
        if (mine?.since !== since) { if (!plant) continue; pulled.set(who, mine = { since, heard: 0, x: plant.x, z: plant.z, grip: 0 }); }
        const { x, z } = mine!, done = clamp(((gone ?? out ?? now) - since) / (lasts ?? PULL.takes)), heard = out ? 3 : gone ? mine!.heard : done > 0.7 ? 2 : now - since > GRABS ? 1 : 0, y = heightAt(x, z) + 0.06;
        if (!out && pulls.tall.has(thing)) mine!.grip = gripOf(pulls.tall.get(thing)!);
        if (heard > mine!.heard) { mine!.heard = heard; fight.note({ t: 'scene', sound: out ? 'out' : 'tug', by: who, x, z }); bits.throw('dust', out ? 16 : 4, x, z, 0, Math.PI, out ? 1.9 : 0.7, EARTH, y, 0.14); }
        if (!person || fight.busy(who, now)) continue;
        // Whoever walks off stands up on the way, and not within one picture.
        if (person.walking) mine!.left ??= now;
        const stays = mine!.left === undefined ? 1 : 1 - ease((now - mine!.left) / 160);
        if (stays <= 0) continue;
        const { shown } = person, way = Math.atan2(x - shown.x, z - shown.z), wrap = Math.atan2(Math.sin(way - shown.facing), Math.cos(way - shown.facing)), far = Math.hypot(x - shown.x, z - shown.z);
        const ends = gone ? 1 - ease((now - gone) / SINKS_MS) : out ? 1 - ease((now - out - 90) / (RISES_MS - 90)) : 1, takes = ease((now - since) / GRABS), down = takes * ends * stays, pull = heave(done), { grip } = mine!, high = clamp((grip - 0.12) / 0.4);
        // One step up to it, so that the hands really hold it.
        const step = Math.min(1.2, Math.max(-0.2, far - STANDS - 0.14 * high));
        // It gives way all at once, and they tumble back a little.
        const free = out ? Math.sin(clamp((now - out) / RISES_MS) * Math.PI) * stays : 0;
        const from = 0.66 - 0.5 * high, lean = (from + (BACK - 0.12 * high - from) * pull) * down - 0.16 * free, drop = (4.6 - 2.6 * high + 1.6 * pull) * down;
        // Where the hands are on the plant, ahead of the feet and above them, in the figure's own units. Once it is out, they come along with the body.
        const { up, long, lean: tips } = out ? OUT : pulls.stateOf(thing, now) ?? OUT, along = grip * (1 + long), hold = { z: (far - step - Math.sin(tips) * along) / SIZE, y: (RISES * up + Math.cos(tips) * along) / SIZE };
        const arm = reaching(hold, lean, drop), arms = { up: arm.up * down, out: arm.out * down };
        person.drawn = Math.min(person.drawn, 1 - down);
        person.pose = { ...person.pose, turn: shown.facing + wrap * down, step: step * down - 0.12 * free, hop: 1.6 * free, lean, drop, twist: 0, stride: 0.5 * down, arms: [arms, arms] };
      }
      for (const who of pulled.keys()) if (!pulls.by.has(who)) pulled.delete(who);
      bits.frame(Math.min(0.1, (now - before) / 1000)); before = now;
    },
  };
}

export const pulling = { live } satisfies FeatureView;
