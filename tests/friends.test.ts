// Who gets into a world for friends, and as whom. A mistake here lets strangers in or gives someone's character away.
import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { MOST_MEMBERS, newCode, readCode, seenName, showCode, WORLDS_A_DAY } from '../src/rules/friends';
import { CodeSave } from '../src/server/code-save';
import { fingerprint, FriendsSave, randomBytes } from '../src/server/friends-save';
import type { Database, Row } from '../src/server/save';

function database(): Database {
  const sqlite = new DatabaseSync(':memory:');
  return { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together(work) { sqlite.exec('BEGIN'); try { work(); sqlite.exec('COMMIT'); } catch (e) { sqlite.exec('ROLLBACK'); throw e; } } };
}
const OLD = 'AAAABBBB', NEW = 'CCCCDDDD';
function world() {
  const db = database(), save = new FriendsSave(db);
  save.make({ id: 'w', title: 'Ours', code: OLD, difficulty: 'normal', world: 'divided', used: 1 }, { name: 'Ada', print: 'ada' });
  return { db, save };
}

it('gives a character only to the browser that it belongs to', () => {
  const { db, save } = world();
  expect(save.join('WRQNGCDE', 'Ben', 'ben', 2)).toBe('no-world');
  expect(save.join(OLD, 'ADA', 'thief', 2)).toBe('name-taken');
  expect(save.join(OLD, 'Ben', 'ben', 2)).toMatchObject({ name: 'Ben', host: false });
  expect(save.join(OLD, 'ben', 'thief', 3)).toBe('name-taken');
  // The same browser again is the same person, whatever it says now.
  expect(save.join(OLD, 'Someone', 'ben', 3)).toMatchObject({ name: 'Ben' });
  expect(save.person('thief')).toBeNull();
  // And all of that after a restart too.
  expect(new FriendsSave(db).person('ben')).toMatchObject({ name: 'Ben' });
  expect(new FriendsSave(db).world).toMatchObject({ title: 'Ours', code: OLD });
});

it('keeps someone out who was removed, until they get the new code', () => {
  const { save } = world();
  save.join(OLD, 'Ben', 'ben', 2);
  expect([save.remove('Ada'), save.remove('Nobody'), save.remove('BEN')]).toEqual([false, false, true]);
  save.renew(NEW);
  expect(save.person('ben')).toBeNull();
  expect(save.join(OLD, 'Ben', 'ben', 3)).toBe('no-world');
  expect(save.join(NEW, 'Ben', 'other', 3)).toBe('name-taken');
  expect(save.join(NEW, 'Ben', 'ben', 3)).toMatchObject({ name: 'Ben' });
});

it('lets the host open one character for a new device, and only that one', () => {
  const { save } = world();
  save.join(OLD, 'Ben', 'ben', 2);
  expect([save.again('Ada'), save.again('Ben')]).toEqual([false, true]);
  expect(save.person('ben')).toBeNull();
  expect(save.join(OLD, 'Ben', 'new', 3)).toMatchObject({ name: 'Ben', host: false });
  expect(save.join(OLD, 'Ben', 'late', 3)).toBe('name-taken');
});

it('makes another browser the host only with the key of the host link', () => {
  const { db, save } = world();
  save.join(OLD, 'Ben', 'ben', 2); save.join(OLD, 'Ada2', 'new', 2);
  expect(save.back('', 'ben')).toBeNull();
  save.key = 'key';
  expect([save.back('wrong', 'ben'), save.back('', 'ben')]).toEqual([null, null]);
  expect(save.back('key', 'new')).toMatchObject({ name: 'Ada', host: true });
  expect([save.person('ada'), save.person('ben')!.host, save.people().filter(p => p.host).length]).toEqual([null, false, 1]);
  expect(new FriendsSave(db).back('key', 'new')).toMatchObject({ name: 'Ada', host: true });
});

it('gives a world from before the host links one, and a removed character to whoever has the new code', () => {
  const { db, save } = world();
  save.join(OLD, 'Ben', 'ben', 2); save.again('Ben'); save.remove('Ben'); save.renew(NEW);
  expect(save.join(NEW, 'Ben', 'other', 3)).toMatchObject({ name: 'Ben' });
  db.run('ALTER TABLE friends_world DROP COLUMN host_key');
  const later = new FriendsSave(db);
  later.key = 'key';
  expect(later.back('key', 'new')).toMatchObject({ host: true });
});

it('reads codes as people type them, and limits how many worlds one network opens', async () => {
  const code = newCode(randomBytes);
  expect(readCode(` ${showCode(code).toLowerCase()} `)).toBe(code);
  for (const wrong of ['', 'ABCD', 'ABCD-EFG0', 'ABCD-EFGHJ', 7, null]) expect(readCode(wrong)).toBeNull();
  let now = 0;
  const codes = new CodeSave(database(), () => now);
  for (let i = 0; i < WORLDS_A_DAY; i++) expect(codes.mayOpen('home')).toBe(true);
  expect([codes.mayOpen('home'), codes.mayOpen('other')]).toEqual([false, true]);
  now = 86_400_000;
  expect([codes.tidy(), codes.mayOpen('home')]).toEqual([false, true]);
  expect([codes.add(OLD, 'a'), codes.add(OLD, 'b'), codes.find(OLD)]).toEqual([true, false, 'a']);
  expect(await fingerprint('a', 's')).not.toBe(await fingerprint('b', 's'));
});

it('gives the places of removed people to others', () => {
  const { save } = world(), come = (i: number) => save.join(save.world!.code, `P${i}`, `p${i}`, 2);
  for (let i = 1; i < MOST_MEMBERS; i++) come(i);
  expect(come(99)).toBe('too-many');
  save.remove('P1'); save.renew(NEW);
  expect(come(99)).toMatchObject({ name: 'P99' });
  expect(come(100)).toBe('too-many');
});

it('lets nobody in under a name that looks like another or like none', () => {
  expect(['Ada\uFE0F', 'A\u034Fda', '\u3164Ada', 'Ada'].map(seenName)).toEqual(['Ada', 'Ada', 'Ada', 'Ada']);
  expect(['\u3164', '\uFE0F', 5].map(seenName)).toEqual([null, null, null]);
});
