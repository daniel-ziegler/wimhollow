// Whoever pulls a plant out of the ground: they bend down to it, tug at it four times and straighten up with it, while the earth around it crumbles. The plants themselves are drawn by gathering.ts and farming.ts, which ask client/pulls.ts how far out they are.
import * as THREE from 'three';
import { clamp } from '../../../rules/numbers';
import { PULL } from '../../../rules/pulling';
import type { Game } from '../../game';
import { pullsOf, RISES_MS, SINKS_MS, tugAt, TUGS } from '../../pulls';
import { fightOf } from '../../fight';
import { heightAt } from '../mountain/ground';
import { Bits } from './bits';
import type { FeatureView, Scene } from './scene';

const EARTH = [0x5a3a3c, 0x94684e, 0xb98a63] as const;
const ease = (t: number) => { const k = clamp(t); return k * k * (3 - 2 * k); };

function live(game: Game): Scene {
  const group = new THREE.Group(), pulls = pullsOf(game), fight = fightOf(game), bits = new Bits();
  /** How many tugs of each pull have thrown earth, and where the plant stood. */
  const thrown = new Map<number, { since: number; tugs: number; x: number; z: number }>();
  let before = 0;
  group.add(bits.mesh);
  return {
    group, grounded: true,
    welcome() { thrown.clear(); },
    frame(now) {
      for (const [who, { thing, since, let: gone, out }] of pulls.by) {
        const person = game.people.get(who), plant = game.land.things.get(thing);
        let mine = thrown.get(who);
        if (mine?.since !== since) { if (!plant) continue; thrown.set(who, mine = { since, tugs: 0, x: plant.x, z: plant.z }); }
        const { x, z } = mine!, done = clamp(((gone ?? out ?? now) - since) / PULL.takes), tugs = out ? TUGS + 1 : gone ? mine!.tugs : Math.floor(done * TUGS + 0.4), y = heightAt(x, z) + 0.06;
        if (tugs > mine!.tugs) { mine!.tugs = tugs; fight.note({ t: 'scene', sound: out ? 'out' : 'tug', by: who, x, z }); bits.throw('dust', out ? 16 : 3 + tugs, x, z, 0, Math.PI, out ? 1.7 : 0.8, EARTH, y, 0.16); }
        if (!person || person.walking || fight.busy(who, now)) continue;
        const { facing } = person.shown, wrap = Math.atan2(Math.sin(Math.atan2(x - person.shown.x, z - person.shown.z) - facing), Math.cos(Math.atan2(x - person.shown.x, z - person.shown.z) - facing));
        const ends = gone ? 1 - ease((now - gone) / SINKS_MS) : out ? 1 - ease((now - out) / RISES_MS) : 1, down = ease((now - since) / 220) * ends, tug = tugAt(done) * (0.45 + 0.55 * done) * ends;
        // Both hands at the foot of the plant. With each tug the body goes back and up, and the arms stay with it.
        person.drawn = Math.min(person.drawn, 1 - down);
        person.pose = { ...person.pose, turn: facing + wrap * down, lean: (0.62 - 0.4 * tug) * down, drop: (3.4 - 1.1 * tug) * down, twist: 0.06 * Math.sin(done * 9) * down, stride: 0, arms: [{ up: (0.5 + 0.16 * tug) * down, out: 0.25 * down }, { up: (0.5 + 0.16 * tug) * down, out: 0.25 * down }] };
      }
      for (const who of thrown.keys()) if (!pulls.by.has(who)) thrown.delete(who);
      bits.frame(Math.min(0.1, (now - before) / 1000)); before = now;
    },
  };
}

export const pulling = { live } satisfies FeatureView;
