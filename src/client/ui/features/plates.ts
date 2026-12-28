// Where your health, energy and XP stand, in a few designs to compare on /?test=feel. The game itself has the first one: hearts and energy on one plate, and the XP below the item bar.
// The hearts (hearts.ts) and the energy (spirit.ts) are the same in all of them. This adds you with your XP, and plates.css puts everything in its place.
import type { Game } from '../../game';
import { standingOf } from '../../levels';
import { studio, type Clothes } from '../../view/studio';
import './plates.css';

export const PLATES = { plate: 'Hearts and energy on a plate', face: 'Your face in a ring of XP', window: 'You in a window', belt: 'Bars along your items' } as const;
export type PlateId = keyof typeof PLATES;
export const plates: { now: PlateId } = { now: 'plate' };
export function setPlate(id: string | null | undefined) {
  plates.now = id && Object.hasOwn(PLATES, id) ? id as PlateId : 'plate';
  const hud = document.getElementById('hud')!;
  if (plates.now === 'plate') delete hud.dataset.plate; else hud.dataset.plate = plates.now;
}

/** How a picture of you is taken: how many tiles it shows, how high its middle is, how far you turn, and how much it looks down. */
const SHOTS = { face: { tall: 0.9, middle: 1.02, turn: -0.6, down: 0.3 }, window: { tall: 1.3, middle: 0.86, turn: -0.6, down: 0.3 } } as const;
/** The ring around your face, open at the bottom left for the level. */
const ROUND = 2 * Math.PI * 43;

/** You and your XP. Call the function that comes back for each picture. */
export function youOnPlate(game: Game): () => void {
  const you = document.createElement('div'), line = document.createElement('div');
  you.className = 'you'; line.className = 'xp-line';
  for (const e of [you, line]) { e.dataset.tip = 'level'; e.setAttribute('role', 'img'); }
  you.innerHTML = `<canvas></canvas><svg viewBox="0 0 100 100" aria-hidden="true"><circle r="43" cx="50" cy="50" fill="none" stroke="#1d1830" stroke-width="13"/><circle r="43" cx="50" cy="50" fill="none" stroke="#4a4370" stroke-width="8"/><circle class="got" r="43" cx="50" cy="50" fill="none" stroke-width="8" stroke-dasharray="0 999" transform="rotate(-90 50 50)"/></svg><b></b>`;
  line.innerHTML = '<b></b><span class="tube"><i></i></span>';
  const canvas = you.querySelector('canvas')!, ring = you.querySelector<SVGElement>('.got')!, fill = line.querySelector('i')!, levels = [you.lastElementChild!, line.firstElementChild!];
  let drawn = '', told = '';
  return () => {
    const { now } = plates, hearts = document.getElementById('hearts');
    if (now !== 'face' && now !== 'window' || !hearts || !game.me) { drawn = ''; you.remove(); line.remove(); return; }
    if (you.parentElement !== hearts) hearts.append(you, line);
    const { level, have, needs, ready, top } = standingOf(game), part = top || ready ? 1 : Math.min(1, have / needs), says = `${level} ${part.toFixed(3)} ${ready}`;
    if (says !== told) {
      told = says;
      ring.setAttribute('stroke-dasharray', `${(part * ROUND).toFixed(1)} 999`); fill.style.transform = `scaleX(${part.toFixed(3)})`;
      for (const e of levels) e.textContent = String(level);
      for (const e of [you, line]) { e.classList.toggle('full', ready > 0); e.setAttribute('aria-label', top ? `Level ${level}, the highest` : `Level ${level}, ${have} of ${needs} XP`); }
    }
    const { look, outfit, wears } = game.me, w = canvas.clientWidth, h = canvas.clientHeight, key = `${now} ${look} ${JSON.stringify(outfit)} ${wears} ${w} ${h} ${devicePixelRatio}`;
    // Only when you look different, because drawing it takes a moment.
    if (key !== drawn && w && h) { drawn = key; studio().portrait({ look, outfit }, (wears ?? null) as Clothes, canvas, SHOTS[now]); }
  };
}
