// The one button with which players tell us what they think or what broke (docs/reports.md): a short form with beginnings of sentences. It says all that goes with them.
import { hands } from '../hands';
import { FINISHED, MOST_LINE, REPORTS_PATH, sentences, STARTERS, type Report } from '../../rules/reports';
import { AS_ALPHA, query, STAGE, TRY } from '../address';
import { halt } from '../pace';
import { shotPicker } from './shots';
import { sizable } from './sizable';
import './report.css';

/** Whether the button is there: in the alpha, at its end as a stage, and with ?report anywhere else, to try it (/?alone&report). */
export const takesReports = () => !TRY && (AS_ALPHA || STAGE === 'ending' || query.has('report'));

const BUBBLE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4.5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-4.5 4v-4H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M7.5 9h9M7.5 12.4h5.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
const SAYS: Record<number, string> = { 429: 'Too much feedback right now. Your words stay here, so try again in a few minutes.', 400: 'That couldn’t be sent. Try it in other words.', 413: 'That is too long. Try fewer words.' };

/** Opens the form from the screen at the end of the game. sent: once it has arrived. null where players can't send anything. */
let opens: ((sent: () => void) => void) | null = null, shown = false;
export const feedback = { get open() { return opens; }, get isOpen() { return shown; } };

/** pauses: whether the world is only theirs, so that it stands still while they write. */
export function offerReport(pauses: boolean, where: () => Pick<Report, 'x' | 'z' | 'world'>, say: (text: string) => void) {
  const way = document.createElement('button'), back = document.createElement('div'), box = document.createElement('form'), title = document.createElement('h2'), asks = document.createElement('p');
  const sent = document.createElement('p'), wrong = document.createElement('p'), ends = document.createElement('div'), no = document.createElement('button'), go = document.createElement('button');
  way.type = no.type = 'button'; go.type = 'submit';
  way.id = 'report-way'; way.innerHTML = `${BUBBLE}<span>Feedback</span>`; way.title = 'Tell us what you think'; way.ariaLabel = 'Feedback';
  back.id = 'report'; back.hidden = true;
  box.tabIndex = -1; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'report-title');
  title.id = 'report-title'; title.textContent = 'What do you think?';
  asks.textContent = 'Finish any of these. Skip the rest.';
  const lines = STARTERS.map(({ begins, ends }) => {
    const label = document.createElement('label'), words = document.createElement('textarea');
    words.maxLength = MOST_LINE; words.rows = 1; words.setAttribute('aria-label', ends ? `${begins} … ${ends}` : begins);
    // Where a field doesn't grow by itself (report.css has how far).
    if (!CSS.supports('field-sizing', 'content')) words.addEventListener('input', () => { words.style.height = 'auto'; words.style.height = `${words.scrollHeight + 5}px`; });
    label.append(begins, words, ...(ends ? [ends] : []));
    return { label, words };
  });
  const shots = shotPicker(back, text => { wrong.textContent = text; });
  sent.className = 'sent'; wrong.className = 'wrong'; wrong.setAttribute('role', 'alert');
  no.textContent = 'Cancel'; go.textContent = 'Send'; ends.className = 'ends'; ends.append(wrong, no, go);
  const inside = Object.assign(document.createElement('div'), { className: 'in' });
  inside.append(title, asks, ...lines.map(l => l.label), shots.row, sent, ends); box.append(inside); back.append(box); document.body.append(back);
  sizable(box, { name: 'report', least: { w: 20, h: 18 }, most: { w: 48, h: 36 }, over: true });
  document.getElementById('small-ways')?.append(way);

  /** Where it was: from when the form opened, because a shared world goes on behind it. */
  let about = { x: 0, z: 0, world: '', build: '' }, busy = false, arrived: (() => void) | null = null;
  /** The key of a report that has arrived without some of its pictures. */
  let owed = '';
  const show = (open: boolean) => {
    back.hidden = !open; shown = open;
    if (pauses) halt(open, back);
    if (open) { window.dispatchEvent(new Event('blur')); /* lets go of every key */ /* A finger would bring up the keyboard over half the form. */ (hands.touch ? box : lines[0]!.words).focus(); }
    else if (document.activeElement instanceof HTMLElement && back.contains(document.activeElement)) document.activeElement.blur();
  };
  const begin = (then: typeof arrived) => {
    const { x, z, world } = where();
    arrived = then; about = { x: Math.floor(x), z: Math.floor(z), world, build: __BUILD__ };
    sent.textContent = `We also get your place on the map (${about.x}, ${about.z})${then ? ',' : ' and'} the game’s version (${about.build.slice(0, 7)})${then ? ' and that you finished the alpha' : ''}. Not your name. Please don’t write or show anything private.`;
    wrong.textContent = ''; show(true);
  };
  opens = begin;
  way.addEventListener('click', () => { way.blur(); begin(null); });
  const thank = () => { owed = ''; show(false); if (arrived) arrived(); else say('Thank you! Your feedback is with us.'); };
  /** Whoever gives up on a picture has still sent their words. */
  const leave = () => { if (busy) return; if (owed) { shots.clear(); thank(); } else show(false); };
  no.addEventListener('click', leave);
  back.addEventListener('pointerdown', e => { e.stopPropagation(); if (e.target === back) leave(); });
  back.addEventListener('wheel', e => e.stopPropagation());
  // Every other key is kept from the game in pace.ts. It still hears a key let go, or someone would walk on.
  back.addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'Escape' && !e.isComposing) { e.preventDefault(); leave(); } });
  box.addEventListener('submit', e => {
    e.preventDefault();
    if (busy) return;
    const words = sentences(lines.map(l => l.words.value), arrived !== null);
    if (!words && !shots.count && owed) { thank(); return; }
    if (!words && !shots.count) { wrong.textContent = 'Finish at least one of them first.'; return; }
    void send(words || (owed ? '' : `${arrived ? `${FINISHED}\n\n` : ''}Only a screenshot.`));
  });
  /** The words first, so that they arrive whatever happens to the pictures. text: empty if only pictures are left to send. */
  const send = async (text: string) => {
    busy = go.disabled = true; wrong.textContent = '';
    go.textContent = 'Sending…';
    let status = 200;
    if (text) {
      const said = await fetch(REPORTS_PATH, { method: 'POST', body: JSON.stringify({ text, ...about } satisfies Report), signal: AbortSignal.timeout(15_000) }).then(async r => ({ status: r.status, key: r.ok ? (await r.json() as { key?: string }).key ?? '' : '' }), () => ({ status: 0, key: '' }));
      status = said.status;
      if (status === 200) { owed = said.key; for (const { words } of lines) { words.value = ''; words.style.height = ''; } }
    }
    const left = status === 200 ? await shots.send(owed) : 0;
    busy = go.disabled = false; go.textContent = 'Send';
    if (status !== 200) wrong.textContent = SAYS[status] ?? 'No answer right now. Your words stay here, so try again in a moment.';
    else if (left) wrong.textContent = `Your feedback arrived, but ${left > 1 ? `${left} screenshots` : 'a screenshot'} didn’t. Press Send to try again, or Cancel to leave it at that.`;
    else thank();
  };
}
