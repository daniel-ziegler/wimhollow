// Your health: a bar with the exact number on it, and a heart of your best kind in front. Your spirit energy is right beneath it (spirit.ts), and both come out from behind your face (you.ts).
import { HEART_KINDS, heartsFor } from '../../../rules/features/health';
import { clamp } from '../../../rules/numbers';

const SHAPE = 'M16 27C5 19 2.5 14 3 9.5 3.5 5 7 2.8 10.2 3 13 3.2 15 5 16 7.5 17 5 19 3.2 21.8 3 25 2.8 28.5 5 29 9.5 29.5 14 27 19 16 27Z', INK = '#1d1830';
const star = (color: string, place = '') => `<path d="M22 13.5L23.2 16.3 26 17.5 23.2 18.7 22 21.5 20.8 18.7 18 17.5 20.8 16.3Z" fill="${color}" transform="${place}"/>`;
/** sign: drawn on top. */
const COLORS: Record<(typeof HEART_KINDS)[number]['name'], { body: string; shade: string; rim?: string; sign?: string }> = {
  'red': { body: '#f0634a', shade: '#c4524a' },
  'honey gold': { body: '#f2b63d', shade: '#b8743c', rim: '#ffdf86' },
  'moonlight': { body: '#dfe6fb', shade: '#a9b4e6', rim: '#dfe6fb' },
  'starlight': { body: '#59b3a4', shade: '#2f7f83', rim: '#8fd8c4', sign: star('#fff8e4') },
  'twilight': { body: '#9a6fd0', shade: '#6a4596', rim: '#c9a5ee', sign: '<path d="M18.6 10.2A6 6 0 1 0 22.4 19 7 7 0 0 1 18.6 10.2Z" fill="#ffdf86"/>' },
  'rose gem': { body: '#f58bbd', shade: '#d4568f', rim: '#ffc4dc', sign: '<path d="M4 12L11 9.5 16 12.5 21 9.5 28 12M11 9.5L16 25 21 9.5" fill="none" stroke="#fff8e4" stroke-width="1.5" stroke-linejoin="round"/>' },
  'midnight': { body: '#34406f', shade: '#232a52', rim: '#f2b63d', sign: star('#ffdf86', 'translate(-19 -14) scale(1.6)') },
  'rainbow': { body: '#f0634a', shade: '#8a62c4', rim: '#fff8e4' },
};
/** The stripes of a rainbow heart, from the top. */
const STRIPES = ['#f0634a', '#f79a4b', '#ffd45e', '#8fcf6b', '#4fb3c9', '#9a6fd0'];
/** How long a hit stays to be seen before that part drains too. */
const HOLD = 350;
const written = (n: number) => Math.round(n).toLocaleString('en-US');
/** Millions are too long for a phone. */
const short = (n: number) => (n < 999_999.5 ? written(n) : `${(n / 1e6).toFixed(2)}M`);

/** One heart of this kind, by its place in HEART_KINDS. */
function heart(kind: number): string {
  const { name } = HEART_KINDS[kind]!, c = COLORS[name], from = (y: number, color: string) => `<path d="M0 ${y}H32V32H0Z" fill="${color}"/>`;
  return `<svg viewBox="0 0 32 30"><clipPath id="heart-shape"><path d="${SHAPE}"/></clipPath><g clip-path="url(#heart-shape)">${name === 'rainbow' ? STRIPES.map((color, i) => from(3 + i * 3.7, color)).join('') : `${from(0, c.body)}<path d="M32 4V32H8C22 26 27 17 27 4Z" fill="${c.shade}"/>`}${c.rim ? `<path d="${SHAPE}" fill="none" stroke="${c.rim}" stroke-width="5"/>` : ''}</g>
${c.sign ?? ''}<path d="${SHAPE}" fill="none" stroke="${INK}" stroke-width="2.4"/><path d="M7.4 11.5C7.2 8.9 8.5 7.4 10.2 7.1" fill="none" stroke="#fff8e4" stroke-width="2" stroke-linecap="round"/></svg>`;
}

export class Hearts {
  readonly element = document.createElement('div');
  private readonly life = document.createElement('div');
  private readonly sign = document.createElement('span');
  private readonly number = document.createElement('b');
  private health = -1; private most = 0; private kind = -1; private shakes = 0;
  /** What is drawn now. Both run after the real health, `was` more slowly. */
  private shown = 0; private was = 0; private hitAt = 0;

  constructor() {
    this.element.id = 'hearts'; this.life.className = 'life'; this.life.setAttribute('role', 'img');
    this.sign.className = 'sign'; this.number.className = 'number'; this.number.innerHTML = '<i></i> <small></small>';
    const tube = document.createElement('span'); tube.className = 'tube'; tube.innerHTML = '<i class="was"></i><i class="is"></i>';
    this.life.append(this.sign, tube, this.number); this.element.append(this.life);
  }

  frame(health: number, most: number, now: number, elapsedMs: number) {
    if (health !== this.health || most !== this.most) this.change(health, most, now);
    if (this.shown === health && this.was === health) return;
    const move = (from: number, ms: number) => (Math.abs(health - from) < most / 400 ? health : from + (health - from) * (1 - Math.exp(-elapsedMs / ms)));
    this.shown = move(this.shown, this.shown > health ? 45 : 160);
    if (this.was < this.shown) this.was = this.shown; else if (now - this.hitAt > HOLD) this.was = move(this.was, 130);
    this.draw();
  }

  /** Shakes the heart, the more the higher the stage of low-health.ts. 0: not at all. */
  shake(stage: number) {
    if (stage === this.shakes) return;
    this.shakes = stage;
    if (stage) this.element.dataset.low = `${stage}`; else delete this.element.dataset.low;
  }

  private change(health: number, most: number, now: number) {
    const first = this.health < 0, by = health - this.health, grew = most > this.most;
    if (first) this.shown = this.was = health;
    else if (by < 0) {
      this.hitAt = now;
      this.life.animate([{ transform: 'translateX(-6px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }], 380);
      this.element.querySelector('.you')?.animate([{ transform: 'scale(1.1) translateX(-4px)' }, { transform: 'scale(1.06) translateX(3px)' }, { transform: 'none' }], 320);
    }
    if (!first && by) this.pop(by);
    this.health = health; this.most = most;
    const kind = heartsFor(most)[0]!;
    if (kind !== this.kind) { this.kind = kind; this.sign.innerHTML = heart(kind); }
    if (!first && grew) this.sign.animate([{ transform: 'scale(.5)' }, { transform: 'scale(1.4)' }, { transform: 'none' }], 450);
    this.element.classList.toggle('long', most >= 1000);
    this.life.setAttribute('aria-label', `${written(health)} of ${written(most)} health`);
    this.draw();
  }

  private draw() {
    const { style } = this.life;
    style.setProperty('--life', clamp(this.shown / this.most).toFixed(3)); style.setProperty('--was', clamp(this.was / this.most).toFixed(3));
    this.number.firstElementChild!.textContent = short(this.shown); this.number.lastElementChild!.textContent = `/ ${short(this.most)}`;
  }

  /** How much it was, floating away from the bar. */
  private pop(by: number) {
    const e = document.createElement('span');
    e.className = by < 0 ? 'lost' : 'won'; e.textContent = `${by < 0 ? '−' : '+'}${short(Math.abs(by))}`;
    this.element.append(e);
    e.animate([{ transform: 'translateY(-4px) scale(.7)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.15 }, { transform: 'translateY(6px)', opacity: 1, offset: 0.7 }, { transform: 'translateY(16px)', opacity: 0 }], 950).onfinish = () => e.remove();
  }
}
