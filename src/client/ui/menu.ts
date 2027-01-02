// The small menu that Escape opens once nothing else is left to close: how loud the sound and the music are, how large the interface is, how finely the picture is drawn, names over friends, full screen, and a list of the keys, and the way out to the main menu. There is a small round button for it below the map too.
// In a world of one's own also how hard fights are, and in the alpha whether play is recorded. It holds nothing else on purpose. Whoever plays alone has the world stand still behind it. A world with others goes on, and you can still walk.
import { KEY } from '../keys';
import { DEV, side } from './features/screen';
import { hiddenSwitch } from './dev-mode';
import { kept } from './pane';
import { nameTags } from '../name-tags';
import { sizable } from './sizable';
import type { Difficulty } from '../../rules/features/difficulty';
import type { Pick } from '../quality';
import { music } from '../music';
import { halt } from '../pace';
import { note as sing, wake } from '../view/slicing/sounds';
import { musicVolume, soundVolume, USUAL } from '../volume';
import { guidePage, type Guide } from './chip-tip';
import type { FriendsMenu } from './friends-menu';
import './menu.css';

/** What it turns on and off, and what it moves. Whoever has the sounds and the view gives them. */
interface Ways {
  sound: { readonly on: boolean; toggle(): void } | null;
  quality: { pick: Pick } | null;
  /** Whether the world is only yours, so that it can stand still. */
  pauses: boolean;
  /** Out of this world. save: null where nothing is ever saved, and otherwise it says why it didn't work, or null once all is saved. go: saved is false for whoever leaves all the same. */
  leaves: { label: string; note?: string; save: (() => Promise<string | null>) | null; go(saved: boolean): void } | null;
  /** Whether they let us record how they play, where that runs (client/consent.ts). */
  records: { on: boolean } | null;
}
/** The size of everything that lies over the world, in percent. public/still.js sets it before the page shows. */
const SIZE = { kept: 'size', least: 70, most: 130, step: 10 };
/** Small screens have room for less: a phone for hardly more than 100. still.js counts the same way. */
const mostHere = () => Math.min(SIZE.most, Math.max(100, Math.floor(Math.min(innerWidth * 0.046, innerHeight * 0.024) / 1.6) * SIZE.step));
const sizeNow = () => { const size = kept.read<number>(SIZE.kept); return Math.min(mostHere(), typeof size === 'number' && size >= SIZE.least ? size : 100); };
const setSize = () => document.documentElement.style.setProperty('--ui', String(sizeNow() / 100));
function resize(to: number) {
  kept.write(SIZE.kept, Math.min(mostHere(), Math.max(SIZE.least, to)));
  // Windows and the map work out their places again too.
  dispatchEvent(new Event('resize'));
}
/** Every key that everyone needs, for a keyboard and a mouse. */
const KEYS: readonly (readonly [keys: readonly string[], does: string])[] = [
  [['W', 'A', 'S', 'D'], 'Walk (or the arrow keys)'],
  [['Left click'], 'Attack, gather'],
  [['Right click'], 'Your weapon’s other move'],
  [['Right click a slot'], 'Keep it for one item'],
  [['Space'], 'Dash'],
  [['Shift'], 'Pendant'],
  [['E'], 'Use what is near'],
  [['1', '–', '5'], 'Take from the bar'],
  [['Scroll'], 'Go through the bar'],
  [['−', '+'], 'Zoom out and in (or pinch on a trackpad, or Ctrl and scroll)'],
  [['Q'], 'Put away, or drop from the inventory'],
  [[KEY.inventory], 'Inventory'],
  [[KEY.patchwork], 'Patchwork, and all other menus'],
  [[KEY.crafting], 'Crafting'],
  [[KEY.cooking], 'Cooking'],
  [[KEY.professions], 'Professions'],
  [[KEY.build], 'Build'],
  [['R'], 'Rotate what you build or place'],
  [['X'], 'Take back what you built'],
  [[KEY.furnish], 'Furnish your home'],
  [[KEY.map], 'Map'],
  [[KEY.home], 'Go home, with the Homeward Button'],
  [[KEY.mount], 'Blow the Spirit Whistle to call your mount, or get off it'],
  [['Ctrl'], 'Hold it for all of a tooltip'],
  [['Esc'], 'Close, or this menu'],
];
/** Escape leaves full screen in a browser, before the game hears of it. Some let the game have the key: there you hold it to leave. They also leave it W, so that Control and W together don't close the game. */
async function fullScreen(on: boolean) {
  try {
    if (!on) { await document.exitFullscreen(); return; }
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await (navigator as { keyboard?: { lock?(keys: string[]): Promise<void> } }).keyboard?.lock?.(['Escape', 'KeyW']);
  } catch { /* the browser said no */ }
}
const COG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>';

const NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17.5V6l10-2v11.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><ellipse cx="6.6" cy="17.6" rx="2.9" ry="2.3" fill="currentColor"/><ellipse cx="16.6" cy="15.6" rx="2.9" ry="2.3" fill="currentColor"/><path class="off" d="M3.5 3.5l17 17" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
const SPEAKER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 9.5v5h3.6l5 4V5.5l-5 4z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path class="waves" d="M15.6 9.2a4 4 0 0 1 0 5.6M18.4 6.6a7.6 7.6 0 0 1 0 10.8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path class="off" d="M3.5 3.5l17 17" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';

export class Menu {
  readonly ways: Ways = { sound: null, quality: null, pauses: false, leaves: null, records: null };
  private readonly box = document.createElement('div');
  /** What is in it, which scrolls in its frame. */
  private readonly card = document.createElement('div');
  private readonly way = document.createElement('button');
  private readonly draws: (() => void)[] = [];

  /** Puts it on the screen. turned: dev mode was switched by pressing the title seven times. */
  begin(turned: (on: boolean) => void) {
    const { box, way, card } = this, title = document.createElement('h2'), shut = document.createElement('button');
    addEventListener('resize', () => { setSize(); this.draw(); }, true); setSize();
    box.id = 'menu'; box.hidden = true;
    const frame = document.createElement('section'); card.className = 'in'; frame.append(card);
    frame.setAttribute('role', 'dialog'); frame.setAttribute('aria-label', 'Menu');
    title.textContent = this.ways.pauses ? 'Paused' : 'Menu'; hiddenSwitch(title, DEV, turned);
    shut.type = way.type = 'button'; shut.className = 'shut'; shut.textContent = '×'; shut.setAttribute('aria-label', 'Close the menu');
    shut.addEventListener('click', () => this.show(false));
    card.append(title, shut);
    const { sound, quality } = this.ways;
    // Letting go of it plays a note, because in a world that stands still there is nothing else to hear.
    const heard = () => { wake(); sing(660, 0.35, 0.12); };
    if (sound) this.loudness(card, 'Sounds', sound, soundVolume, heard);
    this.loudness(card, 'Music', music, musicVolume);
    this.steps(card, 'Interface size', () => `${sizeNow()}%`, ['Smaller', 'Larger'], way => resize(sizeNow() + way * SIZE.step));
    if (quality) this.row(card, 'Picture', ([['Low', 'low'], ['Normal', 'normal'], ['Auto', 'auto']] as const).map(([text, pick]) => [text, () => { quality.pick = pick; }, () => quality.pick === pick]));
    this.row(card, 'Names over friends', [['Off', () => { nameTags.on = false; }, () => !nameTags.on], ['On', () => { nameTags.on = true; }, () => nameTags.on]]);
    if (document.fullscreenEnabled) {
      const full = () => document.fullscreenElement !== null;
      this.row(card, 'Full screen', [['Off', () => { if (full()) void fullScreen(false); }, () => !full()], ['On', () => { if (!full()) void fullScreen(true); }, full]]);
      document.addEventListener('fullscreenchange', () => this.draw());
    }
    if (matchMedia('(any-pointer: fine)').matches) this.keys(card, title);
    if (!this.ways.pauses) card.append(this.goesOn());
    const { leaves, records } = this.ways;
    if (records) this.row(card, 'Record my play', [['Off', () => { records.on = false; }, () => !records.on], ['On', () => { records.on = true; }, () => records.on]]);
    if (leaves) card.append(this.leaving(leaves));
    box.append(frame); sizable(frame, { name: 'menu', least: { w: 20, h: 18 }, most: { w: 34, h: 48 }, over: true });
    // The game leaves keys to a slider that has the focus, but Escape is for the menu.
    box.addEventListener('keydown', e => { if (e.code === 'Escape' && e.target instanceof HTMLInputElement) this.show(false); });
    box.addEventListener('click', e => { if (e.target === box) this.show(false); });
    way.id = 'menu-way'; way.innerHTML = COG; way.setAttribute('aria-label', 'Menu');
    way.addEventListener('click', () => { this.show(true); way.blur(); });
    // Music and all other sounds have a button each on every screen, because people look for them at once.
    const ways = document.createElement('div');
    ways.id = 'small-ways'; ways.append(way, this.mute('music-way', NOTE, 'music', music));
    if (sound) ways.append(this.mute('sound-way', SPEAKER, 'sounds', sound, heard));
    music.changed.push(() => this.draw()); this.draw();
    document.getElementById('hud')!.append(box);
    const map = document.getElementById('map');
    if (map) map.after(ways); else side().prepend(ways);
  }

