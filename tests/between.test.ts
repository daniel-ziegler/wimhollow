// The patchwork (rules/patchwork.ts, features/between.ts): patches that set each other off in a circle must never go on by themselves, and boards from before a change of the rules lose nothing.
import { VERBS } from '../src/rules/element-verbs';
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { boardOfWay, liesWell, prepareBetween } from '../src/rules/features/between-try';
import { ABILITIES } from '../src/rules/features/abilities';
import { buildOf, USED } from '../src/rules/features/build';
import { chains } from '../src/rules/features/chains';
import { boardOfFeel, SEWN_IDS, sewnBoard, sewnFeel } from '../src/rules/features/feel-try';
import { spawnFoe, SWUNG } from '../src/rules/features/combat';
import { wearAll } from '../src/rules/features/gear';
import { boardOf, lay, liftPockets } from '../src/rules/features/patchwork';
import type { ItemId, WearSlot } from '../src/rules/items';
import { LANDS } from '../src/rules/lands';
import { cellsOf, pack, pieceOf, settle, unpack, waitWith, withAllPockets, work, wornIn, wornOn } from '../src/rules/patchwork';
import { SPOTS } from '../src/rules/patch-spots';
import { regeared, resewn } from '../src/rules/refit';
import { SPIRIT } from '../src/rules/spirit';
import { World } from '../src/rules/world';

type Row = readonly [item: ItemId, x: number, y: number, turn: number];
/** Sword, boots and pendant, each of which triggers the next one. */
const RING: readonly Row[] = [['thorn_sword', 2, 1, 2], ['leather_boots', 4, 0, 1], ['lightning_pendant', 4, 3, 0], ['acorn_shield', 6, 3, 1], ['queen_bee', 3, 1, 0], ['queen_bee', 4, 2, 1], ['firefly', 3, 3, 2]];

it('patches in a circle stop after one step: each use sets off one at most', () => {
  const valley = LANDS['valley-1'](), land = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] };
  let now = 1e12, triggers = 0;
  const world = new World(land), adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: () => 0.5, cleared() {}, keep: { thing() {}, thingGone() {}, bag() {}, recipe() {}, note() {} },
    tell: message => { if (message.t === 'news' && message.feature === 'between' && 'moment' in (message.news as object)) triggers++; },
  }, true, true);
  const you = world.join('Ada', 0, { x: 87.5, z: 93.5, facing: 0 });
  prepareBetween(adventure, you); adventure.joined(you); liftPockets(adventure, you, 7);
  const pieces = RING.map(([item, x, y, turn]) => ({ item, x, y, turn }));
  lay(adventure, you, { spaces: pieces.slice(4).map(p => [p.x, p.y] as const), pieces });
  expect(buildOf(adventure, you).moments.map(m => `${m.back}>${m.front}`).sort()).toEqual(['boots>pendant', 'pendant>weapon', 'weapon>boots']);

  const uses: Record<WearSlot, number> = { weapon: 0, offhand: 0, boots: 0, pendant: 0 };
  USED.push((_adventure, player, slot) => { if (player === you) uses[slot]++; });
  const cub = spawnFoe(adventure, 'cub', you.x, you.z + 1)!;
  const run = (ms: number, each = () => {}) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; Object.assign(cub, { hp: 1e6, state: 'hurt', x: you.x, z: you.z + 1 }); each(); world.step(STEP_MS); adventure.step(); } };
  const throws = () => { adventure.receive(you, { t: 'ask', feature: 'abilities', ask: { press: 'pendant', dir: 0, x: cub.x, z: cub.z } }); };
  // One press, then nothing: the pendant triggers the sword, and that is all.
  throws(); run(20_000);
  expect(uses).toEqual({ weapon: 0, offhand: 0, boots: 0, pendant: 1 });
  expect(triggers).toBe(1);

  // Doubled bees from two sides, and the pendant still waits at least half as long as by itself.
  liftPockets(adventure, you, 11); lay(adventure, you, boardOfWay('bugs'));
  const casts: number[] = []; let was = uses.pendant, seq = 0, side = 1, next = 0;
  const flatOut = () => {
    if (uses.pendant > was) { was = uses.pendant; casts.push(now); }
    if (now < next) return;
    next = now + 100;
    throws(); adventure.receive(you, { t: 'ask', feature: 'combat', ask: { punch: 0, seen: now } });
    if (you.charge >= 1) { side = -side; for (let dash = 1; dash <= 12; dash++) world.receive(you, ++seq, [{ dx: side, dz: 0, dash }]); }
  };
  run(30_000, flatOut);
  const gaps = casts.slice(1).map((t, i) => t - casts[i]!), alone = ABILITIES.lightning_pendant!.wait;
  expect(Math.min(...gaps)).toBeLessThan(alone * 0.9);
  // A press may come a little early, which the next wait makes up for.
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(alone / 2 - 200);
  expect(gaps.reduce((a, b) => a + b, 0) / gaps.length).toBeGreaterThanOrEqual(alone / 2);
  lay(adventure, you, { spaces: pieces.slice(4).map(p => [p.x, p.y] as const), pieces }); run(10_000);

  // Every button as fast as it goes, for a minute.
  const long = 60_000; triggers = 0; Object.assign(uses, { weapon: 0, offhand: 0, boots: 0, pendant: 0 }); was = 0;
  run(long, flatOut);
  expect(uses.weapon).toBeGreaterThan(10); expect(uses.boots).toBeGreaterThan(10);
  expect(triggers).toBeLessThanOrEqual(uses.weapon + uses.offhand + uses.boots + uses.pendant);
});

