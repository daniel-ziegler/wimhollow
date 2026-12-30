// One fight of the lab's allies (client/allies/) against any handful of enemies on open grass, for gains.ts. allies.ts has the same with more to say about each of them.
import { Party } from '../../src/client/allies/party';
import { FIRST_GROUP, placesFor, type Place, type Skill } from '../../src/client/allies/roles';
import { Adventure, NEW_ADVENTURE } from '../../src/rules/adventure';
import { STEP_MS } from '../../src/rules/config';
import { healthOf, impsIn, isDown, spawnFoe } from '../../src/rules/features/combat';
import { grudgesOf } from '../../src/rules/features/grudges';
import type { ImpKind } from '../../src/rules/features/kinds';
import { LANDS } from '../../src/rules/lands';
import type { ServerMessage } from '../../src/rules/protocol';
import { SPIRIT } from '../../src/rules/spirit';
import { World } from '../../src/rules/world';
import { mean, random } from './camp-fight';

const valley = LANDS['valley-1'](), OPEN = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [], empty: true };
const four = placesFor(FIRST_GROUP), tank = four.find(p => p.role === 'tank')!, healer = four.find(p => p.role === 'healer')!, archer = four.find(p => p.role === 'damage')!, sword = placesFor({ ...FIRST_GROUP, mine: 'tank', size: 3 }).find(p => p.role === 'damage')!;
/** Who goes. The first one leads the way. */
export const PARTIES: { readonly [name: string]: { places: readonly Place[]; skill: Skill } } = {
  good: { places: [sword, tank, healer, archer], skill: 'good' }, average: { places: [sword, tank, healer, archer], skill: 'average' },
  three: { places: [sword, tank, healer], skill: 'good' }, pair: { places: [sword, sword], skill: 'good' },
  nohealer: { places: [sword, tank, sword, archer], skill: 'good' }, notank: { places: [sword, sword, healer, archer], skill: 'good' },
};
/** done: they won, and never lay on the ground all at once. lacks: how much of their health each lacks at the end. falls: of all of them together. */
export function partyFight(foes: readonly { kind: ImpKind; rank: number; lasts: number }[], group: string, seed: number, most = 240): { done: boolean; seconds: number; lacks: number; falls: number } {
  SPIRIT.on = true;
  let now = 1e12, party: Party | null = null;
  const skip = () => {}, luck = random(seed * 7919 + 13), will = random(seed * 104729 + 7), world = new World(OPEN as never), { places, skill } = PARTIES[group]!, { spawn } = OPEN;
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: luck, cleared: skip, tell: (m: ServerMessage) => party?.hear(m), keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } } as never, true, true);
  const players = places.map((_, i) => { const p = world.join(`P${i}`, 0, { x: spawn.x + i * 1.3, z: spawn.z + 7, facing: Math.PI }); adventure.joined(p); return p; }), leader = players[0]!;
  party = new Party(world, adventure, leader, { mine: 'damage', size: 4, skill, gear: 'later' }, false, will);
  places.forEach((place, i) => party!.add(players[i]!, place));
  for (const kind of ['garden', 'bramble', 'cairns', 'chest', 'pickup'] as const) for (const thing of [...adventure.thingsOf(kind)]) adventure.remove(thing);
  for (let i = 0; i < 200; i++) { now += STEP_MS; world.step(STEP_MS); adventure.step(); }
  foes.forEach(({ kind, rank, lasts }, i) => { const foe = spawnFoe(adventure, kind, spawn.x + Math.sin(i * 2.4) * (i ? 2.4 : 0), spawn.z + Math.cos(i * 2.4) * (i ? 2.4 : 0), null, rank, lasts); if (foe) { foe.hitBy.add(adventure.key(leader)); grudgesOf(adventure).add(leader, foe.id, 1); } });
  const lead = party.allies[0]!, down = players.map(() => false), lacks = () => mean(players.map(p => { const h = healthOf(adventure, p); return 1 - h.health / h.most; }));
  let falls = 0;
  for (let t = 0; t < most * 1000; t += STEP_MS) {
    now += STEP_MS;
    const alive = [...impsIn(adventure).values()].filter(i => i.state !== 'dead'), gap = (f: { x: number; z: number }) => Math.hypot(f.x - leader.x, f.z - leader.z);
    if (!alive.length) return { done: true, seconds: t / 1000, lacks: lacks(), falls };
    // One that lost them went home, so whoever leads goes there.
    const foe = alive.reduce((a, b) => (gap(b) < gap(a) ? b : a));
    lead.leads = gap(foe) > 6 ? { x: foe.x, z: foe.z, near: 3 } : null;
    party.step(); world.step(STEP_MS); adventure.step();
    players.forEach((p, i) => { const is = isDown(adventure, p); if (is && !down[i]) falls++; down[i] = is; });
    if (down.every(Boolean)) return { done: false, seconds: t / 1000, lacks: 1, falls };
  }
  return { done: false, seconds: most, lacks: lacks(), falls };
}
