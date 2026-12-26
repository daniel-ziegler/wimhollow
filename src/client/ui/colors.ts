// The screen where a player picks a hood and the colors of their skin, cloak, rim and scarf, right in the world and up close.
// The rules open it for whoever hasn't picked yet (rules/features/look.ts), and main.ts connects it. With ?dev a button opens it again.
import './colors.css';
import { middleOf, ROUND_MS } from '../../rules/daytime';
import type { Choice, Picks } from '../../rules/features/look';
import { arrivalOn } from '../../rules/waterfall';
import type { Game } from '../game';
import { blended, outfitOf, type Outfit } from '../view/explorer';
import { HOOD_IDS, HOODS } from '../view/hoods';
import { COLORS } from '../view/palette';
import { keepTime } from '../view/sky';
import type { View } from '../view/view';
import { DEV, side } from './features/screen';
import { CLOAKS, colorsOf, HOOD_LINES, outfitFrom, RIMS, SCARVES, SKINS } from '../wardrobe';

const LISTS: Record<Choice, { title: string; all: readonly { name: string; c: number | null }[] }> = { skin: { title: 'Skin', all: SKINS }, hood: { title: 'Hood', all: HOOD_IDS.map(id => ({ name: HOODS[id].name, c: null })) }, cloak: { title: 'Cloak', all: CLOAKS }, rim: { title: 'Rim', all: RIMS }, scarf: { title: 'Scarf', all: SCARVES } };
const KINDS = Object.keys(LISTS) as Choice[];
/** What a tried-out page keeps when a new version replaces it. tab: which part a phone shows. */
export type Kept = Picks & { tab: Choice; open: boolean };
/** What the screen needs from the page. done: these are picked. steady: the time of day is already set in the address. */
interface Links { opened(): void; done(picks: Picks): void; steady: boolean }
/** How much of the picture's height a player takes, in tiles. */
const TALL = 1.36;
/** Beside the waterfall the picture has its foot too: how far it reaches from your feet, in tiles on the screen, and how large a tile gets at most there, as a share of the room's height. */
const SCENE = { left: 2.9, right: 1.25, up: 2.7, down: 0.7, most: 0.3 }, NEAR = 1.5;
/** How long it takes to go to and from the close view, in milliseconds. */
const PACE = { open: 900, leave: 1500 };

