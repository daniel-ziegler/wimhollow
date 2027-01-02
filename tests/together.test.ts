// The longer first trail with several people: everyone goes along it by themselves up to the Seamantis, and she waits until all of them are there.
import { MANTIS } from '../src/rules/features/bosses/seamantis';
import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { STEP_MS } from '../src/rules/config';
import { GUIDE_NOTE, guideStep, isOnOwn, ownStep, ownStepNote, waitsFor } from '../src/rules/features/guide-steps';
import { bossesOf } from '../src/rules/features/bosses';
import { madeFirst } from '../src/rules/features/levels';
import { WARDS } from '../src/rules/features/combat';
import { allFences, fenceText, holds } from '../src/rules/features/puzzle-board';
import { gardensOf } from '../src/rules/features/puzzle-places';
import { RECIPES, type Items } from '../src/rules/items';
import { LANDS, WORLDS } from '../src/rules/lands';
import { isPatch } from '../src/rules/patchwork';
import type { ServerMessage } from '../src/rules/protocol';
import type { Player } from '../src/rules/world';
import { AdventureSave } from '../src/server/adventure-save';
import { Room } from '../src/server/room';
import { ROLES } from '../src/rules/first-role';
import { roleNow } from '../src/rules/features/first-role';
import { findPage } from '../src/rules/features/cooking';
import { Save, type Database, type Row } from '../src/server/save';
import { WildSave } from '../src/server/wild-save';

const map = LANDS[WORLDS.intro](), gardens = gardensOf(map, true), home = map.mantis!;
const answer = (id: string) => { const { board } = gardens.find(g => g.id === id)!; return [...allFences(board)].find(f => holds(board, f))!; };
function world() {
  const sqlite = new DatabaseSync(':memory:'), db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
  let now = 1e12, seed = 7, room: Room;
  /** Whoever says nothing for long is sent away. */
  const lines = new Set<() => void>();
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const w = {
    get adventure() { return room['adventure']!; },
    start() { room = new Room(map, new Save(db), () => now, new WildSave(db, WORLDS.intro), { save: new AdventureSave(db), testing: true, gear: true, intro: true, random }); },
    wait(ms: number) { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; room.step(); if (now % 10_000 < STEP_MS) for (const say of lines) say(); } },
    join(name: string) {
      const heard: ServerMessage[] = [], line = room.connect({ send: text => { heard.push(JSON.parse(text)); }, close: () => {} });
      line.message(JSON.stringify({ t: 'hello', name }));
      const say = () => line.message(JSON.stringify({ t: 'face', face: 0 }));
      lines.add(say);
      const me = [...w.adventure.players.values()].find((p: Player) => p.name === name)!;
      return {
        me, heard, leave() { lines.delete(say); line.closed(); },
        step: () => ownStep(w.adventure, me),
        /** Whether this garden is solved on their screen. */
        sees(board: string) {
          const all = heard.flatMap(m => (m.t === 'welcome' ? m.adventure!.things : m.t === 'thing' ? [m.thing] : []));
          return all.findLast(t => t.kind === 'garden' && t.state.board === board)?.state.solved;
        },
        knows: () => new Set(heard.flatMap(m => (m.t === 'welcome' ? m.adventure!.recipes : m.t === 'learned' ? [m.recipe] : []))),
        solve(id: string) {
          const garden = gardens.find(g => g.id === id)!;
          w.adventure.moveTo(me, garden.x + 3, garden.z + 3);
          line.message(JSON.stringify({ t: 'ask', feature: 'puzzle', ask: { garden: id, fence: answer(id), done: true } }));
          w.wait(1000);
        },
        give(items: Items) { w.adventure.give(me, items); w.wait(600); },
        make(recipe: 'thorn_sword' | 'leather_boots') { madeFirst(w.adventure, me, recipe); this.give({ [recipe]: 1 }); },
        /** All they need until the Seamantis. */
        prepare() { this.solve('dawn'); this.solve('pen'); this.solve('glen'); this.make('thorn_sword'); this.make('leather_boots'); },
        goToHer(dx = 0) { w.adventure.moveTo(me, home.x + 4 + dx, home.z + 2); },
      };
    },
    get mantis() { return bossesOf(w.adventure).find(b => b.kind === 'seamantis')!; },
    beat(by: Player) { for (let i = 0; i < 400 && w.mantis.act !== 'beaten'; i++) { w.mantis['suffer'](by.id, 50, 0, false); w.wait(50); } w.wait(8000); },
  };
  w.start();
  return w;
}

