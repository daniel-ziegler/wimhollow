// The small, quick hits of strong enemies between their big attacks. Nobody can walk out of the way of one, so a group needs somebody who heals and somebody who stands in front. The numbers are in kinds/dread.ts (NICKS), and in the game only the Bellstilt has them, from the Elite on.
import { STEP_MS } from '../config';
import type { Adventure } from '../adventure';
import { far } from '../numbers';
import type { Player } from '../world';
import { canBeHurt, foughtAt, impsIn, nickPlayer } from './combat';
import type { Feature } from './feature';
import type { Imp, ImpState } from './imps';
import { kindOf } from './kinds';
import { breathes, isFinal, isLower, NICKS, nickOf } from './kinds/dread';
import { harderBy } from './kinds/harder';
import { isFrom } from './kinds/ranks';
import { tempoOf } from './kinds/tells';

/** in: it reaches them after so many milliseconds. shot: it flies there, after `draws`. */
export type NickNews = { t: 'nick'; by: number; who: number; in: number; shot?: true } | { t: 'hit'; by: number; who: number };
/** Not while it shows a big attack or is in one, so that people can still read those. */
const FREE: ReadonlySet<ImpState> = new Set(['chase', 'tired', 'lurk', 'gather']);
/** Whoever shoots goes for everyone who fights, and that is whoever swung at something this lately. */
const FIGHTS = 6000;
interface Mind { next: number; lands: number; who: number; shot: boolean; last: number }
const minds = new WeakMap<Imp, Mind>();

function pick(adventure: Adventure, imp: Imp, shoots: boolean, last: number): Player | null {
  const { players, land, now } = adventure, edge = kindOf(imp).radius, reach = shoots ? NICKS.far : edge + NICKS.near;
  const all = [...players.values()].filter(p => far(p, imp) < reach && (p.id === imp.target || now - foughtAt(adventure, p) < FIGHTS) && canBeHurt(adventure, p) && land.canShoot(imp, p, 0.05));
  if (!all.length) return null;
  if (!shoots) return all.find(p => p.id === imp.target) ?? all.sort((a, b) => far(a, imp) - far(b, imp))[0]!;
  // One after the other, so that it isn't only the shield's.
  const others = all.filter(p => p.id !== last), from = others.length ? others : all;
  return from[Math.floor(adventure.random() * from.length)]!;
}

export const nicks: Feature = {
  step(adventure) {
    const { now, players, land } = adventure, tell = (news: NickNews) => adventure.news('nicks', news);
    for (const imp of impsIn(adventure).values()) {
      const nick = nickOf(imp.kind, imp.rank);
      if (!nick || imp.mild || imp.fit?.most === 1 || imp.target === null || imp.state === 'dead' || imp.rests || (!isFrom('elite', imp.rank) && !isLower(land.map, imp))) continue;
      let mind = minds.get(imp);
      if (!mind) minds.set(imp, mind = { next: now + nick.every * (0.5 + adventure.random()), lands: 0, who: 0, shot: false, last: 0 });
      if (mind.lands) {
        // A stun stops it. What flies already comes anyway.
        if (imp.state === 'stunned' && !mind.shot) { mind.lands = 0; continue; }
        if (now < mind.lands) continue;
        const who = players.get(mind.who); mind.lands = 0;
        if (who && (mind.shot || far(who, imp) < kindOf(imp).radius + NICKS.near + NICKS.slack) && land.canShoot(imp, who, 0.05) && nickPlayer(adventure, who, nick.harm * (imp.fit?.harm ?? 1) * tempoOf(imp.kind).rests * (NICKS.less[imp.kind] ?? 1) * NICKS.much * (isFinal(imp.kind, imp.rank) ? 1 : harderBy('damage', Math.min(5, imp.rank))), imp.id)) tell({ t: 'hit', by: imp.id, who: who.id });
        continue;
      }
      if (now < mind.next || !FREE.has(imp.state) || imp.returning) continue;
      const shot = NICKS.shoots.has(imp.kind), who = breathes(imp, now) ? null : pick(adventure, imp, shot, mind.last);
      // Soon again, once somebody is close.
      if (!who) { mind.next = now + 150; continue; }
      const lasts = Math.ceil((NICKS.draws + (shot ? far(who, imp) / NICKS.speed * 1000 : 0)) / STEP_MS) * STEP_MS;
      Object.assign(mind, { lands: now + lasts, who: who.id, last: who.id, shot, next: now + nick.every * tempoOf(imp.kind).rests * (0.85 + adventure.random() * 0.3) });
      tell({ t: 'nick', by: imp.id, who: who.id, in: lasts, ...(shot && { shot }) });
    }
  },
};
