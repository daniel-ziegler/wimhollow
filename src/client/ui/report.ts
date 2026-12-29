// The one button with which players report a problem (docs/reports.md): a small window for a few words. It says all that goes with them.
import { MOST_WORDS, REPORTS_PATH, type Report } from '../../rules/reports';
import { AS_ALPHA, query, TRY } from '../address';
import { halt } from '../pace';
import './report.css';

/** Whether the button is there: in the alpha, and with ?report anywhere else, to try it (/?alone&report). */
export const takesReports = () => !TRY && (AS_ALPHA || query.has('report'));

const FLAG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 21V4" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/><path d="M7 4.5h11l-2.6 4 2.6 4H7z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';
const SAYS: Record<number, string> = { 429: 'Too many reports right now. Your words stay here, so try again in a few minutes.', 400: 'That couldn’t be sent. Try it in other words.', 413: 'That is too long. Try fewer words.' };

/** pauses: whether the world is only theirs, so that it stands still while they write. */
export function offerReport(pauses: boolean, where: () => Pick<Report, 'x' | 'z' | 'world'>, say: (text: string) => void) {
  const way = document.createElement('button'), back = document.createElement('div'), box = document.createElement('form'), title = document.createElement('h2'), label = document.createElement('label'), words = document.createElement('textarea');
  const sent = document.createElement('p'), wrong = document.createElement('p'), ends = document.createElement('div'), no = document.createElement('button'), go = document.createElement('button');
  way.type = no.type = 'button'; go.type = 'submit';
  way.id = 'report-way'; way.innerHTML = FLAG; way.title = 'Report a problem'; way.setAttribute('aria-label', way.title);
  back.id = 'report'; back.hidden = true;
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-labelledby', 'report-title');
  title.id = 'report-title'; title.textContent = way.title;
  label.textContent = 'What went wrong?'; words.maxLength = MOST_WORDS; words.rows = 4; words.required = true; label.append(words);
  sent.className = 'sent'; wrong.className = 'wrong'; wrong.setAttribute('role', 'alert');
  no.textContent = 'Cancel'; go.textContent = 'Send'; ends.className = 'ends'; ends.append(no, go);
  box.append(title, label, sent, wrong, ends); back.append(box); document.body.append(back);
  document.getElementById('small-ways')?.append(way);

  /** Where it happened: from when the window opened, because a shared world goes on behind it. */
  let about = { x: 0, z: 0, world: '', build: '' }, busy = false;
  const show = (open: boolean) => { back.hidden = !open; if (pauses) halt(open, back); if (open) words.focus(); else words.blur(); };
  way.addEventListener('click', () => {
    const { x, z, world } = where();
    about = { x: Math.floor(x), z: Math.floor(z), world, build: __BUILD__ };
    sent.textContent = `We also get the place where you are on the map (${about.x}, ${about.z}) and the version of the game (${about.build.slice(0, 7)}). Not your name. Please don’t write anything private.`;
    wrong.textContent = ''; way.blur(); show(true);
  });
  no.addEventListener('click', () => show(false));
  back.addEventListener('pointerdown', e => { e.stopPropagation(); if (e.target === back) show(false); });
  back.addEventListener('wheel', e => e.stopPropagation());
  // The game hears nothing of what is typed. It still hears a key let go, or someone would walk on.
  back.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.isComposing) return;
    if (e.code === 'Escape') { e.preventDefault(); show(false); }
    else if (e.key === 'Enter' && !e.shiftKey && e.target === words && !matchMedia('(pointer: coarse)').matches) { e.preventDefault(); if (!e.repeat) box.requestSubmit(); }
  });
  box.addEventListener('submit', e => {
    e.preventDefault();
    if (busy || !words.value.trim()) return;
    busy = go.disabled = true; wrong.textContent = '';
    void fetch(REPORTS_PATH, { method: 'POST', body: JSON.stringify({ text: words.value, ...about } satisfies Report), signal: AbortSignal.timeout(15_000) }).then(r => r.status, () => 0).then(status => {
      busy = go.disabled = false;
      if (status === 200) { words.value = ''; show(false); say('Thank you! Your report is with us.'); } else wrong.textContent = SAYS[status] ?? 'No answer right now. Your words stay here, so try again in a moment.';
    });
  });
}
