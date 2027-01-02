// The health over a friend's head: a small round green bar, where enemies have an angular red one with marks and horns. It shows only while they are hurt, and always while you hold something that heals, unless there are many of them (CROWD).
import { legible } from './legible';
import { hurtSign } from './others';
import { SONGS } from '../rules/songs';
import { songChip } from './songs';
import { buffSign } from './ui/buff-signs';

/** heals: you hold something that heals, so everyone's shows and is thicker. meant: whom your healing goes to right now. aimBars in ui/features/combat.ts keeps both up to date. */
export const allyBars = { heals: false, meant: null as number | null, /** While you hold the Moonwood Harp: how much is left of each song on somebody, 0 for none, and whether it is the strong one. ui/features/harp.ts sets it. */ /** You, over whose head only the songs show. */ you: -1, songs: null as ((who: number) => readonly { part: number; strong: boolean }[]) | null, /** Which signs of what a light or a banner gives show over a friend, as their names with commas. ui/features/gift-signs.ts sets it. */ gets: null as ((who: number) => string) | null };
/** How far it is over the place where names used to stand, in points of the screen, so that it stays clear of hoods. */
export const HIGHER = 6;
/** From this part of their health on nobody counts as hurt. */
const WELL = 0.985;
/** With so many friends in sight, as in a playtest of fourteen, full bars lay in stacks over the fight. Then only whoever needs help shows one: below `low` of their health, or anybody hurt while you hold something that heals. It ends again two below that, and a bar goes a little above `low`. With something that heals in your hand everyone's shows, so the stacks begin earlier: from `healing` friends on those who have all their health show none. */
const CROWD = { many: 6, healing: 4, low: 0.7, gone: 0.06 };
let crowded = false;

export class AllyBar {
  readonly element = document.createElement('i');
  private said = '';
  /** Over whose head it is, on the screen, and how far it moved up from there for another one. */
  x = 0; y = 0; private up = 0; private to = 0;
  yours = false; private on = false; private heard = ''; private sings = false; private got = '';
  constructor() {
    this.element.className = 'ally-bar';
    this.element.innerHTML = '<svg viewBox="0 0 32 30" aria-hidden="true"><path d="M16 27C5 19 2.5 14 3 9.5 3.5 5 7 2.8 10.2 3 13 3.2 15 5 16 7.5 17 5 19 3.2 21.8 3 25 2.8 28.5 5 29 9.5 29.5 14 27 19 16 27Z" fill="#ff9a4d" stroke="#1d1830" stroke-width="4"/></svg><em><b></b><u></u></em>';
  }
  /** Where it is on the screen once it has moved there, for the name over it (name-tags.ts). Null while it doesn't show. */
  box() { return (this.on || this.sings || this.got !== '') && !this.element.hidden ? { x: this.x, half: measured.wide / 2, top: this.to - HIGHER - measured.high + 5, low: this.to - HIGHER } : null; }
  show(who: number, well: number) {
    this.yours = who === allyBars.you;
    this.hear(who, well > 0); this.get(this.yours || well <= 0 ? '' : allyBars.gets?.(who) ?? '');
    const low = well < hurtSign.below, many = legible.bars && crowded, on = well > 0 && who !== allyBars.you && (allyBars.meant === who || (many ? well < (allyBars.heals ? WELL : CROWD.low + (this.on ? CROWD.gone : 0)) : allyBars.heals || well < WELL)), says = `${on} ${low} ${allyBars.heals} ${allyBars.meant === who} ${well.toFixed(3)}`;
    if (says === this.said) return;
    this.said = says; this.on = on;
    const { classList, style } = this.element;
    classList.toggle('on', on); classList.toggle('low', low); classList.toggle('heals', allyBars.heals); classList.toggle('meant', allyBars.meant === who);
    style.setProperty('--well', well.toFixed(3));
  }
  /** The four songs over their health, always in the same places, so that a gap shows which one is missing. */
  private hear(who: number, lives: boolean) {
    const all = lives ? allyBars.songs?.(who) : null, says = all ? all.map(s => `${Math.ceil(s.part * 24)}${s.strong ? '!' : ''}`).join() : '';
    if (says === this.heard) return;
    this.heard = says; this.sings = !!all; this.element.classList.toggle('sings', this.sings);
    if (!all) return;
    let row = this.element.querySelector('.songs');
    if (!row) { row = document.createElement('s'); row.className = 'songs'; row.innerHTML = SONGS.map((_, song) => `<span>${songChip(song)}</span>`).join(''); this.element.prepend(row); }
    all.forEach((s, i) => { const one = row.children[i] as HTMLElement; one.className = s.part ? `is${s.strong ? ' strong' : ''}${s.part < 0.25 ? ' ends' : ''}` : ''; one.style.setProperty('--left', (Math.ceil(s.part * 24) / 24).toFixed(3)); });
  }
  private get(signs: string) {
    if (signs === this.got) return;
    this.got = signs; this.element.classList.toggle('gifted', signs !== '');
    let row = this.element.querySelector('.gets');
    if (!row) { row = document.createElement('s'); row.className = 'gets'; this.element.prepend(row); }
    row.innerHTML = signs && signs.split(',').map(id => `<span>${buffSign(id as Parameters<typeof buffSign>[0])}</span>`).join('');
  }
  /** Whoever stands lowest keeps their bar right over their head, and the others' move up as far as they have to, so that none covers another in a pile. */
  static place(bars: AllyBar[], seconds: number) {
    const from = allyBars.heals ? CROWD.healing : CROWD.many;
    crowded = bars.filter(bar => !bar.element.hidden && !bar.yours).length >= (crowded ? from - 1 : from);
    const shown = bars.filter(bar => (bar.on || bar.sings || bar.got) && !bar.element.hidden).sort((a, b) => b.y - a.y), { wide, high } = sizeOf(shown[0]);
    const placed: { x: number; y: number }[] = [];
    for (const bar of shown) {
      let { y } = bar;
      // From below to above, so that moving out of the way of one never ends on another.
      for (const other of placed.sort((a, b) => b.y - a.y)) if (Math.abs(other.x - bar.x) < wide && Math.abs(other.y - y) < high) y = other.y - high;
      placed.push({ x: bar.x, y }); bar.to = y;
      bar.up += (bar.y - y - bar.up) * (1 - Math.exp(-seconds * 14));
    }
    for (const bar of bars) bar.element.style.transform = `translate(-50%, -100%) translate(${bar.x.toFixed(1)}px, ${(bar.y - bar.up - HIGHER).toFixed(1)}px)`;
  }
}
/** How large one is with a little room around it, in points of the screen. Measured about once a second, because the size of the interface can change. */
let measured = { heals: false, songs: false, wide: 0, high: 0, for: 0 };
function sizeOf(bar: AllyBar | undefined) {
  if (bar && (measured.for-- <= 0 || measured.heals !== allyBars.heals || measured.songs !== !!allyBars.songs)) measured = { heals: allyBars.heals, songs: !!allyBars.songs, wide: bar.element.offsetWidth + 6, high: bar.element.offsetHeight + 5, for: 60 };
  return measured;
}
