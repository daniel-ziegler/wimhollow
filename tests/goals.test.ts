// The goals on the screen: who gets them, and what stays after someone comes back.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE, type Note } from '../src/rules/adventure';
import { hasOrUsed } from '../src/client/goals';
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
    expect(first.last(ada)).toMatchObject({ read: true, won: false });
    expect(first.last(ben)).toMatchObject({ read: false, won: false });
    const next = start([...first.kept].filter(([key]) => key.startsWith('goals:')));
    expect(next.last(next.join('Ada'))).toMatchObject({ read: true, won: false });
  });
  it('stay dismissed for that person alone, also next time, and can be taken back', () => {
    const first = start(), ada = first.join('Ada'), ben = first.join('Ben');
    first.read(ada, { dismiss: 'farm.plant' }); first.read(ada, { dismiss: 'mount' }); first.read(ada, { restore: 'mount' });
    first.read(ada, { dismiss: 'x'.repeat(5000) }); first.read(ada, { dismiss: 7 });
    expect(first.last(ada)).toMatchObject({ dismissed: ['farm.plant'] });
    expect(first.last(ben)).not.toHaveProperty('dismissed');
    const next = start([...first.kept].filter(([key]) => key.startsWith('goals-dismissed:')));
    expect(next.last(next.join('Ada'))).toMatchObject({ dismissed: ['farm.plant'] });
  });
  it('never send someone to a boss that they have beaten, also once its pearl is used up', () => {
    const first = start(), ada = first.join('Ada'), ben = first.join('Ben');
    first.adventure.give(ada, { storm_pearl: 1 }); first.adventure.step();
    first.adventure.take(ada, { storm_pearl: 1 }); first.adventure.step();
    expect(first.last(ada)).toMatchObject({ storm: true });
    expect(first.last(ben)).not.toHaveProperty('storm');
    const next = start([...first.kept].filter(([key]) => key.startsWith('storm:')));
    expect(next.last(next.join('Ada'))).toMatchObject({ storm: true });
  });
  it('count a shield or staff that went into a better one', () => {
    expect(hasOrUsed({ silver_shield: 1 }, 'acorn_shield')).toBe(true);
    expect(hasOrUsed({ storm_staff: 1 }, 'bloom_staff')).toBe(true);
    expect(hasOrUsed({ thorn_sword: 1 }, 'acorn_shield')).toBe(false);
  });
});
