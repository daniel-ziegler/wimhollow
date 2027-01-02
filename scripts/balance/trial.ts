// One group of four that the computer plays (client/allies/), each with a Patchwork of their own, against one camp of /?test=camps or one stronghold (rules/features/hunts.ts). For the league (league.ts) and for finding its builds (roster-make.ts).
import { Party } from '../../src/client/allies/party';
import type { Place, Role, Skill } from '../../src/client/allies/roles';
import { Adventure, NEW_ADVENTURE } from '../../src/rules/adventure';
import { STEP_MS } from '../../src/rules/config';
import { FEATURES } from '../../src/rules/features';
import type { Feature } from '../../src/rules/features/feature';
import { boardWith, type Row } from '../../src/rules/features/build';
import { calmDown } from '../../src/rules/features/between';
import { healthOf, HURT, impsIn, isDown, spawnFoe, standUp } from '../../src/rules/features/combat';
import { grudgesOf } from '../../src/rules/features/grudges';
import { HUNTS, PEAKS, strongholdAt } from '../../src/rules/features/hunts';
import { enter, stageOf } from '../../src/rules/features/isles';
import type { ImpKind } from '../../src/rules/features/kinds';
import { DREAD, dreadAnew, isWildMild, mildOf, useDread } from '../../src/rules/features/kinds/dread';
import { fitTo, MOST_FOR, type Place as Made } from '../../src/rules/features/kinds/for-few';
import { lastsAt } from '../../src/rules/features/kinds/lasting';
import { rankOf } from '../../src/rules/features/kinds/ranks';
import { lay, liftPockets } from '../../src/rules/features/patchwork';
import { refill } from '../../src/rules/features/spirit';
import { stagesOf } from '../../src/rules/features/camp-grounds';
import { lift } from '../../src/rules/features/levels';
import { CAMP_SITES, localTo, onSite } from '../../src/rules/camps-land';
import { GROUNDS, islesLand, ISLE_IDS, onIsle as onLab, sideOf as sideLab, upOf as upLab, type At, type IsleId } from '../../src/rules/isles-land';
import { LANDS, WORLDS } from '../../src/rules/lands';
import type { ServerMessage } from '../../src/rules/protocol';
import { SPIRIT } from '../../src/rules/spirit';
import { World, type Player } from '../../src/rules/world';
import { random } from './camp-fight';
import { PLANS, WORLD_PLANS, type Goal } from './isle-plans';
import { berriesFor, rested, restAsLater, WAIT, WAY } from './resting';

restAsLater();

