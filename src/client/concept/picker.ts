// The bar at the bottom of the concept page: which tree stands in the field, or all of them together.
import { OAKS } from './oaks';

const STYLE = `body > *:not(canvas, #picker, script, style) { display: none !important }
#picker { position: fixed; z-index: 50; inset: auto 0 calc(12px + env(safe-area-inset-bottom)); display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 0 10px; pointer-events: none; font: 600 15px/1.25 Nunito, sans-serif }
#picker p { margin: 0; padding: 7px 14px; border-radius: 12px; background: #1d1830cc; color: #fff; text-align: center }
#picker .row { pointer-events: auto; display: flex; gap: 4px; padding: 5px; border-radius: 16px; background: #fbf3e2; box-shadow: 0 3px 0 #1d183055; max-width: 100%; box-sizing: border-box; overflow-x: auto; scrollbar-width: none }
#picker button { flex: none; min-height: 44px; padding: 0 14px; border: 0; border-radius: 12px; background: none; color: #3b2a45; font: inherit; cursor: pointer; white-space: nowrap }
#picker button:hover { background: #efe0c4 }
#picker button[aria-pressed=true] { background: #2f6f5c; color: #fff }
#picker button:focus-visible { outline: 3px solid #c4524a; outline-offset: -3px }`;

export function picker(choose: (look: number) => void, together: () => void, start: number) {
  const style = document.createElement('style'), bar = document.createElement('div'), row = document.createElement('div'), says = document.createElement('p');
  style.textContent = STYLE; bar.id = 'picker'; row.className = 'row'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Trees');
  const all = ['Now', ...OAKS.map((o, i) => `${i + 1}. ${o.name}`), 'All together'], texts = ['The oak that is in the game today', ...OAKS.map(o => o.about), 'The first six mixed in a grove'];
  const buttons = all.map((name, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = name;
    b.onclick = () => { if (i > OAKS.length) together(); else choose(i); show(i); b.blur(); b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); };
    row.append(b); return b;
  });
  const show = (now: number) => { says.textContent = texts[now]!; buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === now))); };
  bar.append(says, row); document.head.append(style); document.body.append(bar); show(start);
}
