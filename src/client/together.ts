// The first screen of the page where several people fight the camps together (/?test=together): a name and a ready-made build. The key to the room stands behind the # of the link.
import { query } from './address';
import { MAX_NAME_LENGTH } from '../rules/config';
import { cleanName } from '../rules/protocol';
import { BUILD_IDS, isBuild, type BuildId } from '../rules/together';
import './together.css';

export const TOGETHER = query.has('together');
export const BUILDS: Readonly<Record<BuildId, readonly [name: string, line: string]>> = {
  tank: ['Tank', 'A shield and lots of health. Throw it to pull the enemies to you, and keep them there.'],
  healer: ['Healer', 'A staff with Life. It heals friends and hurts enemies.'],
  damage: ['Heavy hitter', 'A greatsword or hammer. Slow, big swings that hit several enemies.'],
  archer: ['Archer', 'A bow. Stay far away and shoot.'],
  chain: ['Chain', 'A sword whose hits set off fireballs and other patches.'],
  shadow: ['Shadow', 'A quick sword with Shadow on it.'],
  lightning: ['Lightning', 'Lightning on a sword at first, and the Silver Staff in later camps.'],
};
const KEPT = 'together-who';
export interface Who { name: string; build: BuildId }
/** What this browser plays right now. It is said again after each new connection. */
export const mine: { who: Who | null } = { who: null };
export const roomKey = () => location.hash.slice(1);

export const buildCards = (now: () => BuildId | null, pick: (build: BuildId) => void) => {
  const all = document.createElement('div'); all.className = 'builds';
  const mark = () => { for (const b of all.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.build === now())); };
  for (const id of BUILD_IDS) {
    const b = document.createElement('button'), name = document.createElement('b'), line = document.createElement('span');
    b.type = 'button'; b.dataset.build = id; b.title = BUILDS[id][1]; name.textContent = BUILDS[id][0]; line.textContent = BUILDS[id][1]; b.append(name, line);
    b.addEventListener('click', () => { pick(id); mark(); b.blur(); }); all.append(b);
  }
  mark();
  return { all, mark };
};

/** Over the loading screen, so that people choose while the rest is made. */
export function askWho(note = ''): Promise<Who> {
  return new Promise(done => {
    let kept: Partial<Who> = {};
    try { kept = JSON.parse(localStorage.getItem(KEPT) ?? '{}') as Partial<Who>; } catch { /* nothing kept */ }
    let build: BuildId | null = isBuild(kept.build) ? kept.build : null;
    const form = document.createElement('form'), title = document.createElement('h1'), says = document.createElement('p'), name = document.createElement('input'), go = document.createElement('button');
    form.id = 'together'; title.textContent = 'Fight the camps together'; name.maxLength = MAX_NAME_LENGTH; name.required = true; name.placeholder = 'Your name'; name.value = kept.name ?? ''; name.autocomplete = 'off'; name.setAttribute('aria-label', 'Your name');
    says.textContent = note || (roomKey() ? 'Everyone who opens this link lands in the same place. Your gear and patches are put on for you.' : 'This link is not complete. Its end, from the # on, is missing.');
    go.type = 'submit'; go.className = 'go'; go.textContent = 'Go in';
    const ready = () => { go.disabled = build === null || !cleanName(name.value) || !roomKey(); }, cards = buildCards(() => build, id => { build = id; ready(); });
    name.addEventListener('input', ready); ready();
    for (const type of ['keydown', 'keyup', 'pointerdown', 'wheel'] as const) form.addEventListener(type, e => e.stopPropagation());
    form.append(title, says, name, cards.all, go); document.body.append(form);
    if (!name.value) name.focus();
    form.addEventListener('submit', e => {
      e.preventDefault();
      const clean = cleanName(name.value);
      if (!clean || !build) return;
      const who = mine.who = { name: clean, build };
      try { localStorage.setItem(KEPT, JSON.stringify(who)); } catch { /* asked again next time */ }
      form.remove(); done(who);
    });
  });
}