const boardWith = (rows: readonly Row[]) => ({ spaces: [], pieces: rows.map(([item, x, y, turn]) => ({ item, x, y, turn })) });

it('what stops patches goes by where they lie, never round in circles', () => {
  // The Coal stops the Thorn beside it, so that one can't stop the Coal, nor the Firefly.
  const { off, cores } = work(boardWith([['thorn_sword', 0, 0, 0], ['hot_coal', 1, 1, 0], ['bramble_thorn', 1, 3, 0], ['firefly', 5, 5, 0]]));
  expect([...off]).toEqual([[2, 1]]);
  expect(cores.weapon!.stronger).toBe(1.3);
  // Two Thorns whose sharp sides face each other both keep working.
  expect(work(boardWith([['bramble_thorn', 2, 3, 0], ['bramble_thorn', 2, 2, 2]])).off.size).toBe(0);
});

it('every ready board has room for its pieces, and all of its patches work', () => {
  for (const way of ['bugs', 'coal', 'blocks', 'dodges', 'behind'] as const) {
      const board = boardOfWay(way), { off, arrows, areas } = work(board);
    expect(liesWell(board), way).toBe(true);
    expect(off.size, way).toBe(0);
    board.pieces.forEach((p, id) => { if (!wornIn(p.item)) expect(arrows.some(a => a.from === id && a.state === 'on' && !a.back) || areas.some(a => a.from === id), `${way}: ${p.item}`).toBe(true); });
  }
});

it('the Forked Twig and Raindrop pass on patches that lie between two pieces', () => {
  // The Twig's two arms help two pieces, and the piece behind the Feather pays once.
  const twig = work(boardWith([['acorn_shield', 3, 0, 1], ['quick_feather', 3, 2, 1], ['forked_twig', 3, 3, 2], ['leather_boots', 4, 3, 1], ['thorn_sword', 2, 3, 0]]));
  expect(twig.cores.weapon!.quicker).toBe(1.35); expect(twig.cores.boots!.quicker).toBe(1.35);
  expect(twig.cores.offhand!.quicker).toBe(0.667);
  // The Raindrop repeats the Feather for the piece in front of it, and the piece behind the Feather pays again.
  const drop = work(boardWith([['acorn_shield', 0, 0, 0], ['quick_feather', 2, 0, 0], ['raindrop', 3, 0, 0], ['thorn_sword', 4, 0, 0]]));
  // Only the Raindrop counts for Lightning, with the tag of what it copies. The Feather points at no gear, so there are no two tags with their 10%.
  expect(drop.tags.lightning.count).toBe(1); expect(drop.cores.weapon!.quicker).toBe(1.35);
});

