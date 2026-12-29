// A world that only one browser keeps. Nobody can repair one from here, so what is saved must open again, also after an update.
import { expect, it } from 'vitest';
import { FORMAT, keepIn, Rows, TooNew, upgrade } from '../src/client/solo/keep';
import { ADVENTURES, HOME, LANDS, WORLDS, type LandName } from '../src/rules/lands';
import type { ServerMessage } from '../src/rules/protocol';
import { moveLand } from '../src/server/move-land';
import { beginWith, makeNewWorld } from '../src/server/new-world';
import { Room } from '../src/server/room';

let now = 1_800_000_000_000;
/** As client/solo/solo.ts opens one, with rows as they come out of the browser's storage. */
function open(rows: Rows, land: LandName) {
  const { save, wild, adventure, db } = keepIn(rows, land), sent: ServerMessage[] = [];
  moveLand(db, land, wild, save, adventure);
  const room = new Room(LANDS[wild.land](), save, () => now, wild, { save: adventure, testing: true, gear: true, intro: true, random: () => 0.4, solo: true });
  const guest = room.connect({ send: text => { sent.push(JSON.parse(text) as ServerMessage); }, close: () => { throw new Error('Sent out'); } });
  guest.message(JSON.stringify({ t: 'hello', name: 'You' }));
  return { room, adventure, wild, guest, welcome: () => sent.find(m => m.t === 'welcome')!, ask: (feature: string, ask: object) => guest.message(JSON.stringify({ t: 'ask', feature, ask })), steps(ms: number) { for (let t = 0; t < ms; t += 50) { now += 50; room.step(); } } };
}
/** What the storage would hold after everything was written. */
function stored(disk: Map<string, string>, rows: Rows) {
  for (const [key, text] of rows.take()) if (text === null) disk.delete(key); else disk.set(key, text);
  return new Rows(disk);
}

it('comes back as it was, from only what changed each time', () => {
  const disk = new Map<string, string>(), rows = new Rows(), first = open(rows, WORLDS.wide);
  stored(disk, rows);
  const { x, z } = first.welcome().players[0]!;
  first.adventure.bag('you', 'branch', 7); first.adventure.bag('you', 'stone', 2); first.adventure.bag('you', 'stone', 0);
  first.adventure.thing({ id: 900_001, kind: 'workbench', x: x + 2, z, state: {} });
  first.wild.fell(3); first.wild.fell(4); first.wild.regrow(4);
  first.ask('look', { picks: { skin: 1, hood: 2, cloak: 3, rim: 4, scarf: 5 } });
  first.steps(3000); first.guest.closed();
  const again = open(stored(disk, rows), WORLDS.wide), { adventure } = again.welcome();
  expect(adventure!.bag).toEqual({ branch: 7 });
  expect(adventure!.things.some(t => t.id === 900_001)).toBe(true);
  const { felled } = again.wild.changes();
  expect([felled.includes(3), felled.includes(4)]).toEqual([true, false]);
  expect(disk.get('note look:you')).toBe('{"skin":1,"hood":2,"cloak":3,"rim":4,"scarf":5}');
  expect(new Map(rows.everything)).toEqual(disk);
});

it('moves to new land with what is in it', () => {
  const disk = new Map<string, string>(), rows = new Rows(), old = open(rows, 'intro-3');
  old.adventure.bag('you', 'glow_gem', 3); old.adventure.thing({ id: 900_001, kind: 'storage_chest', x: 90, z: 90, state: {} });
  const moved = open(stored(disk, rows), 'intro-4'), { wild, adventure } = moved.welcome();
  expect(wild!.land).toBe('intro-4'); expect(adventure!.bag).toEqual({ glow_gem: 3 });
  expect(adventure!.things.some(t => t.id === 900_001)).toBe(true);
});

it('is left alone when a newer game saved it, or an upgrade fails', () => {
  expect(() => upgrade(new Rows(), FORMAT + 1)).toThrow(TooNew);
  expect(() => keepIn(new Rows([['land name', '"moon-9"']]), WORLDS.wide)).toThrow(TooNew);
  const before: [string, string][] = [['note a', '1']], rows = new Rows(before);
  expect(() => upgrade(rows, 1, [r => r.set('note', 'a', 2), () => { throw new Error('no'); }])).toThrow('no');
  expect(rows.everything).toEqual(before); expect(rows.waiting).toBe(false);
  upgrade(rows, 2, [() => { throw new Error('ran twice'); }, r => r.set('note', 'a', 3)]);
  expect([...rows.take()]).toEqual([['note a', '3']]);
});

it('keeps what this version of the game does not know', () => {
  const unknown: [string, string][] = [['thing 5000', '{"id":5000,"kind":"spaceship","x":1,"z":1,"state":{}}'], ['bag you', '{"moon_cheese":2,"branch":1}'], ['recipe moon_soup', '1']];
  const rows = new Rows(unknown), { adventure } = keepIn(rows, WORLDS.wide), saved = adventure.load();
  expect(saved).toMatchObject({ things: [], nextThing: 5001, bags: [['you', 'branch', 1]], recipes: [] });
  adventure.bag('you', 'branch', 0);
  expect(rows.get('bag', 'you')).toEqual({ moon_cheese: 2 });
});

it('saves again what could not be saved, as it is by then', () => {
  const rows = new Rows();
  rows.set('note', 'a', 1); rows.set('note', 'b', 1);
  const failed = rows.take();
  rows.set('note', 'a', 2); rows.delete('note', 'b');
  rows.again(failed.keys());
  expect(new Map(rows.take())).toEqual(new Map([['note a', '2'], ['note b', null]]));
});

it('begins with what the build made as it would by itself, and keeps what was chosen for it', () => {
  const land = WORLDS[HOME], map = LANDS[land]();
  const begun = (ahead: boolean) => {
    const rows = new Rows([['note difficulty', '"hard"']]), { save, wild, adventure, db } = keepIn(rows, land);
    if (ahead) beginWith(makeNewWorld(HOME, map), HOME, db, wild, adventure);
    // One that worked it out by itself is opened twice, because the other goes on like a world that slept.
    for (let opened = ahead ? 1 : 0; opened < 2; opened++) new Room(map, save, () => now, wild, { ...ADVENTURES[HOME]!, save: adventure, random: () => 0.4, solo: true });
    return new Map(rows.everything);
  };
  const made = begun(true);
  expect(made.get('note difficulty')).toBe('"hard"');
  expect([...made].sort()).toEqual([...begun(false)].sort());
}, 60_000);
