// The bar at the bottom of the concept page: which thorns to show, and whether the way is open.
import { design, DESIGNS } from './thorns';

const STYLE = `body > *:not(canvas, #picker, script, style) { display: none !important }
#picker { position: fixed; z-index: 50; inset: auto 0 calc(12px + env(safe-area-inset-bottom)); display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; padding: 0 10px; pointer-events: none; font: 600 15px/1.2 Nunito, sans-serif }
#picker > * { pointer-events: auto }
#picker .row { display: flex; gap: 4px; padding: 5px; border-radius: 16px; background: #fbf3e2; box-shadow: 0 3px 0 #1d183055; max-width: 100%; overflow-x: auto; scrollbar-width: none }
#picker button { flex: none; min-height: 44px; padding: 0 14px; border: 0; border-radius: 12px; background: none; color: #3b2a45; font: inherit; cursor: pointer; white-space: nowrap }
#picker button:hover { background: #efe0c4 }
#picker button[aria-pressed=true] { background: #2f6f5c; color: #fff }
#picker button:focus-visible { outline: 3px solid #c4524a; outline-offset: -3px }
#picker .gate { background: #c4524a; color: #fff; border-radius: 16px; min-height: 54px; box-shadow: 0 3px 0 #1d183055 }
#picker .gate:hover { background: #a94343 }`;

export function picker(gate: (open: boolean) => void, isOpen: () => boolean) {
  const style = document.createElement('style'), bar = document.createElement('div'), row = document.createElement('div'), way = document.createElement('button');
  style.textContent = STYLE; bar.id = 'picker'; row.className = 'row'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Thorn bush designs'); way.className = 'gate';
  const buttons = ['Now', ...DESIGNS.map((d, i) => `${i + 1}. ${d.name}`)].map((name, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = name;
    b.onclick = () => { design.now = i; show(); b.blur(); b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); };
    row.append(b); return b;
  });
  let said: boolean | null = null;
  const show = () => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === design.now)));
  const word = () => { const open = isOpen(); if (open !== said) { said = open; way.textContent = open ? 'Close the thorns' : 'Open the thorns'; } };
  way.type = 'button'; way.onclick = () => { gate(!isOpen()); word(); way.blur(); };
  bar.append(row, way); document.head.append(style); document.body.append(bar); show(); word(); setInterval(word, 250);
}