it('Efficacy adds up, never feeds itself, and leaves what a patch costs alone', () => {
  // Two more Sun Buttons point at the one above the sword, and cast their shadows on nothing.
  const suns = (...more: Row[]) => work(boardWith([['thorn_sword', 3, 3, 0], ['sun_button', 3, 2, 1], ...more])), none = suns(), one = suns(['sun_button', 2, 2, 0]), two = suns(['sun_button', 2, 2, 0], ['sun_button', 4, 2, 2]);
  expect(two.much.get(1)! - 1).toBeCloseTo(2 * (one.much.get(1)! - 1));
  expect(two.cores.weapon!.efficacy).toBeGreaterThan(none.cores.weapon!.efficacy);
  // Two Sun Buttons that point at each other still come to an end.
  expect([...work(boardWith([['thorn_sword', 5, 0, 0], ['sun_button', 1, 0, 0], ['sun_button', 2, 0, 2]])).much.values()].every(much => much > 1 && much < 2)).toBe(true);
  // A Quick Feather gives more with a Sun Button at it, and the piece behind it pays what it always does.
  const pays = (more: readonly Row[]) => work(boardWith([['acorn_shield', 0, 2, 0], ['quick_feather', 2, 2, 0], ['thorn_sword', 3, 2, 0], ...more])).cores;
  const plain = pays([]), sunny = pays([['sun_button', 2, 1, 1]]);
  expect(sunny.weapon!.quicker).toBeGreaterThan(plain.weapon!.quicker);
  expect(sunny.offhand!.quicker).toBe(plain.offhand!.quicker);
});

it('a patch without the light or wind it needs stops, and a Sun Button takes Efficacy from what lies behind it', () => {
  const sword: Row = ['thorn_sword', 3, 3, 0], off = (...more: Row[]) => work(boardWith([sword, ...more])).off.size;
  expect(off(['sunflower', 1, 4, 0])).toBe(0);
  // Something above either of its squares takes its light, also when it stands.
  expect(off(['sunflower', 1, 4, 0], ['cloth_heart', 1, 3, 0])).toBe(1); expect(off(['sunflower', 1, 4, 0], ['cloth_heart', 2, 3, 0])).toBe(1); expect(off(['sunflower', 2, 4, 1], ['cloth_heart', 2, 3, 0])).toBe(1);
  expect(off(['pinwheel', 0, 3, 0])).toBe(0); expect(off(['pinwheel', 0, 3, 0], ['cloth_heart', 1, 3, 0])).toBe(1);
  const { cores } = work(boardWith([['thorn_sword', 0, 0, 0], ['sun_button', 1, 0, 0], ['ladybird', 2, 0, 1], ['leather_boots', 2, 1, 0]]));
  expect(cores.weapon!.efficacy).toBeLessThan(1); expect(cores.boots!.efficacy).toBe(1);
});

it('beads that lay in pockets stay where they are, and those pockets go somewhere else', () => {
  const old = { spaces: [[3, 4], [3, 5], [4, 3], [5, 3], [6, 3], [2, 2]], pieces: [['moonsliver', 0, 0, 1], ['yellow_pendant', 3, 3, 0], ['leather_boots', 5, 5, 1], ['glass_bead', 3, 4, 0], ['firecracker', 3, 5, 0], ['bead_string', 4, 3, 0]] };
  const bag = { moonsliver: 1, yellow_pendant: 1, leather_boots: 1, glass_bead: 1, firecracker: 1, bead_string: 1 }, board = unpack(old)!, now = settle(board, bag, wornOn(board), 11);
  expect(pack(now).pieces.map(String).sort()).toEqual(old.pieces.map(String).sort());
  expect(now.spaces).toEqual([[3, 5], [2, 2]]);
  const all = withAllPockets(now, 6);
  expect(all.pieces).toEqual(now.pieces); expect(all.spaces.slice(0, 2)).toEqual(now.spaces); expect(all.spaces.length).toBe(6);
  expect(settle(all, bag, wornOn(all), 6)).toEqual(all);
  expect(pack(settle(now, bag, wornOn(now), 11))).toEqual(pack(now));
});

it('a board from before the new rules keeps its gear, and what no longer fits is back in the bag', () => {
  // As it was saved when the Twin Cherry took three squares and the Queen Bee two.
  const old = { patch: [3, 2, 0], spaces: [[3, 3], [4, 3], [4, 4], [2, 4], [1, 5], [2, 5]], pieces: [['thorn_sword', 2, 1, 0], ['acorn_shield', 3, 1, 0], ['leather_boots', 5, 2, 0], ['lightning_pendant', 1, 2, 0], ['twin_cherry', 3, 3, 0], ['queen_bee', 1, 5, 0], ['cloth_heart', 4, 2, 0], ['bramble_thorn', 3, 2, 2]] };
  const bag = { thorn_sword: 1, acorn_shield: 1, leather_boots: 1, lightning_pendant: 1, twin_cherry: 1, queen_bee: 1, cloth_heart: 1, bramble_thorn: 1 }, had = { ...bag }, board = unpack(old)!, now = settle(board, bag, wornOn(board), 8);
  expect(bag).toEqual(had);
  expect(now.pieces.filter(p => wornIn(p.item)).length).toBe(4);
  // The first two were one strip then, and are two like all others now.
  expect(now.spaces).toEqual([[3, 2], [4, 2], ...old.spaces]);
  expect(liesWell(now)).toBe(true);
  // Nothing moves any more after that, or it would be saved over and over.
  expect(pack(settle(now, bag, wornOn(now), 8))).toEqual(pack(now));
  expect(() => work(now)).not.toThrow();
});

