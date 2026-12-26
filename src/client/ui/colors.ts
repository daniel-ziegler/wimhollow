// The screen where a player picks a hood and the colors of their skin, cloak, rim and scarf, right in the world and up close.
// So far it only runs in worlds without a server, with SHOW=colors (see main.ts): nothing is sent or saved.
import './colors.css';
import * as THREE from 'three';
import type { Game } from '../game';
import { blended, type Outfit } from '../view/explorer';
import { HOOD_IDS, HOODS } from '../view/hoods';
import type { View } from '../view/view';
import { side } from './features/screen';
import { CLOAKS, HOOD_LINES, RIMS, SCARVES, SKINS } from './color-lists';

const skins = [...SKINS.natural, ...SKINS.otherworldly];
type Kind = 'skin' | 'hood' | 'cloak' | 'rim' | 'scarf';
const LISTS: Record<Kind, { title: string; all: readonly { name: string; c: number | null }[] }> = { skin: { title: 'Skin', all: skins }, hood: { title: 'Hood', all: HOOD_IDS.map(id => ({ name: HOODS[id].name, c: null })) }, cloak: { title: 'Cloak', all: CLOAKS }, rim: { title: 'Rim', all: RIMS }, scarf: { title: 'Scarf', all: SCARVES } };
const KINDS = Object.keys(LISTS) as Kind[];
/** What is picked in each list, and which part a phone shows. */
export type Picks = Record<Kind, number> & { tab: Kind; open: boolean };
/** How much of the picture's height a player takes, in tiles. */
const TALL = 1.36;
/** How long it takes to go to and from the close view, in milliseconds. */
const PACE = { open: 900, leave: 1500 };

