// The free alpha: people pick what they say to the moth and the heron. Whoever picks can always finish the story, and nobody can pick what isn't offered.
import { afterAll, beforeAll, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { FOLK, folkPlaces, type FolkName } from '../src/rules/features/folk';
import { choiceOf } from '../src/rules/folk/choices';
import { keptOf } from '../src/rules/folk/talks';
import { LANDS } from '../src/rules/lands';
import type { ClientMessage } from '../src/rules/protocol';
import { World } from '../src/rules/world';

// Off in the game for now, but it has to work once it is switched on again.
const was = FOLK.on;
beforeAll(() => { FOLK.on = true; });
afterAll(() => { FOLK.on = was; });

it('lets whoever picks at random get the lantern, and asks nobody', () => {
  const map = LANDS['gear-2'](), world = new World(map), skip = () => {};
  let roll = 7, asked = 0;
  const random = () => (roll = (roll * 16807) % 2147483647) / 2147483647;
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => 1e12, random, cleared: skip, tell: skip, think: () => { asked++; }, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } }, true, true);
  for (let n = 0; n < 40; n++) {
    const player = world.join(`P${n}`, 0, { ...map.spawn, facing: 0 }), key = adventure.key(player), { homes } = folkPlaces(map);
    adventure.joined(player);
    let can: Record<FolkName, string[]> = { moth: [], heron: [] };
    const tell = adventure.news.bind(adventure);
    adventure.news = (feature, news, to) => { if (feature === 'folk' && to === player) can = { moth: (news as any).moth.can, heron: (news as any).heron.can }; tell(feature, news, to); };
    const ask = (what: Record<string, unknown>) => adventure.receive(player, { t: 'ask', feature: 'folk', ask: what } as Extract<ClientMessage, { t: 'ask' }>);
    ask({ to: 'heron', picks: 'h-lead' });
    let turns = 0;
    for (; turns < 400 && keptOf(adventure, key).stage === 'before'; turns++) {
      const who: FolkName = random() < 0.5 ? 'moth' : 'heron';
      Object.assign(player, homes[who]);
      ask({ meets: who });
      expect(can[who].length).toBeGreaterThan(1);
      expect(can[who].every(id => choiceOf(id))).toBe(true);
      ask({ to: who, picks: can[who][Math.floor(random() * can[who].length)] });
    }
    expect(turns).toBeGreaterThan(5);
    expect(['promised', 'lent']).toContain(keptOf(adventure, key).stage);
    adventure.news = tell;
  }
  expect(asked).toBe(0);
});
