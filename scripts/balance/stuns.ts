// Stuns every enemy and every boss at random moments, also right as one of their blows lands (as a shield does), and lists what still hits people while they lie there.
// npm run balance:stuns, or with names behind it. docs/guide/fighting.md has the rule: a stun ends the whole attack. So only the blow that was landing (0 ms after) may be in the list, and what already flies or lies there, such as a net, honey or burning ground.
import { Adventure, NEW_ADVENTURE } from '../../src/rules/adventure';
import { STEP_MS } from '../../src/rules/config';
import { HERO, impsIn, spawnFoe, mindsIn, stun, WARDS } from '../../src/rules/features/combat';
import { Bellwether, useFierce } from '../../src/rules/features/bosses/bellwether';
import { LAST, LastSeamantis, SHADOWS } from '../../src/rules/features/bosses/last';
import { LARGE, Seamantis } from '../../src/rules/features/bosses/seamantis';
import { CROWD, toadOf, wakeToad } from '../../src/rules/features/toad';
import { DREAD } from '../../src/rules/features/kinds/dread';
import { IMP_KIND_IDS, type ImpKind } from '../../src/rules/features/kinds';
import { LANDS } from '../../src/rules/lands';
import { World } from '../../src/rules/world';

const valley = LANDS['valley-1'](), OPEN = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] }, { spawn } = OPEN;
// Every hit counts, also right after another.
(HERO as { safe: number }).safe = 0;
let heard: ((foe?: number) => void) | null = null;
WARDS.push((_adventure, _player, foe) => { heard?.(foe); return true; });
/** Which place in the rules a hit came from: the first that isn't only about hurting somebody. */
Error.stackTraceLimit = 25;
const origin = () => (new Error().stack!.split('\n').slice(2).map(l => /at (.*?) ?\(?[^ (]*features\/([\w/-]+)\.ts:(\d+)/.exec(l)).filter(m => m && !/^(combat|shield)$/.test(m[2]!) && !/\bhurt(In)?$/.test(m[1]!)).map(m => `${m![2]}:${m![3]}`)[0] ?? '?');
const FOR = Number(process.env.FOR ?? 400), LIES = 1500;

function place(seed: number) {
  let now = 1e12, n = seed * 7919 + 13; const skip = () => {}, random = () => (n = (n * 48271) % 2147483647) / 2147483647, world = new World(OPEN as never);
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random, cleared: skip, tell: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } }, false, true);
  const people = [2.4, 4.2].map((d, i) => { const p = world.join(`P${i}`, 0, { x: spawn.x + (i ? 1.5 : 0), z: spawn.z + d, facing: 0 }); adventure.joined(p); return p; });
  return { adventure, people, random, now: () => now, step: () => { now += STEP_MS; world.step(STEP_MS); adventure.step(); } };
}
interface Seen { by: string; state: string; from: string; ms: number; inside: boolean }
/** One line for each state that something still came out of. */
function report(name: string, stuns: number, all: Seen[], next: Map<string, number>, soon: Seen[]) {
  const by = new Map<string, { n: number; most: number }>();
  for (const s of all) { const key = `${s.by}, stunned in ${s.state}${s.inside ? ' as its blow lands' : ''}`, was = by.get(key) ?? { n: 0, most: 0 }; by.set(key, { n: was.n + 1, most: Math.max(was.most, s.ms) }); }
  console.log(`${name.padEnd(24)} ${String(stuns).padStart(4)} stuns, ${all.length} hits while stunned${[...by].map(([k, v]) => `\n    ${k}: ${v.n}, up to ${v.most} ms after`).join('')}${process.env.NEXT ? `\n    next: ${[...next].map(([k, v]) => `${k} ${v}`).join(', ')}` : ''}${soon.length ? `\n    hits within ${SOON} ms after it: ${[...new Set(soon.map(s => `${s.by}: ${s.state} > ${s.from} ${s.ms}`))].slice(0, 6).join('; ')}` : ''}`);
}
const SOON = 350;

