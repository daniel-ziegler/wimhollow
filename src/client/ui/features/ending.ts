// The ending: a screen that says the playthrough is complete, once the Wartlock has fallen. Going on puts you back where you were.
import type { EndingNews } from '../../../rules/features/ending';
import { TOAD } from '../../../rules/features/toad';
import { fightOf } from '../../fight';
import { LEAF, leaf, Leaves, star } from '../leaves';
import beaten from './ending.webp';
import './ending.css';
import { Reward } from './reward';
import { wardrobe } from '../../wardrobe';
import { side, type StartScreen } from './screen';

/** Seconds: how long the Wartlock lies there before it comes, how long it can't be closed, so that a last blow doesn't, and how long it takes to go. */
const BEAT = 1.1, STAYS = 1.5, GOES = 0.45;

/** A ring of leaves around 250, 250, drawn from the outside in. */
function wreath(): string {
  const rows = [
    { count: 30, far: 186, size: 1.75, lean: 26, colors: [LEAF.iris, LEAF.grass, LEAF.lilac, LEAF.violet, LEAF.mint] },
    { count: 26, far: 170, size: 1.35, lean: -30, colors: [LEAF.lilac, LEAF.lime, LEAF.iris, LEAF.blush] },
  ];
  return rows.map(({ count, far, size, lean, colors }) => Array.from({ length: count }, (_, i) => {
    const turn = (i / count) * 360, a = (turn * Math.PI) / 180;
    if (Math.abs(turn - 180) < 20) return ''; // They would stick out under the ribbon.
    return leaf(250 + Math.sin(a) * far, 250 - Math.cos(a) * far, turn + lean, size * (i % 2 ? 0.88 : 1), colors[i % colors.length]!);
  }).join('')).join('');
}
const RIBBON = '<svg viewBox="0 0 560 104" aria-hidden="true"><g stroke="#1d1830" stroke-width="4" stroke-linejoin="round"><path d="M62 30H4l22 34L4 98h84V70Z" fill="#5c58c4"/><path d="M498 30h58l-22 34 22 34h-84V70Z" fill="#5c58c4"/><path d="M62 82h26v16ZM498 82h-26v16Z" fill="#35317f"/><rect x="58" y="3" width="444" height="80" rx="9" fill="#a5a4f2"/></g><path d="M70 14h420M70 72h420" stroke="#dcdcff" stroke-width="3" stroke-dasharray="9 7"/></svg>';

