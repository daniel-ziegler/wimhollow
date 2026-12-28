// Your spirit energy, as a bar over the slots of what you wear. Only with the newer kind of gear (rules/spirit.ts).
// The energy's picture is at its left. Marks show how often the right click fits in, and it shakes when something needs more than there is.
import { rightOf } from '../../../rules/clicks';
import type { SpiritNews } from '../../../rules/features/spirit';
import { heldIn } from '../../../rules/items';
import { ENERGIES, SPIRIT, type Energy } from '../../../rules/spirit';
import { spiritOf } from '../../spirit';
import type { StartScreen } from './screen';
import './spirit.css';

const INK = '#1d1830';
/** Yellow is a quick spark, and blue a big calm drop, so that the two also differ without their color. */
export const ENERGY_LOOKS: Record<Energy, { sign: string }> = {
  yellow: { sign: `<path d="M24 3c2.5 10 6 15.5 18 21-12 5.5-15.5 11-18 21-2.5-10-6-15.5-18-21C18 18.5 21.5 13 24 3Z" fill="#ffd23f" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round"/><path d="M24 14c1.2 5 3 7.5 8 10" fill="none" stroke="#fff6cf" stroke-width="3" stroke-linecap="round"/>` },
  blue: { sign: `<path d="M24 3c8 11 15 17.5 15 26a15 15 0 0 1-30 0C9 20.5 16 14 24 3Z" fill="#4aa8ff" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round"/><path d="M16 29c0 4.5 3 8 7 8.5" fill="none" stroke="#d6efff" stroke-width="3.4" stroke-linecap="round"/>` },
};
export const energySign = (kind: Energy) => `<svg class="energy-sign" viewBox="0 0 48 48" aria-hidden="true">${ENERGY_LOOKS[kind].sign}</svg>`;

export const spirit: StartScreen = ({ game }) => {
  if (!SPIRIT.on) return {};
  const state = spiritOf(game), bar = document.createElement('div');
  bar.id = 'spirit'; bar.hidden = true; bar.setAttribute('role', 'meter'); bar.setAttribute('aria-valuemin', '0');
  bar.innerHTML = '<span class="sign"></span><span class="tube"><i class="fill"></i><i class="marks"></i></span><b></b>';
  const [sign, , count] = bar.children as unknown as [HTMLElement, HTMLElement, HTMLElement], marks = bar.querySelector<HTMLElement>('.marks')!;
  let drawn = '', number = '', shook = -Infinity;
  return {
    news(news) { state.hear(news as SpiritNews, performance.now()); },
    frame(now) {
      const { kind, most } = state;
      bar.hidden = !kind;
      if (!kind) return;
      const worn = document.getElementById('worn');
      if (worn && bar.parentElement !== worn) worn.append(bar);
      const costs = rightOf(heldIn(game.worn, 'offhand'))?.costs ?? 0, text = [kind, most, costs].join(), left = state.left(now), whole = String(Math.floor(left + 0.01));
      if (text !== drawn) {
        drawn = text; bar.dataset.kind = kind; sign.innerHTML = energySign(kind);
        bar.setAttribute('aria-label', ENERGIES[kind].name); bar.setAttribute('aria-valuemax', String(most));
        marks.innerHTML = costs ? Array.from({ length: Math.ceil(most / costs) - 1 }, (_, i) => `<i style="left:${(i + 1) * costs / most * 100}%"></i>`).join('') : '';
      }
      bar.style.setProperty('--full', (left / most).toFixed(3));
      if (whole !== number) { number = whole; count.textContent = whole; bar.setAttribute('aria-valuenow', whole); }
      bar.classList.toggle('low', costs > 0 && left < costs);
      if (state.shortAt > shook) { shook = state.shortAt; bar.animate([0, -5, 5, -4, 3, 0].map(x => ({ transform: `translateX(${x}px)` })), 260); }
    },
  };
};
