// The reward for beating the Wartlock: three outfits on cards, each on your own character. You take one, and put it on right away.
// It comes after the Wartlock's fall and before the ending, which opens it.
import { studio, type Clothes } from '../../view/studio';
import { WEAR, WEAR_IDS, type WearId } from '../../view/wear';
import { wardrobe } from '../../wardrobe';
import { star, type Leaves } from '../leaves';
import type { App } from './screen';
import './reward.css';

export const HEART = '<svg class="heart" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 27C5 19 2.5 14 3 9.5 3.5 5 7 2.8 10.2 3 13 3.2 15 5 16 7.5 17 5 19 3.2 21.8 3 25 2.8 28.5 5 29 9.5 29.5 14 27 19 16 27Z" fill="#f0634a" stroke="#1d1830" stroke-width="2.6"/><path d="M7.4 11.5C7.2 8.9 8.5 7.4 10.2 7.1" fill="none" stroke="#fff8e4" stroke-width="2.2" stroke-linecap="round"/></svg>';
const RIBBON = '<svg viewBox="0 0 560 104" aria-hidden="true"><g stroke="#1d1830" stroke-width="4" stroke-linejoin="round"><path d="M62 30H4l22 34L4 98h84V70Z" fill="#5c58c4"/><path d="M498 30h58l-22 34 22 34h-84V70Z" fill="#5c58c4"/><path d="M62 82h26v16ZM498 82h-26v16Z" fill="#35317f"/><rect x="58" y="3" width="444" height="80" rx="9" fill="#a5a4f2"/></g><path d="M70 14h420M70 72h420" stroke="#dcdcff" stroke-width="3" stroke-dasharray="9 7"/></svg>';
/** Seconds: how long nothing can be pressed, so that a last blow doesn't, how long a character takes to turn around once, how long the cards take to go, and how long you see yourself in the new outfit. */
const STAYS = 0.9, TURN = 1.7, GOES = 0.4, SHOWS = 2.1;
const LOOKS = 0.25;

export class Reward {
  readonly element = document.createElement('div');
  private picked: WearId | null = null;
  private age = 0;
  private left: number | null = null;
  private late = 0;
  /** When each character began to turn around. */
  private readonly spun = new Map<Clothes, number>();
  private readonly stages: Map<WearId, HTMLCanvasElement>;
  private readonly go: HTMLButtonElement;