it('lets nobody have what others solved or learned, until they beat the Seamantis together', () => {
  const w = world(), ada = w.join('Ada');
  let ben = w.join('Ben');
  ada.solve('dawn');
  expect([ada.step(), ben.step(), ada.sees('dawn'), ben.sees('dawn')]).toEqual(['bench', 'puzzle', true, false]);
  expect([ada.knows().has('axe_stone'), ben.knows().has('axe_stone')]).toEqual([true, false]);
  expect([w.adventure.bag(ada.me).workbench, w.adventure.bag(ben.me).workbench]).toEqual([1, undefined]);
  ada.prepare();
  expect([ada.step(), w.adventure.bag(ada.me).golden_thimble, ben.step(), w.adventure.bag(ben.me).golden_thimble]).toEqual(['mantis', 1, 'puzzle', undefined]);
  // She is early, so she hears why nothing happens.
  ada.goToHer(); w.wait(3000);
  expect(w.mantis.act).toBe('home');
  expect(waitsFor(w.adventure, ada.me)).toEqual({ why: 'behind', ready: 1, all: 2, who: { name: 'Ben', step: 'puzzle' } });
  expect(ada.heard.some(m => m.t === 'say' && m.text.includes('friends'))).toBe(true);
  // The same puzzle for the second one, who leaves in the middle and comes back, also to a world that started again.
  ben.solve('dawn');
  expect([ben.step(), ben.sees('dawn')]).toEqual(['bench', true]);
  ben.leave(); w.wait(500);
  expect(waitsFor(w.adventure, ada.me)).toBeNull();
  ada.leave(); w.adventure.moveTo(ada.me, 73, 80); w.start();
  const again = w.join('Ada'); ben = w.join('Ben'); w.wait(500);
  expect([again.step(), ben.step(), ben.sees('dawn'), ben.sees('pen'), again.sees('pen'), ben.knows().has('axe_stone'), ben.knows().has('planter')]).toEqual(['mantis', 'bench', true, false, true, true, false]);
  w.adventure.moveTo(again.me, 73, 80); w.wait(500);
  ben.prepare();
  expect(ben.step()).toBe('mantis');
  // One alone doesn't wake her, two do.
  ben.goToHer(); w.wait(2000);
  expect([w.mantis.act, waitsFor(w.adventure, ben.me)?.why]).toEqual(['home', 'apart']);
  again.goToHer(1); w.wait(1000);
  expect(w.mantis.act).not.toBe('home');
  w.wait(3000); w.beat(ben.me);
  expect([again.step(), ben.step()]).toEqual(['done', 'done']);
  // Each has the patch for the weapon they fight with, and how to make it.
  for (const one of [again, ben]) { const { first } = ROLES[roleNow(w.adventure, one.me)]; expect([isOnOwn(w.adventure, one.me), one.knows().has(first), w.adventure.bag(one.me)[first]]).toEqual([false, true, 1]); }
  // From here on they share.
  w.adventure.learn('canoe');
  expect([again.knows().has('canoe'), ben.knows().has('canoe')]).toEqual([true, true]);
  w.adventure.remember(GUIDE_NOTE, 'done'); w.adventure.remember(ownStepNote('ada'), 'done'); w.adventure.remember(ownStepNote('ben'), 'done'); w.wait(600);
  ben.solve('even-1');
  expect(again.sees('even-1')).toBe(true);

  // Patches are everyone's own, so whoever comes late begins with the first two.
  w.adventure.learnFor(again.me, 'domino');
  expect([again.knows().has('domino'), ben.knows().has('domino')]).toEqual([true, false]);
  // Someone new still learns all of it, and holds up nobody.
  const cat = w.join('Cat'); w.wait(500);
  expect([cat.step(), cat.sees('dawn'), cat.sees('even-1'), cat.knows().has('canoe'), guideStep(w.adventure)]).toEqual(['puzzle', false, false, false, 'done']);
  w.wait(6 * 60_000);
  // Whoever has beaten her can't wake her again.
  again.goToHer(); w.wait(1000);
  expect(w.mantis.act).toBe('home');
  w.mantis.rouse(); w.wait(200);
  // They walk up to the fight and get nothing for it.
  cat.goToHer(-1); w.wait(500); w.beat(again.me);
  expect([cat.step(), w.adventure.bag(cat.me).needle]).toEqual(['puzzle', undefined]);
  for (const p of [again, ben, cat]) w.adventure.moveTo(p.me, 73, 80);
  cat.prepare(); w.wait(6 * 60_000);
  expect([cat.step(), w.adventure.bag(cat.me).golden_thimble]).toEqual(['mantis', 1]);
  cat.goToHer(); w.wait(4000);
  expect([w.mantis.act !== 'home', w.mantis.full]).toEqual([true, MANTIS.health]);
  w.beat(cat.me);
  expect([cat.step(), cat.sees('even-1'), cat.knows().has('canoe')]).toEqual(['done', true, true]);
  w.wait(500);
  expect([...cat.knows()].filter(id => isPatch(RECIPES[id].makes))).toEqual([ROLES[roleNow(w.adventure, cat.me)].first, 'cloth_heart']);
}, 240_000);