SPIRIT.on = true;
const valley = LANDS['valley-1'](), OPEN = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [], empty: true }, ISLES = { ...islesLand(), empty: true };
/** PLACE=world: the camps where they stand in the game, with its own rules (features/camp-grounds/), and not the lab's. DREAD=0 plays them without the scarier Elites of kinds/dread.ts. */
const IN_WORLD = process.env.PLACE === 'world', PLACES = IN_WORLD ? LANDS[WORLDS.divided]() : ISLES, siteOf = (id: IsleId) => CAMP_SITES.find(s => s.id === id)!;
const onIsle = (id: IsleId, at: At) => (IN_WORLD ? onSite(siteOf(id), at) : onLab(id, at)), sideOf = (id: IsleId, p: { x: number; z: number }) => (IN_WORLD ? localTo(siteOf(id), p.x, p.z)[0] : sideLab(id, p)), upOf = (id: IsleId, p: { x: number; z: number }) => (IN_WORLD ? localTo(siteOf(id), p.x, p.z)[1] : upLab(id, p));
// What grows and lies about takes more than a second to lay out in each new world, and nobody here picks anything up.
for (const id of ['gathering', 'wildCrops', 'mining'] as const) { const feature = FEATURES[id] as Feature; delete feature.open; delete feature.step; }
export const BIGS = Object.fromEntries([...Object.entries(HUNTS).map(([id, h]) => [id, h.big] as const), ...PEAKS.map(p => [p.area as string, p.big] as const)].flatMap(([id, big]) => (big ? [[`strong-${id}`, big] as const] : [])));
export const CAMP_IDS: readonly string[] = IN_WORLD ? CAMP_SITES.map(s => s.id) : ISLE_IDS;
export interface Member { role: Role; rows: readonly Row[]; /** Who they are among the computer's allies. With `best` they keep that one's best gear, and only the first of their rows counts, to see who leads. */ place?: Place }
export interface Foe { kind: ImpKind; rank: number; lasts: number }
/** strength: how much more health everyone in the camp has than the game gives them. Their blows grow by its square root. 1 is the game. */
export interface Setup { /** Everyone at level 10 in the best gear there is, for the late camps. */ best?: boolean; camp: string; members: readonly Member[]; skill: Skill; seed: number; strength?: number; /** For strongholds, see tier-spread.ts. */ danger?: number; /** These in place of a camp or stronghold, on open grass, such as everyone who lives in a home. */ foes?: readonly Foe[]; /** What they are made easier as for one or two people (kinds/for-few.ts). A stronghold is `strong`. */ made?: Made; /** So many ranks higher everyone in a camp is than the game has them (HIGHER in isles/stage.ts). */ ranks?: number; say?: boolean }
/** won: the camp is beaten. wiped: all lay on the ground at once. worn: they fell so often that people would have given up. late: the time ran out while they fought. stuck: they found no way, which says nothing about the camp. */
export type End = 'won' | 'wiped' | 'worn' | 'late' | 'stuck';
export interface Told { end: End; seconds: number; /** So many of those seconds they waited to get well, see PAUSE. */ paused: number; /** Star berries each of them ate meanwhile, with REST=berries. */ berries: number; /** Of each member: how often they fell, what they lost and what they lost for each second that they stood, as parts of all their health. */ falls: number[]; lost: number[]; /** What they gave others and themselves back. */ healed: number[]; /** The part of all enemies' health that was left. */ left: number; /** Who hurt them how much, by kind and rank, as parts of one person's health. What no single one did, such as a cloud, is "other". */ by: Record<string, number> }
/** Whoever falls wakes at the camp's way in, as in the lab, and is away for as long as they walk back to their friends. Once all are down or away, the camp is lost. WALK=stone has them wake at the waystone of that area, as in the game: these are the tiles from there to each camp's way in, and USUAL is for camps without a place in the world, as far as about half of all homes are. WALK=0 puts them beside their friends at once, as the league did at first, which makes everything look too easy. */
export const WALKS: { readonly [camp: string]: number } = { quiet: 32, court: 98, harbour: 207, terraces: 250 };
const WALK = process.env.WALK ?? 'way', USUAL = 100, /** Tiles a second, and how much longer a way is than a straight line. */ PACE = 4.4, BENDS = 1.2;
/** So many falls of all together within WITHIN seconds are too many for four, two for each. Twice as many in all are too. */
export const WORN = 8;
const WITHIN = 90;
/** PAUSE=0.9: once nobody fights them, they wait until each has this part of their health again, resting or eating berries as REST says. Without it they go straight on to the next enemies, and how fast resting heals changes nothing. */
const PAUSE = Number(process.env.PAUSE ?? 0);
const MOST = Number(process.env.MOST ?? 480), LOST_FOR = 60_000;
let heard: (adventure: Adventure, player: Player, foe?: number) => void = () => {};
HURT.push((adventure, player, foe) => heard(adventure, player, foe));

