// Runs before anything else on the page. When the page loads itself again for an update, this covers it with the
// last picture of the world until the world is back (src/client/still.ts), so that nobody sees it go.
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
// The page's own script can be missing for some seconds right after an update. Then the page tries again by itself, instead of standing still.
addEventListener('error', event => {
  if (event.target?.tagName !== 'SCRIPT') return;
  const say = text => { const words = document.querySelector('#loading .say'); if (words) words.textContent = text; };
  let tries = 0;
  try { tries = Number(sessionStorage.getItem('script-tries')); sessionStorage.setItem('script-tries', String(tries + 1)); } catch { tries = 9; }
  if (tries >= 6) { say('The game didn’t load. Check your connection, then load the page again.'); return; }
  say('The game is just being updated. One moment…');
  setTimeout(() => location.reload(), 2500);
}, true);
