// Your spirit energy, as a bar right beneath your health (hearts.ts). Only with the newer kind of gear (rules/spirit.ts).
// The energy's picture is at its left. Marks show how often the right click fits in, and it shakes when something needs more than there is.
import '../../address';
import { CLICKS, type Clicks } from '../../../rules/clicks';
import type { FirstEnergy } from '../../../rules/features/first-energy';
import type { SpiritNews } from '../../../rules/features/spirit';
import type { ItemId } from '../../../rules/items';
import { COSTS, ENERGIES, ENERGY_PATCHES, isPlenty, RELEASES, SPIRIT, type Energy } from '../../../rules/spirit';
import { spiritOf } from '../../spirit';
import { knobsFor } from '../../tune';
import type { StartScreen } from './screen';
import './spirit.css';

const INK = '#1d1830';
/** Yellow is a quick spark, blue a big calm drop and white a feather, so that they also differ without their color. */
export const ENERGY_LOOKS: Record<Energy, { sign: string }> = {
  yellow: { sign: `<path d="M24 3c2.5 10 6 15.5 18 21-12 5.5-15.5 11-18 21-2.5-10-6-15.5-18-21C18 18.5 21.5 13 24 3Z" fill="#ffd23f" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round"/><path d="M24 14c1.2 5 3 7.5 8 10" fill="none" stroke="#fff6cf" stroke-width="3" stroke-linecap="round"/>` },
  blue: { sign: `<path d="M24 3c8 11 15 17.5 15 26a15 15 0 0 1-30 0C9 20.5 16 14 24 3Z" fill="#4aa8ff" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round"/><path d="M16 29c0 4.5 3 8 7 8.5" fill="none" stroke="#d6efff" stroke-width="3.4" stroke-linecap="round"/>` },
  white: { sign: `<path d="M42 5C25 5 11 13 9 29l-4 12 9-7c17 1 26-11 28-29Z" fill="#f4f7ff" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round"/><path d="M32 14C23 19 16 26 11 34M20 24l-1-8M26 19l9 1M18 27l10 2" fill="none" stroke="#93a4d2" stroke-width="2.6" stroke-linecap="round"/>` },
};
export const energySign = (kind: Energy) => `<svg class="energy-sign" viewBox="0 0 48 48" aria-hidden="true">${ENERGY_LOOKS[kind].sign}</svg>`;

/** Sliders on the page for trying fights. What a right click costs and its cooldown are with its weapon. */
if (SPIRIT.on) {
  for (const kind of Object.keys(ENERGIES) as Energy[]) {
    const item = `${kind}_pendant` as const;
    knobsFor(item, ENERGIES[kind].name, ENERGIES[kind], { most: ['How much it holds', 10, 300], fights: ['Comes back in a fight, each second', 0, 30], calm: ['Comes back out of a fight, each second', 0, 60] });
    knobsFor(item, 'What patches cost', COSTS, { casts: ['Spells', 0, 60], uses: ['Slingshot', 0, 60], bursts: ['Firecracker', 0, 60], echoes: ['Echo Shell', 0, 60] });
  }
  knobsFor('yellow_pendant', 'Rush (Shift)', RELEASES.yellow, { costs: ['Energy it costs', 0, 30], gives: ['Energy for each swing that hits', 0, 40], quicker: ['How much faster your weapon is', 0, 1.5], lasts: ['How long, ms', 500, 12000], wait: ['Cooldown, ms', 0, 40000] });
  knobsFor('blue_pendant', 'Surge (Shift)', RELEASES.blue, { costs: ['Energy it spends', 0, 200], stronger: ['How many times as strong', 1, 3], wait: ['Cooldown, ms', 0, 40000] });
  knobsFor('white_pendant', 'Flit (Shift)', RELEASES.white, { costs: ['Energy it costs', 0, 60], dashes: ['More dashes', 0, 6], sooner: ['How much shorter dashes wait', 0, 0.95], wide: ['With an element: how wide it reaches, tiles', 0.1, 2], lasts: ['How long, ms', 500, 12000], wait: ['Cooldown, ms', 0, 40000] });
  knobsFor('swallow', 'Swallow', ENERGY_PATCHES, { rests: ['Rest between two dashes that count, ms', 0, 5000] });
  knobsFor('full_moon', 'Full Moon', ENERGY_PATCHES, { plenty: ['Works from this part of your energy', 0, 1] });
  knobsFor('blood_thistle', 'Blood Thistle', ENERGY_PATCHES, { health: ['Health for each missing energy', 0, 3], spares: ['Never goes below this part of your health', 0, 1] });
  knobsFor('kettle_drum', 'Kettle Drum', ENERGY_PATCHES, { longer: ['Longer Rush for each enemy, ms', 0, 5000], longest: ['Longest Rush, ms', 4000, 12000], falls: ['In the air before it hits, ms', 0, 400] });
  knobsFor('kettle_drum', 'Kettle Drum: the ring of a Surge', ENERGY_PATCHES.ring, { damage: ['Damage', 0, 100], reach: ['Reach, tiles', 1, 6], push: ['Pushes away, tiles', 0, 4] });
  for (const [item, { right }] of Object.entries(CLICKS) as [ItemId, Clicks][]) if (right) knobsFor(item, 'Right click', right, { costs: ['Energy it costs', 0, 60], wait: ['Cooldown, ms', 0, 20000] });
}

