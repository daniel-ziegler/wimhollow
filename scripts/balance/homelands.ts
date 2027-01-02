// "npm run balance:homelands": groups that the computer plays like people against the homes of each people's homeland (rules/countries.ts), where they stand in the world that everyone plays in, with the trees, ways and neighbours around them.
// PEOPLE=1,2,4b,4 as in balance:open, ONLY=cubs,bees some homelands, RUNS fights for each home. STORM=1 is after the Tollstorm, when the high mountain is harder. AT=5|7|10 are the boards, and AT=3 is what people have soon after the Wartlock. Without it each home gets what is right for its level. SKILL=good plays them better. BIG=1 plays only the strongholds, ONLY=rest the other homes of the mountain, ONLY=woods,hollow those before the Wartlock. LIST=1 only says where they are.
import './trial';
import { BOARDS_OF, ROLE_OF } from '../../src/client/allies/builds';
import { Party } from '../../src/client/allies/party';
import type { Place, Role, Skill } from '../../src/client/allies/roles';
import { Adventure, NEW_ADVENTURE } from '../../src/rules/adventure';
import { CAMP_SITES } from '../../src/rules/camps-land';
import { STEP_MS } from '../../src/rules/config';
import { COUNTRIES, insideOf } from '../../src/rules/countries';
import { middleOf, ROUND_MS } from '../../src/rules/daytime';
import { calmDown } from '../../src/rules/features/between';
import { boardWith, type Row } from '../../src/rules/features/build';
import { CAMPS } from '../../src/rules/features/camp-grounds';
import { densOf, healthOf, impsIn, isDown, standUp } from '../../src/rules/features/combat';
import type { Den } from '../../src/rules/features/dens';
import { lift } from '../../src/rules/features/levels';
import { lay, liftPockets } from '../../src/rules/features/patchwork';
import { FROM_STORM } from '../../src/rules/features/tower';
import { refill } from '../../src/rules/features/spirit';
import { dangerOf, stormAt } from '../../src/rules/features/tier-spread';
import { LANDS, WORLDS } from '../../src/rules/lands';
import { levelThere } from '../../src/rules/hard-places';
import { far } from '../../src/rules/numbers';
import type { ServerMessage } from '../../src/rules/protocol';
import { World } from '../../src/rules/world';
import { WAYS } from '../../src/client/ways-data';
import { random } from './camp-fight';