  /** A small round button that turns something you hear off and on. It says what a press does. */
  private mute(id: string, icon: string, name: string, what: { readonly on: boolean; toggle(): void }, heard?: () => void) {
    const button = Object.assign(document.createElement('button'), { type: 'button', id, innerHTML: icon });
    button.addEventListener('click', () => { what.toggle(); if (what.on) heard?.(); button.blur(); this.draw(); });
    this.draws.push(() => { const says = `${what.on ? 'Mute' : 'Play'} the ${name}`; button.setAttribute('aria-label', says); button.title = says; button.classList.toggle('muted', !what.on); });
    return button;
  }

  /** The way out. It only says that everything is saved once it is, and leaves only then, unless they want to go all the same. */
  private leaving({ label, note = '', save, go }: NonNullable<Ways['leaves']>) {
    const box = document.createElement('div'), says = document.createElement('p'), leave = document.createElement('button'), anyway = document.createElement('button');
    box.className = 'leave'; says.setAttribute('role', 'status'); leave.type = anyway.type = 'button'; anyway.textContent = 'Leave without saving';
    const rest = () => { leave.disabled = false; leave.textContent = label; says.textContent = note; anyway.hidden = true; };
    leave.addEventListener('click', () => void (async () => {
      leave.disabled = true; leave.textContent = save ? 'Saving…' : label; anyway.hidden = true;
      const why = save ? await save().catch((error: unknown) => { console.error(error); return 'Something went wrong while saving.'; }) : null;
      if (why === null) { if (save) leave.textContent = 'Saved'; go(true); return; }
      rest(); leave.textContent = 'Try again'; says.textContent = why; anyway.hidden = false;
      box.scrollIntoView({ block: 'nearest' });
    })());
    anyway.addEventListener('click', () => go(false));
    this.rested = () => { if (!leave.disabled) rest(); };
    rest(); box.append(says, leave, anyway);
    return box;
  }
  /** The menu opens anew, so what was said about leaving is over. */
  private rested = () => {};

  private goesOn() { return Object.assign(document.createElement('p'), { className: 'goes-on', textContent: 'You share this world, so it goes on meanwhile.' }); }
  /** This turned out to be a world for friends, so nothing stands still behind the menu. */
  shares(page: FriendsMenu) {
    const { card } = this, title = card.querySelector('h2')!, back = Object.assign(document.createElement('button'), { type: 'button', className: 'back home', textContent: 'Back' });
    if (this.ways.pauses) { this.ways.pauses = false; title.textContent = 'Menu'; (card.querySelector('.leave') ?? back).before(this.goesOn()); }
    back.addEventListener('click', () => card.classList.remove('with-friends'));
    const row = this.row(card, 'Friends', [['Show', () => { card.classList.add('with-friends'); card.scrollTop = 0; page.open(); }, null, 'Show who plays here']]).parentElement!;
    title.after(row, page.box, back);
  }

  /** A row with how to let the game use a better graphics chip, only where that may be possible. Returns what opens the guide right away. */
  addChip(guide: Guide): () => void {
    const { card } = this, page = guidePage(guide), back = Object.assign(document.createElement('button'), { type: 'button', className: 'back from-chip', textContent: 'Back' });
    const open = () => { card.classList.add('with-chip'); card.scrollTop = 0; };
    back.addEventListener('click', () => card.classList.remove('with-chip'));
    const row = this.row(card, guide.title, [['How', open, null, `${guide.title}: show how`]]).parentElement!;
    (card.querySelector('.row[aria-label="Picture"]') ?? card.querySelector('h2')!).after(row);
    card.querySelector('h2')!.after(page, back);
    return () => { this.show(true); open(); };
  }

