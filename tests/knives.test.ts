// The Silver Throwing Knives (features/offhands.ts): none may get lost for good, and nobody may ever have more than four.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { spawnFoe } from '../src/rules/features/combat';
import { KNIVES, type OffhandNews } from '../src/rules/features/offhands';
import { boardFor, prepareOffhands } from '../src/rules/features/offhands-try';
import { lay, liftPockets } from '../src/rules/features/patchwork';
import { LANDS } from '../src/rules/lands';
import { World } from '../src/rules/world';

it('every knife comes back: from an enemy after a while or when it dies, and from the ground by walking there or by itself', () => {
  const valley = LANDS['valley-1'](), land = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] };
  let now = 1e12, left = 0, lies = { x: 0, z: 0 }, held = true;
  const world = new World(land), adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: () => 0.5, cleared() {}, keep: { thing() {}, thingGone() {}, bag() {}, recipe() {}, note() {} },
    tell: message => { if (message.t !== 'news' || message.feature !== 'offhands') return; const news = message.news as unknown as OffhandNews; if (news.t === 'knives') left = news.left; if (news.t === 'lies') lies = news; },
  }, true, true);
  const you = world.join('Ada', 0, { x: 87.5, z: 93.5, facing: 0 });
  prepareOffhands(adventure, you); adventure.joined(you); liftPockets(adventure, you, 7);
  lay(adventure, you, boardFor({ offhand: 'silver_knives', weapon: 'thorn_sword', pendant: null, patch: null }));
  const cub = spawnFoe(adventure, 'cub', you.x, you.z + 1.2)!; cub.hp = 1e6;
  const run = (ms: number) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; if (held) Object.assign(cub, { state: 'hurt', x: you.x, z: you.z + 1.2 }); world.step(STEP_MS); adventure.step(); } };
  const toss = (dir: number) => { adventure.receive(you, { t: 'ask', feature: 'abilities', ask: { press: 'offhand', dir, x: you.x + Math.sin(dir), z: you.z + Math.cos(dir) } }); run(700); };
  expect(left).toBe(KNIVES.most);
  run(500);
  for (let i = 0; i <= KNIVES.most; i++) toss(0);
  expect(left).toBe(0);
  run(KNIVES.lies);
  expect(left).toBe(KNIVES.most);
  for (let i = 0; i < KNIVES.most; i++) toss(0);
  expect(left).toBe(0);
  cub.hp = 0.1; held = false;
  for (let i = 0; i < 3; i++) { adventure.receive(you, { t: 'ask', feature: 'combat', ask: { punch: 0, seen: now } }); run(700); }
  expect(left).toBe(KNIVES.most);
  toss(Math.PI);
  expect(left).toBe(KNIVES.most - 1);
  run(KNIVES.lies);
  expect(left).toBe(KNIVES.most);
  toss(Math.PI); adventure.moveTo(you, lies.x, lies.z); run(100);
  expect(left).toBe(KNIVES.most);
});
