// Where an enemy's blow shows, on a screen, and where it hurts, on the server: both have to be the same way.
import { expect, it, vi } from 'vitest';
import { fightOf } from '../src/client/fight';
import { Game } from '../src/client/game';
import { Lane } from '../src/client/view/features/combat';
import { snapOf, snaps } from '../src/client/view/features/snaps';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { healthOf, spawnFoe } from '../src/rules/features/combat';
import { cragsIn, type CragNews } from '../src/rules/features/crag-stones';
import { grudgesOf } from '../src/rules/features/grudges';
import type { ImpKind } from '../src/rules/features/kinds';
import { useDread } from '../src/rules/features/kinds/dread';
import { useRemade } from '../src/rules/features/kinds/remade';
import { PACE, useTells } from '../src/rules/features/kinds/tells';
import type { WorldMap } from '../src/rules/map';
import type { ServerMessage } from '../src/rules/protocol';
import { World, type Player } from '../src/rules/world';

vi.hoisted(() => { Object.assign(globalThis, { __TRY__: '?alone', __ALPHA__: false, __LINK__: '', __BUILD__: '', __MADE__: 0, __PULL__: null, __MERGED__: [] }); });
const SIZE = 60, MID = SIZE / 2, FRAME = 16, STRIKES = new Set(['slap', 'slash', 'pounce', 'spring']);
const apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** One enemy after two people who run around it, get in turns to be the one it goes for, and push it. The worst that a mark, or the body, was off when it struck: in radians, and in tiles. */
function worst(kind: ImpKind, rank: number, tells: boolean) {
  useRemade(true); useDread(true); useTells(tells ? 'swing' : 'marked'); PACE.now = tells ? 'slower' : 'today';
  const map: WorldMap = { size: SIZE, scenery: [], spawn: { x: MID, z: MID }, tiles: Array(SIZE * SIZE).fill('grass') }, world = new World(map), keep = () => {}, told: { to: Player | undefined; message: ServerMessage }[] = [];
  let now = 1e12, seed = 7;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random, tell: (message, to) => { told.push({ message, to }); }, cleared: keep, keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep } }, true, true);
  const people = ['Ada', 'Ben'].map((name, i) => { const p = world.join(name, 0, { x: MID + i, z: MID, facing: 0 }); adventure.joined(p); return p; }), [ada, ben] = people as [Player, Player];
  const game = new Game('valley-1', () => true), fight = fightOf(game), lane = new Lane(kind);
  game.receive({ t: 'welcome', you: ada.id, tick: 0, players: people.map(({ id, name, look, x, z }) => ({ id, name, look, x, z, facing: 0 })), objects: [] } as unknown as ServerMessage, 0);
  const foe = spawnFoe(adventure, kind, MID + 4, MID, null, rank)!, full = foe.hp, struck = new Map<number, { dir: number; x: number; z: number }>();
  const off = { body: 0, mark: 0, place: 0, stones: 0, strikes: 0, marks: 0, /** Rows of stones at others: how many, how far a stone was beside or past their mark, and how much later than it. */ rows: 0, beside: 0, past: 0, late: 0 };
  let coming: Extract<CragNews, { t: 'stone' }>[] = [];
  let heard = 0, was = 0;
  for (let t = 0; t < 40_000; t += STEP_MS) {
    now += STEP_MS;
    const after = t % 3000 < 1500 ? ada : ben;
    if (t % 1500 === 0) grudgesOf(adventure).add(after, foe.id, 500);
    people.forEach((p, i) => { const a = t / (i ? 900 : -1300) + i * 2, far = 1.5 + 2 * i; p.x = foe.x + Math.sin(a) * far; p.z = foe.z + Math.cos(a) * far; const h = healthOf(adventure, p) as { health: number; most: number }; h.health = h.most; });
    if (t % 1150 === 0 && !STRIKES.has(foe.state)) { foe.vx += 3; foe.vz -= 2; }
    if (Math.hypot(foe.x - MID, foe.z - MID) > 15) { foe.x = MID; foe.z = MID; foe.trail.length = 0; }
    foe.hp = full;
    world.step(STEP_MS); adventure.step();
    if (STRIKES.has(foe.state) && !struck.has(foe.since)) struck.set(foe.since, { dir: foe.dir, x: foe.x, z: foe.z });
    for (const { to, message: m } of told.slice(heard)) if (m.t === 'news' && m.feature === 'combat' && (!to || to === ada)) fight.receive(m.news as never, now);
    for (const { message: m } of told.slice(heard)) if (m.t === 'news' && m.feature === 'crags') {
      const news = m.news as CragNews;
      if (news.t === 'stone') coming.push(news);
      if (news.t !== 'crack') continue;
      if (news.row) { const [way, long, , ends] = news.row; off.rows++; for (const s of coming) { const x = s.x - news.path[0]!, z = s.z - news.path[1]!; off.beside = Math.max(off.beside, Math.abs(x * Math.cos(way) - z * Math.sin(way))); off.past = Math.max(off.past, x * Math.sin(way) + z * Math.cos(way) - long); off.late = Math.max(off.late, s.in - ends); } }
      coming = [];
    }
    heard = told.length;
    for (let f = 0; f < STEP_MS; f += FRAME) {
      fight.frame(now + f, FRAME);
      const imp = fight.imps.get(foe.id);
      if (!imp) continue;
      lane.show(imp);
      const blow = struck.get(imp.since);
      if (blow && imp.since !== was) { was = imp.since; off.strikes++; off.body = Math.max(off.body, apart(imp.facing, blow.dir)); }
      if (STRIKES.has(imp.state) && blow && lane.mesh.visible) { off.marks++; off.mark = Math.max(off.mark, apart(lane.mesh.rotation.y, blow.dir)); off.place = Math.max(off.place, Math.hypot(lane.mesh.position.x - blow.x, lane.mesh.position.z - blow.z)); }
      // The stones of a slap come up a moment later, while it is already tired.
      if (imp.state === 'slap' && blow && imp.t > 60 && lane.mesh.visible) for (const stone of cragsIn(adventure).stones) if (!stone.up) { const x = stone.x - lane.mesh.position.x, z = stone.z - lane.mesh.position.z, way = lane.mesh.rotation.y; off.stones = Math.max(off.stones, Math.abs(x * Math.cos(way) - z * Math.sin(way))); }
    }
  }
  useTells('game'); PACE.now = null; useDread(false);
  return off;
}
it('show the way in which they hurt, also when an enemy turns, is pushed or goes for somebody else in the middle of them', () => {
  for (const kind of ['imp', 'cub', 'totter', 'thistlurk', 'moletain', 'huffball', 'barkguard'] as const) for (const tells of [false, true]) {
    const off = worst(kind, 2, tells), what = `${kind}, ${tells ? 'without marks for ordinary blows' : 'as in the game'}`;
    expect(off.strikes, what).toBeGreaterThan(5);
    // The charge and the stones of a Grumpeak keep their mark, whatever its slap has.
    if (!tells || kind === 'moletain') expect(off.marks, what).toBeGreaterThan(50);
    expect(off.body, what).toBeLessThan(0.1);
    expect(off.mark, what).toBeLessThan(0.1);
    expect(off.place, what).toBeLessThan(0.4);
    if (kind === 'moletain') expect(off.stones, what).toBeLessThan(0.8);
  }
}, 60_000);
it('show every row of stones that an Elite Grumpeak sends at others', () => {
  const off = worst('moletain', 3, true);
  expect(off.rows).toBeGreaterThan(1);
  expect(off.beside).toBeLessThan(0.3); expect(off.past).toBeLessThan(0.1); expect(off.late).toBeLessThan(1);
}, 60_000);

it('never lets a small hit of a strong enemy tip its body over, whoever it is for', () => {
  // An ease that went on past its end once threw whole enemies onto their side, up to all the way around.
  for (let way = -3; way <= 3; way += 0.5) for (const shot of [false, true]) {
    snaps.set(1, { at: 0, dir: way, shot });
    for (let now = 0; now < 1000; now += 10) { const snap = snapOf(1, now, 0); if (snap) expect(Math.max(Math.abs(snap.lean), Math.abs(snap.far), Math.abs(snap.turn))).toBeLessThan(0.6); }
  }
});
