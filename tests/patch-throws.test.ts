// What a patch throws with a blow, such as a Fireball or knives, leaves with that blow, at full speed and straight on. Tobias sent back two versions in which some of them appeared first and then went looking for an enemy.
import { describe, expect, it } from 'vitest';
import { flight, goneIn, spotOf, upTo } from '../src/client/flight';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { prepareBetween } from '../src/rules/features/between-try';
import { spawnFoe, STRUCK } from '../src/rules/features/combat';
import { sewnBoard, SEWN_IDS } from '../src/rules/features/feel-try';
import { FIREBALL } from '../src/rules/features/fireball';
import { FLUNG } from '../src/rules/features/flung';
import { wrap } from '../src/rules/features/imps';
import { FAN } from '../src/rules/features/offhands';
import { lay, liftPockets } from '../src/rules/features/patchwork';
import { LANDS } from '../src/rules/lands';
import { World } from '../src/rules/world';

type News = { t: string; id: number; way: number; dir: number; x: number; z: number; flung?: true };
const valley = LANDS['valley-1'](), LAND = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] };
/** Where the enemies are, one after the other, at a time in seconds. The first one is who gets struck. */
const CASES: Record<string, (s: number) => [number, number][]> = {
  'right in front': () => [[0, 0.8]],
  'a step away': () => [[0, 1.3]],
  'walking from side to side': s => [[Math.sin(s * 3) * 0.6, 1.2]],
  'another one closer behind': () => [[0, 1.2], [0.1, -0.7]],
  'one on each side': () => [[0, 1.1], [1.1, 0.5], [-1.1, 0.5]],
};

describe('what a patch throws with a blow', () => {
  for (const board of SEWN_IDS.filter(id => id.startsWith('throws_'))) it(board.slice(7), () => {
    for (const [name, where] of Object.entries(CASES)) {
      let now = 1e12; const start = now, heard: (News & { at: number })[] = [], blows: { at: number; dir: number }[] = [];
      const world = new World(LAND), adventure: Adventure = new Adventure(world, NEW_ADVENTURE, {
        now: () => now, random: () => 0.5, cleared() {}, keep: { thing() {}, thingGone() {}, bag() {}, recipe() {}, note() {} },
        tell: m => { if (m.t === 'news' && (m.feature === 'fireball' || m.feature === 'offhands')) heard.push({ ...(m.news as unknown as News), at: now }); },
      }, true, true);
      const you = world.join('Ada', 0, { x: 87.5, z: 93.5, facing: 0 });
      prepareBetween(adventure, you); adventure.joined(you); liftPockets(adventure, you, 14); lay(adventure, you, sewnBoard(board));
      const strikes: (typeof STRUCK)[number] = (by, struck) => { if (by === adventure && blows.at(-1)?.at !== now) blows.push({ at: now, dir: struck.dir }); };
      STRUCK.push(strikes);
      const foes = where(0).map(([x, z]) => spawnFoe(adventure, 'cub', you.x + x, you.z + z)!), put = (s: number) => where(s).forEach(([x, z], i) => { Object.assign(foes[i]!, { hp: 1e6, state: 'hurt', x: you.x + x, z: you.z + z }); });
      while (now < start + 14_000) { now += STEP_MS; put((now - start) / 1000); adventure.receive(you, { t: 'ask', feature: 'combat', ask: { punch: 0, seen: now } }); world.step(STEP_MS); adventure.step(); }
      STRUCK.splice(STRUCK.indexOf(strikes), 1);
      const balls = heard.filter(m => m.t === 'ball'), knives = heard.filter(m => m.t === 'knife');
      expect(balls.length, name).toBeGreaterThan(0); expect(knives.length, name).toBe(balls.length * FAN.many);
      for (const one of [...balls, ...knives]) {
        const blow = blows.find(b => b.at === one.at);
        expect(blow, `${name}: leaves with a blow`).toBeDefined(); expect(one.flung).toBe(true);
        expect(Math.abs(wrap((one.way ?? one.dir) - blow!.dir)), `${name}: goes where the blow goes`).toBeLessThan(FLUNG.aside + FAN.apart);
      }
      expect(heard.some(m => m.t === 'bend'), `${name}: never turns`).toBe(false);
      for (const ball of balls) { const end = heard.find(m => m.t === 'burst' && m.id === ball.id); if (ball.at < now - 1000) expect(end && foes.some(f => Math.hypot(end.x - f.x, end.z - f.z) < 1.8), `${name}: hits somebody`).toBe(true); }
    }
  });

  it('is at full speed from its first moment on, and never turns', () => {
    for (let side = -0.6; side <= 0.6; side += 0.2) for (const far of [0.5, 1, 1.9]) for (const to of [0.3, 0.8, 1.5, 4, 9]) {
      const f = flight({ x: Math.sin(side) * far, y: 1, z: Math.cos(side) * far }, { x: 0, y: 0.7, z: to }, 0, FIREBALL.speed, 1000);
      expect(goneIn(f, 1000)).toBe(0); expect(Math.abs(f.way)).toBeLessThan(Math.PI / 2); expect(upTo(f, { x: 0, z: -5 })).toBe(0);
      for (let t = 1000; t < 1600; t += 16) {
        const a = spotOf(f, goneIn(f, t)), b = spotOf(f, goneIn(f, t + 16));
        expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeCloseTo(FIREBALL.speed * 0.016, 6); expect(Math.atan2(b.x - a.x, b.z - a.z)).toBeCloseTo(f.way, 6);
      }
    }
  });
});