const css = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const arrow = (d: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
/** A hood in the player's own colors, which come from the page's styles. */
const hood = (i: number) => `<svg viewBox="-1 -2 42 42" aria-hidden="true"><path d="${HOOD_LINES[HOOD_IDS[i]!]}"/><circle cx="20" cy="25" r="7.6"/></svg>`;
const other = (many: number, not: number) => (not + 1 + Math.floor(Math.random() * (many - 1))) % many;

export class Colors {
  readonly picks: Picks = { skin: 3, hood: 0, cloak: 0, rim: 0, scarf: 6, tab: 'skin', open: true };
  private readonly box = document.createElement('div');
  private readonly panel: HTMLElement;
  private readonly turner: HTMLElement;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  private outfit!: Outfit;
  /** 1 is up close, 0 the usual view. */
  private close = 1;
  private turn = 0.1;
  private turnTo = 0.1;

  constructor(private readonly game: Game, private readonly view: View, kept?: Partial<Picks>) {
    const { box, picks } = this;
    for (const kind of KINDS) { const i = kept?.[kind]; if (i !== undefined && LISTS[kind].all[i]) picks[kind] = i; }
    if (kept?.tab && KINDS.includes(kept.tab)) picks.tab = kept.tab;
    box.id = 'colors';
    box.innerHTML = `<div class="turn"><button type="button" aria-label="Turn left">${arrow('M15 5l-7 7 7 7')}</button><button type="button" aria-label="Turn right">${arrow('M9 5l7 7-7 7')}</button></div>
      <section class="panel-box" aria-label="Your look"><form class="lining"><h1>Choose your look</h1>
        <nav class="tabs">${KINDS.map(kind => `<button type="button" data-kind="${kind}"><i></i>${LISTS[kind].title}</button>`).join('')}</nav>
        <div class="parts">${KINDS.map(kind => `<fieldset class="${kind}"><legend><h2>${LISTS[kind].title}</h2><span></span></legend><div class="colors">${LISTS[kind].all.map((_, i) => this.swatch(kind, i)).join('')}</div></fieldset>`).join('')}</div>
        <footer><button type="button" class="mix">Surprise me</button><button type="submit" class="go">Continue</button></footer></form></section>`;
    this.panel = box.querySelector('.panel-box')!; this.turner = box.querySelector('.turn')!;
    const again = document.createElement('button');
    again.id = 'recolor'; again.type = 'button'; again.textContent = 'Change look';
    document.body.append(box); side().append(again);

    const form = box.querySelector('form')!, [left, right] = this.turner.querySelectorAll('button');
    form.addEventListener('change', event => { const { name, value } = event.target as HTMLInputElement; picks[name as Kind] = Number(value); this.show(); });
    form.addEventListener('submit', event => { event.preventDefault(); this.open(false); });
    box.querySelector('.tabs')!.addEventListener('click', event => { const tab = (event.target as HTMLElement).closest('button'); if (tab) { picks.tab = tab.dataset.kind as Kind; this.show(); } });
    box.querySelector('.mix')!.addEventListener('click', () => {
      picks.skin = other(skins.length, picks.skin); picks.hood = other(HOOD_IDS.length, picks.hood); picks.cloak = other(CLOAKS.length, picks.cloak); picks.scarf = other(SCARVES.length, picks.cloak); picks.rim = Math.random() < 0.4 ? 0 : other(RIMS.length, 0);
      this.show();
    });
    left!.addEventListener('click', () => { this.turnTo -= Math.PI / 4; }); right!.addEventListener('click', () => { this.turnTo += Math.PI / 4; });
    again.addEventListener('click', () => this.open(true));
    let held: number | null = null;
    box.addEventListener('pointerdown', event => { if (event.target === box) { held = event.clientX; box.setPointerCapture(event.pointerId); } });
    box.addEventListener('pointermove', event => { if (held === null) return; this.turnTo += (event.clientX - held) * 0.012; held = event.clientX; });
    for (const end of ['pointerup', 'pointercancel']) box.addEventListener(end, () => { held = null; });
    // The world hears no key until this is closed.
    for (const type of ['keydown', 'keyup'] as const) box.addEventListener(type, event => event.stopPropagation());
    this.show(); this.open(kept?.open ?? true); this.close = picks.open ? 1 : 0;
  }

  /** Whether the screen is open, so that nobody walks or fights meanwhile. */
  get isOpen() { return this.picks.open; }

  private open(open: boolean) {
    this.picks.open = open;
    this.box.classList.toggle('open', open); document.body.classList.toggle('picking', open);
    this.box.inert = !open;
    if (open) { this.turn = this.turnTo = 0.1; } else (document.activeElement as HTMLElement | null)?.blur();
  }
  private swatch(kind: Kind, i: number) {
    const { name, c } = LISTS[kind].all[i]!, skin = kind === 'skin' ? skins[i]! : null;
    if (kind === 'hood') return `<label title="${name}"><input type="radio" name="hood" value="${i}" aria-label="${name}"><i>${hood(i)}</i></label>`;
    return `<label title="${name}"><input type="radio" name="${kind}" value="${i}" aria-label="${name}"><i style="--c:${css(c ?? 0)}${skin ? `;--e:${css(skin.eye)};--b:${css(skin.blush)}` : ''}"></i></label>`;
  }
  private colorOf(kind: Kind) { return LISTS[kind].all[this.picks[kind]]!.c ?? blended(CLOAKS[this.picks.cloak]!.c!); }

  private show() {
    const { box, picks } = this, cloak = this.colorOf('cloak'), scarf = this.colorOf('scarf'), { c, eye, blush, nose } = skins[picks.skin]!;
    const ends = new THREE.Color(scarf), { h, s, l } = ends.getHSL({ h: 0, s: 0, l: 0 });
    this.outfit = { cloak, rim: this.colorOf('rim'), scarf, ends: ends.setHSL(h, s, l * 0.74).getHex(), skin: c, eye, blush, nose, hood: HOOD_IDS[picks.hood]! };
    for (const [name, color] of [['--cloak', cloak], ['--rim', this.outfit.rim], ['--skin', c]] as const) box.style.setProperty(name, css(color));
    for (const kind of KINDS) {
      const part = box.querySelector(`fieldset.${kind}`)!, tab = box.querySelector<HTMLElement>(`[data-kind=${kind}]`)!;
      part.classList.toggle('shown', kind === picks.tab);
      part.querySelector('legend span')!.textContent = LISTS[kind].all[picks[kind]]!.name;
      part.querySelectorAll('input')[picks[kind]]!.checked = true;
      tab.setAttribute('aria-pressed', String(kind === picks.tab)); if (kind === 'hood') tab.querySelector('i')!.innerHTML = hood(picks.hood); else tab.style.setProperty('--c', css(this.colorOf(kind)));
    }
    box.querySelector<HTMLElement>('.rim i')!.style.setProperty('--c', css(blended(cloak)));
  }

  /** Call for each picture, before the game moves on. */
  frame(elapsedMs: number) {
    const { game, view, panel } = this, { open } = this.picks, wide = innerWidth, high = innerHeight, upright = wide <= high;
    if (game.me) game.me.outfit = this.outfit;
    this.close = this.calm.matches ? Number(open) : Math.min(1, Math.max(0, this.close + (open ? elapsedMs / PACE.open : -elapsedMs / PACE.leave)));
    if (this.close === 0) { view.portrait = null; return; }
    // offsetLeft and offsetHeight leave out the panel's slide.
    const room = upright ? { w: wide, h: high - panel.offsetHeight - 8 } : { w: panel.offsetLeft, h: high }, tile = Math.min(room.h * (upright ? 0.76 : 0.6) / TALL, room.w * 0.62);
    const x = room.w / 2, y = room.h / 2 + tile * TALL * 0.45, k = this.close;
    view.portrait = { x, y, tile, share: k * k * (3 - 2 * k) };
    const at = this.turner.style;
    at.setProperty('--x', `${x}px`); at.setProperty('--y', `${y - tile * 0.42}px`); at.setProperty('--w', `${Math.min(tile * 1.55 + 60, x * 2 - 24)}px`);
    if (!open) return;
    this.turn += (this.turnTo - this.turn) * (1 - Math.exp(-elapsedMs / 100));
    const { down } = view.axes;
    game.face = Math.atan2(down.x, down.z) + this.turn;
  }
}
