// Where wild enemies live: evenly over the whole land, each kind in its own way, and away from what has a purpose.
import { STRONGHOLD } from '../src/rules/features/hunts';
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { FEATURES } from '../src/rules/features';
import { densOf, harm, impsIn, spawnFoe } from '../src/rules/features/combat';
import { DENS } from '../src/rules/features/dens';
import { ownStepNote } from '../src/rules/features/guide-steps';
import { fightersIn } from '../src/rules/features/kinds/for-few';
import { toGrove } from '../src/rules/features/grove';
import { gardenAt, gardensIn } from '../src/rules/features/imps';
import { nextNight, phaseAt, ROUND_MS } from '../src/rules/daytime';
import { IMP_KIND_IDS } from '../src/rules/features/kinds';
import { CAMP_SITES } from '../src/rules/camps-land';
import { LANDS, WORLDS, STAYED } from '../src/rules/lands';
import { stormAt } from '../src/rules/features/tier-spread';
import { fromMountain } from '../src/rules/mountain';
import type { Player } from '../src/rules/world';
import { World } from '../src/rules/world';
import { RARE_DROPS } from '../src/rules/features/drops';
import { RARE_KINDS } from '../src/rules/features/rares';

const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
function world(seed = 1) {
  let now = 1e12, n = seed, imps: number[][] = [];
  const keep = () => {}, made = new World(LANDS[WORLDS.prototype]());
  const adventure = new Adventure(made, NEW_ADVENTURE, {
    now: () => now, random: () => (n = (n * 16807) % 2147483647) / 2147483647, cleared: keep,
    tell: m => { const news = m.t === 'news' && m.feature === 'combat' && (m.news as { imps?: number[][] }).imps; if (news) imps = news; },
    keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep },
  }, false);
  const ada = made.join('Ada', 0, { ...made.land.map.spawn, facing: 0 }); adventure.joined(ada);
  const run = (ms: number) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; FEATURES.combat.step!(adventure); } };
  return { adventure, ada, map: made.land.map, run, get imps() { return imps; } };
}

it('homes keep away from the start, the puzzles, the ruin, the boss and the chests, wherever chance puts them', () => {
  for (const seed of [1, 7, 99]) {
    const { map, adventure } = world(seed), homes = densOf(adventure).all, things = [...adventure.things.values()], gardens = gardensIn(things);
    for (const h of homes) {
      expect(far(h, map.spawn)).toBeGreaterThanOrEqual(DENS.start);
      expect(gardenAt(gardens, h)).toBe(null); expect(toGrove(map, h)).toBeGreaterThan(0);
      expect(far(h, map.boss!)).toBeGreaterThanOrEqual(DENS.boss); expect(far(h, map.keyChest!)).toBeGreaterThanOrEqual(DENS.chest);
      for (const t of things) if (t.kind === 'ruin') expect(far(h, t)).toBeGreaterThanOrEqual(DENS.ruin);
    }
  }
});

it('on the land of new worlds every kind can have a home, and nobody lives on the ways to the shrine beyond Thistle Down', () => {
  const keep = () => {};
  for (const seed of [1, 7]) {
    let n = seed;
    const adventure = new Adventure(new World(LANDS[WORLDS.divided]()), structuredClone(NEW_ADVENTURE), { now: () => 1e12, random: () => (n = (n * 16807) % 2147483647) / 2147483647, cleared: keep, tell: keep, keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep } }, false, true, true), homes = densOf(adventure);
    // One that lives nowhere by itself, such as the Snare imp, once stopped all enemies when it led a home.
    for (const kind of IMP_KIND_IDS) expect(homes['habit']({ kind, inHollow: false }).group.length, kind).toBeGreaterThan(0);
    for (const home of homes.all) {
      expect(homes['size'](home), home.kind).toBeGreaterThan(0);
      if (home.post) continue;
      expect(homes['toShrine'](home), `${home.kind} at ${home.x}, ${home.z}`).toBeGreaterThanOrEqual(home.big ? DENS.strongShrine : DENS.shrine);
    }
  }
}, 120_000);