it('Life Steal, Speed and shorter cooldowns have a limit, however many patches there are', () => {
  // Whatever helps a dash, people must stand still between two.
  const dash = work(boardWith([['leather_boots', 3, 2, 0], ...[0, 1, 2, 3, 4, 5, 6].flatMap((y): Row[] => [['hourglass', 2, y, 0], ['hourglass', 5, y, 2]])])).cores.boots!;
  expect(dash.hastens).toBeGreaterThan(0.25);
  expect(4000 / dash.quicker).toBeGreaterThanOrEqual(1000);
  expect(waitWith(8000, { quicker: 2, cools: dash.hastens })).toBeGreaterThanOrEqual(2000);
  const fast = work(boardWith([['thorn_sword', 3, 3, 0], ...[2, 3, 4, 5].flatMap((y): Row[] => [['quick_feather', 2, y, 0], ['quick_feather', 4, y, 2]])]));
  expect(fast.cores.weapon!.quicker).toBeLessThanOrEqual(2);
});

it('every whole board to try has room for its pieces, and all of its patches work', () => {
  SPIRIT.on = true;
  try {
    for (const id of SEWN_IDS) {
      // Only there can a weapon have two elements.
      VERBS.on = id.startsWith('verbs_') || id.startsWith('bolts_') || id.startsWith('clones_') || id.startsWith('rings_');
      const laid = sewnBoard(id);
      // Its sword is of rose quartz, which no board says by itself.
      const board = id === 'rose_four' ? { ...laid, pieces: laid.pieces.map(p => (wornIn(p.item) === 'weapon' ? { ...p, rose: true as const } : p)) } : laid, { arrows, areas, chains: links, guards, clings, healths, currents } = work(board);
      expect(liesWell(board), id).toBe(true);
      expect(boardOfFeel(sewnFeel(id)), id).not.toBeNull();
      // On this one people connect the patches themselves.
      if (id !== 'lines') board.pieces.forEach((p, n) => { if (!wornIn(p.item)) expect(links.some(l => l.from === n) || arrows.some(a => a.from === n && a.state === 'on' && !a.back) || areas.some(a => a.from === n) || healths.has(n) || currents.some(c => c.by.includes(n) || c.from === n) || (p.item === 'bluebell' && guards > 0) || (p.item === 'burdock' && clings > 0) || !!pieceOf(p.item)!.bends || !!pieceOf(p.item)!.conducts, `${id}: ${p.item}`).toBe(true); });
    }
    // A link such as bellringer,-,-,leather_boots,fire.weapon lays the element beside the weapon, and not half under it.
    for (const weapon of ['moonsliver', 'bellringer', 'acorn_maul', 'silver_shield', 'nightglass_shield', 'harvest_sickle'] as const) {
      const board = boardOfFeel({ weapon, offhand: null, pendant: 'yellow_pendant', boots: 'leather_boots', joints: {}, turns: ['fire.weapon'] })!;
      expect(liesWell(board), weapon).toBe(true);
      expect(work(board).cores.weapon!.elements, weapon).toEqual(['fire']);
    }
  } finally { VERBS.on = false; SPIRIT.on = false; }
});

