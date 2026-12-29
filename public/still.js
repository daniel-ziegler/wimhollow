// Runs before anything else on the page. When the page loads itself again for an update, this covers it with the
// last picture of the world until the world is back (src/client/still.ts), so that nobody sees it go.
// A browser that blocks all website data refuses even to be asked, and the game asks in many places. Then these last as long as the page.
for (const name of ['localStorage', 'sessionStorage']) try { void window[name]; } catch {
  const kept = new Map();
  Object.defineProperty(window, name, { configurable: true, value: { getItem: key => kept.get(String(key)) ?? null, setItem: (key, value) => { kept.set(String(key), String(value)); }, removeItem: key => { kept.delete(String(key)); }, clear: () => kept.clear() } });
}
try {
  const picture = sessionStorage.getItem('still');
  sessionStorage.removeItem('still');
  if (picture?.startsWith('data:image/jpeg') && sessionStorage.getItem('walk-back-in')) {
    const still = document.createElement('div');
    still.id = 'still';
    still.style.cssText = `position:fixed;inset:0;z-index:100;background:url(${picture}) center/100% 100%;transition:opacity .25s`;
    document.body.append(still);
    // Never in the way for long, whatever goes wrong.
    setTimeout(() => still.remove(), 15000);
  }
} catch { /* no picture: the page just loads */ }
// One of the page's own scripts can be missing for some seconds right after an update. Then this asks for them quietly until all are there, and loads the page anew once, still behind the loading screen.
// Once and never again until the game has opened (main.ts takes the mark away), so that it can't go round in circles.
let asking = false;
addEventListener('error', async event => {
  if (event.target?.tagName !== 'SCRIPT' || asking) return;
  asking = true;
  const MARK = 'loaded-anew', say = text => { const words = document.querySelector('#loading .say'); if (words) words.textContent = text; };
  say('The game is just being updated. One moment…');
  let anew = false, answered = false, there = false;
  // Where nothing is kept, only the browser itself knows that this page was loaded again already.
  try { anew = sessionStorage.getItem(MARK) !== null || performance.getEntriesByType('navigation')[0]?.type === 'reload' && !(sessionStorage instanceof Storage); } catch { anew = true; }
  const files = [...document.querySelectorAll('script[type="module"][src], link[rel="modulepreload"]')].map(e => e.src || e.href);
  for (const wait of [0.5, 1, 1, 1, 2, 2, 3, 4, 5, 6]) {
    await new Promise(done => setTimeout(done, wait * 1000));
    // Asked past what the browser keeps, so that it never holds on to a missing one.
    const all = await Promise.all(files.map(file => fetch(file, { cache: 'reload' }).then(a => { answered = true; return a.ok; }, () => false)));
    if ((there = all.every(Boolean))) break;
  }
  // Even if one never came: a newer page may name other scripts. Without any answer it is the connection, and loading anew would only lose this page.
  if (!anew && answered) { try { sessionStorage.setItem(MARK, 'yes'); } catch { /* the browser knows */ } location.reload(); return; }
  say(there ? 'The game is there now. Please load the page again.' : 'The game didn’t load. Check your connection, then load the page again.');
}, true);
// How large this person wants everything that lies over the world (src/client/ui/menu.ts), before any of it shows.
try {
  const size = Number(localStorage.getItem('wimhollow-size'));
  const most = Math.max(100, Math.floor(Math.min(innerWidth * 0.046, innerHeight * 0.024) / 1.6) * 10);
  if (size >= 70 && size <= 130) document.documentElement.style.setProperty('--ui', String(Math.min(size, most) / 100));
} catch { /* private browsing */ }