it('only homes near someone are lived in, and beaten ones fill up again after a while', () => {
  const w = world(), homes = densOf(w.adventure).all, home = homes.filter(h => h.kind === 'imp').at(-1)!;
  w.run(1000);
  expect(home.used).toBe(false);
  w.ada.x = home.x + 20; w.ada.z = home.z; w.run(1000);
  const near = () => w.imps.filter(i => far({ x: i[1]!, z: i[2]! }, home) < 9 && IMP_KIND_IDS[i[8]!] === 'imp').length, many = home.left;
  expect(near()).toBe(many);
  // All of them are beaten.
  for (let i = 0; i < many; i++) densOf(w.adventure).beaten(home);
  expect(home.left).toBe(0);
  w.ada.x = w.map.spawn.x; w.ada.z = w.map.spawn.z; w.run(500);
  w.ada.x = home.x + 20; w.ada.z = home.z; w.run(1000);
  expect(near()).toBe(0);
  w.run(DENS.back);
  expect(near()).toBeGreaterThan(0);
});

it('nobody grows beside what people built', () => {
  const w = world(), home = densOf(w.adventure).all.find(h => h.kind === 'imp')!;
  w.ada.x = 1; w.ada.z = 1;
  w.adventure.add('workbench', home.x, home.z);
  w.ada.x = home.x + 20; w.ada.z = home.z; w.run(1000);
  expect(home.used).toBe(false);
  expect(spawnFoe(w.adventure, 'imp', home.x + 2, home.z)).not.toBe(null);
});

it('a stronghold gives its prize once, to everyone who helped with any of it, and its leader comes only once', () => {
  let now = 1e12, n = 5;
  const keep = () => {}, made = new World(LANDS[WORLDS.divided]()), adventure = new Adventure(made, NEW_ADVENTURE, { now: () => now, random: () => (n = (n * 16807) % 2147483647) / 2147483647, cleared: keep, tell: keep, keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep } }, true, true);
  adventure.remember('guide:step', 99); adventure.remember('seamantis:back', 1); adventure.remember('bellwether:back', 1);
  const dens = densOf(adventure).finish(), home = dens.bigOnes().find(d => !d.post)!, many = dens.strong(home)!.length, [ada, ben, cat] = ['Ada', 'Ben', 'Cat'].map(name => { const p = made.join(name, 0); adventure.joined(p); return p; }) as [Player, Player, Player];
  const go = (away: number) => { for (const p of [ada, ben, cat]) adventure.moveTo(p, home.x + away, home.z); }, run = (ms: number) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; FEATURES.combat.step!(adventure); } }, here = () => [...impsIn(adventure).values()].filter(i => i.troupe.band === home && i.state !== 'dead'), ranks = () => here().map(i => i.rank).sort((a, b) => a - b);
  // Something that no enemy ever drops stands for the prize, whatever it is at the moment.
  STRONGHOLD.prize = STRONGHOLD.champion = ['golden_silk'];
  const beat = (by: Player, some: number) => { for (const imp of here().slice(0, some)) for (let i = 0; i < 500 && imp.state !== 'dead'; i++) harm(adventure, by, imp, 500); }, prizes = () => [ada, ben, cat].map(p => adventure.bag(p).golden_silk ?? 0);
  go(20); run(1000); expect(here()).toHaveLength(many);
  const best = ranks().at(-1)!;
  // Ben beats the leader and one more, all leave, and what is left has no other leader.
  beat(ben, 2); expect(prizes()).toEqual([0, 0, 0]);
  go(200); run(30_000); go(20); run(1000); expect(here()).toHaveLength(many - 2); expect(ranks().at(-1)).toBeLessThan(best);
  beat(ada, many); expect(prizes()).toEqual([1, 1, 0]);
  // The day in between is skipped, to save time.
  go(200); run(1000); now += ROUND_MS; run(1000); go(22); run(1000); expect(here()).toHaveLength(many);
  beat(cat, many); expect(prizes()).toEqual([1, 1, 1]);
  // The world wakes up again before the night, with everyone's notes: it is still beaten.
  const again = new Adventure(new World(LANDS[WORLDS.divided]()), { ...NEW_ADVENTURE, notes: adventure.noted('stronghold:').map(id => [`stronghold:${id}`, adventure.recall(`stronghold:${id}`)!]) }, { now: () => now, random: () => (n = (n * 16807) % 2147483647) / 2147483647, cleared: keep, tell: keep, keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep } }, true, true), woken = densOf(again).finish().all.filter(d => d.big && d.due > now);
  expect(woken).toHaveLength(1); expect(woken[0]!.region).toBe(home.region); expect(phaseAt(woken[0]!.due)).toMatchObject({ phase: 'night', passed: 0 });
}, 120_000);