export function trial({ camp, members, skill, seed, strength = 1, danger = 0.35, ranks = 0, foes: given, made = given ? undefined : 'strong', best, say }: Setup): Told {
  const worn = members.length * WORN / 4, by: Record<string, number> = {};
  let blow = 0;
  let now = 1e12, party: Party | null = null;
  const isle = CAMP_IDS.includes(camp) ? camp as IsleId : null, land = isle ? PLACES : OPEN, luck = random(seed * 7919 + 13), will = random(seed * 104729 + 7), skip = () => {}, world = new World(land as never), { spawn } = OPEN, ids: number[] = [], healed = members.map(() => 0);
  if (IN_WORLD || !isle) { DREAD.on = process.env.DREAD !== '0'; DREAD.below = !!process.env.SCARY || (!isle && !given); } else useDread(true);
  dreadAnew();
  const tell = (m: ServerMessage) => {
    party?.hear(m);
    if (m.t === 'news' && m.feature === 'combat' && 'bit' in (m.news as object)) blow = (m.news as { did: number }).did;
    if (m.t === 'news' && m.feature === 'healing') { const n = m.news as Record<string, number>, who = 'heal' in n ? ids.indexOf(n.heal!) : -1; if (who >= 0) healed[who]! += n.much!; }
  };
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: luck, cleared: skip, tell, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip }, failed: (what: string, e: unknown) => { throw new Error(`${what}: ${(e as Error).stack}`); } } as never, true, true);
  const players = members.map((_, i) => { const p = world.join(`P${i}`, 0, isle ? undefined : { x: spawn.x + i * 1.3, z: spawn.z + 7, facing: Math.PI }); adventure.joined(p); ids.push(p.id); return p; });
  // Somebody with a blade leads the way, or else whoever deals damage, as in allies.ts.
  const near = (m: Member) => !/staff|bow/.test(String(m.rows[0]![0])), first = members.findIndex(m => m.role === 'damage' && near(m)), lead = first >= 0 ? first : Math.max(0, members.findIndex(m => m.role === 'damage')), leader = players[lead]!;
  party = new Party(world, adventure, leader, { mine: members[lead]!.role, size: 4, skill, gear: best ? 'best' : 'first' }, !!isle, will);
  const place = (role: Role): Place => ({ role, name: role, first: 'thorn_sword', later: 'keen' });
  members.forEach(({ role, rows, place: own }, i) => {
    const p = players[i]!; if (best) lift(adventure, p, 10); party!.add(p, own ?? place(role)); if (best) return;
    liftPockets(adventure, p, 40); lay(adventure, p, boardWith(rows)); calmDown(p);
  });
  for (const kind of ['garden', 'bramble', 'cairns', 'chest', 'pickup'] as const) for (const thing of [...adventure.thingsOf(kind)]) adventure.remove(thing);
  if (isle && IN_WORLD) { adventure.remember('late:open', true); const to = onIsle(isle, GROUNDS[isle].begins); players.forEach((p, i) => adventure.moveTo(p, to.x + (i % 2), to.z)); adventure.step(); }
  else if (isle) enter(adventure, isle, ranks, true);
  else {
    const who: readonly Foe[] = given ?? strongholdAt(BIGS[camp]!, danger)!.map(([kind, tier]) => ({ kind, rank: rankOf(tier), lasts: lastsAt(kind, danger, rankOf(tier), true) }));
    for (let i = 0; i < 60; i++) { now += STEP_MS; world.step(STEP_MS); adventure.step(); }
    who.slice(0, made === 'strong' ? MOST_FOR.strong[members.length] : undefined).forEach(({ kind, rank, lasts }, i) => { const foe = spawnFoe(adventure, kind, spawn.x + Math.sin(i * 2.4) * (i ? 2.4 : 0), spawn.z + Math.cos(i * 2.4) * (i ? 2.4 : 0), null, rank, lasts); if (foe) { if (given) { if (isWildMild(kind, rank) && !process.env.SCARY) foe.mild = mildOf(kind, rank).harm; } if (made) fitTo(foe, made, Math.min(3, members.length)); foe.hitBy.add(adventure.key(leader)); grudgesOf(adventure).add(leader, foe.id, 1); } });
  }
  for (const p of players) { standUp(adventure, p); refill(adventure, p, 1000); }
  const seen = new Set<number>(), stronger = () => { if (strength !== 1) for (const imp of impsIn(adventure).values()) if (!seen.has(imp.id)) { seen.add(imp.id); imp.lasts = (imp.lasts ?? 1) * strength; imp.hp *= strength; } };
  const stage = isle && (IN_WORLD ? stagesOf(adventure).get(isle)! : stageOf(adventure)), plan = isle ? PLANS[isle] ?? WORLD_PLANS[isle] ?? [] : [], most = Number(process.env.OUT ?? 0), lives = Number(process.env.LIVES ?? 1), guide = party.allies[lead]!, harder = Math.sqrt(strength) - 1, was = players.map(p => healthOf(adventure, p).health), down = players.map(() => false), falls = players.map(() => 0), lost = players.map(() => 0);
  /** PULL=all: everyone who is in the camp from the start comes at once, as if people had run through it. Otherwise they come group by group. */
  let pulled = process.env.PULL !== 'all';
  const alive = () => [...impsIn(adventure).values()].filter(i => i.state !== 'dead' && (!IN_WORLD || !isle || Math.hypot(sideOf(isle, i), upOf(isle, i)) < 60)), gap = (a: { x: number; z: number }) => Math.hypot(a.x - leader.x, a.z - leader.z);
  const all = new Map<number, number>(), fell: number[] = [], walk = WALK !== '0', back = players.map(() => 0), far = isle ? onIsle(isle, GROUNDS[isle].begins) : { x: spawn.x > 45 ? 4 : spawn.x + 45, z: 4 };
  /** The first steps of the plan lead in, and whoever comes back takes them again. */
  const ways = plan.slice(0, Math.max(0, plan.findIndex(g => !('go' in g)))) as { go: At }[];
  let via = ways.length, viaSince = 0;
  let paused = 0, berries = 0, goal = 0, lefts = -1, since = now, seconds = MOST, end: End = 'late', still = now;
  const isThere = (g: Goal) => { if (!('hit' in g)) return false; const spot = onIsle(isle!, g.at); return [...adventure.thingsOf('landmark')].some(l => l.state.look === g.hit && Math.hypot(l.x - spot.x, l.z - spot.z) < 0.3); };
  const { receive } = adventure, strikes = (at: { x: number; z: number }) => receive.call(adventure, leader, { t: 'ask', feature: 'combat', ask: { punch: Math.atan2(at.x - leader.x, at.z - leader.z), seen: now } });
  heard = (a, p, id) => { if (a !== adventure) return; const foe = id === undefined ? undefined : impsIn(adventure).get(id), key = foe ? `${foe.kind} ${foe.rank}` : 'other'; by[key] = Math.round(((by[key] ?? 0) + blow / healthOf(adventure, p).most) * 1000) / 1000; };
  for (let t = 0; t < MOST * 1000; t += STEP_MS) {
    now += STEP_MS; stronger();
    const foes = alive();
    for (const f of foes) if (!all.has(f.id)) all.set(f.id, f.hp);
    if (stage ? stage.done : !foes.length) { end = 'won'; seconds = t / 1000; break; }
    if (foes.some(f => f.target !== null)) still = now;
    if (!pulled && stage && foes.some(f => f.target !== null)) { pulled = true; stage.sendAll(); }
    if (stage && now - Math.max(since, still) > LOST_FOR) { end = 'stuck'; seconds = t / 1000; break; }
    const tired = PAUSE && isle && !foes.some(f => f.target !== null) ? players.filter(p => !isDown(adventure, p) && healthOf(adventure, p).health < healthOf(adventure, p).most * PAUSE) : [];
    if (tired.length) {
      since = now; guide.leads = null; paused += STEP_MS;
      if (WAY === 'berries' && now - still > WAIT * 1000) for (const p of tired) { const hero = healthOf(adventure, p) as { health: number; most: number }, was = hero.health / hero.most, is = rested(was, WAIT + STEP_MS / 1000, hero.most); berries += berriesFor(was, is, hero.most); hero.health = is * hero.most; }
    } else if (stage && isle && !isDown(adventure, leader) && !back[lead]) {
      const next = () => { goal++; since = now; if (plan[goal] && !('calm' in plan[goal]!)) { const missed = plan.findIndex((g, n) => n < goal && 'calm' in g && isThere(g)); if (missed >= 0) goal = missed; } if (say) console.log(`   ${(t / 1000).toFixed(0)} s: goal ${goal} of ${plan.length}, ${stage.foesHere.length} left`); }, at = plan[goal], slow = now - since > 45_000;
      guide.leads = null;
      if (lives > 1 && via < ways.length) { const to = onIsle(isle, ways[via]!.go); guide.leads = to; if (gap(to) < 1.3 || now - viaSince > 8000) { via++; viaSince = now; } since = now; }
      else       if (at && 'go' in at) { const to = onIsle(isle, at.go); guide.leads = to; if (gap(to) < 1.3 || slow) next(); }
      else if (at && 'push' in at) { if (!stage.ball) next(); else { guide.leads = { ...stage.ball, near: 2.2 }; since = now; } }
      else if (at && 'stay' in at) { const to = onIsle(isle, at.stay); guide.leads = to; if (stage.chests.size) next(); else since = now; }
      else if (at && 'hit' in at && !(at.calm && stage.foesHere.length > most)) { const spot = onIsle(isle, at.at), thing = isThere(at) ? [...adventure.thingsOf('landmark')].find(l => l.state.look === at.hit && Math.hypot(l.x - spot.x, l.z - spot.z) < 0.3) : undefined; if (!thing || slow) next(); else { guide.leads = { x: thing.x, z: thing.z, near: 1.9 }; if (gap(thing) < 2.5) strikes(thing); } }
      else if (at && 'open' in at) { const spot = onIsle(isle, at.open), chest = adventure.thingsOf('camp_chest').find(c => Math.hypot(c.x - spot.x, c.z - spot.z) < 0.3); if (!chest || chest.state.open) next(); else { guide.leads = { x: chest.x, z: chest.z, near: 1.4 }; if (gap(chest) < 1.9 && t % 500 === 0) receive.call(adventure, leader, { t: 'use', id: chest.id }); } }
      else { const here = [...stage.foesHere].sort((a, b) => gap(a) - gap(b)), foe = here[0]; if (here.length !== lefts) { lefts = here.length; since = now; } if (at && !here.length && now - since > 3000) next(); guide.leads = foe ? { x: foe.x, z: foe.z, near: 1.3 } : null; if (foe?.rests && gap(foe) < 2.6) strikes(foe); }
    }
    // An enemy that lost them went home, so whoever leads goes there, right up to it if nobody fights them any more, and strikes first, because one that gave up may ignore whoever stands beside it.
    if (!isle) { const foe = foes.reduce((a, b) => (gap(b) < gap(a) ? b : a)); guide.leads = !foes.some(f => f.target !== null) ? { x: foe.x, z: foe.z, near: 1.3 } : gap(foe) > 6 ? { x: foe.x, z: foe.z, near: 3 } : null; if (!foes.some(f => f.target !== null) && gap(foe) < 2.2 && !isDown(adventure, leader)) strikes(foe); }
    players.forEach((p, i) => { if (back[i]! > now) adventure.moveTo(p, far.x + (i % 2), far.z); else if (back[i]) { back[i] = 0; party!.gone.delete(p); if (i === lead) { via = 0; viaSince = now; } } });
    if (back.some(Boolean)) since = now;
    party.step(); world.step(STEP_MS); adventure.step();
    players.forEach((p, i) => {
      const hero = healthOf(adventure, p) as { health: number; most: number }, is = isDown(adventure, p), less = was[i]! - hero.health;
      // The blow itself was as strong as in the game. What comes on top never knocks anyone out, the next blow does.
      if (less > 0) { const more = is ? 0 : Math.min(less * harder, hero.health - 1); hero.health -= more; lost[i]! += (less + more) / hero.most; }
      if (is && !down[i]) { falls[i]!++; fell.push(t / 1000); if (say) console.log(`   ${(t / 1000).toFixed(0)} s: ${members[i]!.role} ${members[i]!.rows[0]![0]} falls`); }
      if (down[i] && !is && walk) { const to = players.find((o, k) => k !== i && !back[k] && !isDown(adventure, o)) ?? p; back[i] = now + ((WALK === 'stone' ? WALKS[camp] ?? USUAL : 0) + (isle ? Math.hypot(to.x - far.x, to.z - far.z) * BENDS : 30)) / PACE * 1000; party!.gone.add(p); }
      down[i] = is; was[i] = hero.health;
    });
    if (down.every((is, i) => is || back[i]) && fell.length >= lives || lives < 2 && (fell.length >= 2 * worn || t / 1000 - (fell.at(-worn) ?? -Infinity) < WITHIN)) { end = down.every((is, i) => is || back[i]) ? 'wiped' : 'worn'; seconds = t / 1000; break; }
  }
  let had = 0, has = 0;
  for (const hp of all.values()) had += hp;
  for (const imp of alive()) has += imp.hp;
  const spotOf = (p: { x: number; z: number }) => (isle ? [sideOf(isle, p), upOf(isle, p)] : [p.x, p.z]).map(n => n.toFixed(1)).join(',');
  if (say && stage) console.log(`   ${(stage as { says?: string }).says}; ${[...adventure.thingsOf('landmark')].filter(l => String(l.state.look).startsWith('ice')).map(l => `${l.state.look} ${l.state.worn ?? 0}`).join(', ')}`);
  if (say) console.log(`   ${end}, goal ${goal}, left: ${alive().map(f => `${f.kind}${f.rank} ${f.state} ${spotOf(f)}${f.returning ? ' going home' : ''}`).join(', ')}; leader ${lead + 1}, at ${players.map(spotOf).join(' ')}`);
  return { end, seconds, paused: paused / 1000, berries: berries / members.length, falls, lost: lost.map(n => Math.round(n * 100) / 100), healed: healed.map(Math.round), left: Math.round(has / Math.max(1, had) * 1000) / 1000, by };
}
