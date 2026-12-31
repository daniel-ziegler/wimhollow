// The card on which people name their Spirit Mount: right after they bought it, and from the old spirit's shop later. The rules are in rules/features/steed.ts.
import { MAX_NAME_LENGTH } from '../../../rules/config';
import { cleanName } from '../../../rules/protocol';
import { hands } from '../../hands';
import { steedName } from '../../steed/ride';
import { NO_FILL } from '../no-fill';
import type { App } from './screen';
import './mount-name.css';

/** done: they gave it this name, or null if they left it for later. */
export function mountName(app: App, done: (name: string | null) => void) {
  const box = document.createElement('form');
  box.id = 'mount-name'; box.hidden = true; box.setAttribute('aria-label', 'Name your Spirit Mount');
  box.innerHTML = `<h2>Name your Spirit Mount</h2><input name="mount" maxlength="${MAX_NAME_LENGTH}" ${NO_FILL} spellcheck="false" enterkeyhint="done" aria-label="Its name" placeholder="Its name"><footer><button type="button" data-later>Later</button><button type="submit">That’s its name</button></footer>`;
  const text = box.querySelector('input')!, gives = box.querySelector<HTMLButtonElement>('[type=submit]')!;
  document.getElementById('hud')!.append(box);
  const fits = () => { gives.disabled = !cleanName(text.value); };
  function end(name: string | null) { if (box.hidden) return; text.blur(); box.hidden = true; done(name); }
  // Letters are for the name here, and Escape for later.
  for (const type of ['keydown', 'pointerdown'] as const) box.addEventListener(type, e => { e.stopPropagation(); if ((e as KeyboardEvent).key === 'Escape') end(null); });
  text.addEventListener('input', fits);
  box.querySelector('[data-later]')!.addEventListener('click', () => end(null));
  box.addEventListener('submit', e => { e.preventDefault(); const name = cleanName(text.value); if (!name) return; app.ask('steed', { name }); end(name); });
  return {
    get isOpen() { return !box.hidden; },
    open() { text.value = steedName(app.game) ?? ''; fits(); box.hidden = false; if (!hands.touch) { text.focus(); text.select(); } },
    /** Without a word, such as when they walked away. */
    close() { text.blur(); box.hidden = true; },
  };
}