it('a half beaten camp is whole again once night falls, but never where somebody could see it', () => {
  // Shortly before a night.
  let now = nextNight(1e12) - 60_000, n = 9;
  const keep = () => {}, made = new World(LANDS[WORLDS.divided]()), adventure = new Adventure(made, NEW_ADVENTURE, { now: () => now, random: () => (n = (n * 16807) % 2147483647) / 2147483647, cleared: keep, tell: keep, keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep } }, true, true);
  adventure.remember('guide:step', 99);
  const dens = densOf(adventure).finish(), home = dens.all.find(d => d.crew && !d.big && !d.onMountain && !dens.all.some(o => o !== d && far(o, d) < 30))!, ada = made.join('Ada', 0); adventure.joined(ada);
  const go = (away: number) => { adventure.moveTo(ada, home.x + away, home.z); }, run = (ms: number) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; FEATURES.combat.step!(adventure); } }, here = () => [...impsIn(adventure).values()].filter(i => i.troupe.band === home && i.state !== 'dead');
  go(25); run(1000); const many = here().length; expect(many).toBeGreaterThan(1);
  const [one] = here(); for (let i = 0; i < 500 && one!.state !== 'dead'; i++) harm(adventure, ada, one!, 500);
  for (const imp of here()) imp.target = null;
  go(15); expect(here()).toHaveLength(many - 1);
  now = home.due - 1000; go(25); run(500); expect(here()).toHaveLength(many - 1);
  now = home.due; go(15); run(200); expect(here().length).toBeLessThan(many);
  // How many live there is up to chance each time, so what counts is that they are new and all of them.
  const old = here(); for (const imp of old) imp.target = null;
  go(25); run(1000); expect(old.length).toBeGreaterThan(0); expect(here().some(imp => old.includes(imp))).toBe(false); expect(here()).toHaveLength(home.left); expect(home.short).toBe(false);
}, 60_000);

it('the villages of the imps stand only in worlds that began with them, and an older world keeps its camps and all their homes', () => {
  const keep = () => {}, begun = (notes: [string, true][], map = LANDS[WORLDS.divided]()) => {
    let n = 9;
    const adventure = new Adventure(new World(map), { ...structuredClone(NEW_ADVENTURE), notes }, { now: () => 1e12, random: () => (n = (n * 16807) % 2147483647) / 2147483647, cleared: keep, tell: keep, keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep } }, true, true);
    return { homes: densOf(adventure).finish().all.filter(d => d.region?.id === 'camp'), huts: adventure.thingsOf('landmark').filter(t => t.state.look === 'hut').length };
  };
  const now = begun([]), before = begun([['regions:camp', true], ['regions:camp2', true]], LANDS[STAYED]());
  expect(now.huts).toBeGreaterThan(1); expect(now.homes.length).toBeGreaterThan(2); expect(now.homes.every(d => d.stays)).toBe(true);
  expect(before.huts).toBe(0); expect(before.homes.length).toBeGreaterThan(3); expect(before.homes.some(d => d.stays)).toBe(false);
}, 120_000);