it('a chain that points in a circle ends, and what it uses for free never begins another one', () => {
  const valley = LANDS['valley-1'](), land = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] };
  let now = 1e12; const went: number[] = [];
  const world = new World(land), adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: () => 0.5, cleared() {}, keep: { thing() {}, thingGone() {}, bag() {}, recipe() {}, note() {} },
    tell: message => { if (message.t === 'news' && message.feature === 'between' && 'chain' in (message.news as object)) went.push((message.news as unknown as { chain: { from: number } }).chain.from); },
  }, true, true);
  const you = world.join('Ada', 0, { x: 87.5, z: 93.5, facing: 0 });
  prepareBetween(adventure, you); adventure.joined(you); liftPockets(adventure, you, 14);
  adventure.give(you, { domino: 2, snowball: 2, slingshot: 2, firecracker: 1 });
  // The second Snowball and the Domino point at each other, and the second Slingshot uses the sword after the first one used the pendant.
  const pieces: Row[] = [['thorn_sword', 2, 2, 1], ['leather_boots', 0, 0, 0], ['fire_pendant', 3, 0, 1], ['slingshot', 2, 0, 0], ['slingshot', 3, 1, 1], ['snowball', 4, 0, 0], ['snowball', 5, 0, 1], ['domino', 5, 1, 0], ['firecracker', 5, 3, 1]];
  const laid = boardWith(pieces), rows = laid.pieces;
  lay(adventure, you, { ...laid, spaces: rows.filter(p => !wornIn(p.item)).flatMap(cellsOf) });
  expect(buildOf(adventure, you).chains.length).toBeGreaterThan(2);
  const run = (ms: number, each = () => {}) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; each(); world.step(STEP_MS); adventure.step(); } };
  run(1000);
  for (let dash = 1; dash <= 12; dash++) world.receive(you, dash, [{ dx: 1, dz: 0, dash }]);
  run(10_000);
  expect(went.length).toBeGreaterThan(2);
  // Each patch at most once, and then it is quiet, with nothing left on its way.
  expect(new Set(went).size).toBe(went.length);
  const before = went.length; run(20_000); expect(went.length).toBe(before);
  expect(chains.gear).toBe(true);
});

it('bonuses of eight tags do their part in a fight, and stop once it is over', () => {
  for (const id of ['fire8', 'lightning8', 'life8'] as const) {
    const valley = LANDS['valley-1'](), land = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] };
    let now = 1e12;
    const world = new World(land), adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: () => 0.5, cleared() {}, tell() {}, keep: { thing() {}, thingGone() {}, bag() {}, recipe() {}, note() {} } }, true, true);
    const you = world.join('Ada', 0, { x: 87.5, z: 93.5, facing: 0 }), board = sewnBoard(id);
    prepareBetween(adventure, you); adventure.joined(you); liftPockets(adventure, you, 14);
    const all: Partial<Record<ItemId, number>> = {};
    for (const p of board.pieces) all[p.item] = (all[p.item] ?? 0) + 1;
    adventure.give(you, all);
    lay(adventure, you, board);
    const { tags } = buildOf(adventure, you), foes = [0, 1].map(i => spawnFoe(adventure, 'cub', you.x + i - 0.5, you.z + 1.2)!), lost = [0, 0];
    expect(Math.max(tags.fire.count, tags.lightning.count, tags.life.count), id).toBe(8);
    const run = (ms: number, hits: boolean) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; foes.forEach((foe, i) => { Object.assign(foe, { hp: 1e6, state: 'hurt', x: you.x + i - 0.5, z: you.z + (hits ? 1.2 : 40) }); }); if (hits && t % 200 === 0) adventure.receive(you, { t: 'ask', feature: 'combat', ask: { punch: 0, seen: now } }); world.step(STEP_MS); adventure.step(); foes.forEach((foe, i) => { lost[i]! += 1e6 - foe.hp; }); } };
    run(6000, true);
    const [a, b] = lost; if (process.env.SHOW) console.log(id, a, b);
    expect(a! > 60 && b! > 60, `${id}: ${a}, ${b}`).toBe(true);
    // Long after they are gone nothing goes on.
    run(6000, false); const quiet = lost.join(); run(6000, false);
    expect(lost.join(), id).toBe(quiet);
  }
});

