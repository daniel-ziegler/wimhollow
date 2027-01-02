// A tiny shield at the rim of your face, for as long as you have any armor, which players read as Toughness. Its tooltip says what it takes off a hit. Its look is in combat.css.
// The number comes from the server, which adds it up for each hit (`armorOf` in rules/features/combat.ts), so gear, patches, food and what only lasts a moment are all in it.
import { lessBy } from '../../../rules/features/shield';
import { buffSign } from '../buff-signs';
import { bullet, STATS } from '../effect';
import { MORE_TIPS } from '../tip';

const tenth = (n: number) => String(Math.round(n * 10) / 10);

/** Call the function that comes back for each picture, with how much armor you have. */
export function armorSign(hearts: HTMLElement): (armor: number) => void {
  let shown = 0, sign: HTMLElement | null = null;
  // What goes past it is `drain` in rules/features/combat.ts.
  MORE_TIPS.set('armor', () => `<div class="tip-text"><h2>${STATS.armor}</h2>${bullet(`<span class="num">−${tenth(lessBy(shown) * 100)}%</span> ${STATS.hits}`)}${bullet('Poison and health drain ignore it.')}</div>`);
  return armor => {
    if (armor === shown) return;
    shown = armor;
    const before = sign, focused = before?.matches(':focus-visible') ?? false;
    sign = null;
    if (armor > 0) {
      // A new one each time, because an open tooltip only reads its text again when what it is about was drawn again (`again` in tip.ts).
      sign = document.createElement('div'); sign.className = 'armor'; sign.tabIndex = 0; sign.dataset.tip = sign.dataset.at = 'armor';
      sign.setAttribute('role', 'img'); sign.setAttribute('aria-label', `${STATS.armor}: ${tenth(lessBy(armor) * 100)}% less damage from hits`);
      sign.innerHTML = buffSign('armor');
      hearts.append(sign);
    }
    before?.remove();
    // Whoever got there with the Tab key stays there.
    if (focused) sign?.focus();
  };
}
