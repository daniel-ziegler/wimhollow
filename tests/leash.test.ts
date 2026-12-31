// When enemies give up on someone, and what they do then.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { harm, heal, spawnFoe } from '../src/rules/features/combat';
import { LEASH, type Imp } from '../src/rules/features/imps';
import { IMP_KIND_IDS, kindOf } from '../src/rules/features/kinds';
import { fullHealth } from '../src/rules/features/kinds/strength';
import type { WorldMap } from '../src/rules/map';
import { World, type Player } from '../src/rules/world';

const SIZE = 120, MID = SIZE / 2;
/** water: a river across the whole land, three tiles wide, begins at this column. */
function meadow(water?: number) {
  let now = 1e12, roll = 5, hurt = 0;
  // The start is far off, and whoever plays stays away from where wild ones live, so that only the called one is here.
  const map: WorldMap = { size: SIZE, scenery: [], spawn: { x: 3, z: 3 }, tiles: Array.from({ length: SIZE * SIZE }, (_, i) => (water !== undefined && i % SIZE >= water && i % SIZE < water + 3 ? 'water' : 'grass')) }, keep = () => {}, world = new World(map);
  const adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: () => (roll = (roll * 16807) % 2147483647) / 2147483647, cleared: keep,
    tell: message => { if (message.t === 'news' && message.feature === 'combat' && 'bit' in (message.news as object)) hurt++; },
    keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep },
  }, false);
  const join = (name: string, x: number, z = MID) => { const p = world.join(name, 0, { x, z, facing: 0 }); adventure.joined(p); return p; };
  const run = (ms: number, each?: () => void) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; world.step(STEP_MS); each?.(); adventure.step(); } };
  const punch = (p: Player, foe: Imp) => adventure.receive(p, { t: 'ask', feature: 'combat', ask: { punch: Math.atan2(foe.x - p.x, foe.z - p.z), seen: now } });
  return { adventure, join, run, punch, heal: (p: Player) => heal(adventure, p, 1000), get hurt() { return hurt; } };
}
const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const tease = (p: Player, foe: Imp, gap: number) => { p.x = foe.x + gap; p.z = foe.z; };

describe.each(IMP_KIND_IDS)('%s', kind => {
  const own = kindOf({ kind }), end = own.roam + LEASH.more;
  const angry = (m: ReturnType<typeof meadow>, p: Player) => { const foe = spawnFoe(m.adventure, kind, MID, MID)!; m.run(own.sprout + 100); foe.target = p.id; if (foe.state === 'idle') { foe.state = 'chase'; foe.memory.up = 1; } return foe; };

  it('never goes beyond the end, however close someone stays, and then goes home and is well again', () => {
    const m = meadow(), ada = m.join('Ada', MID + 2), foe = angry(m, ada);
    foe.hp -= 5;
    // Once it has given up on her, she stays away, so that it doesn't matter when exactly the minute ends. One that runs from people never follows her that far, so she leaves by herself.
    let most = 0, left = false, steps = 0;
    m.run(60_000, () => { if (!left) { tease(ada, foe, 2.2); ada.x = Math.max(ada.x, MID + 2); } most = Math.max(most, far(foe, foe.home)); if (foe.returning || far(ada, foe.home) > end || ++steps > 25_000 / STEP_MS) { left = true; ada.x = MID + end + 12; } });
    expect(most).toBeLessThanOrEqual(end + 0.01);
    expect(far(foe, foe.home)).toBeLessThan(LEASH.there + 3.5);
    expect(foe).toMatchObject({ target: null, returning: false, state: 'idle', hp: fullHealth(own, foe, false), home: { x: MID, z: MID } });
  });
});

// A burn, a beam or a jump of lightning pushes nobody, and once every kind just went on strolling.
it.each(IMP_KIND_IDS)('%s goes for whoever harms it from afar without a push, but not after them once they are long gone', kind => {
  const m = meadow(), ada = m.join('Ada', MID + 9), foe = spawnFoe(m.adventure, kind, MID, MID)!;
  m.run(kindOf({ kind }).sprout + 100); foe.target = null; foe.state = 'idle';
  harm(m.adventure, ada, foe, 1); m.run(200);
  expect(foe.target).toBe(ada.id); expect(foe.state).not.toBe('idle');
  // It burns on, far behind her.
  ada.x = MID + 50; let most = 0;
  m.run(12_000, () => { foe.hp = 1000; harm(m.adventure, ada, foe, 1); most = Math.max(most, far(foe, foe.home)); });
  expect(foe.target).toBe(null); expect(most).toBeLessThan(25);
});

it.each(IMP_KIND_IDS)('%s leaves whoever is chatting alone, but not while they fight', kind => {
  const m = meadow(), ada = m.join('Ada', MID + 1.6), chat = (on: boolean) => m.adventure.receive(ada, { t: 'ask', feature: 'chatting', ask: { on } });
  chat(true);
  const foe = spawnFoe(m.adventure, kind, MID, MID)!;
  let noticed = 0;
  m.run(25_000, () => { if (foe.target !== null) noticed++; });
  expect([noticed, m.hurt]).toEqual([0, 0]);
  // One that is after her lets go, and nothing lands from then on.
  foe.target = ada.id; foe.state = 'chase'; chat(true);
  m.run(4000); const had = m.hurt; m.run(6000);
  expect([foe.target, m.hurt]).toEqual([null, had]);
  // Whoever hits it can be hit back, chat or not.
  chat(true); ada.x = foe.x + 1; ada.z = foe.z; foe.state = 'idle'; foe.returning = false; foe.hp = 1000;
  m.punch(ada, foe); m.run(1000);
  expect(foe.target).toBe(ada.id);
});

