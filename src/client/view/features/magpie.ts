// The magpie that comes along with whoever ate a Magpie Pie. It flies over their shoulder, sits down beside them when they rest, and swoops down to drop what it found. See rules/features/magpie.ts.
import * as THREE from 'three';
import { MAGPIE, type MagpieNews } from '../../../rules/features/magpie';
import { clamp } from '../../../rules/numbers';
import { buffsOf } from '../../fed';
import type { Game } from '../../game';
import { Batch } from '../ink';
import { shapeOfItem } from '../items';
import { heightAt } from '../mountain/ground';
import { Bits } from './bits';
import { Crow } from './crow-figure';
import type { FeatureView, Scene } from './scene';

/** Where it flies beside someone, in tiles, to the upper right of the picture, so that it hides nothing in front of them. It sits at the first of its places where nothing stands, and flies on if there is none. */
const FLIES = { x: 0.85, y: 1.35, z: -0.1 }, SITS = [{ x: 0.95, z: -0.15 }, { x: 0.55, z: -0.85 }, { x: 0.35, z: 0.95 }, { x: -0.85, z: 0.5 }];
/** From where it comes and where it goes in the end. */
const AWAY = new THREE.Vector3(5, 6.5, -4.5), LEAVES = 1600;
/** How long someone stands still until it sits down, and how long it is proud of a find. In milliseconds. */
const RESTS = 1300, PROUD = 900, FACING_YOU = 0.733, SIZE = 0.95;
const GLITTER = [0xffe27a, 0xfff6cf, 0xa8f0e6];

interface Bird { crow: Crow; at: THREE.Vector3; turn: number; fly: number; stood: { x: number; z: number; since: number }; swoop: { from: THREE.Vector3; to: THREE.Vector3; at: number; carries: Batch[] } | null; gone: number | null }
function live(game: Game): Scene {
  const group = new THREE.Group(), bits = new Bits(), birds = new Map<number, Bird>(), spare: Crow[] = [];
  group.add(bits.mesh);
  let before = 0;
  const drop = ({ swoop }: Bird) => { for (const b of swoop?.carries ?? []) { group.remove(b.group); b.place([]); } };
  const forget = (id: number, bird: Bird) => { drop(bird); bird.crow.group.visible = false; spare.push(bird.crow); birds.delete(id); };
  function hatch(id: number, { x, z }: { x: number; z: number }, now: number): Bird {
    const crow = spare.pop() ?? new Crow('magpie'), bird: Bird = { crow, at: new THREE.Vector3(x, heightAt(x, z), z).add(AWAY), turn: 0, fly: 1, stood: { x, z, since: now }, swoop: null, gone: null };
    crow.group.visible = true; crow.stump.visible = false; group.add(crow.group);
    birds.set(id, bird);
    return bird;
  }
  return {
    group, grounded: true,
    welcome() { for (const [id, bird] of birds) forget(id, bird); },
    news(news) {
      const { by, x, z, item } = news as unknown as MagpieNews, bird = birds.get(by);
      if (!bird) return;
      drop(bird);
      const { solid, glow } = shapeOfItem(item), carries = [...(solid ? [new Batch(solid)] : []), ...(glow ? [new Batch(glow, true)] : [])];
      for (const b of carries) group.add(b.group);
      bird.swoop = { from: bird.at.clone(), to: new THREE.Vector3(x, heightAt(x, z), z), at: performance.now(), carries };
    },
    frame(now) {
      const passed = Math.min(100, now - before) / 1000;
      before = now;
      for (const person of game.people.values()) if (buffsOf(game, person.id).magpie && !birds.has(person.id)) hatch(person.id, person.shown, now);
      for (const [id, bird] of birds) {
        const who = game.people.get(id)?.shown, stays = who && buffsOf(game, id).magpie, { at, stood, swoop } = bird;
        if (stays) bird.gone = null; else bird.gone ??= now;
        if (!who || (bird.gone !== null && now - bird.gone > LEAVES)) { forget(id, bird); continue; }
        if (Math.hypot(who.x - stood.x, who.z - stood.z) > 0.06) bird.stood = { x: who.x, z: who.z, since: now };
        const ground = heightAt(at.x, at.z), was = at.clone();
        let hop = 0;
        const t = swoop ? (now - swoop.at) / MAGPIE.swoops : 0;
        if (swoop && t < 1) {
          at.lerpVectors(swoop.from, swoop.to, t * t * (3 - 2 * t)); at.y += Math.sin(t * Math.PI) * 0.35;
          const lies = [new THREE.Matrix4().compose(at.clone().add(new THREE.Vector3(0, -0.04, 0)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, t * 4, 0)), new THREE.Vector3(0.62, 0.62, 0.62))];
          for (const b of swoop.carries) b.place(lies);
        } else if (swoop && now - swoop.at < MAGPIE.swoops + PROUD) {
          if (swoop.carries.length) { drop(bird); swoop.carries = []; bits.throw('spore', 12, swoop.to.x, swoop.to.z, 0, Math.PI, 1.6, GLITTER, swoop.to.y + 0.25, 0.15); }
          at.lerp(new THREE.Vector3(swoop.to.x + 0.42, heightAt(swoop.to.x + 0.42, swoop.to.z - 0.3), swoop.to.z - 0.3), 1 - Math.exp(-passed * 9));
          hop = clamp((now - swoop.at - MAGPIE.swoops) / PROUD);
        } else {
          bird.swoop = null;
          const sits = stays && now - bird.stood.since > RESTS ? SITS.find(s => game.land.isFree(who.x + s.x, who.z + s.z, 0.2)) : undefined, to = !stays ? new THREE.Vector3(who.x, heightAt(who.x, who.z), who.z).add(AWAY)
            : sits ? new THREE.Vector3(who.x + sits.x, heightAt(who.x + sits.x, who.z + sits.z), who.z + sits.z)
            : new THREE.Vector3(who.x + FLIES.x + 0.18 * Math.sin(now / 900), heightAt(who.x, who.z) + FLIES.y + 0.09 * Math.sin(now / 520), who.z + FLIES.z + 0.18 * Math.cos(now / 900));
          at.lerp(to, 1 - Math.exp(-passed * (stays ? 3.2 : 1.6)));
        }
        const high = at.y - ground, dx = at.x - was.x, dz = at.z - was.z, fast = Math.hypot(dx, dz) / Math.max(0.001, passed);
        bird.fly += (clamp(high / 0.22) - bird.fly) * (1 - Math.exp(-passed * 12));
        const goal = fast > 0.7 ? Math.atan2(dx, dz) : FACING_YOU, off = Math.atan2(Math.sin(goal - bird.turn), Math.cos(goal - bird.turn));
        bird.turn += off * (1 - Math.exp(-passed * 7));
        bird.crow.frame(now, at, bird.turn, SIZE, { fly: bird.fly, peck: 0, no: 0, hop });
      }
      bits.frame(passed);
    },
  };
}
export const magpie = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