  /** `done` runs once they have taken one and seen themselves in it. */
  constructor(private readonly app: App, private readonly leaves: Leaves, private readonly done: () => void) {
    const all = this.element;
    all.id = 'reward'; all.hidden = true;
    all.setAttribute('role', 'dialog'); all.setAttribute('aria-modal', 'true'); all.setAttribute('aria-labelledby', 'reward-title');
    all.innerHTML = `<div class="dim"></div><div class="middle"><h2 id="reward-title">${RIBBON}<b>Choose an outfit</b></h2>
      <div class="cards" role="radiogroup" aria-labelledby="reward-title">${WEAR_IDS.map(id => `<button type="button" role="radio" aria-checked="false" data-wear="${id}" style="--glow:${WEAR[id].glow}"><span class="stage"><svg class="halo" viewBox="0 0 200 200" aria-hidden="true"><polygon points="${star(16, 98, 82)}"/></svg><i></i><canvas></canvas></span><strong>${WEAR[id].name}</strong><em>${HEART}+${WEAR[id].health} health</em></button>`).join('')}</div>
      <button type="button" class="go" disabled>Pick one</button></div>`;
    this.go = all.querySelector('.go')!;
    this.stages = new Map([...all.querySelectorAll<HTMLElement>('[data-wear]')].map(card => [card.dataset.wear as WearId, card.querySelector('canvas')!]));
    all.querySelector('.cards')!.addEventListener('click', e => { const card = (e.target as Element).closest<HTMLElement>('[data-wear]'); if (card && this.age >= STAYS) this.pick(card.dataset.wear as WearId); });
    this.go.addEventListener('click', () => this.take());
    // No key reaches the world behind it.
    addEventListener('keydown', e => {
      if (all.hidden || e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab') return;
      e.stopImmediatePropagation();
      const way = { ArrowRight: 1, ArrowDown: 1, KeyD: 1, ArrowLeft: -1, ArrowUp: -1, KeyA: -1 }[e.code], digit = /^Digit([1-3])$/.exec(e.code)?.[1];
      if (/^(Enter|NumpadEnter|Space)$/.test(e.code) && document.activeElement?.closest('#reward button')) return; // presses that button
      e.preventDefault();
      if (e.repeat || this.age < STAYS) return;
      if (way) this.pick(WEAR_IDS[this.picked ? (WEAR_IDS.indexOf(this.picked) + way + WEAR_IDS.length) % WEAR_IDS.length : way > 0 ? 0 : WEAR_IDS.length - 1]!, true);
      else if (digit) this.pick(WEAR_IDS[Number(digit) - 1]!, true);
      else if (/^(Enter|NumpadEnter|Space)$/.test(e.code)) this.take();
    }, true);
  }
  /** From when it comes up until the ending may. */
  get isOpen() { return !this.element.hidden || this.late > 0; }
  /** Whether they can walk again already. */
  get still() { return this.isOpen; }

  open() {
    this.age = 0; this.left = null; this.late = 0; this.picked = null; this.spun.clear();
    this.element.classList.remove('going'); this.element.hidden = false; this.mark();
    document.getElementById('hud')!.classList.add('at-ending');
    window.dispatchEvent(new Event('blur')); // lets go of every key and press
    (document.activeElement as HTMLElement | null)?.blur();
  }
  hide() { if (this.late > 0) this.app.look(null); this.element.hidden = true; this.late = 0; document.getElementById('hud')!.classList.remove('at-ending'); }

  private mark() {
    const { picked, go } = this;
    for (const card of this.element.querySelectorAll<HTMLElement>('[data-wear]')) card.setAttribute('aria-checked', String(card.dataset.wear === picked));
    this.element.querySelector('.cards')!.classList.toggle('some', picked !== null);
    go.disabled = !picked; go.textContent = picked ? `Wear ${WEAR[picked].name}` : 'Pick one';
  }
  private pick(id: WearId, focus = false) {
    if (this.left !== null) return;
    if (this.picked !== id) this.spun.set(id, this.age);
    this.picked = id; this.mark();
    if (focus) this.element.querySelector<HTMLElement>(`[data-wear=${id}]`)!.focus({ preventScroll: true });
  }
  private take() {
    if (!this.picked || this.left !== null || this.age < STAYS) return;
    this.left = this.age;
    this.element.classList.add('going');
    wardrobe.owned = [this.picked]; wardrobe.wear(this.app, this.picked);
    (document.activeElement as HTMLElement | null)?.blur();
    const { x, z } = this.app.game.position, at = this.app.onScreen({ x, y: 0.6, z });
    this.app.look({ x, z, wide: 3.6, deep: 3.6 });
    this.leaves.burst(at.x, at.y, { count: 60, speed: 900, from: 20, front: 1, unit: Math.min(1, innerWidth / 900 + 0.3), seconds: 2 });
  }

  frame(seconds: number) {
    if (this.late > 0) { this.late -= seconds; if (this.late <= 0) { this.late = 0; this.app.look(null); this.done(); } return; }
    if (this.element.hidden) return;
    this.age += Math.min(0.1, seconds);
    const { age } = this;
    if (this.left !== null) {
      if (age - this.left > GOES) { this.hide(); this.late = SHOWS; }
      return;
    }
    const turns = new Map(WEAR_IDS.map((id, i) => {
      const t = Math.min(1, (age - (this.spun.get(id) ?? -9)) / TURN), round = t < 1 ? t * t * (3 - 2 * t) * Math.PI * 2 : 0;
      return [id as Clothes, 0.12 + Math.sin(age * 0.7 + i * 1.4) * LOOKS + round] as const;
    }));
    const s = studio();
    s.pose(this.app.game.me?.outfit, turns, seconds);
    for (const [id, canvas] of this.stages) s.draw(id, canvas);
  }
}
