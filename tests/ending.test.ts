// The ending screen: who gets it, how often, and that nothing hurts them while they look at it.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE, type Note } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { hurtPlayer } from '../src/rules/features/combat';
import { endToad, hitToad, TOAD, wakeToad } from '../src/rules/features/toad';
import { LANDS } from '../src/rules/lands';
import type { ServerMessage } from '../src/rules/protocol';
import { World, type Player } from '../src/rules/world';

const valley = LANDS['valley-1'](), OPEN = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] };
function start(notes: [string, Note][] = []) {
  const world = new World(OPEN), shown: (Player | undefined)[] = [], kept = new Map(notes), skip = () => {};
  let now = 1e12;
  const adventure = new Adventure(world, { ...NEW_ADVENTURE, notes }, {
    now: () => now, random: () => 0.5, cleared: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: (key, value) => { kept.set(key, value); } },
    tell: (m: ServerMessage, to) => { if (m.t === 'news' && m.feature === 'ending' && (m.news as { t: string }).t === 'won') shown.push(to); },
  }, true);
  const step = (count: number) => { for (let i = 0; i < count; i++) { now += STEP_MS; world.step(STEP_MS); adventure.step(); } };
  const join = (name: string) => { const player = world.join(name, 0, { ...OPEN.spawn, facing: 0 }); adventure.joined(player); return player; };
  const win = (...players: Player[]) => { endToad(adventure); wakeToad(adventure, { x: OPEN.spawn.x, z: OPEN.spawn.z + 6 }, true); for (const p of players) hitToad(adventure, p, 1, 0); hitToad(adventure, players[0]!, 1e5, 0); step(TOAD.beaten * 20 + 1); };
  const goOn = (player: Player) => adventure.receive(player, { t: 'ask', feature: 'outfits', ask: { choose: 'moonmoth' } });
  return { world, adventure, shown, kept, step, join, win, goOn };
}

describe('the ending', () => {
  it('comes to everyone who hit the Wartlock, and only the first time', () => {
    const { shown, join, win, goOn } = start(), ada = join('Ada'), ben = join('Ben');
    join('Eve');
    win(ada, ben);
    expect(shown).toEqual([ada, ben]);
    goOn(ada); goOn(ben);
    win(ada, ben);
    expect(shown).toHaveLength(2);
  });
  it('keeps them from harm until they go on, and a moment longer', () => {
    const { adventure, step, join, win, goOn } = start(), ada = join('Ada'), eve = join('Eve');
    win(ada); step(600);
    expect(hurtPlayer(adventure, ada, 20, 0)).toBe(false);
    expect(hurtPlayer(adventure, eve, 20, 0)).toBe(true);
    goOn(ada);
    expect(hurtPlayer(adventure, ada, 20, 0)).toBe(false);
    step(60);
    expect(hurtPlayer(adventure, ada, 20, 0)).toBe(true);
  });
  it('waits for someone who left without closing it', () => {
    const first = start();
    first.win(first.join('Ada'));
    const next = start([...first.kept]), ada = next.join('Ada');
    expect(next.shown).toEqual([ada]);
    next.goOn(ada);
    const last = start([...next.kept]);
    last.join('Ada');
    expect(last.shown).toEqual([]);
  });
});
