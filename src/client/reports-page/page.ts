// The page at /reports: the feedback and problems that players sent (rules/reports.ts), for whoever has the family code. Strangers wrote them, so their words only ever go in as plain text.
import { AT_ONCE, REPORT_DONE_PATH, REPORT_PICTURE_PATH, REPORTS_PATH, prototypeOfAlpha, type KeptReport } from '../../rules/reports';
import { ALPHA } from '../../rules/alpha';
import { enter } from '../connection';

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = '') => { const e = document.createElement(tag); e.className = className; e.textContent = text; return e; };
const say = (text: string) => { get('say').textContent = text; };
const LOST = 'The server doesn’t answer right now. Try again in a moment.';
/** Where a spot opens: here, but the alpha's own address opens none, so its reports open them on the prototype. Empty if this address doesn't tell where that is. */
const GAME = ALPHA ? prototypeOfAlpha(location.hostname) : location.origin;
const all: KeptReport[] = [];

function draw() {
  const shown = all.filter(r => !r.done || get<HTMLInputElement>('all').checked), open = all.filter(r => !r.done).length;
  get('list').replaceChildren(...shown.map(r => {
    const item = make('li', r.done ? 'done' : ''), about = make('p', 'about', `Number ${r.id}, ${new Date(r.came).toLocaleString()}, version ${r.build.slice(0, 7)}, `), spot = make('a', '', `${r.world} at ${r.x}, ${r.z}`), mark = make('button', '', r.done ? 'Open again' : 'Done');
    if (GAME) spot.href = `${GAME}/?${new URLSearchParams({ alone: '', world: r.world, at: `${r.x},${r.z}` })}`; spot.target = '_blank'; spot.rel = 'noopener';
    about.append(spot); mark.type = 'button';
    mark.addEventListener('click', () => {
      mark.disabled = true;
      void fetch(REPORT_DONE_PATH, { method: 'POST', body: JSON.stringify({ id: r.id, done: !r.done }), signal: AbortSignal.timeout(15_000) }).then(a => a.ok, () => false).then(ok => { if (ok) { r.done = !r.done; draw(); } else { mark.disabled = false; say(LOST); } });
    });
    const pictures = make('p', 'pictures');
    pictures.append(...r.pictures.map((id, i) => {
      const whole = make('a'), small = make('img');
      small.src = whole.href = `${REPORT_PICTURE_PATH}?id=${id}`; small.alt = `Screenshot ${i + 1}`; small.loading = 'lazy'; whole.target = '_blank'; whole.rel = 'noopener';
      whole.append(small); return whole;
    }));
    item.append(make('p', 'words', r.text), ...(r.pictures.length ? [pictures] : []), about, mark);
    return item;
  }));
  say(all.length ? `${open} open${get('older').hidden ? '' : ' among the newest'}` : 'Nobody has sent anything yet.');
}
async function look() {
  try {
    const last = all.at(-1), answer = await fetch(`${REPORTS_PATH}${last ? `?before=${last.id}` : ''}`, { cache: 'no-store', signal: AbortSignal.timeout(15_000) });
    if (answer.status === 401) { get('enter').hidden = false; say('Type the family code once to open this page.'); return; }
    if (!answer.ok) throw new Error(String(answer.status));
    const more = await answer.json() as KeptReport[];
    all.push(...more);
    get('enter').hidden = true; get('filter').hidden = false; get('older').hidden = more.length < AT_ONCE;
    draw();
  } catch { say(LOST); }
}
get('all').addEventListener('change', draw);
get('older').addEventListener('click', () => void look());
get('enter').addEventListener('submit', event => {
  event.preventDefault();
  void enter(get<HTMLInputElement>('code').value).then(state => {
    if (state === 'inside') { get<HTMLInputElement>('code').value = ''; void look(); } else say(state === 'wrong-code' ? 'That isn’t the family code.' : state === 'wait' ? 'Too many tries. Wait a minute, then try again.' : LOST);
  });
});
void look();
