// The health over a friend's head: a small round green bar, where enemies have an angular red one with marks and horns. It shows only while they are hurt, and always while you hold something that heals.
import { hurtSign } from './others';

/** heals: you hold something that heals, so everyone's shows and is thicker. meant: whom your healing goes to right now. ui/features/groups.ts keeps both up to date. */
export const allyBars = { heals: false, meant: null as number | null };
/** From this part of their health on nobody counts as hurt. */
const WELL = 0.985;

export class AllyBar {
  readonly element = document.createElement('i');
  private said = '';
  constructor() {
    this.element.className = 'ally-bar';
    this.element.innerHTML = '<svg viewBox="0 0 32 30" aria-hidden="true"><path d="M16 27C5 19 2.5 14 3 9.5 3.5 5 7 2.8 10.2 3 13 3.2 15 5 16 7.5 17 5 19 3.2 21.8 3 25 2.8 28.5 5 29 9.5 29.5 14 27 19 16 27Z" fill="#ff9a4d" stroke="#1d1830" stroke-width="4"/></svg><span><b></b><u></u></span>';
  }
  show(who: number, well: number) {
    const low = well < hurtSign.below, on = well > 0 && (allyBars.heals || well < WELL), says = `${on} ${low} ${allyBars.heals} ${allyBars.meant === who} ${well.toFixed(3)}`;
    if (says === this.said) return;
    this.said = says;
    const { classList, style } = this.element;
    classList.toggle('on', on); classList.toggle('low', low); classList.toggle('heals', allyBars.heals); classList.toggle('meant', allyBars.meant === who);
    style.setProperty('--well', well.toFixed(3));
  }
}
