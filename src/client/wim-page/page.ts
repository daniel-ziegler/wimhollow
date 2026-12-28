// The page at /wim: all that Wim says in one table, with room for new words beside each line. Update puts them into the game (rules/wim-lines.ts).
import { leftOut, tidied, WIM_LINES, WIM_PATH, wimLine, whyNotLine, type Rewrites, type WimLineId, type WimWorld } from '../../rules/wim-lines';
import { enter, status } from '../connection';

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = '') => { const e = document.createElement(tag); e.className = className; e.textContent = text; return e; };
const say = (text: string) => { get('say').textContent = text; };
const WORLDS: { readonly [W in WimWorld]: string } = { intro: 'Main world', wide: 'Shorter start from before', small: 'Old small world' };
/** What isn't sent yet stays on this device, also when the page closes. */
const DRAFTS = 'wim-page-drafts';
const LOST = 'The server doesn’t answer right now. Your words are still here. Please try again in a moment.';

/** One line of the table. Its box is empty until someone writes in it. */
interface Row { id: WimLineId; row: HTMLElement; now: HTMLElement; box: HTMLTextAreaElement; note: HTMLElement; first: HTMLElement; done: boolean }
const rows: Row[] = [];
let rewrites: Rewrites = {}, busy = false;

const nowOf = (id: WimLineId) => rewrites[id]?.text ?? wimLine(id).text;
/** The new words, or null if there are none that would change something. */
const fresh = (r: Row) => { const text = tidied(r.id, r.box.value); return text && text !== nowOf(r.id) ? text : null; };

function keep() {
  try { localStorage.setItem(DRAFTS, JSON.stringify(Object.fromEntries(rows.filter(r => r.box.value.trim()).map(r => [r.id, r.box.value])))); } catch { /* private browsing */ }
}
function drafts(): Record<string, unknown> {
  try { return JSON.parse(localStorage.getItem(DRAFTS) ?? '{}') as Record<string, unknown>; } catch { return {}; }
}

/** Shows what counts now for one line, and what is wrong with the new words. */
function draw(r: Row) {
  const text = fresh(r), { fills } = wimLine(r.id), mine = rewrites[r.id], why = text && whyNotLine(r.id, text), without = text && !why ? leftOut(r.id, text) : [];
  r.now.textContent = nowOf(r.id);
  r.row.classList.toggle('new', text !== null); r.row.classList.toggle('done', r.done && text === null);
  r.note.replaceChildren(...(r.done && text === null ? [make('b', '', 'Updated. Wim says this now. ')] : []),
    ...(why ? [make('span', 'wrong', why)] : without.length ? [make('span', 'wrong', `${without.map(name => `{${name}}`).join(' and ')} is missing, so players won’t see that part. You can still update.`)] : []),
    ...(fills && !why && !without.length ? [make('span', '', `The game fills in ${Object.entries(fills).map(([name, example]) => `{${name}}, such as “${example}”`).join(', and ')}. Keep it in your words.`)] : []));
  r.first.replaceChildren();
  if (!mine) return;
  const back = make('button', 'back', 'Go back to the first words');
  back.type = 'button'; back.addEventListener('click', () => void send({ [r.id]: '' }, [r]));
  r.first.append(make('p', 'note', `${mine.over === wimLine(r.id).text ? 'First words' : 'The first words have changed since. They are now'}: “${wimLine(r.id).text.replaceAll('\n', ' / ')}”`), back);
}
function drawBar() {
  const news = rows.filter(r => fresh(r) !== null), wrong = news.filter(r => whyNotLine(r.id, fresh(r)!));
  get<HTMLButtonElement>('update').disabled = busy || !news.length || wrong.length > 0;
  if (busy) return;
  if (wrong.length) say(wrong.length === 1 ? 'One new line can’t be used yet. It’s marked in red.' : `${wrong.length} new lines can’t be used yet. They’re marked in red.`);
  else if (news.length) say(news.length === 1 ? '1 new line, not in the game yet' : `${news.length} new lines, not in the game yet`);
}

