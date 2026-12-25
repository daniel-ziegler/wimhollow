// When enemies give up on someone, and what they do then.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS, WALK_SPEED } from '../src/rules/config';
import { spawnFoe } from '../src/rules/features/combat';
import { LEASH, type Imp } from '../src/rules/features/imps';
import { IMP_KIND_IDS, kindOf } from '../src/rules/features/kinds';
import type { WorldMap } from '../src/rules/map';
import { World, type Player } from '../src/rules/world';

const SIZE = 120, MID = SIZE / 2;
function meadow() {
  let now = 1e12, roll = 5, hurt = 0;
  // The start is far off, and whoever plays stays away from where wild ones live, so that only the called one is here.
  const map: WorldMap = { size: SIZE, scenery: [], spawn: { x: 3, z: 3 }, tiles: Array(SIZE * SIZE).fill('grass') }, keep = () => {}, world = new World(map);
  const adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: () => (roll = (roll * 16807) % 2147483647) / 2147483647, cleared: keep,
    tell: message => { if (message.t === 'news' && message.feature === 'combat' && 'bit' in (message.news as object)) hurt++; },
    keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep },
  }, false);
  const join = (name: string, x: number, z = MID) => { const p = world.join(name, 0, { x, z, facing: 0 }); adventure.joined(p); return p; };
  const run = (ms: number, each?: () => void) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; world.step(STEP_MS); each?.(); adventure.step(); } };
  const punch = (p: Player, foe: Imp) => adventure.receive(p, { t: 'ask', feature: 'combat', ask: { punch: Math.atan2(foe.x - p.x, foe.z - p.z), seen: now } });
  return { adventure, join, run, punch, get hurt() { return hurt; } };
}
const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const STRIDE = WALK_SPEED * STEP_MS / 1000;
const tease = (p: Player, foe: Imp, gap: number) => { p.x = foe.x + gap; p.z = foe.z; };

describe.each(IMP_KIND_IDS)('%s', kind => {
  const own = kindOf({ kind }), end = own.roam + LEASH.more;
  const angry = (m: ReturnType<typeof meadow>, p: Player) => { const foe = spawnFoe(m.adventure, kind, MID, MID)!; m.run(own.sprout + 100); foe.target = p.id; if (foe.state === 'idle') { foe.state = 'chase'; foe.memory.up = 1; } return foe; };

  it('never goes beyond the end, however close someone stays, and then goes home and is well again', () => {
    const m = meadow(), ada = m.join('Ada', MID + 2), foe = angry(m, ada);
    foe.hp -= 5;
    let most = 0;
    m.run(60_000, () => { if (ada.x < MID + end + 12) { tease(ada, foe, 2.2); ada.x = Math.max(ada.x, MID + 2); } most = Math.max(most, far(foe, foe.home)); if (foe.returning || far(ada, foe.home) > end) ada.x = MID + end + 12; });
    expect(most).toBeLessThanOrEqual(end + 0.01);
    expect(far(foe, foe.home)).toBeLessThan(LEASH.there + 3.5);
    expect(foe).toMatchObject({ target: null, returning: false, state: 'idle', hp: own.hp, home: { x: MID, z: MID } });
  });

  it('gives up on someone who walks away', () => {
    const m = meadow(), ada = m.join('Ada', MID + 4), foe = angry(m, ada);
    let gone = -1, ms = 0;
    m.run(15_000, () => { ms += STEP_MS; ada.x = Math.min(SIZE - 3, ada.x + STRIDE); if (gone < 0 && foe.returning) gone = ms; });
    expect(gone).toBeGreaterThan(0);
    expect(foe.target).toBe(null);
  });
});

it('keeps after someone close for a few tiles more than after someone who keeps away', () => {
  const m = meadow(), ada = m.join('Ada', MID + 2), foe = spawnFoe(m.adventure, 'imp', MID, MID)!, { roam } = kindOf(foe);
  const chased = (at: number, gap: number) => { foe.home.x = MID; foe.returning = false; foe.x = at - gap; foe.z = MID; foe.state = 'chase'; foe.since = m.adventure.now; foe.target = ada.id; foe.provoked = -Infinity; ada.x = at; ada.z = MID; m.run(STEP_MS); return foe.target === ada.id; };
  m.run(1000);
  expect([chased(MID + roam - 0.5, 5), chased(MID + roam + 1, 5), chased(MID + roam + 1, 2.5), chased(MID + roam + LEASH.more + 1, 2.5)]).toEqual([true, false, true, false]);
});

it('goes on with a friend who fought it too, and else goes home', () => {
  const m = meadow(), ada = m.join('Ada', MID + 3), ben = m.join('Ben', MID - 1), foe = spawnFoe(m.adventure, 'imp', MID, MID)!;
  m.run(1000); foe.x = ben.x + 0.9; foe.z = ben.z; foe.trail.length = 0;
  m.punch(ben, foe); foe.target = ada.id;
  ada.x = MID + 40; m.run(3000);
  expect(foe.target).toBe(ben.id);
  ben.x = MID - 40; m.run(3000);
  expect(foe.target).toBe(null);
});

it('hits back at someone who hits it on its way home, even beyond its leash', () => {
  const m = meadow(), ada = m.join('Ada', MID + 14.9), foe = spawnFoe(m.adventure, 'imp', MID, MID)!, end = kindOf(foe).roam + LEASH.more;
  m.run(1000); foe.x = MID + end - 0.1; foe.returning = true; foe.trail.length = 0; ada.x = foe.x + 1;
  m.punch(ada, foe);
  expect(foe).toMatchObject({ returning: false, target: ada.id });
  let most = 0; const before = m.hurt;
  m.run(3000, () => { most = Math.max(most, far(foe, foe.home)); });
  expect(m.hurt).toBeGreaterThan(before);
  expect(most).toBeLessThanOrEqual(end + 0.01);
});

it('has no end for one that was sent somewhere, as in a raid', () => {
  const m = meadow(); m.join('Ada', 3);
  const goal = { x: MID + 40, z: MID }, foe = spawnFoe(m.adventure, 'imp', MID, MID, { goal, reach: 0 })!;
  m.run(25_000);
  expect(far(foe, goal)).toBeLessThan(1);
});

it('finds its way home around a wall', () => {
  const m = meadow(), ada = m.join('Ada', MID + 30), foe = spawnFoe(m.adventure, 'imp', MID, MID)!;
  for (let z = -4; z <= 4; z++) m.adventure.add('wall', MID + 5, MID + 0.5 + z, { turn: 1 });
  m.run(1000); foe.x = MID + 8; foe.target = ada.id; foe.state = 'chase';
  m.run(15_000);
  expect(far(foe, foe.home)).toBeLessThan(LEASH.there + 3.5);
});