  /** The row for how hard fights are, once there is a world of one's own. */
  addCombat(world: { difficulty: Difficulty }) {
    const row = this.row(this.card, 'Combat', ([['Easy', 'easy'], ['Normal', 'normal'], ['Hard', 'hard']] as const).map(([text, id]) => [text, () => { world.difficulty = id; }, () => world.difficulty === id])).parentElement!;
    this.card.querySelector('.leave')?.before(row);
    this.draw();
  }

  get open() { return !this.box.hidden; }
  show(open: boolean) {
    this.box.hidden = !open;
    document.body.classList.toggle('in-menu', open);
    if (this.ways.pauses) halt(open, this.box);
    this.card.classList.remove('lists', 'with-friends', 'with-chip');
    if (open) { this.rested(); this.draw(); }
  }
  /** A window such as the bag opened or closed. Only an interface above 100% has to know. */
  covered(by: boolean) { document.documentElement.classList.toggle('paned', by && sizeNow() > 100); }

  private draw() { for (const draw of this.draws) draw(); }
  /** How loud something is, and whether it is on at all. Moving the slider turns it on, and all the way down is the same as off, here and on the round button. Turned on again it is as loud as before. */
  private loudness(card: HTMLElement, name: string, what: { readonly on: boolean; toggle(): void }, volume: { at: number }, heard?: () => void) {
    const slider = document.createElement('input'), row = this.row(card, name, [['On', () => what.toggle(), () => what.on, `${name} on`]]), button = row.firstElementChild!;
    slider.type = 'range'; slider.min = '0'; slider.max = '100'; slider.step = '5'; slider.setAttribute('aria-label', `How loud: ${name}`);
    // Whoever had it at 0 before that meant off.
    if (volume.at === 0) { volume.at = USUAL; if (what.on) what.toggle(); }
    let before = volume.at;
    slider.addEventListener('input', () => { const to = Number(slider.value); volume.at = to || before; if (what.on !== to > 0) what.toggle(); this.draw(); });
    slider.addEventListener('change', () => { before = volume.at; if (what.on) heard?.(); });
    row.prepend(slider);
    this.draws.push(() => { const at = what.on ? volume.at : 0; slider.value = String(at); slider.style.setProperty('--at', `${at / 100}`); button.textContent = what.on ? 'On' : 'Off'; });
  }
  /** The list of the keys, in place of everything else in the menu. */
  private keys(card: HTMLElement, title: HTMLElement) {
    const list = document.createElement('dl');
    for (const [keys, does] of KEYS) {
      const dt = document.createElement('dt');
      for (const key of keys) dt.append(key === '–' ? key : Object.assign(document.createElement('kbd'), { textContent: key }));
      list.append(dt, Object.assign(document.createElement('dd'), { textContent: does }));
    }
    const back = Object.assign(document.createElement('button'), { type: 'button', className: 'back', textContent: 'Back' });
    back.addEventListener('click', () => card.classList.remove('lists'));
    this.row(card, 'Keys', [['Show', () => { card.classList.add('lists'); card.scrollTop = 0; }, null, 'Show the keys']]);
    title.after(list); list.after(back);
  }
  /** A row with − and + around what it is now. */
  private steps(card: HTMLElement, name: string, now: () => string, [less, more]: readonly [string, string], go: (way: 1 | -1) => void) {
    const says = document.createElement('output'), row = this.row(card, name, [['−', () => go(-1), null, less], ['+', () => go(1), null, more]]);
    row.insertBefore(says, row.lastElementChild);
    this.draws.push(() => { says.textContent = now(); });
  }
  private row(card: HTMLElement, name: string, picks: readonly (readonly [text: string, act: () => void, on: (() => boolean) | null, label?: string])[]) {
    const row = document.createElement('div'), all = document.createElement('div');
    row.className = 'row'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', name); row.append(Object.assign(document.createElement('span'), { textContent: name }), all);
    for (const [text, act, on, label] of picks) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = text; if (label) b.setAttribute('aria-label', label);
      b.addEventListener('click', () => { act(); b.blur(); this.draw(); });
      if (on) this.draws.push(() => b.setAttribute('aria-pressed', String(on())));
      all.append(b);
    }
    card.append(row);
    return all;
  }
}
export const menu = new Menu();
