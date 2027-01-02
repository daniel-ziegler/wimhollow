// What the team reads about everyone's patchwork must never say who it is about, nor change the save.
import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { AdventureSave } from '../src/server/adventure-save';
import { savedBoards } from '../src/server/boards';
import { Save, type Database, type Row } from '../src/server/save';
import { startOver } from '../src/server/start-over';

it('gives everyone’s patchwork without a name, also from before a reset', () => {
  const sqlite = new DatabaseSync(':memory:'), db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
  expect(savedBoards(db)).toEqual({ ended: null, players: [] });
  new Save(db);
  const save = new AdventureSave(db), board = { pieces: [['needle', 0, 0, 0]] };
  for (const name of ['ada', 'last:ben']) {
    db.run('INSERT INTO players (key, name, look, x, z, facing, seen_at) VALUES (?, ?, 0, 0, 0, 0, 0)', name, name);
    save.note(`patchwork:board:${name}`, board); save.note(`gear:${name}`, { weapon: null }); save.note(`levels:xp:${name}`, 70); save.note(`combat:kills:${name}`, 3);
    save.bag(name, 'lucky_penny', 2); save.bag(name, 'branch', 5);
  }
  const before = JSON.stringify(db.run('SELECT * FROM adventure_notes')), now = savedBoards(db)!, person = { board, worn: { weapon: null }, xp: 70, patches: { lucky_penny: 2 } };
  expect(now).toEqual({ ended: null, players: [{ player: 1, ...person }, { player: 2, ...person }] });
  expect(JSON.stringify(now)).not.toMatch(/ada|ben/);
  expect(JSON.stringify(db.run('SELECT * FROM adventure_notes'))).toBe(before);
  expect(savedBoards(db, 1)).toBeNull();
  startOver(db, 5);
  expect(savedBoards(db)!.players).toEqual([]);
  expect(savedBoards(db, 1)).toEqual({ ...now, ended: 5 });
});
