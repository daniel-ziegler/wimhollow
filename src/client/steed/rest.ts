// Keeps the page with the Spirit Mount from slowing down the rest of a computer: it draws at most 60 pictures a second, and none at all while nobody is at the page.
const MOST = 60, /** So long after the last sign of someone it stops: away from the page, and on it. In milliseconds. */ AWAY = 4000, IDLE = 60_000;

/** From here on, everything that asks the browser for its next picture goes by this. */
export function restWhenAlone(ready: () => boolean) {
  const frame = window.requestAnimationFrame.bind(window), clock = performance.now.bind(performance);
  let last = clock(), drawn = 0, resting = false, waits: FrameRequestCallback[] = [], asked = false;
  const sign = document.createElement('div'); sign.id = 'steed-rests'; sign.hidden = true; sign.textContent = 'Resting, so that your computer has less to do. Move the mouse here or click to go on.';
  Object.assign(sign.style, { position: 'fixed', left: '50%', top: '40%', transform: 'translate(-50%, -50%)', zIndex: '50', padding: '14px 22px', borderRadius: '18px', background: 'var(--button)', color: '#2b2340', font: '700 16px/1.4 inherit', textAlign: 'center', maxWidth: 'min(80vw, 360px)', pointerEvents: 'none' }); document.body.append(sign);
  const run = (at: number) => {
    asked = false; const now = clock();
    if (!ready()) last = now;
    if (!navigator.webdriver && now - last > (document.hasFocus() ? IDLE : AWAY)) { resting = true; sign.hidden = false; return; }
    if (now - drawn < 1000 / MOST - 4) { ask(); return; }
    drawn = now; const all = waits; waits = []; for (const then of all) then(at);
  };
  const ask = () => { if (!asked && !resting) { asked = true; frame(run); } };
  window.requestAnimationFrame = then => { waits.push(then); ask(); return 0; };
  const here = () => { last = clock(); if (resting) { resting = false; sign.hidden = true; ask(); } };
  for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'focus', 'touchstart']) window.addEventListener(type, here, { capture: true, passive: true });
  // A key that is held down is someone, too.
  const down = new Set<string>(); window.addEventListener('keydown', e => down.add(e.code), true); window.addEventListener('keyup', e => { down.delete(e.code); here(); }, true); window.addEventListener('blur', () => down.clear());
  window.setInterval(() => { if (down.size) here(); }, 1000);
}
