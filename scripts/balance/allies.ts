// "npm run balance:allies": whether the allies of the lab (client/allies/) play their roles like people do. A group of them goes through elites, bosses and camps, and it says who the enemies went for, who was hurt and healed, and how much they dodged.
// ONLY=toad,quiet looks at some fights, WHO=good,nohealer at some groups, RUNS says how often, SAY=1 tells what happens on the way, and SEED begins elsewhere. WITHOUT=full_moon+life_patch takes patches off everybody.
// elite-imp, elite-totter and so on are the Elite of that kind with two Veteran imps, as scary as in kinds/dread.ts and with the health that enemies have where people wear that gear (PART=late: late in the game). AS=before fights them as the game has them, and SET=signs.totter.wind=600 tries another number.
// strong-down, strong-larch and so on are the strongholds, see BIGS below. What they are worth to a group is in gains.ts.
import { readFileSync } from 'node:fs';
import { boardWith, type Row } from '../../src/rules/features/build';
import { KITS, wearKit } from '../../src/client/allies/kits';
import './tries';
import { Party } from '../../src/client/allies/party';
import type { Ally } from '../../src/client/allies/brain';
import { FIRST_GROUP, placesFor, type GearStep, type Place, type Skill } from '../../src/client/allies/roles';
import { Adventure, NEW_ADVENTURE } from '../../src/rules/adventure';
import * as ram from '../../src/rules/features/bosses/bellwether';
import * as alike from '../../src/rules/features/bosses/alike';
import * as mantis from '../../src/rules/features/bosses/seamantis';
import * as finals from '../../src/rules/features/bosses/last';
import { WATCH } from '../../src/rules/features/bosses/knightshift';
import { EARLY } from '../../src/rules/features/late';
import { lift } from '../../src/rules/features/levels';
import * as toads from '../../src/rules/features/toad';
import { STEP_MS } from '../../src/rules/config';
import { bossesOf, callBoss } from '../../src/rules/features/bosses';
import { healthOf, impsIn, isDown, spawnFoe } from '../../src/rules/features/combat';
import { BOSS_IDS, grudgesOf, TOAD_ID } from '../../src/rules/features/grudges';
import { setThreads } from '../../src/rules/features/golden-thread';
import { enter, stageOf } from '../../src/rules/features/isles';
import { crowdOf } from '../../src/rules/features/feel-try';
import type { ImpKind } from '../../src/rules/features/kinds';
import { CLONE } from '../../src/rules/features/bosses/clones';
import * as dread from '../../src/rules/features/kinds/dread';
import { lastsAt, PARTS } from '../../src/rules/features/kinds/lasting';
import { toadOf, wakeToad } from '../../src/rules/features/toad';
import { islesLand, ISLE_IDS, onIsle, type IsleId } from '../../src/rules/isles-land';
import { LANDS } from '../../src/rules/lands';
import type { ServerMessage } from '../../src/rules/protocol';
import { SPIRIT } from '../../src/rules/spirit';
import { SHIELDS } from '../../src/rules/features/shield';
import { World } from '../../src/rules/world';
import { mean, random } from './camp-fight';
import { PLANS } from './isle-plans';
import { HUNTS, PEAKS, STRONGHOLD, strongholdAt } from '../../src/rules/features/hunts';
import { boardOf, lay } from '../../src/rules/features/patchwork';
import type { ItemId } from '../../src/rules/items';
import { pieceOf } from '../../src/rules/patchwork';
import { rankOf } from '../../src/rules/features/kinds/ranks';

