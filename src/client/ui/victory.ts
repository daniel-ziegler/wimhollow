// "Boss defeated!" with its name, the same for every boss. It goes by itself, and the game goes on behind it.
import { Leaves } from './leaves';
import './victory.css';

/** Seconds: how long the boss falls before it comes, and how long it stays. */
export const VICTORY = { waits: 0.9, lasts: 3.2 } as const;
let shown: HTMLElement | null = null, until = 0;
/** From the last blow until it has gone. What someone got waits for it. */
export const isVictory = () => performance.now() < until;

/** `waits`: for a boss that takes longer to go. */
export function showVictory(name: string, waits: number = VICTORY.waits) {
  until = performance.now() + (waits + VICTORY.lasts) * 1000;
  setTimeout(() => {
    shown?.remove();
    const all = document.createElement('div'), leaves = new Leaves();
    shown = all;
    all.className = 'victory'; all.setAttribute('role', 'status'); all.style.setProperty('--lasts', `${VICTORY.lasts}s`);
    all.innerHTML = '<div class="band"><span>Boss defeated!</span><strong></strong></div>';
    const band = all.querySelector('.band')!;
    band.querySelector('strong')!.textContent = name;
    all.prepend(leaves.behind); all.append(leaves.front);
    document.getElementById('hud')!.append(all);
    const { top, height } = band.getBoundingClientRect(), unit = Math.min(1, innerWidth / 900 + 0.25), began = performance.now();
    for (const side of [-1, 1]) leaves.burst(innerWidth / 2 + side * Math.min(innerWidth * 0.3, 260), top + height / 2, { count: 34, speed: 950, from: 10, front: 0.3, unit, seconds: 2.4 });
    let before = began;
    const draw = (now: number) => {
      if (shown !== all || now - began > VICTORY.lasts * 1000) { all.remove(); if (shown === all) shown = null; return; }
      leaves.frame(Math.min(0.05, Math.max(0, now - before) / 1000)); before = now;
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  }, waits * 1000);
}
