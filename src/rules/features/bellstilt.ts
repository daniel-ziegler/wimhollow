// The Bellstilt's poison at work: its clouds, its petals, and people who are poisoned. How it walks and when it attacks is in
// kinds/bellstilt.ts.
import type { Adventure } from '../adventure';
import { STEP_MS } from '../config';
import type { Player } from '../world';
import { BELLSTILT, cloudsIn, inCloud, share, stopCloud, tell } from './bellstilt-cloud';
import { canBeHurt, drainPlayer, hurtPlayer, isDown } from './combat';
import type { Feature } from './feature';
import { IMP_KINDS, strengthOf } from './kinds';

const { cloud: CLOUD, petal: PETAL, poison: POISON } = BELLSTILT, tidy = (n: number) => Math.round(n * 100) / 100;
/** A petal is moved in pieces this long, so that it can't jump over a wall or a person. */
const PIECE = 0.075;

function poison(adventure: Adventure, player: Player) {
  const { sick } = cloudsIn(adventure);
  sick.set(player, { parts: POISON.times, at: sick.get(player)?.at ?? adventure.now + POISON.every });
  tell(adventure, { t: 'sick', who: player.id, left: leftOf(adventure, player) });
}
const mightOf = (adventure: Adventure) => strengthOf(IMP_KINDS.bellstilt, adventure.gear).damage;
const leftOf = (adventure: Adventure, player: Player) => { const s = cloudsIn(adventure).sick.get(player); return s ? s.at - adventure.now + (s.parts - 1) * POISON.every : 0; };

function fly(adventure: Adventure) {
  const here = cloudsIn(adventure), parts = Math.ceil((PETAL.speed * STEP_MS) / 1000 / PIECE), far = (PETAL.speed * STEP_MS) / 1000 / parts;
  here.petals = here.petals.filter(p => {
    for (let i = 0; i < parts; i++) {
      p.x += Math.sin(p.dir) * far; p.z += Math.cos(p.dir) * far; p.left -= far;
      const hit = [...adventure.players.values()].find(o => Math.hypot(o.x - p.x, o.z - p.z) < PETAL.hits && canBeHurt(adventure, o));
      if (hit) poison(adventure, hit);
      if (!hit && p.left > 0 && !adventure.land.stopsShot(p.x, p.z, 0.05)) continue;
      tell(adventure, { t: 'gone', id: p.id, x: tidy(p.x), z: tidy(p.z), hit: !!hit });
      return false;
    }
    return true;
  });
}

export const bellstilt: Feature = {
  joined(adventure, player) {
    const here = cloudsIn(adventure);
    for (const cloud of here.all) share(adventure, cloud, player);
    for (const p of here.petals) tell(adventure, { t: 'petal', id: p.id, by: p.by, x: tidy(p.x), z: tidy(p.z), dir: p.dir }, player);
    for (const who of here.sick.keys()) tell(adventure, { t: 'sick', who: who.id, left: leftOf(adventure, who) }, player);
  },
  left(adventure, player) { cloudsIn(adventure).sick.delete(player); },
  step(adventure) {
    const here = cloudsIn(adventure), { now } = adventure;
    if (here.petals.length) fly(adventure);
    for (const [player, s] of here.sick) {
      if (!isDown(adventure, player) && now >= s.at) { drainPlayer(adventure, player, POISON.damage / POISON.times * mightOf(adventure)); s.parts--; s.at += POISON.every; }
      if (s.parts > 0 && !isDown(adventure, player)) continue;
      here.sick.delete(player); tell(adventure, { t: 'sick', who: player.id, left: 0 });
    }
    if (!here.all.length) return;
    here.all = here.all.filter(c => c.ends > now);
    // A hit during the warning stops it.
    for (const cloud of here.all) if (cloud.by && cloud.by.state !== 'wind' && cloud.opens > now) { stopCloud(adventure, cloud); cloud.by.memory.next = now + BELLSTILT.retry; }
    const open = here.all.filter(c => c.opens <= now);
    for (const player of open.length ? adventure.players.values() : []) {
      if (now < (here.again.get(player) ?? 0) || isDown(adventure, player) || !open.some(c => inCloud(adventure.land, c, player, now - c.opens))) continue;
      // Someone who was hurt a moment ago is safe, so the poison gets them on the next step.
      if (hurtPlayer(adventure, player, CLOUD.damage * mightOf(adventure), player.facing, 0)) here.again.set(player, now + CLOUD.every);
    }
  },
};