SPIRIT.on = true;
/** What everyone wore in the last fight. BOARDS=any draws a board of level 10 for each of them. */
let wore: readonly string[] = [];
function boardsFor(places: readonly Place[], luck: () => number): readonly string[] {
  const { BOARDS } = process.env;
  return wore = BOARDS === 'any' ? places.map(({ role, name }) => { const fits = ROSTER.filter(r => r.stage === 'late' && r.role === role && r.kind !== 'check' && (role !== 'damage' || (r.of === 'bow') === (name === 'Archer'))); return fits[Math.floor(luck() * fits.length)]!.key; }) : BOARDS!.split(',');
}
const ROSTER = JSON.parse(readFileSync('scripts/balance/roster-boards.json', 'utf8')) as { key: string; stage: string; role: string; of: string; kind: string; rows: readonly Row[] }[];
// ARMOR=40,60 tries other armor for the Acorn and the Silver Shield.
if (process.env.ARMOR) { const [acorn, silver] = process.env.ARMOR.split(',').map(Number); SHIELDS.acorn_shield.armor = acorn!; SHIELDS.silver_shield.armor = silver!; }
const GEAR_FIRST = process.env.GEAR === 'first';
// FIERCE=1 is the harder Tollstorm of the lab, and SET=squall.bolt=20,fierce.every=3 tries other numbers for it.
for (const part of (process.env.SET ?? '').split(',').filter(Boolean)) { const [name, value] = part.split('='), [whose, key] = name!.split('.'); (ram as unknown as Record<string, Record<string, unknown>>)[whose!.toUpperCase()]![key!] = Number(value); }
ram.useFierce(!!process.env.FIERCE);
// The same for the harder fights of the other two. Set chase.share, swings.bellwether.hurts and so on with BOSS=chase.share=0.4.
mantis.LARGE.on = toads.CROWD.on = !!process.env.FIERCE; mantis.LARGE.chases = !process.env.PLAIN; mantis.LARGE.darts = !process.env.PLAIN && !process.env.UNDASHED; mantis.LARGE.first = !!process.env.FIERCE && GEAR_FIRST;
// LAST=1 with FIERCE=1 is the Seamantis as the last boss of all, and LAST=2 begins with her second stage.
finals.LAST.on = !!process.env.LAST; finals.LAST.from = Number(process.env.LAST ?? 1);
for (const part of (process.env.BOSS ?? '').split(',').filter(Boolean)) { const [path, value] = part.split('='), keys = path!.split('.'), last = keys.pop()!; let at = { last: finals.LAST, shadows: finals.SHADOWS, clone: CLONE, clones: finals.CLONES, twin: finals.TWIN, cuts: finals.GREAT, dolls: finals.DOLLS, feast: finals.FEAST, tides: finals.TIDES, clock: finals.CLOCK, fierce: ram.FIERCE, sewn: ram.SEWN, flick: ram.FLICK, chase: alike.CHASE, swings: alike.SWINGS, guard: alike.GUARD, crowd: toads.CROWD, lacks: toads.TOAD_LACKS, great: toads.GREAT, lob: toads.LOB, hunt: toads.HUNT, big: ram.STORM, fierce: ram.FIERCE, squall: ram.SQUALL, hem: mantis.HEM, burst: mantis.BURST, weave: mantis.WEAVE } as any; for (const k of keys) at = at[k]; at[last] = Number(value); }
/** GEAR=first lets them go with a weapon and boots alone, and GEAR=best with whole boards of level 10, which the bosses after the Tollstorm are made for and get by themselves. */
const GEAR = (['first', 'later', 'best'] as const).find(g => g === process.env.GEAR) ?? null;
const gearFor = (fight: string): GearStep => GEAR ?? (fight === 'knightshift' || fight === 'snufferer' || (fight === 'seamantis' && process.env.LAST) ? 'best' : 'later');
const valley = LANDS['valley-1'](), OPEN = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [], empty: true }, ISLES = islesLand();
const four = placesFor(FIRST_GROUP), tank = four.find(p => p.role === 'tank')!, healer = four.find(p => p.role === 'healer')!, archer = four.find(p => p.role === 'damage')!, sword = placesFor({ ...FIRST_GROUP, mine: 'tank', size: 3 }).find(p => p.role === 'damage')!;
/** Who goes. The first one leads the way. */
const GROUPS: { readonly [name: string]: { places: readonly Place[]; skill: Skill } } = {
  good: { places: [sword, tank, healer, archer], skill: 'good' }, average: { places: [sword, tank, healer, archer], skill: 'average' },
  three: { places: [sword, tank, healer], skill: 'good' }, threeaverage: { places: [sword, tank, healer], skill: 'average' }, pair: { places: [sword, sword], skill: 'good' },
  nohealer: { places: [sword, tank, sword, archer], skill: 'good' }, notank: { places: [sword, sword, healer, archer], skill: 'good' },
  six: { places: [sword, ...placesFor({ ...FIRST_GROUP, size: 6 })], skill: 'good' },
  eight: { places: [sword, ...placesFor({ ...FIRST_GROUP, size: 8 })], skill: 'good' }, fourteen: { places: [sword, ...placesFor({ ...FIRST_GROUP, size: 14 })], skill: 'good' }, fourteenaverage: { places: [sword, ...placesFor({ ...FIRST_GROUP, size: 14 })], skill: 'average' },
  one: { places: [tank], skill: 'good' }, onesword: { places: [sword], skill: 'good' }, oneaverage: { places: [tank], skill: 'average' }, two: { places: [sword, healer], skill: 'good' }, tankheal: { places: [tank, healer], skill: 'good' }, tanksword: { places: [tank, sword], skill: 'good' }, twoaverage: { places: [sword, healer], skill: 'average' }, three: { places: [sword, tank, healer], skill: 'good' }, swords: { places: [sword, sword], skill: 'good' }, fighters2: { places: [sword, archer], skill: 'average' }, fighters3: { places: [sword, sword, archer], skill: 'average' }, fighters4: { places: [sword, sword, archer, archer], skill: 'average' }, threet: { places: [sword, tank, archer], skill: 'good' }, threeh: { places: [sword, healer, archer], skill: 'good' }, goodfighters2: { places: [sword, archer], skill: 'good' }, goodfighters3: { places: [sword, sword, archer], skill: 'good' }, goodfighters4: { places: [sword, sword, archer, archer], skill: 'good' },
};
type Foes = readonly (readonly [ImpKind, number])[];
const MIXES: { readonly [name: string]: Foes } = { imps: [['imp', 3], ['imp', 2], ['imp', 2], ['cub', 2], ['hive', 2]], elites: [['oompaw', 3], ['fleecer', 3], ['mender', 2]], bellstilt: [['bellstilt', 3], ['totter', 3]], moletain: [['moletain', 3], ['netter', 2], ['imp', 2], ['imp', 2]] };
for (const part of (process.env.SET ?? '').split(',').filter(Boolean)) { const [path, value] = part.split('='), keys = path!.split('.'), last = keys.pop()!; let at = dread as any; keys.forEach((k, i) => { at = at[i ? k : k.toUpperCase()]; }); at[last] = Number(value); }
const ELITES: Record<string, Foes> = Object.fromEntries([...dread.FEARED].map(kind => [`elite-${kind}`, crowdOf(`${kind}.elite,imp.veteran*2`)!.foes.map(f => [f.kind, f.rank] as const)]));
/** strong-down, strong-larch and so on are the strongholds of those places (hunts.ts), as dangerous as DANGER says. CALM=1 fights them without the scary Elites, and SCARIES says how many of those there are. */
if (process.env.SCARIES) STRONGHOLD.scary = Number(process.env.SCARIES);
/** HEALTH=2: twice the health for all of them. */
const TIMES = Number(process.env.HEALTH ?? 1);
const DANGER = Number(process.env.DANGER ?? 0.35), BIGS = Object.fromEntries([...Object.entries(HUNTS).map(([id, h]) => [id, h.big] as const), ...PEAKS.map(p => [p.area as string, p.big] as const)].flatMap(([id, big]) => (big ? [[`strong-${id}`, big] as const] : [])));
const BOSSES = ['toad', 'seamantis', 'bellwether', 'knightshift', 'snufferer'] as const, FIGHTS = [...Object.keys(MIXES), ...BOSSES, ...ISLE_IDS];

