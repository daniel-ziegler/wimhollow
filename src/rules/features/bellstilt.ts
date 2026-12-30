// The Bellstilt's poison at work: its clouds, its petals, and people who are poisoned. How it walks and when it attacks is in
// kinds/bellstilt.ts.
import type { Adventure } from '../adventure';
import { STEP_MS } from '../config';
import type { Player } from '../world';
import { BELLSTILT, cloudsIn, hitsAt, inCloud, share, sharePetal, stopCloud, tell, type Cloud, type Petal } from './bellstilt-cloud';
import { canBeHurt, drainPlayer, hurtPlayer, impsIn, isDown } from './combat';
import { harmIn } from './difficulty';
import type { Feature } from './feature';
import type { Imp } from './imps';
import { GUARD, isRaised } from './shield';
import { pulses } from './healer';
import { mend, showMended, SUPPORTERS, TEND } from './tending';
import { round } from '../numbers';

const { cloud: CLOUD, petal: PETAL, poison: POISON } = BELLSTILT;
/** A petal is moved in pieces this long, so that it can't jump over a wall or a person. */
const PIECE = 0.075;

function poison(adventure: Adventure, player: Player, damage: number) {
  const { sick } = cloudsIn(adventure);
  sick.set(player, { damage, parts: POISON.times, at: sick.get(player)?.at ?? adventure.now + POISON.every });
  tell(adventure, { t: 'sick', who: player.id, left: leftOf(adventure, player) });
}
const leftOf = (adventure: Adventure, player: Player) => { const s = cloudsIn(adventure).sick.get(player); return s ? s.at - adventure.now + (s.parts - 1) * POISON.every : 0; };

/** A strong one strikes too, and the poison is only for whoever has no shield up in front of it. */
function strike(adventure: Adventure, player: Player, { by, dir, damage, strong }: Petal) {
  if (strong) {
    const off = player.facing - dir - Math.PI, held = isRaised(adventure, player) && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) <= GUARD.arc;
    hurtPlayer(adventure, player, strong.blow, dir, 0.3, by);
    if (held) return;
  }
  poison(adventure, player, damage);
}
function fly(adventure: Adventure) {
  const here = cloudsIn(adventure);
  here.petals = here.petals.filter(p => {
    const goes = (p.strong?.speed ?? PETAL.speed) * STEP_MS / 1000, parts = Math.ceil(goes / PIECE), far = goes / parts, hits = hitsAt(p);
    for (let i = 0; i < parts; i++) {
      p.x += Math.sin(p.dir) * far; p.z += Math.cos(p.dir) * far; p.left -= far;
      const hit = [...adventure.players.values()].find(o => Math.hypot(o.x - p.x, o.z - p.z) < hits && canBeHurt(adventure, o));
      if (hit) strike(adventure, hit, p);
      if (!hit && p.left > 0 && !adventure.land.stopsShot(p.x, p.z, 0.05)) continue;
      tell(adventure, { t: 'gone', id: p.id, x: round(p.x), z: round(p.z), hit: !!hit });
      return false;
    }
    return true;
  });
}

/** Whoever fights beside the one that cast it gets health back in there. Two clouds mend no more than one. Neither it, another Bellstilt nor anybody else who helps the others is mended, or they would keep each other up. */
function mendIn(adventure: Adventure, clouds: readonly Cloud[]) {
  if (!clouds.length) return;
  const mended: Imp[] = [], much: [number, number][] = [];
  for (const imp of impsIn(adventure).values()) {
    if (imp.kind === 'bellstilt' || SUPPORTERS.has(imp.kind) || imp.state === 'dead' || imp.state === 'sprout' || imp.target === null) continue;
    const best = clouds.filter(c => inCloud(adventure.land, c, imp, adventure.now - c.opens)).sort((a, b) => b.mends!.part - a.mends!.part)[0]?.mends;
    const given = best ? mend(adventure, imp, best.part * TEND.beat / 1000, best.most) : 0;
    if (given) { mended.push(imp); much.push([imp.id, given]); }
  }
  showMended(adventure, mended);
  // The green number and the rings that rise around each, as from a Healer imp, so that people see whom to pull out of there.
  if (much.length) pulses(adventure, clouds[0]!.by ?? mended[0]!, 0, much);
}

export const bellstilt: Feature = {
  joined(adventure, player) {
    const here = cloudsIn(adventure);
    for (const cloud of here.all) share(adventure, cloud, player);
    for (const p of here.petals) sharePetal(adventure, p, player);
    for (const who of here.sick.keys()) tell(adventure, { t: 'sick', who: who.id, left: leftOf(adventure, who) }, player);
  },
  left(adventure, player) { cloudsIn(adventure).sick.delete(player); },
  step(adventure) {
    const here = cloudsIn(adventure), { now } = adventure;
    if (here.petals.length) fly(adventure);
    for (const [player, s] of here.sick) {
      if (!isDown(adventure, player) && now >= s.at) { drainPlayer(adventure, player, harmIn(adventure, s.damage / POISON.times)); s.parts--; s.at += POISON.every; }
      if (s.parts > 0 && !isDown(adventure, player)) continue;
      here.sick.delete(player); tell(adventure, { t: 'sick', who: player.id, left: 0 });
    }
    if (!here.all.length) return;
    here.all = here.all.filter(c => c.ends > now);
    // A hit during the warning stops it.
    for (const cloud of here.all) if (cloud.by && cloud.by.state !== 'wind' && cloud.opens > now) { stopCloud(adventure, cloud); cloud.by.memory.next = now + BELLSTILT.retry; }
    const open = here.all.filter(c => c.opens <= now);
    if (now % TEND.beat < STEP_MS) mendIn(adventure, open.filter(c => c.mends));
    for (const player of open.length ? adventure.players.values() : []) {
      if (now < (here.again.get(player) ?? 0) || isDown(adventure, player)) continue;
      const damage = Math.max(0, ...open.filter(c => inCloud(adventure.land, c, player, now - c.opens)).map(c => c.damage));
      if (!damage) continue;
      // Someone who was hurt a moment ago is safe, so the poison gets them on the next step.
      if (hurtPlayer(adventure, player, damage, player.facing, 0)) here.again.set(player, now + CLOUD.every);
    }
  },
};
