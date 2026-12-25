// The goals on the screen: who gets them, and what stays after someone comes back.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE, type Note } from '../src/rules/adventure';
import { finish } from '../src/rules/features/ending';
import { fromRuin, ruinOf } from '../src/rules/features/ruin';
import { LANDS } from '../src/rules/lands';
import type { ServerMessage } from '../src/rules/protocol';
import { World, type Player } from '../src/rules/world';

function start(notes: [string, Note][] = []) {
  const world = new World(LANDS['forest-3']()), kept = new Map(notes), heard = new Map<Player, Note[]>(), skip = () => {};
  const adventure = new Adventure(world, { ...NEW_ADVENTURE, notes }, {
    now: () => 1e12, random: () => 0.5, cleared: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: (key, value) => { kept.set(key, value); } },
    tell: (m: ServerMessage, to) => { if (m.t === 'news' && m.feature === 'goals') heard.set(to!, [...(heard.get(to!) ?? []), m.news]); },
  }, true);
  const join = (name: string, away = 2) => { const player = world.join(name, 0, { ...fromRuin(ruinOf(world.land.things.values())!, 0, away), facing: 0 }); adventure.joined(player); adventure.step(); return player; };
  const read = (player: Player, ask: Record<string, unknown> = { read: true }) => { adventure.receive(player, { t: 'ask', feature: 'goals', ask }); adventure.step(); };
  return { adventure, kept, join, read, last: (player: Player) => heard.get(player)!.at(-1), count: (player: Player) => heard.get(player)!.length };
}

describe('the goals', () => {
  it('come to whoever read the tablet, and are still there next time', () => {
    const first = start(), ada = first.join('Ada'), ben = first.join('Ben');
    first.read(ada);
    expect(first.last(ada)).toEqual({ read: true, won: false });
    expect(first.last(ben)).toEqual({ read: false, won: false });
    const next = start([...first.kept].filter(([key]) => key.startsWith('goals:')));
    expect(next.last(next.join('Ada'))).toEqual({ read: true, won: false });
  });
  it('need someone near the tablet, and a proper message', () => {
    const { join, read, last } = start(), far = join('Ada', 40), near = join('Ben');
    read(far); read(near, { read: 1 });
    expect([last(far), last(near)]).toEqual([{ read: false, won: false }, { read: false, won: false }]);
  });
  it('say so once the Wartlock is beaten, also when that was long ago', () => {
    const { adventure, join, read, last, count } = start(), ada = join('Ada'), ben = join('Ben');
    read(ada); finish(adventure, ada); adventure.give(ben, { spark: 1 }); adventure.step(); adventure.step();
    expect(last(ada)).toEqual({ read: true, won: true });
    expect(last(ben)).toEqual({ read: false, won: true });
    expect(count(ada)).toBe(3);
  });
  it('go away when what is saved about them is cleared', () => {
    const { adventure, join, read, last } = start(), ada = join('Ada');
    read(ada); adventure.remember('goals:ada', null); adventure.step();
    expect(last(ada)).toEqual({ read: false, won: false });
  });
});
