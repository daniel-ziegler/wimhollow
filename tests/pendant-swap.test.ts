// Today's pendants become the ones with one strong ability (rules/features/pendant-swap.ts). It is off in the game, so this file turns it on for itself, and looks first that an older save stays as it is while it is off.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { wornBy } from '../src/rules/features/gear';
import { boardOf } from '../src/rules/features/patchwork';
import { bringsFor, letPick } from '../src/rules/features/pendant-swap';
import { usePowers } from '../src/rules/features/powers';
import { contents } from '../src/rules/features/storage';
import type { ItemId } from '../src/rules/items';
import { LANDS, WORLDS } from '../src/rules/lands';
import { seeded } from '../src/rules/map';
import type { Thing } from '../src/rules/things';
import { World } from '../src/rules/world';

type Saved = ConstructorParameters<typeof Adventure>[1];
/** A world that writes down what it saves, as the server does, so that it can be opened again. */
function open(saved: Saved) {
  let now = 1e12;
  const skip = () => {}, bags = new Map(saved.bags.map(([who, item, count]) => [`${who} ${item}`, [who, item, count] as [string, ItemId, number]])), things = new Map(saved.things.map(t => [t.id, t])), recipes = new Set(saved.recipes), notes = new Map(saved.notes);
  const world = new World(LANDS[WORLDS.divided]()), adventure = new Adventure(world, structuredClone(saved), {
    now: () => now, moment: () => 0, random: seeded(1), failed: (_, error) => { throw error; }, cleared: skip, felled: skip, grown: skip, tell: skip,
    keep: {
      thing: (t: Thing) => { things.set(t.id, structuredClone(t)); }, thingGone: (id: number) => { things.delete(id); }, recipe: id => { recipes.add(id); }, note: (key, value) => { notes.set(key, structuredClone(value)); },
      bag: (who, item, left) => { if (left > 0) bags.set(`${who} ${item}`, [who, item, left]); else bags.delete(`${who} ${item}`); },
    },
  }, false, true, true);
  const run = (ms: number) => { for (let t = 0; t < ms; t += 50) { now += 50; world.step(50); adventure.step(); } };
  return { adventure, world, run, save: (): Saved => structuredClone({ ...saved, things: [...things.values()], bags: [...bags.values()], recipes: [...recipes], notes: [...notes], nextThing: 1 + Math.max(saved.nextThing, ...things.keys()) }) };
}
const pendantsIn = (saved: Saved) => JSON.stringify(saved).match(/(blue|yellow|white|rush|gather|leap)_pendant/g)?.length ?? 0;
const NEWER = /(rush|gather|leap|banner|giant|vanish)_pendant|pendants:/;

it('turns each pendant into its new one everywhere, and touches nothing while it is off', () => {
  const first = open(NEW_ADVENTURE), a = first.adventure, you = first.world.join('You', 0);
  // Somebody past the first trail, who wears the blue one on their patchwork and carries the yellow one.
  a.give(you, { needle: 1, thorn_sword: 1, blue_pendant: 1, lucky_penny: 1 }); a.joined(you); first.run(1500);
  a.give(you, { yellow_pendant: 1 }); a.learn('blue_pendant'); first.run(1500);
  const chest = a.add('storage_chest', you.x + 3, you.z, { white_pendant: 2, stone: 5 }), pile = a.add('loot', you.x + 6, you.z, { item: 'yellow_pendant', count: 1, placed: true });
  expect(wornBy(a, you).pendant).toBe('blue_pendant');
  const was = boardOf(a, you).pieces, old = first.save();
  expect(was.some(p => p.item === 'blue_pendant')).toBe(true); expect(pendantsIn(old)).toBeGreaterThan(4);

  // Off: the same save, opened and played again, has the same pendants in the same places.
  const off = open(old), me = off.world.join('You', 0); off.adventure.joined(me); off.run(2500);
  expect(JSON.stringify(off.save())).not.toMatch(NEWER);
  expect(wornBy(off.adventure, me).pendant).toBe('blue_pendant'); expect(boardOf(off.adventure, me).pieces).toEqual(was);
  expect(bringsFor(off.adventure, me, 'blue_pendant')).toEqual({ pendant: null, pick: false });

  usePowers(true);
  const on = open(old), b = on.adventure, now = on.world.join('You', 0); b.joined(now); on.run(2500);
  expect(b.bag(now)).toMatchObject({ gather_pendant: 1, rush_pendant: 1 }); expect(b.bag(now).blue_pendant ?? b.bag(now).yellow_pendant).toBeUndefined();
  expect(wornBy(b, now).pendant).toBe('gather_pendant');
  expect(boardOf(b, now).pieces).toEqual(was.map(p => (p.item === 'blue_pendant' ? { ...p, item: 'gather_pendant' } : p)));
  expect(b.hasLearned(now, 'gather_pendant') && b.hasLearned(now, 'rush_pendant')).toBe(true); expect(b.hasLearned(now, 'blue_pendant')).toBe(false);
  expect(contents(b.things.get(chest.id)!)).toMatchObject({ leap_pendant: 2, stone: 5 }); expect(b.things.get(pile.id)?.state.item).toBe('rush_pendant');
  // Opened once more, nothing comes twice, and whoever had their boss's pendant gets no patch for beating it again.
  const again = open(on.save()), me2 = again.world.join('You', 0); again.adventure.joined(me2); again.run(2500);
  expect(again.adventure.bag(me2)).toEqual(b.bag(now)); expect(wornBy(again.adventure, me2).pendant).toBe('gather_pendant');
  expect(bringsFor(again.adventure, me2, 'blue_pendant')).toEqual({ pendant: null, pick: false });

  // Somebody new gets a patch to pick from each boss, once.
  const friend = again.world.join('Friend', 1); again.adventure.joined(friend);
  expect(bringsFor(again.adventure, friend, 'yellow_pendant')).toEqual({ pendant: null, pick: true });
  letPick(again.adventure, friend, 'yellow_pendant');
  expect(bringsFor(again.adventure, friend, 'yellow_pendant').pick).toBe(false); expect(bringsFor(again.adventure, friend, 'blue_pendant').pick).toBe(true);
});