it('of each rare enemy only one is there, in another area each night, and it gives its rare thing once a night', () => {
  let now = nextNight(1e12) + 1000, n = 5;
  const keep = () => {}, begin = (notes: typeof NEW_ADVENTURE.notes = []) => {
    const made = new World(LANDS[WORLDS.divided]()), adventure = new Adventure(made, { ...structuredClone(NEW_ADVENTURE), notes }, { now: () => now, random: () => (n = (n * 16807) % 2147483647) / 2147483647, cleared: keep, tell: keep, keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep } }, true, true);
    adventure.remember('guide:step', 99);
    const ada = made.join('Ada', 0); adventure.joined(ada);
    return { adventure, ada, dens: densOf(adventure).finish() };
  };
  let w = begin();
  const run = (ms: number) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; FEATURES.combat.step!(w.adventure); } };
  const there = (kind: string, home: { x: number; z: number }) => { w.adventure.moveTo(w.ada, 5, 5); run(500); w.adventure.moveTo(w.ada, home.x + 20, home.z); run(1000); return [...impsIn(w.adventure).values()].filter(i => i.kind === kind && i.state !== 'dead' && far(i, home) < 12); };
  for (const kind of RARE_KINDS) {
    const homes = w.dens.all.filter(d => d.rare === kind), first = w.dens.rareHome(kind)!, item = RARE_DROPS[kind], has = () => w.adventure.bag(w.ada)[item] ?? 0;
    expect(homes.length, kind).toBeGreaterThan(2);
    for (const home of homes) expect(there(kind, home), kind).toHaveLength(home === first ? 1 : 0);
    // All of its parts have to go. The last one brings the find, and only once.
    const had = has();
    there(kind, first);
    for (let i = 0; i < 4000 && [...impsIn(w.adventure).values()].some(o => o.kind === kind && o.state !== 'dead'); i++) { for (const imp of impsIn(w.adventure).values()) if (imp.kind === kind && imp.state !== 'dead') harm(w.adventure, w.ada, imp, 500); run(STEP_MS); }
    expect(has() - had, kind).toBe(1);
    expect(there(kind, first), kind).toHaveLength(0);
  }
  // A world that starts again before the next night doesn't bring them back, and the next night they are somewhere else.
  w = begin(w.adventure.noted('rare:').map(id => [`rare:${id}`, w.adventure.recall(`rare:${id}`)!]));
  for (const kind of RARE_KINDS) { const home = w.dens.rareHome(kind)!; expect(there(kind, home), kind).toHaveLength(0); }
  const before = RARE_KINDS.map(kind => w.dens.rareHome(kind)!);
  now = nextNight(now) + 1000;
  RARE_KINDS.forEach((kind, i) => { const home = w.dens.rareHome(kind)!; expect(home).not.toBe(before[i]); expect(there(kind, home), kind).toHaveLength(1); });
}, 120_000);

it('the high mountain grows harder only for those who have beaten the Tollstorm, because the way to it goes over there', () => {
  const made = new World(LANDS[WORLDS.divided]()), keep = () => {}, adventure = new Adventure(made, NEW_ADVENTURE, { now: () => 1e12, random: () => 0.5, cleared: keep, tell: keep, keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep } }, true, true);
  const peak = fromMountain(-60.2, -255), foot = fromMountain(-19.7, -37.9), ada = made.join('Ada', 0, { ...peak, facing: 0 }); adventure.joined(ada);
  expect(stormAt(adventure, peak)).toBe(0);
  adventure.give(ada, { storm_pearl: 1 });
  expect([stormAt(adventure, peak), stormAt(adventure, foot)]).toEqual([3, 0]);
  // A camp up there has its own strength and XP, so its enemies don't count as wild ones.
  const camp = CAMP_SITES.find(c => c.id === 'frozen')!; expect(made.land.map.camps).toContain(camp); expect(stormAt(adventure, camp)).toBe(0);
  const ben = made.join('Ben', 1, { ...peak, facing: 0 }); adventure.joined(ben);
  expect(stormAt(adventure, peak)).toBe(0);
});

