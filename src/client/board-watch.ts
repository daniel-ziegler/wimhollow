// What someone does with their patchwork, for whoever agreed to be recorded (play-watch.ts): a list of short entries that go out with the rest every two minutes.
// It only reads what the server says anyway, and the window while that is open. Nothing runs for each picture or movement of the mouse.
import { isFor } from './keys';
import { MOST_BOARD, MOST_BOARD_LETTERS, type BoardCode, type BoardEntry, type Plain } from '../rules/plays';
import type { Packed } from '../rules/patchwork';
import { isFor } from './keys';

type Piece = (string | number)[];
/** Milliseconds: how long the mouse rests on a patch on offer until that counts as looking at it, and how far apart in pixels a press and its end are for a drag. */
const RESTS = 300, FAR = 12;
const boardElement = () => document.querySelector<HTMLElement>('.patchwork');
export const boardShows = () => boardElement()?.checkVisibility() ?? false;

export class BoardWatch {
  private entries: BoardEntry[] = []; private letters = 0;
  private board: Packed | null = null;
  private open: { on: HTMLElement; at: number; offered: string } | null = null;
  private heard: HTMLElement | null = null;
  /** The last key or button, in case it opens the window. */
  private by = ''; private byAt = 0;
  private filled = false;
  private rests: { item: string; at: number } | null = null;
  private drags: { item: string; x: number; y: number; asked: number } | null = null;
  /** How often this browser asked for another board. */
  private asked = 0;
  private practises = false;

  /** now: seconds, as everything else in the message counts them. safely: runs it, and stops everything after an error. full: as much as fits in one message. */
  constructor(private readonly now: () => number, private readonly safely: (work: () => void) => void, private readonly full: () => void) {
    const after = (by: string) => { this.by = by; this.byAt = performance.now(); for (const ms of [0, 300]) setTimeout(() => this.safely(() => this.look()), ms); };
    // Only these keys, and only what a button is called in the code.
    addEventListener('keydown', e => { if (!e.repeat && (isFor(e.code, 'patchwork') || e.code === 'Escape')) after(e.code); }, true);
    addEventListener('click', e => this.safely(() => {
      const at = e.target as Element, button = at.closest?.<HTMLElement>('button, [data-at], [role=button]');
      if (!button) return;
      if (button.closest('#patch-practice')) { if (button.matches('.skip')) this.add('practice', 'skip'); if (button.matches('.done')) this.add('practice', 'done'); }
      after(`${button.id || button.className.toString().split(' ')[0] || button.closest('[id]')?.id || 'button'}${button.dataset.at ? ` ${button.dataset.at}` : ''}`);
    }), true);
  }

  add(code: BoardCode, ...more: Plain[]) {
    const entry: BoardEntry = [Math.round(this.now() * 10) / 10, code, ...more];
    this.entries.push(entry); this.letters += JSON.stringify(entry).length + 1;
    // Not in the middle of packing a message.
    if (!this.filled && (this.letters > MOST_BOARD_LETTERS || this.entries.length >= MOST_BOARD)) { this.filled = true; setTimeout(() => this.safely(() => { this.filled = false; this.full(); }), 0); }
  }
  take(): BoardEntry[] { const { entries } = this; this.entries = []; this.letters = 0; return entries; }
  forget() { this.take(); this.open = null; this.rests = this.drags = null; this.practises = false; }

  /** The server sends the whole board after each change, and also when it took none. */
  hears(board: Packed) {
    const was = this.board;
    this.board = board;
    if (!was) { this.add('board', board as unknown as Plain); return; }
    const key = (p: Piece) => p.join(), before = was.pieces.map(key), now = board.pieces.map(key), off = was.pieces.filter(p => !now.includes(key(p))), on = board.pieces.filter(p => !before.includes(key(p)));
    if (off.length || on.length) this.add('set', off, on, this.open ? 1 : 0);
    else if (JSON.stringify(was.spaces) !== JSON.stringify(board.spaces)) this.add('spaces', board.spaces);
    else if (this.open) this.add('same');
  }
  asks() { this.asked++; }

  /** Whether the window opened or closed. After keys and clicks, and every two seconds. */
  look() {
    const on = boardElement(), shows = on?.checkVisibility() ?? false, practises = document.getElementById('patch-practice') !== null;
    if (practises !== this.practises) { this.practises = practises; this.add('practice', practises ? 'starts' : 'ends'); }
    if (on && shows && !this.open) {
      this.open = { on, at: this.now(), offered: '' };
      this.add('open', performance.now() - this.byAt < 2500 ? this.by : '', this.board as unknown as Plain, this.numbers(on));
      if (this.heard !== on) { this.heard = on; this.follow(on); }
    } else if (!shows && this.open) {
      this.rested();
      const { at, on: was } = this.open;
      this.open = null;
      this.add('close', Math.round(this.now() - at), this.board as unknown as Plain, this.numbers(was));
    }
    if (!this.open) return;
    const offered = [...this.open.on.querySelectorAll<HTMLElement>('.picks [data-pick]')].filter(e => !e.classList.contains('waits')).map(e => e.dataset.pick!), all = offered.join();
    if (all !== this.open.offered) { this.open.offered = all; if (offered.length) this.add('offer', offered); }
  }
  /** Damage, Toughness and Healing, as the window says them. */
  private numbers(on: HTMLElement): Plain { return [...on.querySelectorAll('.strength > div')].map(e => [e.querySelector('span')?.textContent ?? '', e.querySelector('b')?.textContent ?? '']); }
  private rested() {
    const { rests } = this, ms = rests ? performance.now() - rests.at : 0;
    this.rests = null;
    if (rests && ms >= RESTS) this.add('rest', rests.item, Math.round(ms));
  }
  private follow(on: HTMLElement) {
    // These come when the mouse goes from one thing to another, not with each movement.
    on.addEventListener('pointerover', e => this.safely(() => {
      const item = (e.target as Element).closest<HTMLElement>('.picks [data-pick]')?.dataset.pick ?? null;
      if (item === (this.rests?.item ?? null)) return;
      this.rested();
      if (item) this.rests = { item, at: performance.now() };
    }));
    on.addEventListener('pointerleave', () => this.safely(() => this.rested()));
    on.addEventListener('click', e => this.safely(() => {
      const at = (e.target as Element).closest<HTMLElement>('[data-pick], [data-picks], [data-back], [data-does]')?.dataset;
      if (at) this.add('press', at.pick ?? at.picks ?? at.back ?? at.does ?? '');
    }), true);
    on.addEventListener('pointerdown', e => this.safely(() => {
      const at = (e.target as Element).closest<HTMLElement>('[data-piece], [data-spare]')?.dataset, item = at?.spare ?? (at?.piece ? this.board?.pieces[Number(at.piece)]?.[0] : undefined);
      this.drags = item === undefined ? null : { item: String(item), x: e.clientX, y: e.clientY, asked: this.asked };
    }), true);
    // It may end outside of the window. By then the window has sent the new board, if the piece fit.
    addEventListener('pointerup', e => {
      const { drags } = this;
      this.drags = null;
      if (drags && Math.hypot(e.clientX - drags.x, e.clientY - drags.y) > FAR) setTimeout(() => this.safely(() => { if (drags.asked === this.asked) this.add('back', drags.item); }), 0);
    }, true);
  }
}
