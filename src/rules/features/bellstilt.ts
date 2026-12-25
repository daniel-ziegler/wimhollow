// The Bellstilt's poison cloud at work. How it walks and when it drops one is in kinds/bellstilt.ts.
import { BELLSTILT, cloudsIn, inCloud, share, stopCloud } from './bellstilt-cloud';
import { hurtPlayer, isDown } from './combat';
import type { Feature } from './feature';

export const bellstilt: Feature = {
  joined(adventure, player) { for (const cloud of cloudsIn(adventure).all) share(adventure, cloud, player); },
  step(adventure) {
    const here = cloudsIn(adventure), { now } = adventure;
    if (!here.all.length) return;
    here.all = here.all.filter(c => c.ends > now);
    // A hit during the warning stops it.
    for (const cloud of here.all) if (cloud.by && cloud.by.state !== 'wind' && cloud.opens > now) { stopCloud(adventure, cloud); cloud.by.memory.next = now + BELLSTILT.retry; }
    const open = here.all.filter(c => c.opens <= now);
    for (const player of open.length ? adventure.players.values() : []) {
      if (now < (here.again.get(player) ?? 0) || isDown(adventure, player) || !open.some(c => inCloud(adventure.land, c, player))) continue;
      // Someone who was hurt a moment ago is safe, so the poison gets them on the next step.
      if (hurtPlayer(adventure, player, BELLSTILT.cloud.damage, player.facing, 0)) here.again.set(player, now + BELLSTILT.cloud.every);
    }
  },
};