type Spot = { x: number; z: number };
const { ONLY, RUNS = '8', PEOPLE = '1,2,4b', SKILL = 'average', SAY } = process.env, GIVEN = Number(process.env.AT ?? 0), land = LANDS[WORLDS.divided]();
const ROLES: Record<string, readonly Role[]> = { 1: ['damage'], 2: ['damage', 'damage'], 3: ['tank', 'healer', 'damage'], 4: ['tank', 'healer', 'damage', 'damage'], '3b': ['damage', 'damage', 'damage'], '4b': ['damage', 'damage', 'damage', 'damage'] };
/** What people have soon after the Wartlock: the second weapon and four patches. */
const EARLY: Record<Role, readonly Row[]> = { tank: [['acorn_shield', 1, 1, 0]], healer: [['bloom_staff', 1, 1, 0]], damage: [['thorn_sword', 1, 1, 0]] } as never, THEN: readonly Row[] = [['leather_boots', 4, 1, 0], ['ladybird', 3, 1, 0], ['fire_patch', 2, 1, 0], ['wind_patch', 1, 0, 0], ['cloth_heart', 4, 0, 0]] as never;
const builds = Object.keys(BOARDS_OF) as (keyof typeof BOARDS_OF)[], wears = (role: Role, n: number, at: number): readonly Row[] => { if (at === 3) return [...EARLY[role], ...THEN]; const of = builds.filter(b => ROLE_OF[b] === role); return BOARDS_OF[of[n % of.length]!][at as 5 | 7 | 10]; };
const mean = (all: readonly number[]) => all.reduce((a, b) => a + b, 0) / Math.max(1, all.length);
const segs: number[][] = [];
for (const w of Object.values(WAYS).at(-1)! as readonly string[]) { const n = w.split(':')[1]!.split(' ').map(x => Number(x) / 100); for (let i = 2; i < n.length; i += 2) segs.push([n[i - 2]!, n[i - 1]!, n[i]!, n[i + 1]!]); }
const toWay = ({ x, z }: Spot) => Math.min(...segs.map(([a, b, c, d]) => { const dx = c! - a!, dz = d! - b!, s = Math.max(0, Math.min(1, ((x - a!) * dx + (z - b!) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a! - dx * s, z - b! - dz * s); }));
const level = (at: Spot) => levelThere({ map: land } as never, at.x, at.z) ?? 1, atOf = (den: Spot) => GIVEN || (level(den) < 3.5 ? 3 : level(den) < 5.5 ? 5 : 7);

const world = (people: string, at: number) => {
  let now = ROUND_MS * 1000 + middleOf('day') - 120_000, party: Party | null = null;
  const skip = () => {}, luck = random(11), w = new World(land as never), roles = ROLES[people]!;
  const adventure = new Adventure(w, NEW_ADVENTURE, { now: () => now, random: luck, cleared: skip, tell: (m: ServerMessage) => party?.hear(m), keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip }, failed: (what: string, e: unknown) => { throw new Error(`${what}: ${(e as Error).stack}`); } } as never, true, true);
  const players = roles.map((_, i) => { const p = w.join(`P${i}`, 0); adventure.joined(p); return p; });
  if (process.env.STORM) { for (const p of players) adventure.remember(`mending:${adventure.key(p)}`, 'ready'); } lift(adventure, players[0]!, at === 3 ? 3 : at);
  // One group for all fights, because the server skips steps with a number that it had already.
  let will = random(7);
  party = new Party(w, adventure, players[0]!, { mine: 'damage', size: 4, skill: SKILL as Skill, gear: 'first' }, true, () => will());
  players.forEach((p, i) => { party!.add(p, { role: roles[i]!, name: roles[i]!, first: 'thorn_sword', later: 'keen' } as Place); liftPockets(adventure, p, 40); });
  // Trying things out gave them everything, also what only the Tollstorm brings, and that alone makes the high mountain harder.
  if (!process.env.STORM) for (const p of players) { const bag = adventure.bag(p); for (const item of FROM_STORM) if (bag[item]) adventure.take(p, { [item]: bag[item]! }); adventure.remember(`storm:${adventure.key(p)}`, false); }
  adventure.remember('late:open', !!process.env.STORM);
  const fight = (den: Den, n: number) => {
    // Each fight is on a new day, and the world counts those.
    adventure.remember('tiers:days', [4, Math.floor(now / ROUND_MS)]);
    now = (Math.ceil(now / ROUND_MS) + 1) * ROUND_MS + middleOf('day') - 120_000;
    impsIn(adventure as never) && (impsIn(adventure) as Map<number, unknown>).clear();
    for (const d of densOf(adventure).all) { d.left = 0; d.due = 0; d.short = false; delete d.again; delete d.people; }
    const group = party!;
    will = random(n * 104729 + 7); group.leader = players[0]!; group.gone.clear();
    // They come from where the way is closest, from as far as nobody there has seen them.
    const from = Array.from({ length: 24 }, (_, i) => ({ x: den.x + Math.sin(i / 12 * Math.PI) * 15, z: den.z + Math.cos(i / 12 * Math.PI) * 15 })).filter(s => adventure.land.isFree(s.x, s.z) && Array.from({ length: 12 }, (_, k) => k / 12).every(t => adventure.land.isFree(s.x + (den.x - s.x) * t, s.z + (den.z - s.z) * t)));
    const begin = from.sort((a, b) => toWay(a) - toWay(b))[0] ?? { x: den.x + 15, z: den.z };
    players.forEach((p, i) => { standUp(adventure, p); lay(adventure, p, boardWith(wears(roles[i]!, n + i, at))); calmDown(p); adventure.moveTo(p, begin.x + (i % 2) * 0.8, begin.z + (i >> 1) * 0.8); refill(adventure, p, 1000); const h = healthOf(adventure, p) as { health: number; most: number }; h.health = h.most; });
    const was = players.map(p => healthOf(adventure, p).health), lost = players.map(() => 0), down = players.map(() => false), others = new Set<Den>(), guide = group.allies[0]!, t0 = now;
    let end = 'late', many = 0, top = 0, first = 0, hp = 0;
    for (; now - t0 < 150_000;) {
      now += STEP_MS;
      const all = [...impsIn(adventure).values()].filter(i => i.state !== 'dead'), mine = all.filter(i => i.troupe.band === den);
      many = Math.max(many, mine.length); for (const i of mine) top = Math.max(top, i.rank);
      if (!first && mine.some(i => i.target !== null)) { first = (now - t0) / 1000; hp = mine.reduce((a, i) => a + i.hp, 0); }
      for (const i of all) if (i.target !== null && i.troupe.band && i.troupe.band !== den) others.add(i.troupe.band as Den);
      if (many && !mine.length && !all.some(i => i.target !== null)) { end = 'won'; break; }
      const up = players.filter((_, i) => !down[i]); if (!up.length) { end = 'lost'; break; }
      const next = mine.sort((a, b) => far(a, up[0]!) - far(b, up[0]!))[0] ?? den;
      for (const a of group.allies) a.leads = null;
      (group.allies.find(a => a.player === up[0]) ?? guide).leads = { x: next.x, z: next.z, near: 1.3 };
      if (down[0]) group.leader = up[0]!;
      group.step(); w.step(STEP_MS); adventure.step();
      players.forEach((p, i) => { if (down[i]) return; const h = healthOf(adventure, p), less = was[i]! - h.health; if (less > 0) lost[i]! += less / h.most; was[i] = h.health; if (isDown(adventure, p)) { down[i] = true; group.gone.add(p); } });
    }
    if (SAY) console.log(`   ${n}: ${end} ${((now - t0) / 1000).toFixed(0)} s, from ${first.toFixed(0)} s, ${many} of rank ${top}, health ${hp.toFixed(0)}, things ${adventure.things.size}, also ${[...others].map(d => `${d.kind} ${far(d, den).toFixed(0)}`).join(' ')}`);
    return { end, seconds: (now - t0) / 1000, lost: mean(lost), falls: mean(down.map(Number)), many, others };
  };
  return { adventure, fight };
};
const worlds = new Map<string, ReturnType<typeof world>>(), worldOf = (people: string, at: number) => { const key = `${people} ${at}`; let had = worlds.get(key); if (!had) worlds.set(key, had = world(people, at)); return had; };
/** All homes of the mountain that no homeland has, to compare with. */
const REST = { id: 'rest', up: true as const, camps: [] as readonly never[] };
/** The homes that people meet before the Wartlock: ONLY=woods or hollow. */
const EARLY_HOMES = ['woods', 'hollow'].map(id => ({ id, up: false as const, camps: [] as readonly never[] }));
for (const country of [...COUNTRIES, REST, ...EARLY_HOMES]) {
  const early = EARLY_HOMES.some(e => e === country);
  if (early && !ONLY) continue;
  if (ONLY && !ONLY.split(',').includes(country.id)) continue;
  const some = worldOf(PEOPLE.split(',')[0]!, GIVEN || 5), homes = densOf(some.adventure).all.filter(d => !d.rare && !d.post && ('ground' in country ? insideOf(country, d.x, d.z) > 0 && (country.up || d.folk === country) : early ? !d.onMountain && level(d) === (country.id === 'woods' ? 2.5 : 3) && !d.folk : d.onMountain && !COUNTRIES.some(c => insideOf(c, d.x, d.z) > 0))), sums = new Map<string, { won: number; of: number; lost: number[]; seconds: number[] }>();
  console.log(`${country.id}: big camps ${country.camps.map(id => `${id} ${CAMPS[id].level}`).join(', ')}`);
  for (const den of homes) {
    if (process.env.BIG && !den.big) continue;
    const all = densOf(some.adventure).all, next = all.filter(d => d !== den).reduce((a, b) => (far(b, den) < far(a, den) ? b : a)), at = atOf(den);
    const says = process.env.LIST ? [] : PEOPLE.split(',').map(people => {
      const w = worldOf(people, at), here = densOf(w.adventure).all.reduce((a, b) => (far(b, den) < far(a, den) ? b : a)), runs = Array.from({ length: Number(RUNS) }, (_, i) => w.fight(here, i)), won = runs.filter(r => r.end === 'won');
      const sum = sums.get(people) ?? { won: 0, of: 0, lost: [], seconds: [] }; sums.set(people, sum); sum.won += won.length; sum.of += runs.length; sum.lost.push(...runs.map(r => r.lost)); sum.seconds.push(...won.map(r => r.seconds));
      return `${people}: ${won.length}/${runs.length} ${mean(won.map(r => r.seconds)).toFixed(0).padStart(3)} s, lost ${(mean(runs.map(r => r.lost)) * 100).toFixed(0).padStart(3)}%, fell ${mean(runs.map(r => r.falls)).toFixed(2)}${runs.some(r => r.end === 'late') ? `, late ${runs.filter(r => r.end === 'late').length}` : ''}${runs.some(r => r.others.size) ? `, others ${runs.filter(r => r.others.size).length}` : ''}`;
    });
    console.log(`  ${`${den.x.toFixed(0)},${den.z.toFixed(0)}`.padEnd(9)} level ${level(den)} danger ${dangerOf(some.adventure, den, 300).toFixed(2)} ${(den.crew ?? [den.kind]).join('+')}${den.big ? ' stronghold' : ''}, next ${far(next, den).toFixed(0)}, camp ${Math.min(...CAMP_SITES.map(s => far(s, den))).toFixed(0)}, way ${toWay(den).toFixed(0)}, storm ${stormAt(some.adventure, den)}, gear ${at}   ${says.join('   |   ')}`);
  }
  for (const [people, s] of sums) console.log(`  = ${people}: won ${s.won}/${s.of}, ${mean(s.seconds).toFixed(0)} s, lost each ${(mean(s.lost) * 100).toFixed(0)}%`);
}
