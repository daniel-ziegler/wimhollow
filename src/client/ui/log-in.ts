// On the test pages at the prototype's address: asks for the family code as soon as the login is missing, and not only when a comment can't go out. The world runs without it.
import { labOf } from '../../rules/lab';
import { REST, TEST } from '../address';
import { enter, status } from '../connection';
import './log-in.css';

const LATER = 'log-in-later', LOOKS_MS = 10 * 60_000;

export function watchLogin(back: () => void) {
  if ((TEST ?? REST) === null || !labOf(location.hostname)) return;
  const box = document.createElement('form'), words = document.createElement('p'), code = document.createElement('input'), go = document.createElement('button'), later = document.createElement('button');
  box.id = 'log-in'; box.hidden = true; box.setAttribute('aria-label', 'Log in');
  code.type = 'password'; code.required = true; code.maxLength = 200; code.autocomplete = 'current-password'; code.placeholder = 'Family code'; code.setAttribute('aria-label', 'Family code');
  go.type = 'submit'; go.textContent = 'Log in'; later.type = 'button'; later.className = 'quiet'; later.textContent = 'Not now';
  for (const part of [words, code, go, later]) part.classList.add('log-in-part');
  box.append(words, code, go, later); document.body.append(box);
  for (const type of ['keydown', 'pointerdown'] as const) box.addEventListener(type, e => e.stopPropagation());
  later.addEventListener('click', () => { box.hidden = true; try { sessionStorage.setItem(LATER, 'yes'); } catch { /* asked again then */ } });
  box.addEventListener('submit', e => {
    e.preventDefault(); go.disabled = true;
    void enter(code.value).then(state => {
      go.disabled = false;
      if (state === 'inside') { code.value = ''; box.hidden = true; back(); return; }
      words.textContent = state === 'wrong-code' ? 'That isn’t the family code.' : state === 'wait' ? 'Too many tries. Wait a minute, then try again.' : 'No answer right now. Try again.';
      code.focus();
    });
  });
  let looked = -Infinity;
  const look = async () => {
    if (document.hidden || performance.now() - looked < LOOKS_MS) return;
    looked = performance.now();
    const state = await status();
    if (state === 'inside') box.hidden = true;
    try { if (state !== 'outside' || !box.hidden || sessionStorage.getItem(LATER)) return; } catch { /* private browsing */ }
    words.textContent = 'You’re logged out, so your comments can’t reach Claude. Log in once with the family code.'; box.hidden = false;
  };
  void look(); document.addEventListener('visibilitychange', () => void look()); setInterval(() => void look(), 60_000);
}