it('a ghost beside you hits once for each of your hits, for its part of the damage, and never sets off another one', () => {
  const valley = LANDS['valley-1'](), land = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] };
  let now = 1e12, ghosts = 0, swings = 0;
  const world = new World(land), adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: () => 0.5, cleared() {}, keep: { thing() {}, thingGone() {}, bag() {}, recipe() {}, note() {} },
    tell: message => { if (message.t === 'news' && message.feature === 'echoes') ghosts++; if (message.t === 'news' && message.feature === 'combat' && 'swing' in (message.news as object)) swings++; },
  }, true, true);
  const you = world.join('Ada', 0, { x: 87.5, z: 93.5, facing: 0 });
  prepareBetween(adventure, you); adventure.joined(you); liftPockets(adventure, you, 14);
  adventure.give(you, { moonsliver: 1, hand_mirror: 1 });
  lay(adventure, you, boardOfFeel({ weapon: 'moonsliver', offhand: null, pendant: null, boots: 'leather_boots', joints: {}, ways: ['hand_mirror'] })!);
  expect(buildOf(adventure, you).slots.weapon?.mirrors).toBeGreaterThan(0);
  const front = spawnFoe(adventure, 'cub', you.x, you.z + 1)!, behind = spawnFoe(adventure, 'cub', you.x, you.z - 1)!, lost = [0, 0]; let own = 0;
  SWUNG.push((_, swing) => { if (swing.player === you) own += swing.damage; });
  for (let t = 0; t < 6000; t += STEP_MS) {
    now += STEP_MS;
    [front, behind].forEach((foe, i) => { Object.assign(foe, { hp: 1e6, state: 'hurt', x: you.x, z: you.z + (i ? -1 : 1) }); });
    if (t < 4000) adventure.receive(you, { t: 'ask', feature: 'combat', ask: { punch: 0, seen: now } });
    world.step(STEP_MS); adventure.step();
    [front, behind].forEach((foe, i) => { lost[i]! += 1e6 - foe.hp; });
  }
  expect(swings).toBeGreaterThan(4); expect(ghosts).toBe(swings);
  const part = buildOf(adventure, you).slots.weapon!.mirrors!;
  expect(lost[1]).toBe(0); expect(lost[0]! / own).toBeCloseTo(1 + part, 1);
});

it('the ghost of a bow hits no more enemies than its arrow could, and the ghost of a healing staff does something too', () => {
  const lostWith = (weapon: NonNullable<Parameters<typeof boardOfFeel>[0]['weapon']>, mirror: boolean) => {
    const valley = LANDS['valley-1'](), land = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] };
    let now = 1e12;
    const world = new World(land), adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: () => 0.5, cleared() {}, keep: { thing() {}, thingGone() {}, bag() {}, recipe() {}, note() {} }, tell() {} }, true, true);
    const you = world.join('Ada', 0, { x: 87.5, z: 93.5, facing: 0 });
    prepareBetween(adventure, you); adventure.joined(you); liftPockets(adventure, you, 14); adventure.give(you, { [weapon]: 1, hand_mirror: 1 });
    lay(adventure, you, boardOfFeel({ weapon, offhand: null, pendant: null, boots: 'leather_boots', joints: {}, ways: mirror ? ['hand_mirror'] : [] })!);
    const spots = [[0, 2.5], [-0.8, 3], [0.8, 3]] as const, foes = spots.map(([x, z]) => spawnFoe(adventure, 'cub', you.x + x, you.z + z)!), lost = [0, 0, 0];
    for (let t = 0; t < 8000; t += STEP_MS) {
      now += STEP_MS;
      foes.forEach((foe, i) => { Object.assign(foe, { hp: 1e6, state: 'hurt', x: you.x + spots[i]![0], z: you.z + spots[i]![1] }); });
      if (t < 6000) adventure.receive(you, { t: 'ask', feature: 'combat', ask: { punch: 0, seen: now, at: [you.x, you.z + 2.5] } });
      world.step(STEP_MS); adventure.step();
      foes.forEach((foe, i) => { lost[i]! += 1e6 - foe.hp; });
    }
    return lost;
  };
  const sum = (l: number[]) => l.reduce((a, b) => a + b, 0), gain = (weapon: Parameters<typeof lostWith>[0]) => sum(lostWith(weapon, true)) / sum(lostWith(weapon, false)) - 1, { mirrors } = pieceOf('hand_mirror')!.change!({} as never);
  // With the newer gear bows need no quiver.
  SPIRIT.on = true;
  try { for (const weapon of ['willow_bow', 'ramhorn_bow', 'bloom_staff', 'cloud_staff'] as const) { const more = gain(weapon); expect(more, weapon).toBeGreaterThan(mirrors! * 0.4); expect(more, weapon).toBeLessThan(mirrors! * 1.3); } } finally { SPIRIT.on = false; }
});