it('finds its way home around a wall', () => {
  const m = meadow(), ada = m.join('Ada', MID + 30), foe = spawnFoe(m.adventure, 'imp', MID, MID)!;
  for (let z = -4; z <= 4; z++) m.adventure.add('wall', MID + 5, MID + 0.5 + z, { turn: 1 });
  m.run(1000); foe.x = MID + 8; foe.target = ada.id; foe.state = 'chase';
  m.run(15_000);
  expect(far(foe, foe.home)).toBeLessThan(LEASH.there + 3.5);
});

// Tobias asked for this: whoever hits one thistle imp has all of those around it after them, but not the whole forest.
it('thistle imps within ten tiles of one that is hit go for whoever hit it, and bring no others by themselves', () => {
  const m = meadow(), ada = m.join('Ada', MID - 1.2), at = (x: number, kind: 'imp' | 'cub' = 'imp') => spawnFoe(m.adventure, kind, MID + x, MID)!;
  const hit = at(0), near = at(9), next = at(16), other = at(5, 'cub'), all = [hit, near, next, other];
  m.run(kindOf(hit).sprout + 100);
  for (const foe of all) { foe.target = null; foe.state = 'idle'; foe.rests = foe !== hit; }
  harm(m.adventure, ada, hit, 1);
  expect(all.map(foe => foe.target)).toEqual([ada.id, ada.id, null, null]);
  // One that only came along calls nobody, until it is hit too.
  m.run(500); expect(next.target).toBe(null);
  harm(m.adventure, ada, near, 1); expect(next.target).toBe(ada.id);
});

// Across a river people shot nearly every kind until it was dead, and it only stood at the water.
describe('shot by somebody it can\'t get to', () => {
  const river = (open = false) => { const m = meadow(open ? undefined : MID + 4), ada = m.join('Ada', MID + 10), foe = spawnFoe(m.adventure, 'cub', MID, MID, null, 3)!; m.run(kindOf(foe).sprout + 100); return { m, ada, foe, full: fullHealth(kindOf(foe), foe, false) }; };
  const shoots = (m: ReturnType<typeof meadow>, who: Player, foe: Imp, ms: number, much: number, each?: () => void) => { let t = 0; m.run(ms, () => { each?.(); if ((t += STEP_MS) % 500 === 0 && foe.state !== 'dead') harm(m.adventure, who, foe, much); }); };

  it('it goes for them at once, gives up after a while, and gets well although they shoot on', () => {
    const { m, ada, foe, full } = river();
    harm(m.adventure, ada, foe, 1); m.run(200); expect(foe.target).toBe(ada.id);
    shoots(m, ada, foe, 4000, full * 0.02); expect(foe.returning).toBe(false);
    shoots(m, ada, foe, 40_000, full * 0.02);
    expect(foe.state).not.toBe('dead'); expect(foe.hp).toBeGreaterThan(full * 0.6);
  });
  it('comes back as soon as somebody hits it whom it can get to', () => {
    const { m, ada, foe, full } = river();
    for (let i = 0; i < 20 && !foe.shuns; i++) shoots(m, ada, foe, 500, full * 0.02);
    expect(foe.shuns).toBeDefined();
    const bo = m.join('Bo', foe.x - 5); harm(m.adventure, bo, foe, 1); m.run(300);
    expect(foe.shuns).toBeUndefined(); expect(foe.target).toBe(bo.id);
  });
  it('stays while a friend fights it up close', () => {
    const { m, ada, foe, full } = river(), bo = m.join('Bo', MID - 1);
    let left = 0; shoots(m, ada, foe, 15_000, full * 0.01, () => { bo.x = foe.x - 1.2; bo.z = foe.z; m.heal(bo); if (foe.returning) left++; });
    expect(left).toBe(0);
  });
  it('stays for a friend who hit it, however far back they stand', () => {
    const { m, ada, foe, full } = river(), bo = m.join('Bo', MID - 9);
    let left = 0; harm(m.adventure, bo, foe, 1); shoots(m, ada, foe, 12_000, full * 0.01, () => { bo.x = foe.x - 11; bo.z = foe.z; m.heal(bo); if (foe.shuns) left++; });
    expect(left).toBe(0);
  });
  // An old clock went on while it was at home, so in camps some left as soon as somebody woke them.
  it('begins to count anew each time somebody wakes it', () => {
    const { m, ada, foe } = river();
    harm(m.adventure, ada, foe, 1); m.run(2500); expect(foe.shuns).toBeUndefined();
    ada.x = MID + 40; m.run(8000); expect(foe.target).toBeNull();
    ada.x = MID + 10; harm(m.adventure, ada, foe, 1); m.run(2500);
    expect(foe.shuns).toBeUndefined(); expect(foe.target).toBe(ada.id);
  });
  it('never gives up on somebody who only walks backwards and shoots, or steps over the water for a moment', () => {
    const open = river(true); let left = 0;
    shoots(open.m, open.ada, open.foe, 15_000, 0.1, () => { open.ada.x = Math.min(MID + 14, open.foe.x + 6); open.ada.z = open.foe.z; open.m.heal(open.ada); if (open.foe.shuns) left++; });
    expect(left).toBe(0);
    const shore = river(); let t = 0;
    shoots(shore.m, shore.ada, shore.foe, 20_000, 0.1, () => { t += STEP_MS; shore.ada.x = t % 5000 < 3500 ? MID + 9 : MID - 2; shore.m.heal(shore.ada); if (shore.foe.shuns) left++; });
    expect(left).toBe(0);
  });
});