it('ends her whole chain of slashes when a shield stuns her in the middle of it', () => {
  const w = world(), ada = w.join('Ada');
  ada.prepare(); ada.goToHer(); w.wait(4000);
  const her = w.mantis as unknown as { begin(act: string): void; stun(): void; warned: unknown[]; stunned: boolean };
  w.adventure.moveTo(ada.me, w.mantis.x, w.mantis.z + 1.5);
  // Her first blow stuns her while it lands, as it does when it meets a raised shield.
  let blows = 0; const ward = () => { blows++; if (!her.stunned) her.stun(); return true; }; WARDS.push(ward);
  try {
    her.begin('slash'); for (let t = 0; t < 3000 && !blows; t += 50) w.wait(50);
    expect([blows, her.stunned, her.warned.length]).toEqual([1, true, 0]);
    w.wait(1500);
    expect([blows, her.stunned]).toEqual([1, true]);
  } finally { WARDS.splice(WARDS.indexOf(ward), 1); }
}, 60_000);

it('lets whoever played before go on where the group was', () => {
  const w = world(), ada = w.join('Ada'); ada.give({ workbench: 1 });
  const { adventure } = w, dawn = adventure.thingsOf('garden').find(t => t.state.board === 'dawn')!;
  // As such a world was saved: one step, one set of recipes and one of fences for everyone.
  adventure.change(dawn, { fence: fenceText(answer('dawn')), solved: true });
  for (const recipe of ['axe_stone', 'pick_stone'] as const) adventure.learn(recipe);
  adventure.remember(GUIDE_NOTE, 'pick'); adventure.remember('guide:own', false);
  ada.leave(); w.start();
  const again = w.join('Ada'), ben = w.join('Ben'); w.wait(500);
  expect([again.step(), again.sees('dawn'), again.knows().has('pick_stone')]).toEqual(['pick', true, true]);
  expect([ben.step(), ben.sees('dawn'), ben.knows().has('pick_stone')]).toEqual(['puzzle', false, false]);
}, 120_000);