export const spirit: StartScreen = ({ game }) => {
  if (!SPIRIT.on) return {};
  const state = spiritOf(game), bar = document.createElement('div');
  bar.id = 'spirit'; bar.hidden = true; bar.setAttribute('role', 'meter'); bar.setAttribute('aria-valuemin', '0');
  bar.innerHTML = '<span class="sign"></span><span class="tube"><i class="fill"></i><i class="plenty" hidden></i></span><b class="number"><i></i> <small></small></b>';
  const [sign, , count] = bar.children as unknown as [HTMLElement, HTMLElement, HTMLElement], plenty = bar.querySelector<HTMLElement>('.plenty')!;
  // With a Full Moon the bar shines while there is enough for it. A line shows how much that is, unless it has to be full.
  plenty.style.left = `${ENERGY_PATCHES.plenty * 100}%`;
  let drawn = '', number = '', shook = -Infinity;
  return {
    welcome() { state.first = null; },
    news(news) {
      const { first } = news as { first?: FirstEnergy };
      if (first) state.first = first; else state.hear(news as SpiritNews, performance.now());
    },
    frame(now) {
      const { kind, most } = state;
      bar.hidden = !kind || SPIRIT.free;
      if (!kind || SPIRIT.free) return;
      const hearts = document.getElementById('hearts');
      if (hearts && bar.parentElement !== hearts) hearts.append(bar);
      const text = [kind, most].join(), left = state.left(now), whole = String(Math.floor(left + 0.01));
      if (text !== drawn) {
        drawn = text; bar.dataset.kind = kind; sign.innerHTML = energySign(kind);
        bar.setAttribute('aria-label', ENERGIES[kind].name); bar.setAttribute('aria-valuemax', String(most)); count.lastElementChild!.textContent = `/ ${Math.round(most)}`;
      }
      plenty.hidden = !state.brims || ENERGY_PATCHES.plenty >= 1; bar.classList.toggle('brims', state.brims && isPlenty(left, most));
      bar.style.setProperty('--full', (left / most).toFixed(3));
      if (whole !== number) { number = whole; count.firstElementChild!.textContent = whole; bar.setAttribute('aria-valuenow', whole); }
      if (state.shortAt > shook) { shook = state.shortAt; bar.animate([0, -5, 5, -4, 3, 0].map(x => ({ transform: `translateX(${x}px)` })), 260); }
    },
  };
};
