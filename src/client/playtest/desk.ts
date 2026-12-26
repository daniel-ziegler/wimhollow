// The page at /playtest: turns recording on and off, shows who is in it, plays the sound for the audio and hands out the recordings.
import { PLAYTEST_KEY, PLAYTEST_PATH, type PlaytestInfo, type PlaytestList } from '../../rules/playtest';
import { enter, status } from '../connection';
import { chirp } from './chirp';
import { askState, ServerClock } from './clock';

const LOOK_EVERY = 5000;
/** A player nobody has heard from for this long may have left, or have a problem. */
const QUIET = 35_000;
const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const clock = new ServerClock();
let list: PlaytestList | null = null, busy = false;

const TROUBLE = 'The server doesn’t answer right now. Trying again.';
const say = (text: string) => { get('say').textContent = text; };
const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const item = (text: string, kind = '') => { const li = document.createElement('li'); li.textContent = text; li.className = kind; return li; };
const button = (text: string, act: () => void, kind = '') => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.className = kind; b.addEventListener('click', act); return b; };

/** Asks the server for something, and shows what is on afterwards. Returns false if it didn't answer. */
async function call(what: 'list' | 'start' | 'stop' | `delete?id=${number}`): Promise<boolean> {
  try {
    const answer = await fetch(`${PLAYTEST_PATH}/${what}`, { method: what === 'list' ? 'GET' : 'POST', cache: 'no-store', signal: AbortSignal.timeout(15_000) });
    if (answer.status === 401) { await ask(); return false; }
    if (!answer.ok) throw new Error(String(answer.status));
    list = await answer.json() as PlaytestList;
    if (what !== 'list' || [TROUBLE, 'Looking…'].includes(get('say').textContent)) say('');
    draw();
    return true;
  } catch { say(TROUBLE); return false; }
}
/** One press at a time. */
const press = (id: string, act: () => Promise<unknown>) => get(id).addEventListener('click', async () => {
  if (busy) return;
  busy = true; get<HTMLButtonElement>(id).disabled = true;
  try { await act(); } finally { busy = false; get<HTMLButtonElement>(id).disabled = false; }
});

function draw() {
  if (!list) return;
  const { on, past, now } = list;
  get('enter').hidden = true;
  get('off').hidden = on !== null; get('on').hidden = on === null; get('past').hidden = !past.length;
  if (on) {
    get<HTMLInputElement>('link').value = `${location.origin}/?alone&${PLAYTEST_KEY}=${on.key}`;
    get('players').replaceChildren(...(on.devices.length ? on.devices.map(d => {
      const quiet = now - d.last, li = item(`${d.number}. ${d.name || 'No name'}${d.alone ? ', playing alone' : ''}`, quiet > QUIET ? 'lost' : ''), heard = document.createElement('span');
      heard.textContent = quiet > QUIET ? `quiet since ${time(d.last)}` : 'recording';
      li.append(heard);
      return li;
    }) : [item('Nobody is in the game yet. Players show up here within a minute.', 'none')]));
    get('marks').textContent = on.marks.length ? `Played ${on.marks.map(at => new Date(at).toLocaleTimeString()).join(', ')}.` : '';
  }
  get('tests').replaceChildren(...past.map(row));
}
function row(test: PlaytestInfo) {
  const li = document.createElement('li'), words = document.createElement('span'), save = document.createElement('a'), minutes = Math.max(1, Math.round(((test.stopped ?? test.started) - test.started) / 60_000));
  words.textContent = `${new Date(test.started).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}, ${count(minutes, 'minute')}, ${count(test.devices.length, 'player')}, ${Math.max(0.1, test.letters / 1e6).toFixed(1)} MB`;
  save.href = `${PLAYTEST_PATH}/file?id=${test.id}`; save.download = '';
  let sure = false;
  const remove = button('Delete', () => {
    if (sure) { void call(`delete?id=${test.id}`); return; }
    sure = true; remove.textContent = 'Delete for good?';
  }, 'remove');
  li.append(words, button('Download', () => save.click()), remove);
  return li;
}

async function ask() {
  const state = await status();
  if (state === 'inside') { await call('list'); return; }
  list = null;
  for (const id of ['off', 'on', 'past']) get(id).hidden = true;
  get('enter').hidden = state !== 'outside';
  say(state === 'outside' ? 'Enter the family code to record a playtest.' : state === 'not-set-up' ? 'This world has no family code yet, so nothing can be recorded.' : TROUBLE);
}

get('enter').addEventListener('submit', async event => {
  event.preventDefault();
  const code = get<HTMLInputElement>('code'), state = await enter(code.value);
  if (state === 'inside') { code.value = ''; say(''); await call('list'); }
  else say(state === 'wrong-code' ? 'That isn’t the family code. Check it and try again.' : state === 'wait' ? 'Too many tries. Wait a minute, then try again.' : 'The server doesn’t answer right now. Try again.');
});
press('start', async () => { if (await call('start')) void stayAwake(); });
press('stop', async () => { if (await call('stop')) { say('Stopping. The last seconds are still coming in, so download it in half a minute.'); } });
press('mark', async () => {
  const after = await chirp();
  if (after === null) { say('This browser can’t play the sound. Say the time at the top aloud instead, with the seconds.'); return; }
  const at = Math.round(clock.now() + after);
  for (let tries = 0; tries < 3; tries++) try {
    const answer = await fetch(`${PLAYTEST_PATH}/mark?at=${at}`, { method: 'POST', signal: AbortSignal.timeout(8000) });
    if (answer.ok && ((await answer.json()) as { kept: boolean }).kept) { say(''); await call('list'); return; }
  } catch { /* once more */ }
  say('The server didn’t hear of that sound. Press again, or say the time at the top aloud.');
});
press('copy', async () => {
  const link = get<HTMLInputElement>('link');
  try { await navigator.clipboard.writeText(link.value); get('copy').textContent = 'Copied'; setTimeout(() => { get('copy').textContent = 'Copy the link'; }, 2500); } catch { link.focus(); link.select(); }
});

/** So that this page goes on showing who is there, on a phone on the table. */
async function stayAwake() { try { await navigator.wakeLock?.request('screen'); } catch { /* it may sleep */ } }
const look = () => { if (!document.hidden && !busy) void (list ? call('list') : get('enter').hidden ? ask() : undefined); };
setInterval(look, LOOK_EVERY);
setInterval(() => { get('clock').textContent = new Date(clock.now()).toLocaleTimeString(); }, 200);
document.addEventListener('visibilitychange', () => { if (document.hidden) return; look(); if (list?.on) void stayAwake(); });
setInterval(() => { if (!document.hidden) void askState(clock, null); }, 60_000);
void (async () => { await ask(); for (let i = 0; i < 4; i++) await askState(clock, null); })();