it('switching gear keeps the patchwork, and going back to the old gear brings it back exactly', () => {
  const valley = LANDS['valley-1'](), land = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] };
  const had = SPIRIT.on;
  for (const id of SEWN_IDS) {
    // Before spirit energy the Acorn Shield was an off-hand, and a board with it had no weapon to change.
    SPIRIT.on = had || !wornOn(sewnBoard(id)).weapon;
    const world = new World(land), adventure = new Adventure(world, NEW_ADVENTURE, { now: () => 1e12, random: () => 0.5, cleared() {}, keep: { thing() {}, thingGone() {}, bag() {}, recipe() {}, note() {} }, tell() {} }, true, true);
    const you = world.join('Ada', 0, { x: 87.5, z: 93.5, facing: 0 });
    prepareBetween(adventure, you); adventure.joined(you); liftPockets(adventure, you, 30);
    for (const p of sewnBoard(id).pieces) adventure.give(you, { [p.item]: 1 });
    lay(adventure, you, sewnBoard(id));
    const first = boardOf(adventure, you), worn = wornOn(first), others = (['greatsword', 'acorn_maul', 'harvest_sickle', 'thorn_sword'] as const).filter(w => w !== worn.weapon);
    adventure.give(you, Object.fromEntries(others.map(w => [w, 1])));
    for (const weapon of [...others, ...others]) {
      wearAll(adventure, you, { ...worn, weapon });
      const now = boardOf(adventure, you);
      expect(wornOn(now).weapon, id).toBe(weapon);
      expect(settle(now, adventure.bag(you), wornOn(now), 30), id).toEqual(now);
      expect(now.spaces.length, id).toBe(first.spaces.length);
      // On a full board, one patch may find no place beside a weapon of another shape.
      expect(now.pieces.length, `${id} with ${weapon}`).toBeGreaterThanOrEqual(first.pieces.length - 1);
    }
    wearAll(adventure, you, worn);
    expect(pack(boardOf(adventure, you)), id).toEqual(pack(first));
  }
  SPIRIT.on = had;
});

it('the ghost of a bow hits no more enemies than its arrow could', () => {
  const lostWith = (weapon: NonNullable<Parameters<typeof boardOfFeel>[0]['weapon']>, mirror: boolean) => {
    const valley = LANDS['valley-1'](), land = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] };
    let now = 1e12;
    const world = new World(land), adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: () => 0.5, cleared() {}, keep: { thing() {}, thingGone() {}, bag() {}, recipe() {}, note() {} }, tell() {} }, true, true);
    const you = world.join('Ada', 0, { x: 87.5, z: 93.5, facing: 0 });
    prepareBetween(adventure, you); adventure.joined(you); liftPockets(adventure, you, 14); adventure.give(you, { [weapon]: 1, hand_mirror: 1 });
    lay(adventure, you, boardOfFeel({ weapon, offhand: null, pendant: null, boots: 'leather_boots', joints: {}, ways: mirror ? ['hand_mirror'] : [] })!);
    const spots = [[0, 2.5], [-0.8, 3], [0.8, 3]] as const, foes = spots.map(([x, z]) => spawnFoe(adventure, 'cub', you.x + x, you.z + z)!), lost = [0, 0, 0];
    for (let t = 0; t < 8000; t += STEP_MS) {
      now += STEP_MS;
      foes.forEach((foe, i) => { Object.assign(foe, { hp: 1e6, state: 'hurt', x: you.x + spots[i]![0], z: you.z + spots[i]![1] }); });
      if (t < 6000) adventure.receive(you, { t: 'ask', feature: 'combat', ask: { punch: 0, seen: now, at: [you.x, you.z + 2.5] } });
      world.step(STEP_MS); adventure.step();
      foes.forEach((foe, i) => { lost[i]! += 1e6 - foe.hp; });
    }
    return lost;
  };
  const sum = (l: number[]) => l.reduce((a, b) => a + b, 0), gain = (weapon: Parameters<typeof lostWith>[0]) => sum(lostWith(weapon, true)) / sum(lostWith(weapon, false)) - 1, { mirrors } = pieceOf('hand_mirror')!.change!({} as never);
  // With the newer gear bows need no quiver.
  SPIRIT.on = true;
  try { for (const weapon of ['willow_bow', 'ramhorn_bow'] as const) { const more = gain(weapon); expect(more, weapon).toBeGreaterThan(mirrors! * 0.4); expect(more, weapon).toBeLessThan(mirrors! * 1.3); } } finally { SPIRIT.on = false; }
});