/** How far people walk from where they wake up to each boss, in tiles, on the divided land. */
const BACK = { toad: 72, seamantis: 33, bellwether: 82, knightshift: 80, snufferer: 80 }, FAR = { x: valley.spawn.x > 45 ? 3 : valley.spawn.x + 45, z: 3 };
interface One { name: string; taken: number; healed: number; downs: number; minds: number; saw: number; still: number }
interface Result { /** How many swings there were, and how many of them hurt somebody. */ swings: { all: number; hit: number }; /** What a boss did how much of the time, and how many of its attacks were large ones, for each minute. */ does: Record<string, number>; large: number; /** All of them were down at once. */ wiped: boolean; done: boolean; seconds: number; all: One[]; ms: number }
function run(fight: string, group: string, seed: number, say: boolean): Result {
  let now = 1e12;
  const camp = (ISLE_IDS as readonly string[]).includes(fight) ? fight as IsleId : null, boss = BOSSES.find(b => b === fight) ?? null, land = camp ? ISLES : OPEN, luck = random(seed * 7919 + 13), will = random(seed * 104729 + 7), skip = () => {}, world = new World(land as never), { places, skill } = GROUPS[group]!, { spawn } = OPEN;
  let party: Party | null = null; const swings = { all: 0, hit: 0 }; let swung = false;
  dread.useDread((fight in ELITES && process.env.AS !== 'before') || (fight in BIGS && !process.env.CALM));
  const all: (One & { had: number; down: boolean; was: { x: number; z: number } })[] = [], of = (id: number) => all[ids.indexOf(id)], ids: number[] = [];
  const tell = (m: ServerMessage) => {
    party?.hear(m);
    if (m.t !== 'news') return;
    const n = m.news as Record<string, number & boolean>;
    if ((m.news as { what?: string }).what === 'swing' || (m.feature === 'toad' && (n.t as unknown) === 'land' && toadOf(adventure)?.act === 'swing')) { swings.all++; swung = true; }
    if (m.feature === 'healing' && 'heal' in n && of(n.heal!)) of(n.heal!)!.healed += n.much!;
  };
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: luck, cleared: skip, tell, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip }, failed: (what: string, e: unknown) => { throw new Error(`${what}: ${(e as Error).stack}`); } } as never, true, true);
  const players = places.map((_, i) => { const p = world.join(`P${i}`, 0, camp ? undefined : { x: spawn.x + i * 1.3, z: spawn.z + 7, facing: Math.PI }); adventure.joined(p); ids.push(p.id); return p; }), leader = players[0]!;
  party = new Party(world, adventure, leader, { mine: 'damage', size: 4, skill, gear: gearFor(fight) }, !!camp, will);
  places.forEach((place, i) => party!.add(players[i]!, place));
  // BOARDS=late.damage.chain,late.tank.loud,late.healer.light,late.damage.bow: boards of the league (roster-boards.json) instead of the ones written in feel-try.ts, for everyone in the order of the group.
  if (process.env.BOARDS) boardsFor(places, will).forEach((key, i) => { const made = ROSTER.find(r => r.key === key); if (!made) throw new Error(`no board ${key}`); if (players[i]) lay(adventure, players[i]!, boardWith(made.rows)); });
  if (process.env.WITHOUT) players.forEach(p => { const all = boardOf(adventure, p); lay(adventure, p, { ...all, pieces: all.pieces.filter(q => !process.env.WITHOUT!.split('+').includes(q.item)) }); if (say) console.log(all.pieces.map(q => q.item).join(' ')); });
  // KIT=7 or KIT=10: good boards of that level as people come by them on the way (client/allies/kits.ts), instead of the best there are. The tank keeps its own, because the one from there can't hold a boss: it has no Acorn Rattle. At 7 it has only seven patches of them.
  if (process.env.LIFT ?? process.env.KIT) players.forEach(p => lift(adventure, p, Number(process.env.LIFT ?? process.env.KIT)));
  if (process.env.EARLY) EARLY.harder = Number(process.env.EARLY);
  // HIT=2.6: how hard Brightbeard hits four people, against somebody alone.
  if (process.env.HIT) WATCH.group[3] = Number(process.env.HIT);
  if (process.env.KIT) players.forEach((p, i) => { const level = Number(process.env.KIT) as 7 | 10, { name } = places[i]!; if (name === 'Tank') { if (level === 7) { const all = boardOf(adventure, p), sewn = all.pieces.filter(q => !pieceOf(q.item)?.free).sort((x, y) => Number(y.item === 'acorn_rattle') - Number(x.item === 'acorn_rattle') || Number(x.item === 'gem_heart') - Number(y.item === 'gem_heart')), few = new Set(sewn.slice(0, 7)); lay(adventure, p, { ...all, pieces: all.pieces.filter(q => pieceOf(q.item)?.free || few.has(q)) }); } if (say) console.log(boardOf(adventure, p).pieces.map(q => q.item).join(' ')); return; } for (const [item] of KITS[level][name] ?? KITS[level].Sword!) adventure.give(p, { [item]: 1 }); wearKit(adventure, p, name, level); if (say) console.log(boardOf(adventure, p).pieces.map(q => q.item).join(' ')); });
  // THREADS=6: everyone has used so many Golden Threads (features/golden-thread.ts).
  if (process.env.THREADS) players.forEach(p => setThreads(adventure, p, Number(process.env.THREADS)));
  // SWAP=bloom_staff:moonwood_lantern gives everybody who has the one the other instead.
  if (process.env.SWAP) { const [from, to] = process.env.SWAP.split(':') as [ItemId, ItemId]; players.forEach(p => { const all = boardOf(adventure, p); if (!all.pieces.some(q => q.item === from)) return; adventure.give(p, { [to]: 1 }); lay(adventure, p, { ...all, pieces: all.pieces.map(q => (q.item === from ? { ...q, item: to } : q)) }); if (!boardOf(adventure, p).pieces.some(q => q.item === to)) throw new Error(`${to} does not fit there`); }); }
  // GEAR=met: what people have when the story sends them to the Wartlock (the stage "wartlock" in features/stages.ts). Nobody has a pendant or a bow yet. GEAR=few: with the first two patches alone.
  if (process.env.GEAR === 'met' || process.env.GEAR === 'few') places.forEach(({ role }, i) => { const p = players[i]!, weapon = role === 'tank' ? 'acorn_shield' : role === 'healer' ? 'bloom_staff' : 'thorn_sword'; adventure.give(p, { [weapon]: 1, leather_boots: 1, ladybird: 1, fire_patch: 1, wind_patch: 1, cloth_heart: 1 }); lay(adventure, p, boardWith(process.env.GEAR === 'few' ? [[weapon, 2, 1, 0], ['leather_boots', 5, 2, 0], ['ladybird', 3, 2, 0], ['cloth_heart', 4, 2, 0]] : [[weapon, 2, 1, 0], ['leather_boots', 5, 2, 0], ['ladybird', 3, 2, 0], ['fire_patch', 3, 3, 2], ['wind_patch', 4, 2, 0], ['cloth_heart', 4, 3, 0]])); const has = boardOf(adventure, p).pieces; if (has.length !== (process.env.GEAR === 'few' ? 4 : 6)) throw new Error(`lies there: ${has.map(q => q.item).join(' ')}`); });
  // GEAR=some: the second weapon and the first three patches, about what people have at the end of the first playthrough.
  if (process.env.GEAR === 'some') players.forEach((p, i) => { const all = boardOf(adventure, p), sewn = all.pieces.filter(q => !pieceOf(q.item)?.free), few = new Set(sewn.slice(0, 3)); void i; lay(adventure, p, { ...all, pieces: all.pieces.filter(q => pieceOf(q.item)?.free || few.has(q)) }); });
  for (const kind of ['garden', 'bramble', 'cairns', 'chest', 'pickup'] as const) for (const thing of [...adventure.thingsOf(kind)]) adventure.remove(thing);
  if (camp) enter(adventure, camp, Number(process.env.RANKS ?? 0), process.env.AS !== 'before');
  for (let i = 0; i < 200 && !camp; i++) { now += STEP_MS; world.step(STEP_MS); adventure.step(); }
  if (boss === 'toad') wakeToad(adventure, spawn as never, true);
  else if (boss) { for (const p of players) adventure.give(p, { golden_thimble: 1, sky_bell: 1 }); callBoss(adventure, boss, { x: spawn.x, z: spawn.z }); }
  else if (fight in BIGS) strongholdAt(BIGS[fight]!, DANGER)!.forEach(([kind, tier], i) => { const rank = rankOf(tier), foe = spawnFoe(adventure, kind, spawn.x + Math.sin(i * 2.4) * (i ? 2.4 : 0), spawn.z + Math.cos(i * 2.4) * (i ? 2.4 : 0), null, rank, TIMES * lastsAt(kind, DANGER, rank, true)); if (foe) { foe.hitBy.add(adventure.key(leader)); grudgesOf(adventure).add(leader, foe.id, 1); } });
  else if (!camp) (MIXES[fight] ?? ELITES[fight]!).forEach(([kind, rank], i) => { const foe = spawnFoe(adventure, kind, spawn.x + Math.sin(i * 2.4) * (i ? 2.4 : 0), spawn.z + Math.cos(i * 2.4) * (i ? 2.4 : 0), null, rank, fight in ELITES ? TIMES * lastsAt(kind, PARTS[(process.env.PART ?? 'middle') as 'middle'], rank) : undefined); if (foe) { foe.hitBy.add(adventure.key(leader)); grudgesOf(adventure).add(leader, foe.id, 1); } });
  places.forEach((place, i) => all.push({ name: place.name, taken: 0, healed: 0, downs: 0, minds: 0, saw: 0, still: 0, had: healthOf(adventure, players[i]!).health, down: false, was: { ...players[i]! } }));
  const stage = camp && stageOf(adventure), plan = camp ? PLANS[camp] : [], lead: Ally = party.allies[0]!, most = camp ? 420 : boss && (gearFor(fight) === 'best' || fight === 'knightshift' || fight === 'snufferer') ? Number(process.env.MOST ?? 720) : 300, begun = performance.now();
  const does: Record<string, number> = {}; let large = 0, was_ = '', told = '';
  const fell = places.map(() => false), back = places.map(() => 0);
  let wiped = false, stageWas = 0, goal = 0, lefts = -1, since = now, seconds = most, done = false, steps = 0;
  for (let t = 0; t < most * 1000; t += STEP_MS) {
    now += STEP_MS; steps++;
    const alive = [...impsIn(adventure).values()].filter(i => i.state !== 'dead'), at = plan[goal], big = boss === 'toad' ? toadOf(adventure) : boss ? bossesOf(adventure)[0] : null;
    if (stage ? stage.done : boss ? !big || big.act === 'beaten' : !alive.length) { done = !boss || big?.act === 'beaten'; seconds = t / 1000; break; }
    // They found no way, so the rest of the time says nothing.
    if (stage && now - since > 60_000 && !alive.some(f => f.target !== null)) { seconds = t / 1000; break; }
    if (stage && camp && !isDown(adventure, leader)) {
      const next = () => { goal++; since = now; if (say) console.log(`   ${(t / 1000).toFixed(0)} s: goal ${goal} of ${plan.length}, ${stage.foesHere.length} left`); }, gap = (a: { x: number; z: number }) => Math.hypot(a.x - leader.x, a.z - leader.z);
      lead.leads = null;
      if (at && 'go' in at) { const to = onIsle(camp, at.go); lead.leads = to; if (gap(to) < 1.3 || now - since > 45_000) next(); }
      else if (at && 'hit' in at) { const spot = onIsle(camp, at.at), thing = [...adventure.thingsOf('landmark')].find(l => l.state.look === at.hit && Math.hypot(l.x - spot.x, l.z - spot.z) < 0.3); if (!thing || now - since > 45_000) next(); else { lead.leads = { x: thing.x, z: thing.z, near: 1.9 }; if (gap(thing) < 2.5) adventure.receive(leader, { t: 'ask', feature: 'combat', ask: { punch: Math.atan2(thing.x - leader.x, thing.z - leader.z), seen: now } }); } }
      else if (at && 'open' in at) { const spot = onIsle(camp, at.open), chest = adventure.thingsOf('camp_chest').find(c => Math.hypot(c.x - spot.x, c.z - spot.z) < 0.3); if (!chest || chest.state.open) next(); else { lead.leads = { x: chest.x, z: chest.z, near: 1.4 }; if (gap(chest) < 1.9 && t % 500 === 0) adventure.receive(leader, { t: 'use', id: chest.id }); } }
      else if (at) { const left = [...stage.foesHere].sort((a, b) => gap(a) - gap(b)); if (left.length !== lefts) { lefts = left.length; since = now; } if (!left.length && now - since > 3000) next(); const foe = left[0]; lead.leads = foe ? { x: foe.x, z: foe.z, near: 1.3 } : null; if (foe?.rests && gap(foe) < 2) adventure.receive(leader, { t: 'ask', feature: 'combat', ask: { punch: Math.atan2(foe.x - leader.x, foe.z - leader.z), seen: now } }); }
    }
    if (big) { const { act } = big, kind = act === 'chase' || act === 'swing' ? 'chase' : ['wait', 'walk', 'rise', 'home', 'shell'].includes(act) ? 'rests' : ['stunned', 'dizzy', 'stuck', 'jammed', 'gather'].includes(act) ? 'open' : ['butt', 'slash', 'double', 'dash', 'swat'].includes(act) ? 'close' : 'large'; does[kind] = (does[kind] ?? 0) + 1; if (kind === 'large' && act !== was_) large++; was_ = act; }
    // Whoever fell wakes at a waystone, and has to walk back before they are there again.
    if (boss) for (const [i, p] of players.entries()) {
      // Nobody follows whoever is on the way back, or the others would leave the fight for them.
      if (isDown(adventure, p)) { fell[i] = true; party.gone.add(p); continue; }
      if (fell[i]) { fell[i] = false; back[i] = now + BACK[boss] / 4.4 * 1000; }
      if (back[i]! > now) adventure.moveTo(p, FAR.x + i, FAR.z); else if (back[i]) { back[i] = 0; party.gone.delete(p); adventure.moveTo(p, big!.x + 5, big!.z + 5); }
    }
    if (players.every((p, i) => isDown(adventure, p) || back[i]! > now)) { wiped = true; if (process.env.LOSE) { seconds = t / 1000; break; } }
    // Whoever comes back while the last one falls finds it whole again, at its first stage. That is the next try, and not this one.
    if (process.env.LOSE && big && 'stage' in big) { if (big.stage < stageWas) { wiped = true; seconds = t / 1000; break; } stageWas = big.stage; }
    // An enemy that lost them went home, so whoever leads goes there.
    if (fight in BIGS && alive.length) { const gap = (f: { x: number; z: number }) => Math.hypot(f.x - leader.x, f.z - leader.z), foe = alive.reduce((a, b) => (gap(b) < gap(a) ? b : a)); lead.leads = gap(foe) > 6 ? { x: foe.x, z: foe.z, near: 3 } : null; }
    party.step(); world.step(STEP_MS); adventure.step();
    if (say && big && 'stage' in big && ['kneels', 'rises', 'lies', 'opens', 'turns', 'feast', 'beaten'].includes(big.act) && big.act !== told) console.log(`   ${(t / 1000).toFixed(0)} s: ${big.act}, stage ${String(big.stage)}, health ${Math.round(big.health)} of ${big.full}`);
    if (say && told === 'feast' && big && big.act !== 'feast') console.log(`   ${(t / 1000).toFixed(0)} s: ate, health ${Math.round(big.health)}`);
    if (big) told = big.act;
    if (swung) { swung = false; if (all.some((o, i) => healthOf(adventure, players[i]!).health < o.had)) swings.hit++; }
    for (const [i, one] of all.entries()) {
      const p = players[i]!, { health, most: full } = healthOf(adventure, p), down = isDown(adventure, p);
      if (health < one.had) { one.taken += one.had - health; if (big) { const by = blame[big.act] ??= { hits: 0, harm: 0, falls: 0 }; by.hits++; by.harm += one.had - health; if (down && !one.down) by.falls++; } }
      if (down && !one.down) { one.downs++; if (say) console.log(`   ${(t / 1000).toFixed(0)} s: ${one.name} falls${big ? ` in ${big.act}` : ''}`); }
      one.had = health; one.down = down; void full;
      if (Math.hypot(p.x - one.was.x, p.z - one.was.z) < 0.01) one.still++;
      one.was = { x: p.x, z: p.z };
      one.minds += alive.filter(f => f.target === p.id).length + (big && grudgesOf(adventure).against(boss === 'toad' ? TOAD_ID : BOSS_IDS[boss as 'seamantis'])?.id === p.id ? 1 : 0);
    }
  }
  if (process.env.EACH) { const end = boss ? bossesOf(adventure)[0] ?? toadOf(adventure) : null; console.log('EACH ' + JSON.stringify({ fight, group, seed, done, wiped, seconds, wore, stage: end && 'stage' in end ? end.stage : 0, left: end ? end.health / end.full : 0, taken: all.map(o => Math.round(o.taken)), healed: all.map(o => Math.round(o.healed)), downs: all.map(o => o.downs) })); }
  const minds = all.reduce((a, o) => a + o.minds, 0) || 1;
  if (say && !done) console.log('   left', goal, JSON.stringify(lead.leads), stage && stage.foesHere.map(f => `${f.kind} ${f.x.toFixed(1)},${f.z.toFixed(1)} ${f.state}${f.rests ? ' rests' : ''}`).join('; '), [...impsIn(adventure).values()].filter(i => i.state !== 'dead').length, all.map((_, i) => `${players[i]!.x.toFixed(1)},${players[i]!.z.toFixed(1)}`).join(' '));
  return { swings, does: Object.fromEntries(Object.entries(does).map(([k, n]) => [k, n / steps])), large: large / seconds * 60, wiped, done, seconds, ms: (performance.now() - begun) / steps, all: all.map((o, i) => { const { yes, no } = party!.allies[i]!.saw; return { ...o, minds: o.minds / minds, still: o.still / steps, saw: yes / Math.max(1, yes + no) }; }) };
}