const css = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const arrow = (d: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
/** A hood in the player's own colors, which come from the page's styles. */
const hood = (i: number) => `<svg viewBox="-1 -2 42 42" aria-hidden="true"><path d="${HOOD_LINES[HOOD_IDS[i]!]}"/><circle cx="20" cy="25" r="7.6"/></svg>`;
const other = (many: number, not: number) => (not + 1 + Math.floor(Math.random() * (many - 1))) % many;

export class Colors {
  readonly picks: Kept = { skin: 3, hood: 0, cloak: 0, rim: 0, scarf: 6, tab: 'skin', open: false };
  private touched = false;
  /** On a tried-out page that a new version replaced: these were picked before. */
  private settled: boolean;
  private readonly box = document.createElement('div');
  private readonly panel: HTMLElement;
  private readonly turner: HTMLElement;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  private outfit!: Outfit;
  /** 1 is up close, 0 the usual view. */
  private close = 0;
  private turn = 0.1;
  private turnTo = 0.1;

  constructor(private readonly game: Game, private readonly view: View, private readonly links: Links, kept?: Partial<Kept>) {
    const { box, picks } = this;
    this.settled = kept?.open === false;
    for (const kind of KINDS) { const i = kept?.[kind]; if (i !== undefined && LISTS[kind].all[i]) { picks[kind] = i; this.touched = true; } }
    if (kept?.tab && KINDS.includes(kept.tab)) picks.tab = kept.tab;
    box.id = 'colors';
    box.innerHTML = `<div class="turn"><button type="button" aria-label="Turn left">${arrow('M15 5l-7 7 7 7')}</button><button type="button" aria-label="Turn right">${arrow('M9 5l7 7-7 7')}</button></div>
      <section class="panel-box" aria-label="Your look"><form class="lining"><h1>Choose your look</h1>
        <nav class="tabs">${KINDS.map(kind => `<button type="button" data-kind="${kind}"><i></i>${LISTS[kind].title}</button>`).join('')}</nav>
        <div class="parts">${KINDS.map(kind => `<fieldset class="${kind}"><legend><h2>${LISTS[kind].title}</h2><span></span></legend><div class="colors">${LISTS[kind].all.map((_, i) => this.swatch(kind, i)).join('')}</div></fieldset>`).join('')}</div>
        <footer><button type="button" class="mix">Surprise me</button><button type="submit" class="go">Continue</button></footer></form></section>`;
    this.panel = box.querySelector('.panel-box')!; this.turner = box.querySelector('.turn')!;
    document.body.append(box);
    if (DEV || __TRY__.includes('show=colors')) {
      const again = document.createElement('button');
      again.id = 'recolor'; again.type = 'button'; again.textContent = 'Change look';
      again.addEventListener('click', () => this.open());
      side().append(again);
    }

    const form = box.querySelector('form')!, [left, right] = this.turner.querySelectorAll('button');
    form.addEventListener('change', event => { const { name, value } = event.target as HTMLInputElement; picks[name as Choice] = Number(value); this.touched = true; this.show(); });
    form.addEventListener('submit', event => { event.preventDefault(); this.shut(); this.done(); });
    box.querySelector('.tabs')!.addEventListener('click', event => { const tab = (event.target as HTMLElement).closest('button'); if (tab) { picks.tab = tab.dataset.kind as Choice; this.show(); } });
    box.querySelector('.mix')!.addEventListener('click', () => {
      picks.skin = other(SKINS.length, picks.skin); picks.hood = other(HOOD_IDS.length, picks.hood); picks.cloak = other(CLOAKS.length, picks.cloak); picks.scarf = other(SCARVES.length, picks.cloak); picks.rim = Math.random() < 0.4 ? 0 : other(RIMS.length, 0); this.touched = true;
      this.show();
    });
    left!.addEventListener('click', () => { this.turnTo -= Math.PI / 4; }); right!.addEventListener('click', () => { this.turnTo += Math.PI / 4; });
    let held: number | null = null;
    box.addEventListener('pointerdown', event => { if (event.target === box) { held = event.clientX; box.setPointerCapture(event.pointerId); } });
    box.addEventListener('pointermove', event => { if (held === null) return; this.turnTo += (event.clientX - held) * 0.012; held = event.clientX; });
    for (const end of ['pointerup', 'pointercancel']) box.addEventListener(end, () => { held = null; });
    // The world hears no key until this is closed.
    for (const type of ['keydown', 'keyup'] as const) box.addEventListener(type, event => event.stopPropagation());
    this.shut();
  }

  /** Whether the screen is open, so that nobody walks or fights meanwhile. */
  get isOpen() { return this.picks.open; }

  /** Opens it with what you wear now. `arriving`: you just came in, so it starts up close. */
  open(arriving = false) {
    if (arriving && this.settled) { this.done(); return; }
    const { game: { me }, picks } = this;
    if (me?.picks) Object.assign(picks, me.picks);
    else if (me && !this.touched) { // the colors that the game gave you, so that people who come together begin with different ones
      const cloak = COLORS.cloaks[me.look % COLORS.cloaks.length]!, scarf = outfitOf(cloak).scarf;
      picks.cloak = Math.max(0, CLOAKS.findIndex(({ c }) => c === cloak)); picks.scarf = Math.max(0, SCARVES.findIndex(({ c }) => c === scarf));
    }
    this.links.opened();
    if (picks.open) return;
    window.dispatchEvent(new Event('blur')); // lets go of every key and press
    this.turn = this.turnTo = 0.1;
    if (arriving) this.close = 1;
    this.toggle(true); this.show();
  }
  private done() { const { skin, hood, cloak, rim, scarf } = this.picks; this.settled = false; this.links.done({ skin, hood, cloak, rim, scarf }); }
  /** Closes it, also when the world has ended. */
  shut() { this.toggle(false); (document.activeElement as HTMLElement | null)?.blur(); }
  private toggle(open: boolean) {
    this.picks.open = open;
    this.box.classList.toggle('open', open); document.body.classList.toggle('picking', open);
    this.box.inert = !open;
  }
  private swatch(kind: Choice, i: number) {
    const { name, c } = LISTS[kind].all[i]!, skin = kind === 'skin' ? SKINS[i]! : null;
    if (kind === 'hood') return `<label title="${name}"><input type="radio" name="hood" value="${i}" aria-label="${name}"><i>${hood(i)}</i></label>`;
    return `<label title="${name}"><input type="radio" name="${kind}" value="${i}" aria-label="${name}"><i style="--c:${css(c ?? 0)}${skin ? `;--e:${css(skin.eye)};--b:${css(skin.blush)}` : ''}"></i></label>`;
  }

  private show() {
    const { box, picks } = this, colors = colorsOf(picks);
    this.outfit = outfitFrom(picks);
    for (const [name, color] of [['--cloak', colors.cloak], ['--rim', colors.rim], ['--skin', colors.skin]] as const) box.style.setProperty(name, css(color));
    for (const kind of KINDS) {
      const part = box.querySelector(`fieldset.${kind}`)!, tab = box.querySelector<HTMLElement>(`[data-kind=${kind}]`)!;
      part.classList.toggle('shown', kind === picks.tab);
      part.querySelector('legend span')!.textContent = LISTS[kind].all[picks[kind]]!.name;
      part.querySelectorAll('input')[picks[kind]]!.checked = true;
      tab.setAttribute('aria-pressed', String(kind === picks.tab)); if (kind === 'hood') tab.querySelector('i')!.innerHTML = hood(picks.hood); else tab.style.setProperty('--c', css(colors[kind]));
    }
    box.querySelector<HTMLElement>('.rim i')!.style.setProperty('--c', css(blended(colors.cloak)));
  }

  /** Call for each picture, before the game moves on. */
  frame(elapsedMs: number) {
    const { game, view, panel } = this, { open } = this.picks, wide = innerWidth, high = innerHeight, upright = wide <= high;
    this.close = this.calm.matches ? Number(open) : Math.min(1, Math.max(0, this.close + (open ? elapsedMs / PACE.open : -elapsedMs / PACE.leave)));
    if (this.close === 0) { if (view.portrait) { view.portrait = null; if (!this.links.steady) keepTime(null); } return; }
    if (open && game.me) game.me.outfit = this.outfit;
    // offsetLeft and offsetHeight leave out the panel's slide.
    const room = upright ? { w: wide, h: high - panel.offsetHeight - 8 } : { w: panel.offsetLeft, h: high }, start = arrivalOn(game.land.map), me = game.me?.shown;
    const scenic = !!game.land.map.wild?.falls && !!me && Math.hypot(me.x - start.x, me.z - start.z) < NEAR, { left, right, up, down: under } = SCENE;
    const tile = scenic ? Math.min(room.w / (left + right), room.h / (up + under), room.h * SCENE.most) : Math.min(room.h * (upright ? 0.76 : 0.6) / TALL, room.w * 0.62);
    const x = room.w / 2 + (scenic ? tile * (left - right) / 2 : 0), y = room.h / 2 + tile * (scenic ? (up - under) / 2 : TALL * 0.45), k = this.close;
    view.portrait = { x, y, tile, share: k * k * (3 - 2 * k) };
    // It is day here, to judge colors by. On the way out the hours since then pass in a moment.
    if (!this.links.steady) { const now = Date.now(), day = now - (now - middleOf('day')) % ROUND_MS; keepTime(now - (now - day) * view.portrait.share); }
    const at = this.turner.style;
    // The two arrows stand beside you, or at your feet where the edge of the screen leaves no room for them.
    const beside = tile * 1.55 + 60, tight = scenic && room.w - x < beside / 2 + 6, w = tight ? 112 : Math.min(beside, x * 2 - 24);
    at.setProperty('--x', `${tight ? Math.min(x, room.w - w / 2 - 10) : x}px`); at.setProperty('--y', `${y + (tight ? 40 : -tile * 0.42)}px`); at.setProperty('--w', `${w}px`);
    if (!open) return;
    this.turn += (this.turnTo - this.turn) * (1 - Math.exp(-elapsedMs / 100));
    const { down } = view.axes;
    // Always within half a turn, however often you turned it: the server ends the connection of anyone who sends an angle beyond a whole one.
    const face = Math.atan2(down.x, down.z) + this.turn;
    game.face = Math.atan2(Math.sin(face), Math.cos(face));
  }
}