it('Daisy Chains never set off each other, and nobody dashes without end with them', () => {
  SPIRIT.on = true;
  try {
    // Two in a circle, and one that hears only another one.
    expect(work(boardWith([['daisy_chain', 3, 3, 0], ['daisy_chain', 4, 3, 2]])).daisies).toEqual([]);
    expect(work(boardWith([['moonsliver', 4, 0, 0], ['lucky_penny', 3, 1, 0], ['daisy_chain', 3, 2, 1], ['daisy_chain', 3, 3, 1], ['leather_boots', 3, 4, 0]])).daisies).toEqual([]);

    const valley = LANDS['valley-1'](), land = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] };
    /** A minute of pressing everything as fast as it goes. Every hit is critical. */
    const minute = (board: 'daisies' | 'daisies_none') => {
      let now = 1e12; const went = new Map<number, number[]>(), dashes: number[] = [], shifts: number[] = [];
      const world = new World(land), adventure = new Adventure(world, NEW_ADVENTURE, {
        now: () => now, random: () => 0, cleared() {}, keep: { thing() {}, thingGone() {}, bag() {}, recipe() {}, note() {} },
        tell: message => { const { chain } = (message.t === 'news' && message.feature === 'between' ? message.news : {}) as { chain?: { from: number; ms?: number } }; if (chain?.ms) went.set(chain.from, [...(went.get(chain.from) ?? []), now]); },
      }, true, true);
      const you = world.join('Ada', 0, { x: 87.5, z: 93.5, facing: 0 });
      prepareBetween(adventure, you); adventure.joined(you); liftPockets(adventure, you, 14); lay(adventure, you, sewnBoard(board));
      USED.push((_, player, slot) => { if (player === you && slot === 'boots') dashes.push(now); if (player === you && slot === 'pendant') shifts.push(now); });
      const cub = spawnFoe(adventure, 'cub', you.x, you.z + 1)!; let seq = 0, side = 1;
      for (let t = 0; t < 60_000; t += STEP_MS) {
        now += STEP_MS; Object.assign(cub, { hp: 1e6, state: 'hurt', x: you.x, z: you.z + 1 });
        adventure.receive(you, { t: 'ask', feature: 'combat', ask: { punch: 0, seen: now } });
        adventure.receive(you, { t: 'ask', feature: 'abilities', ask: { press: 'pendant', dir: 0 } });
        if (you.charge >= 1) { side = -side; for (let dash = 1; dash <= 12; dash++) world.receive(you, ++seq, [{ dx: side, dz: 0, dash }]); }
        world.step(STEP_MS); adventure.step();
      }
      const mean = (all: readonly number[]) => (all.at(-1)! - all[0]!) / (all.length - 1), least = (all: readonly number[]) => Math.min(...all.slice(1).map((t, i) => t - all[i]!));
      return { went, dash: mean(dashes), shortest: least(dashes), shift: mean(shifts), quickest: least(shifts) };
    };
    const without = minute('daisies_none'), chained = minute('daisies');
    expect(without.went.size).toBe(0); expect(chained.went.size).toBe(2);
    expect(chained.dash).toBeLessThan(without.dash - 500); expect(chained.shortest).toBeGreaterThan(700);
    expect(chained.shift).toBeLessThan(without.shift - 1000); 
  } finally { SPIRIT.on = false; }
});

it('loses no patch when boards move over to loops or weapons change, and going back brings the same board back', () => {
  const was = SPIRIT.on, patches = (b: ReturnType<typeof sewnBoard>) => b.pieces.map(p => p.item).filter(item => !wornIn(item)).sort();
  SPIRIT.on = true;
  try {
    for (const id of ['best_sword', 'best_tank', 'best_archer', 'best_hammer', 'loops'] as const) {
      SPOTS.on = 'off'; const before = sewnBoard(id);
      SPOTS.on = 'weapon'; const now = resewn(before, 'off'), worn = wornOn(now);
      expect(patches(now)).toEqual(patches(before));
      for (const weapon of ['bellringer', 'nightglass_daggers', 'ramhorn_bow', 'moonsliver'] as const) {
        const next = regeared(now, [], { ...worn, weapon });
        expect(patches(next.board)).toEqual(patches(now));
        const lie = next.board.pieces.flatMap(cellsOf).map(String);
        expect(new Set(lie).size).toBe(lie.length);
        expect(regeared(next.board, next.layouts, worn).board).toEqual(now);
      }
    }
  } finally { SPOTS.on = 'off'; SPIRIT.on = was; }
});
