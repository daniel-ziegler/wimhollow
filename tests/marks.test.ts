// What somebody answered of the things to try counts on all their devices. If this breaks, they are asked everything twice.
import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { MarkSave } from '../src/server/mark-save';
import type { Database } from '../src/server/save';

it('joins what two devices answered, keeps people apart, takes an answer back, and refuses anything else', () => {
  const file = new DatabaseSync(':memory:'), db: Database = { run: (sql, ...values) => file.prepare(sql).all(...values) as ReturnType<Database['run']>, together: work => work() };
  let now = 0; const save = new MarkSave(db, () => ++now), sync = (who: string, did: string[] = [], undid: string[] = []) => save.sync(JSON.stringify({ who, did, undid }));
  sync('Ada', ['daggers 5']);
  expect(sync('ada', ['halberd 3'])).toEqual({ did: ['daggers 5', 'halberd 3'], undid: [] });
  expect(sync('Ben')).toEqual({ did: [], undid: [] });
  expect(sync('Ada', [], ['daggers 5'])).toEqual({ did: ['halberd 3'], undid: ['daggers 5'] });
  expect(sync('Ada', ['daggers 5'])!.did).toContain('daggers 5');
  for (const wrong of ['', '[]', '{"who":"Ada"}', JSON.stringify({ who: 'Ada', did: ['<b> 1'], undid: [] }), JSON.stringify({ who: ' ', did: [], undid: [] })]) expect(save.sync(wrong)).toBeNull();
});