it('gives everyone their part of a boss once, also when the world starts again while it says goodbye', () => {
  const w = world(), ada = w.join('Ada');
  ada.prepare(); ada.goToHer(); w.wait(4000);
  const xp = () => Number(w.adventure.recall('levels:xp:ada') ?? 0);
  for (let i = 0; i < 400 && w.mantis.act !== 'beaten'; i++) { w.mantis['suffer'](ada.me.id, 50, 0, false); w.wait(50); }
  w.wait(500);
  const had = xp();
  // The first trail gives no XP, so there is none to pay twice either.
  expect(had).toBe(0);
  expect([w.mantis.act, w.adventure.bag(ada.me).living_thread]).toEqual(['beaten', undefined]);
  w.start();
  const again = w.join('Ada'); w.wait(500);
  expect(w.adventure.bag(again.me).living_thread).toBe(1); expect(xp()).toEqual(had);
  again.leave(); w.start();
  const third = w.join('Ada'); w.wait(500);
  expect(w.adventure.bag(third.me).living_thread).toBe(1);
});

it('shows everyone just what they get from a boss, also what comes by luck', () => {
  const w = world(), ada = w.join('Ada');
  ada.prepare(); ada.goToHer(); w.wait(4000);
  ada.give({ living_thread: 1, needle: 1 });
  for (let i = 0; i < 400 && w.mantis.act !== 'beaten'; i++) { w.mantis['suffer'](ada.me.id, 50, 0, false); w.wait(50); }
  let lucky = false;
  w.adventure.random = () => ((lucky = !lucky) ? 0.001 : 0.999);
  w.wait(8000);
  const shown = ada.heard.flatMap(m => { const { t, to } = (m.t === 'news' ? m.news : {}) as { t?: string; to?: { items: string[] }[] }; return t === 'gives' ? to!.flatMap(one => one.items) : []; });
  expect(shown).toContain('pale_silk');
  // One Violet silk is worth 16 Pale ones, far too much for the first hour.
  expect(shown).not.toContain('violet_silk');
  expect(w.adventure.bag(ada.me).violet_silk).toBeUndefined();
  expect(shown.includes('living_thread')).toBe(w.adventure.bag(ada.me).living_thread === 2);
});

it('gives the big card of a recipe only to whoever found what teaches it, and tells the others whose find it was', () => {
  const w = world(), [ada, ben, cat] = [w.join('Ada'), w.join('Ben'), w.join('Cat')] as const;
  w.adventure.remember(GUIDE_NOTE, 'done'); for (const p of [ada, ben, cat]) w.adventure.remember(ownStepNote(w.adventure.key(p.me)), 'done');
  w.wait(1000);
  const by = (p: typeof ada, recipe: string) => p.heard.flatMap(m => (m.t === 'learned' && m.recipe === recipe ? [m.by ?? 'own'] : []));
  ada.give({ bark_curl: 1 });
  expect([ada, ben, cat].map(p => by(p, 'axe_amber'))).toEqual([['own'], [ada.me.id], [ada.me.id]]);
  // What a boss drops comes to everyone who fought at once.
  w.adventure.give(ada.me, { ember: 1 }); w.adventure.give(ben.me, { ember: 1 }); w.wait(600);
  expect([ada, ben, cat].map(p => by(p, 'blue_pendant'))).toEqual([['own'], ['own'], [ada.me.id]]);
  const pages = (p: typeof ada) => p.heard.flatMap(m => (m.t === 'news' && m.feature === 'cooking' && (m.news as { page?: string }).page ? [(m.news as { by?: number }).by ?? 'own'] : []));
  findPage(w.adventure, 'wartlock', ben.me);
  expect([ada, ben, cat].map(pages)).toEqual([[ben.me.id], ['own'], [ben.me.id]]);
}, 120_000);