it('a rare enemy that somebody still has beside them at nightfall is not at its next home too', () => {
  const keep = () => {};
  let now = nextNight(1e12) + 1000, n = 5;
  const made = new World(LANDS[WORLDS.divided]()), adventure = new Adventure(made, structuredClone(NEW_ADVENTURE), { now: () => now, random: () => (n = (n * 16807) % 2147483647) / 2147483647, cleared: keep, tell: keep, keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep } }, true, true);
  adventure.remember('guide:step', 99);
  const [ada, bo] = ['Ada', 'Bo'].map(name => { const player = made.join(name, 0); adventure.joined(player); return player; }) as [Player, Player], dens = densOf(adventure).finish();
  const run = (ms: number) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; FEATURES.combat.step!(adventure); } }, alive = (kind: string) => new Set([...impsIn(adventure).values()].filter(i => i.kind === kind && i.state !== 'dead').map(i => i.troupe.band)).size;
  const kind = RARE_KINDS[0]!, old = dens.rareHome(kind)!;
  adventure.moveTo(bo, 5, 5); adventure.moveTo(ada, old.x + 20, old.z); run(1000);
  expect(alive(kind), kind).toBe(1);
  now = nextNight(now) + 1000;
  const next = dens.rareHome(kind)!;
  expect(next).not.toBe(old);
  adventure.moveTo(bo, next.x + 20, next.z); run(1000);
  expect(alive(kind), kind).toBe(1);
  // Once nobody is near the old one any more, it is where it belongs.
  adventure.moveTo(ada, 5, 5); run(1000);
  expect([...impsIn(adventure).values()].some(i => i.kind === kind && far(i, next) < 12), kind).toBe(true);
}, 120_000);

it('a camp is smaller and weaker for somebody alone, grows once a friend is in the world, and never changes in the middle of a fight', () => {
  let now = 1e12, n = 11;
  const keep = () => {}, made = new World(LANDS[WORLDS.divided]());
  const adventure = new Adventure(made, NEW_ADVENTURE, { now: () => now, random: () => (n = (n * 16807) % 2147483647) / 2147483647, cleared: keep, tell: keep, keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep } }, false, true);
  const ada = made.join('Ada', 0), run = (ms: number) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; FEATURES.combat.step!(adventure); } };
  adventure.joined(ada);
  const dens = densOf(adventure), camp = dens.all.find(d => d.crew && !d.big && !d.post && !d.hunt && !d.onMountain)!, here = () => [...impsIn(adventure).values()].filter(i => i.troupe.band === camp && i.state !== 'dead');
  const stand = (away: number) => { ada.x = camp.x + away; ada.z = camp.z; };
  stand(26); run(500);
  const alone = here();
  expect(alone.length).toBeGreaterThan(0); expect(alone.length).toBeLessThanOrEqual(3);
  for (const imp of alone) expect(imp.fit?.most).toBe(1);
  // A friend comes while they fight: the same enemies stay, as they were.
  alone[0]!.target = ada.id;
  const ben = made.join('Ben', 0); adventure.joined(ben); run(STEP_MS);
  expect(here().map(i => i.id)).toEqual(alone.map(i => i.id)); expect(here()[0]!.fit?.most).toBe(1);
  // Once that is over and nobody is close, they are as many and as strong as for two.
  for (const imp of here()) { imp.target = null; imp.state = 'idle'; }
  stand(30); run(500);
  const both = here();
  expect(both.length).toBeGreaterThan(0); expect(both.some(i => alone.includes(i))).toBe(false); expect(both.every(i => !i.fit)).toBe(true);
  // And they stay from then on.
  run(1000); expect(here().map(i => i.id)).toEqual(both.map(i => i.id));
});

it('friends who are still on their first trail count in fights only while everyone is on it', () => {
  const keep = () => {}, made = new World(LANDS[WORLDS.divided]());
  const adventure = new Adventure(made, NEW_ADVENTURE, { now: () => 1e12, random: () => 0.5, cleared: keep, tell: keep, keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep } }, false, true, true);
  const [ada, ben] = ['Ada', 'Ben'].map(name => { const one = made.join(name, 0); adventure.joined(one); return one; });
  expect(fightersIn(adventure)).toBe(2);
  adventure.remember(ownStepNote(adventure.key(ada!)), 'sew');
  expect(fightersIn(adventure)).toBe(1);
  adventure.remember(ownStepNote(adventure.key(ben!)), 'sew');
  expect(fightersIn(adventure)).toBe(2);
});
