// Groups: nobody gets into one without a yes, and a lost connection or a new version of the game takes nobody out.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, expect, it } from 'vitest';
import { STEP_MS } from '../src/rules/config';
import { GROUP, type GroupsNews } from '../src/rules/features/groups';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { ServerMessage } from '../src/rules/protocol';
import { AdventureSave } from '../src/server/adventure-save';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import { WildSave } from '../src/server/wild-save';

const map = LANDS[WORLDS.prototype]();
let sqlite: DatabaseSync, now: number, room: Room;
const db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
const start = () => { room = new Room(map, new Save(db), () => now, new WildSave(db, WORLDS.prototype), { save: new AdventureSave(db), testing: false, random: () => 0.5 }); };
const step = (ms: number = STEP_MS) => { now += ms; room.step(); };
beforeEach(() => { sqlite = new DatabaseSync(':memory:'); now = 1e12; start(); });

function join(name: string) {
  const heard: ServerMessage[] = [], line = room.connect({ send: text => { heard.push(JSON.parse(text)); }, close: () => {} });
  line.message(JSON.stringify({ t: 'hello', name }));
  const { you } = heard.find(m => m.t === 'welcome') as Extract<ServerMessage, { t: 'welcome' }>;
  const news = () => heard.flatMap(m => (m.t === 'news' && m.feature === 'groups' ? [m.news as GroupsNews] : []));
  /** With a * behind whoever is away. */
  const group = () => { const last = news().findLast(n => 'members' in n); return last && 'members' in last ? last.members.map(m => m.name + (m.id === null ? '*' : '')).sort().join(' ') : ''; };
  const asked = () => { const last = news().findLast(n => 'asked' in n); return !!last && 'asked' in last && last.asked !== null; };
  return { you, group, asked, ask: (what: Record<string, unknown>) => line.message(JSON.stringify({ t: 'ask', feature: 'groups', ask: what })), hangUp: () => line.closed() };
}

it('takes in only whoever says yes', () => {
  const ada = join('Ada'), ben = join('Ben'), cem = join('Cem');
  ben.ask({ answer: true }); expect(ben.group()).toBe('');
  ada.ask({ invite: ben.you }); expect([ben.asked(), ada.group(), ben.group()]).toEqual([true, '', '']);
  cem.ask({ answer: true }); expect(cem.group()).toBe('');
  ben.ask({ answer: false }); expect([ben.asked(), ada.group()]).toEqual([false, '']);
  ada.ask({ invite: ben.you }); expect(ben.asked()).toBe(false);
  step(GROUP.rests + 1000); ada.ask({ invite: ben.you }); ben.ask({ answer: true });
  expect([ada.group(), ben.group()]).toEqual(['Ada Ben', 'Ada Ben']);
  // Somebody outside can't take anyone out.
  cem.ask({ remove: 'Ben' }); expect(ada.group()).toBe('Ada Ben');
  ada.ask({ remove: 'Ben' }); expect([ada.group(), ben.group()]).toEqual(['', '']);
});

it('keeps the place of whoever is away for a while, also over a new start of the server', () => {
  let ada = join('Ada'), ben = join('Ben');
  ada.ask({ invite: ben.you }); ben.ask({ answer: true });
  ben.hangUp(); expect(ada.group()).toBe('Ada Ben*');
  ben = join('Ben'); expect([ada.group(), ben.group()]).toEqual(['Ada Ben', 'Ada Ben']);
  start(); ada = join('Ada'); expect(ada.group()).toBe('Ada Ben*');
  ben = join('Ben'); expect(ada.group()).toBe('Ada Ben');
  ben.hangUp(); step(GROUP.away + 2000); expect(room).toBeTruthy();
  start(); ada = join('Ada'); expect(ada.group()).toBe('');
});