export const ending: StartScreen = app => {
  const hud = document.getElementById('hud')!, all = document.createElement('div'), leaves = new Leaves();
  all.id = 'ending'; all.hidden = true;
  all.setAttribute('role', 'dialog'); all.setAttribute('aria-modal', 'true'); all.setAttribute('aria-labelledby', 'ending-title');
  all.innerHTML = `<div class="dim"></div><div class="middle"><div class="medal"><svg viewBox="0 0 500 500" aria-hidden="true">${wreath()}<circle cx="250" cy="250" r="176" fill="#5c58c4" stroke="#1d1830" stroke-width="4"/><g transform="translate(74 74) scale(1.76)"><g class="star"><polygon points="${star(16, 96, 76)}" fill="#ffdf86"/><polygon points="${star(16, 82, 66)}" fill="#fff8dc"/></g></g></svg><img src="${beaten}" alt="" draggable="false"></div>
    <h2 id="ending-title">${RIBBON}<b>Playthrough complete!</b></h2><p>You beat the Wartlock, and the world goes on.</p><button type="button">Continue</button></div>`;
  all.insertBefore(leaves.behind, all.children[1]!); all.append(leaves.front);
  hud.append(all);
  const button = all.querySelector('button')!;
  /** The outfits come first, once. */
  let chosen = false;
  const reward = new Reward(app, leaves, () => { chosen = true; due = performance.now(); });
  hud.append(reward.element);
  all.after(leaves.front);

  /** When it may come up, in the clock of frame. */
  let due: number | null = null, age = 0, bursts = 0, left: number | null = null;
  const burst = (count: number, speed: number, from: number, front: number, size = 1.15) => {
    const { left: x, top: y, width, height } = all.querySelector('.medal')!.getBoundingClientRect();
    leaves.burst(x + width / 2, y + height / 2, { count, speed, from, front, size, unit: width / 440, seconds: 3 });
  };
  /** Whether you are looking at something else that fills the screen, or lie knocked out. */
  const busy = () => fightOf(app.game).isDown || document.body.classList.contains('at-garden') || document.querySelector('#bag:not([hidden]), #bench:not([hidden]), #unlocked:not([hidden])') !== null;
  const hide = () => { all.hidden = true; all.classList.remove('going'); hud.classList.remove('at-ending'); leaves.clear(); };
  const show = () => {
    due = null; age = 0; bursts = 0; left = null;
    all.hidden = false; hud.classList.add('at-ending');
    // Lets go of every key and press, so that nobody walks on or keeps hitting behind it.
    window.dispatchEvent(new Event('blur'));
    button.focus({ preventScroll: true });
  };
  const goOn = () => {
    if (all.hidden || left !== null || age < STAYS) return;
    left = age;
    all.classList.add('going'); hud.classList.remove('at-ending'); button.blur();
    burst(26, 900, 120, 1, 0.9);
    app.ask('ending', { seen: true });
  };
  button.addEventListener('click', goOn);
  // No key reaches the world behind it.
  addEventListener('keydown', e => {
    if (all.hidden || left !== null || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!e.repeat && /^(Enter|NumpadEnter|Space|Escape)$/.test(e.code)) goOn();
  }, true);

  // On a page made for trying it: a Wartlock that two hits beat, and the screen by itself.
  const mock = __TRY__.includes('show=reward'), begin = document.createElement('button');
  let falling = 0;
  if (mock) {
    begin.id = 'begin'; begin.type = 'button'; begin.textContent = 'Beat the Wartlock'; hud.append(begin);
    begin.addEventListener('click', () => {
      begin.hidden = true; begin.blur(); chosen = false; wardrobe.reset(app);
      if (!app.game.bag.thorn_sword) app.ask('testing', { give: 'thorn_sword' });
      falling = window.setInterval(() => app.ask('testing', { boss: 'beat' }), 250);
    });
    const again = document.createElement('button');
    again.type = 'button'; again.textContent = 'Start over';
    again.addEventListener('click', () => { again.blur(); if (all.hidden && !reward.isOpen && due === null) { wardrobe.reset(app); begin.hidden = false; } });
    side().append(again);
  }
  const trying = __TRY__.includes('show=ending'), fight = () => app.ask('testing', { boss: 'weak' });
  if (trying) for (const [text, act] of [['Call a weak Wartlock', fight], ['Show the ending', () => app.ask('testing', { ending: true })]] as const) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = text;
    b.addEventListener('click', () => { act(); b.blur(); });
    side().append(b);
  }

  return {
    welcome() {
      due = null; hide(); reward.hide();
      if (trying) setTimeout(() => { app.ask('testing', { give: 'thorn_sword' }); fight(); app.say(`The Wartlock is almost beaten. ${matchMedia('(pointer: coarse)').matches ? 'Tap to walk, and hold Punch to hit it.' : 'Walk with WASD, and hold the mouse to hit it.'}`); }, 600);
    },
    news(news) { clearInterval(falling); due = performance.now() + ((news as EndingNews).late ? 300 : (TOAD.falls + BEAT) * 1000); },
    still: () => reward.still || (!all.hidden && left === null),
    frame(now, elapsed) {
      reward.frame(elapsed / 1000);
      if (due !== null && all.hidden && now >= due && !reward.isOpen && !busy()) { if (chosen || !mock) show(); else reward.open(); }
      if (all.hidden) { leaves.frame(Math.min(0.05, elapsed / 1000)); return; }
      age += Math.min(0.25, elapsed / 1000);
      if (bursts === 0 && age > 0.25) { bursts = 1; burst(70, 1650, 120, 0.05); }
      if (bursts === 1 && age > 0.4) { bursts = 2; burst(26, 900, 200, 0.8, 1); }
      leaves.frame(Math.min(0.05, elapsed / 1000));
      if (left !== null && age - left > GOES) hide();
    },
  };
};