function enemy(kind: ImpKind, rank: number) {
  const f = place(rank + 3), seen: Seen[] = [], soon: Seen[] = [], next = new Map<string, number>(); let stuns = 0, at = -1e9, state = '', inside = false, was = '', wait = 0, lost = 0;
  let imp = spawnFoe(f.adventure, kind, spawn.x, spawn.z, null, rank)!;
  const put = (within: boolean) => { const old = imp.state; if (old === 'stunned' || !stun(f.adventure, imp, LIES, 0)) return; stuns++; at = f.now(); state = old; inside = within; wait = 0; };
  heard = foe => { if (foe !== undefined && foe !== imp.id) return; if (imp.state === 'stunned' || f.now() - at < LIES) seen.push({ by: origin(), state, from: imp.state, ms: f.now() - at, inside }); else { if (f.now() - at < LIES + SOON) soon.push({ by: origin(), state, from: imp.state, ms: f.now() - at - LIES, inside }); if (f.random() < 0.35) put(true); } };
  for (let t = 0; t < FOR * 1000; t += STEP_MS) {
    f.step();
    if (!impsIn(f.adventure).has(imp.id) || imp.state === 'dead') { for (const o of [...impsIn(f.adventure).values()]) impsIn(f.adventure).delete(o.id); imp = spawnFoe(f.adventure, kind, spawn.x, spawn.z, null, rank)!; }
    imp.hp = Math.max(imp.hp, 40); imp.target = f.people[0]!.id;
    // Others that it called or came apart into would only be in the way.
    for (const o of [...impsIn(f.adventure).values()]) if (o !== imp && f.random() < 0.02) impsIn(f.adventure).delete(o.id);
    if (Math.hypot(imp.x - spawn.x, imp.z - spawn.z) > 9) { imp.x = spawn.x; imp.z = spawn.z; }
    if (was === 'stunned' && imp.state !== 'stunned') wait = 1;
    if (wait && imp.state !== 'chase' && imp.state !== 'stunned') { const key = `${state} > ${imp.state}`; next.set(key, (next.get(key) ?? 0) + 1); wait = 0; }
    if (imp.state !== 'stunned' && imp.state !== 'dead' && f.now() - at < LIES - STEP_MS && was !== 'lost' && lost !== at) { lost = at; const key = `${state}${inside ? ' (as its blow lands)' : ''}: UP AFTER ${f.now() - at} ms, ${imp.state}`; next.set(key, (next.get(key) ?? 0) + 1); }
    was = imp.state;
    if (imp.state !== 'stunned' && f.now() - at > LIES + 700 && f.random() < 0.05) put(false);
  }
  report(`${kind} ${rank}`, stuns, seen, next, soon);
}

type Any = { act: string; stagger: number; health: number; full: number; x: number; z: number; tick?: () => void };
function boss(name: 'seamantis' | 'bellwether' | 'wartlock' | 'last', hard: boolean) {
  LARGE.on = LARGE.chases = LARGE.darts = CROWD.on = hard; useFierce(hard);
  const f = place(5), seen: Seen[] = [], soon: Seen[] = [], next = new Map<string, number>(); let stuns = 0, at = 0, state = '', inside = false, down = false, over = -1e9, wait = false;
  const own = name === 'wartlock' ? null : new ({ seamantis: Seamantis, bellwether: Bellwether, last: LastSeamantis }[name])(f.adventure, { x: spawn.x, z: spawn.z });
  if (own) { own.arrive(); own.rouse(); } else wakeToad(f.adventure, spawn, true);
  const b = (own ?? toadOf(f.adventure)!) as unknown as Any, lies = () => (own ? own.stunned : b.act === 'dizzy');
  for (let i = 0; i < 400 && !mindsIn(f.adventure).length; i++) { f.step(); own?.tick(); }
  const mind = mindsIn(f.adventure)[0]!.mind, full = () => (own ? own.full : (b as unknown as { alone: number }).alone);
  const put = (within: boolean) => { if (lies()) return; const old = b.act; mind.shake(1); if (!lies()) return; stuns++; at = f.now(); state = old; inside = within; down = true; };
  // Wild enemies that wander in don't count.
  heard = foe => { if (foe !== undefined) return; if (lies()) seen.push({ by: origin(), state, from: b.act, ms: f.now() - at, inside }); else { if (f.now() - over < SOON) soon.push({ by: origin(), state, from: b.act, ms: f.now() - over, inside }); if (f.random() < 0.3) put(true); } };
  for (let t = 0; t < FOR * 3000; t += STEP_MS) {
    f.step(); own?.tick();
    b.health = full() * (t < FOR * 1000 ? 0.95 : 0.3);
    if (Math.hypot(b.x - spawn.x, b.z - spawn.z) > 8) for (const [i, p] of f.people.entries()) f.adventure.moveTo(p, b.x + (i ? 1.5 : 0), b.z + 2.4 + i * 1.8);
    if (!lies()) {
      // It got up by itself, or something else ended its stun too soon.
      if (down) { down = false; over = f.now(); wait = true; if (f.now() - at < 1500) next.set(`${state}: UP AFTER ${f.now() - at} ms`, (next.get(`${state}: UP AFTER ${f.now() - at} ms`) ?? 0) + 1); }
      if (wait && b.act !== 'wait' && b.act !== 'walk') { next.set(b.act, (next.get(b.act) ?? 0) + 1); wait = false; }
      if (f.now() - over > 1200 && f.random() < 0.012) put(false);
    } else if (!down) { down = true; at = f.now(); state = 'by itself'; inside = false; }
  }
  report(`${name}${hard ? ', harder' : ''}`, stuns, seen, next, soon);
}

const asked = process.argv.slice(2);
for (const name of ['seamantis', 'bellwether', 'wartlock'] as const) if (!asked.length || asked.includes(name)) for (const hard of [false, true]) boss(name, hard);
// The last fight, once for each stage. People's shadows are left out, because they go on by themselves.
if (!asked.length || asked.includes('last')) { SHADOWS.most = 0; for (const stage of [1, 2, 3]) { LAST.from = stage; console.log(`stage ${stage}`); boss('last', true); } }
LARGE.on = LARGE.chases = LARGE.darts = CROWD.on = false; useFierce(false);
for (const kind of IMP_KIND_IDS) if (!asked.length || asked.includes(kind)) for (const rank of [0, 3, 5]) { DREAD.on = rank > 2; enemy(kind, rank); }
process.exit(0);
