// Whoever plays downloads these files, so only real MP3s of the known names get in, and an older one isn't lost at once.
import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { MOST_SOUND, readSoundList } from '../src/rules/sound-files';
import type { Database, Row } from '../src/server/save';
import { SoundSave } from '../src/server/sound-save';

it('keeps sound files whole, and nothing else', () => {
  const sqlite = new DatabaseSync(':memory:'), db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
  const save = new SoundSave(db, () => 1e12), mp3 = (length: number, last = 7) => { const b = new Uint8Array(length); b.set([0x49, 0x44, 0x33]); b[length - 1] = last; return b; };
  expect(save.add('door', mp3(20_000))).toBe(true);
  for (const [id, bytes] of [['doors', mp3(500)], ['toString', mp3(500)], [null, mp3(500)], ['door', mp3(MOST_SOUND + 1)], ['door', new TextEncoder().encode('<script>'.repeat(50))]] as const) expect(save.add(id, bytes)).toBe(false);
  const first = save.list().door!;
  expect(Uint8Array.from(atob(save.file(first)!), c => c.charCodeAt(0))).toEqual(mp3(20_000));
  save.add('door', mp3(500, 9));
  expect(save.list().door).toBeGreaterThan(first);
  expect(save.file(first)).not.toBeNull();
});

it('finds no sounds in an answer that is no list, without an error', () => {
  for (const text of ['<!doctype html><title>Wimhollow</title>', '', 'null', '7', '[1]', '{"door":', '{"state":"not-found"}', '{"door":"<p>"}', '{"toString":3}']) expect(readSoundList(text)).toEqual({});
  expect(readSoundList('{"door":3,"else":4}')).toEqual({ door: 3 });
});
