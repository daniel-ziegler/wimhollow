// What a dash sets off goes off once, where the dash ends, also at the water's edge, and shows when whoever dashed is seen to arrive.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { lay, liftPockets } from '../src/rules/features/patchwork';
import { boardOfFeel, feelOf } from '../src/rules/features/feel-try';
import { LANDS } from '../src/rules/lands';
import { World } from '../src/rules/world';
import { AtTip } from '../src/client/at-tip';
import { dashOf } from '../src/client/dash';
import { SPIRIT } from '../src/rules/spirit';
SPIRIT.on = true;
const valley = LANDS['valley-1'](); const { x: X, z: Z } = valley.spawn; const n = Math.floor(Z + 2);
const mapOf = (wall: boolean) => ({ ...valley, tiles: valley.tiles.map((_, i) => (wall && Math.floor(i / valley.size) >= n ? 'water' as const : 'grass' as const)), scenery: [] });
for (const wall of [false, true]) it(`sets off one ring where the dash ends${wall ? ', cut short by water' : ''}`, () => {
  let now = 1e12, seq = 0; const world = new World(mapOf(wall)), skip = () => {}, told: any[] = [];
  const a = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: () => 0.5, cleared: skip, tell: (m: any) => { if (m.t === 'news') told.push({ ...m, now }); }, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } }, true, true);
  const ada = world.join('Ada', 0, { x: X, z: Z, facing: 0 }); a.joined(ada);
  const board = boardOfFeel(feelOf({ weapon: 'moonsliver', offhand: null, pendant: 'white_pendant', boots: 'leather_boots', joints: {}, turns: ['radiance.boots'] } as never)!)!;
  const give: any = { needle: 1 }; for (const p of board.pieces) give[p.item] = (give[p.item] ?? 0) + 1; a.give(ada, give); liftPockets(a, ada, 60); lay(a, ada, board);
  const step = () => { now += STEP_MS; world.step(STEP_MS); a.step(); };
  for (let i = 0; i < 240; i++) step();
  const out: any[] = [];
  for (let d = 0; d < 2; d++) { ada.charge = 2; told.length = 0; const from = ada.z, t0 = now; for (let i = 1; i <= 4; i++) { world.receive(ada, ++seq, [{ dx: d ? 1 : 0, dz: d ? 0 : 1, dash: i }], 0); step(); } const ring = told.filter(m => m.feature === 'buckle'), tips = told.filter(m => m.feature === 'dash' && 'tip' in m.news); out.push({ rings: ring.length, tips: tips.length, at: ring[0]?.now - t0, off: Math.hypot(ring[0]?.news.x - ada.x, ring[0]?.news.z - ada.z), went: ada.z - from }); }
  for (const o of out) { expect(o.rings).toBe(1); expect(o.tips).toBe(1); expect(o.off).toBeLessThan(0.02); }
});
it('holds the ring until the tip of each dash, yours and a friend\'s, and never what says how things are now', () => {
  const game: any = { you: 1, worn: { boots: 'leather_boots' } }, tip = new AtTip(game), news = (feature: string, news: any) => ({ t: 'news', feature, news }) as any, d = dashOf(game), ring = news('buckle', {});
  d.given = { charges: 3, recharge: 1000 } as any; d.charge = 3;
  const go = (t: number) => { d.want(t); expect(d.start(t, { dx: 1, dz: 0 }, 0)).toBe(true); while (d.active) d.step(); };
  go(1000); go(1200); // the word on the first comes after the second began
  tip.keeps(news('dash', { tip: 1 }), 1260); expect(tip.keeps(ring, 1260)).toBe(false); tip.keeps(news('dash', { tipped: 1 }), 1260);
  tip.keeps(news('dash', { tip: 1 }), 1330); expect(tip.keeps(ring, 1330)).toBe(true); expect(tip.keeps(news('combat', { health: 3 }), 1330)).toBe(false); tip.keeps(news('dash', { tipped: 1 }), 1330);
  expect(tip.due(1399)).toHaveLength(0); expect(tip.due(1400)).toHaveLength(1);
  tip.keeps(news('dash', { dash: 2 }), 2000); tip.keeps(news('dash', { tip: 2 }), 2050); expect(tip.keeps(ring, 2050)).toBe(true); tip.keeps(news('dash', { tipped: 2 }), 2050);
  expect(tip.due(2324)).toHaveLength(0); expect(tip.due(2325)).toHaveLength(1);
});