function build() {
  const parts = new Map<string, HTMLElement>(), kept = drafts();
  for (const id of Object.keys(WIM_LINES) as WimLineId[]) {
    const { part, when, in: where } = wimLine(id);
    // Nobody can come across these in any world that is open.
    if (!where.length) continue;
    let body = parts.get(part);
    if (!body) {
      const section = make('section'), table = make('table'), head = make('thead'), titles = make('tr');
      titles.append(...['When he says it', 'What he says now', 'New words'].map(t => { const th = make('th', '', t); th.scope = 'col'; return th; }));
      head.append(titles); body = make('tbody'); table.append(head, body); section.append(make('h2', '', part), table); get('lines').append(section); parts.set(part, body);
    }
    const row = make('tr'), about = make('td', '', when), says = make('td'), write = make('td'), now = make('div', 'now'), first = make('div'), box = make('textarea'), note = make('p', 'note');
    const worlds = make('div'); worlds.append(...where.map(w => make('span', 'world', WORLDS[w]))); about.append(worlds);
    box.setAttribute('aria-label', `New words for: ${when}`); box.rows = 2;
    if (typeof kept[id] === 'string') box.value = kept[id];
    says.append(now, first); write.append(box, note); row.append(about, says, write); body.append(row);
    const r: Row = { id, row, now, box, note, first, done: false };
    box.addEventListener('input', () => { r.done = false; draw(r); drawBar(); keep(); });
    rows.push(r);
  }
}
const drawAll = () => { for (const r of rows) draw(r); drawBar(); };

/** Reads what counts now, or asks for the family code. */
async function look() {
  try {
    const answer = await fetch(WIM_PATH, { cache: 'no-store', signal: AbortSignal.timeout(15_000) });
    if (answer.status === 401) { get('enter').hidden = false; get('lines').hidden = true; get('bar').hidden = false; get('update').hidden = true; say((await status()) === 'outside' ? 'Type the family code once to open this page.' : LOST); return; }
    if (answer.status === 404) { get('bar').hidden = false; get('update').hidden = true; say('This page only works on the prototype’s address, not in the live game.'); return; }
    if (!answer.ok) throw new Error(String(answer.status));
    rewrites = await answer.json() as Rewrites;
    get('enter').hidden = true; get('lines').hidden = get('bar').hidden = get('update').hidden = false;
    drawAll();
  } catch { get('bar').hidden = false; say('The server doesn’t answer right now. Trying again.'); setTimeout(() => void look(), 4000); }
}
async function send(words: Record<string, string>, sent: Row[]) {
  if (busy) return;
  busy = true; drawBar(); say('Updating…');
  let said = LOST;
  try {
    const answer = await fetch(WIM_PATH, { method: 'POST', body: JSON.stringify(words), signal: AbortSignal.timeout(15_000) });
    if (answer.status === 401) { said = 'Please type the family code first. Your words are still here.'; get('enter').hidden = false; }
    else if (answer.status === 400) said = 'The game has changed since this page was opened. Reload the page, and your words will still be here.';
    else if (answer.ok) {
      rewrites = await answer.json() as Rewrites;
      for (const r of rows) r.done = sent.includes(r);
      // Only what was sent. Something may have been typed meanwhile.
      for (const r of sent) if (words[r.id] && tidied(r.id, r.box.value) === words[r.id]) r.box.value = '';
      keep();
      said = `Updated: ${sent.length === 1 ? '1 line is' : `${sent.length} lines are`} in the prototype now. Go back to the game’s tab to hear ${sent.length === 1 ? 'it' : 'them'}.`;
    }
  } catch { /* said already */ }
  busy = false; drawAll(); say(said);
}

get('update').addEventListener('click', () => {
  const sent = rows.filter(r => fresh(r) !== null);
  void send(Object.fromEntries(sent.map(r => [r.id, fresh(r)!])), sent);
});
get('enter').addEventListener('submit', event => {
  event.preventDefault();
  void enter(get<HTMLInputElement>('code').value).then(state => {
    if (state === 'inside') { get<HTMLInputElement>('code').value = ''; void look(); } else say(state === 'wrong-code' ? 'That isn’t the family code. Check it and try again.' : state === 'wait' ? 'Too many tries. Wait a minute, then try again.' : 'The server doesn’t answer right now. Please try again.');
  });
});
build();
void look();