/** BLAME=1: during which of a boss's acts people were hurt, how often and how much. Fire on the ground counts for whatever it does meanwhile. */
const blame: Record<string, { hits: number; harm: number; falls: number }> = {};
const { ONLY, WHO = 'good', RUNS = '2', SAY, SEED = '0' } = process.env, part = (n: number) => `${Math.round(n * 100)}%`;
for (const fight of ONLY?.split(',') ?? FIGHTS) for (const group of WHO.split(',')) {
  const all = Array.from({ length: Number(RUNS) }, (_, i) => run(fight, group, Number(SEED) + i + 1, !!SAY)), a = (get: (r: Result) => number) => mean(all.map(get));
  console.log(`${fight.padEnd(10)} ${group.padEnd(8)} ${all.filter(r => r.done).length}/${all.length} in ${a(r => r.seconds).toFixed(0)} s, all down ${all.filter(r => r.wiped).length}, falls ${a(r => r.all.reduce((n, o) => n + o.downs, 0)).toFixed(1)}, ${a(r => r.ms).toFixed(2)} ms a step${BOSSES.some(b => b === fight) ? `, ${['chase', 'close', 'large', 'open', 'rests'].map(k => `${k} ${part(a(r => r.does[k] ?? 0))}`).join(', ')}, ${a(r => r.large).toFixed(1)} large ones a minute, ${a(r => r.swings.all).toFixed(0)} swings, ${part(a(r => r.swings.hit) / Math.max(1, a(r => r.swings.all)))} hurt` : ''}`);
  if (process.env.BLAME) { console.log('   ' + Object.entries(blame).sort(([, a], [, b]) => b.harm - a.harm).map(([act, b]) => `${act} ${(b.hits / all.length).toFixed(1)}x${Math.round(b.harm / b.hits)} (${(b.falls / all.length).toFixed(1)} falls)`).join(', ')); for (const act of Object.keys(blame)) delete blame[act]; }
  all[0]!.all.forEach(({ name }, i) => { const o = (get: (one: One) => number) => a(r => get(r.all[i]!)); console.log(`   ${name.padEnd(7)} wanted ${part(o(x => x.minds)).padStart(4)}  hurt ${o(x => x.taken).toFixed(0).padStart(4)}  healed ${o(x => x.healed).toFixed(0).padStart(4)}  falls ${o(x => x.downs).toFixed(1)}  still ${part(o(x => x.still))}`); });
}
