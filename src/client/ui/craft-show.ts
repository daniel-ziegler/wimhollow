// What you see when you press Craft: the button goes in under your finger, what the recipe takes hops into it, a needle sews once around its edge, and the finished thing pops out on a piece of cloth and flies to its place.
// It only shows what happens and never holds anything up: the rules are asked at the press, and pressing again while it still sews makes all of it shorter.
// Everything is drawn in one layer that is always there, because a new element right in #hud makes the browser style the whole interface again. Only `transform`, `opacity` and the thread move.
import { craftSounds } from '../craft-sounds';
import './craft-show.css';

/** In milliseconds: how long the first craft sews before the thing pops out, and one that follows within `SOON` of the last. Then how long the thing stands over the button, and how long it takes to come out. */
const SEWS = 300, SEWS_AGAIN = 130, SOON = 650, STANDS = 330, STANDS_AGAIN = 150, RISES = 240;
/** So many pieces fly at most for one craft, and for one that follows right after it. */
const MOST = 7, MOST_AGAIN = 3;
/** The colors of the scraps of cloth and thread that come off. */
const CLOTH = ['#c9654a', '#e0a83e', '#7ba346', '#5fa39a', '#8b78d8', '#d57ea0'] as const, INK = '#432e22';
/** A cut piece of cloth with a zigzag edge, 100 wide, and its seam. */
const ZIG = (() => { const n = 9, out = 47, back = 42.5, side = (i: number) => -43 + i * 86 / n, all: string[] = []; for (const turn of [0, 90, 180, 270]) { const a = turn * Math.PI / 180; for (let i = 0; i < n; i++) for (const [x, y] of [[side(i), -back], [side(i + 0.5), -out]] as const) all.push(`${(50 + x * Math.cos(a) - y * Math.sin(a)).toFixed(1)},${(50 + x * Math.sin(a) + y * Math.cos(a)).toFixed(1)}`); } return all.join(' '); })();
const cloth = (color: string) => `<svg class="cloth" viewBox="0 0 100 100" aria-hidden="true"><polygon points="${ZIG}" fill="${color}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><rect x="14" y="14" width="72" height="72" rx="9" fill="none" stroke="#fff6df" stroke-width="2.6" stroke-dasharray="7 5" stroke-linecap="round" opacity=".85"/></svg>`;
const NEEDLE = `<svg viewBox="0 0 40 12" aria-hidden="true"><path d="M1 6 31 2.6c4-.4 7.5 1 7.5 3.400s-3.5 3.8-7.5 3.400Z" fill="#f4f1ea" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/><path d="M29 6h5" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/></svg>`;
/** Scraps: a triangle, a strip and a curl of thread. */
const SCRAPS = [
  (c: string) => `<path d="M3 15 11 3l7 13Z" fill="${c}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`,
  (c: string) => `<path d="m3 8 13-4 2 8-13 4Z" fill="${c}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`,
  (c: string) => `<path d="M3 13c2-9 8-9 7-3s5 6 8-4" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/>`,
] as const;

/** One kind of thing that goes in: its picture on the page, and how many the recipe takes. */
export interface Part { picture: Element; many: number }
interface Box { x: number; y: number; w: number; h: number }
interface Going { on: Box; began: number; fast: boolean; button: HTMLElement; color: string }
type Lands = (from: DOMRect) => void;

const calm = matchMedia('(prefers-reduced-motion: reduce)');
/** Where the button lies when nobody presses it, because it is pressed in just now. */
const restOf = (e: HTMLElement): Box => { const { x, y } = boxOf(e), { transform } = getComputedStyle(e), m = new DOMMatrix(transform === 'none' ? '' : transform); return { x: x - m.e, y: y - m.f, w: e.offsetWidth, h: e.offsetHeight }; };
const boxOf = (e: Element): Box => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; };

export class CraftShow {
  private readonly layer = document.createElement('div');
  private going: Going | null = null;
  private last = -Infinity; private nth = 0;
  /** What stands over the button right now, and how to send it off. */
  private stands: (() => void) | null = null;
  private seam: HTMLElement | null = null;
  private waits = 0; private pops: (() => void) | null = null;
  constructor(over: HTMLElement) { this.layer.id = 'craft-show'; this.layer.setAttribute('aria-hidden', 'true'); over.append(this.layer); }

  /** Craft was pressed, and the rules are being asked. */
  begin(button: HTMLElement, parts: readonly Part[]) {
    // Whatever is still on its way from the last one goes at once, so that they never pile up.
    this.pops?.(); this.stands?.();
    const now = performance.now(), fast = now - this.last < SOON, on = restOf(button), color = CLOTH[this.nth++ % CLOTH.length]!;
    this.last = now; this.going = { on, began: now, fast, button, color };
    craftSounds.play('sew', fast);
    if (calm.matches || !on.w) return;
    button.animate([
      { transform: 'translateY(3px) scale(1.02, .9)', easing: 'cubic-bezier(.2, .8, .3, 1)' }, { transform: 'translateY(-1px) scale(.99, 1.04)', offset: 0.3 },
      { transform: 'rotate(-.7deg) scale(1.01, .98)', offset: 0.52 }, { transform: 'rotate(.7deg) scale(.995, 1.02)', offset: 0.76 }, { transform: 'none' }], { duration: fast ? SEWS_AGAIN : SEWS });
    this.hops(on, parts, fast); this.sews(button, on, fast, color);
  }
  /** What it takes hops out of its line and dives into the button. */
  private hops(on: Box, parts: readonly Part[], fast: boolean) {
    const each = parts.map(p => (fast ? 1 : p.many > 5 ? 3 : p.many > 1 ? 2 : 1)), long = fast ? 110 : 205, all = Math.min(fast ? MOST_AGAIN : MOST, each.reduce((sum, k) => sum + k, 0)), gap = Math.min(fast ? 8 : 24, (fast ? 16 : 90) / all);
    let n = 0;
    parts.forEach(({ picture }, i) => {
      const from = boxOf(picture), frame = picture.closest('.tells')?.getBoundingClientRect();
      if (!from.w || (frame && (from.y < frame.top || from.y > frame.bottom))) return;
      for (let k = 0; k < each[i]! && n < (fast ? MOST_AGAIN : MOST); k++, n++) {
        const size = Math.max(26, from.w * 1.1), it = this.add('part', size, picture.cloneNode(true) as Element), side = (i + k) % 2 ? 1 : -1;
        const toX = on.x + side * on.w * (0.1 + 0.07 * ((n * 2) % 3)), toY = on.y - on.h * 0.1, up = 20 + 9 * k, out = side * (10 + k * 9);
        const steps = Array.from({ length: 11 }, (_, s): Keyframe => {
          const t = s / 10, go = t ** 1.55, x = from.x + (toX - from.x) * go + Math.sin(t * Math.PI) * out, y = from.y + (toY - from.y) * go - Math.sin(Math.min(1, t * 1.5) * Math.PI) * up;
          return { transform: this.put(x, y, size, side * 55 * t, t < 0.2 ? 1 + t : 1.2 - 0.75 * ((t - 0.2) / 0.8) ** 2), opacity: t > 0.95 ? 0 : 1 };
        });
        void this.run(it, steps, { duration: long, delay: n * gap, fill: 'backwards' });
      }
    });
  }
  /** A needle goes once around the edge of the button, and the thread stays behind it for a moment. */
  private sews(button: HTMLElement, on: Box, fast: boolean, color: string) {
    const w = on.w - 11, h = on.h - 11, r = Math.min(h / 2, parseFloat(getComputedStyle(button).borderTopLeftRadius) - 5 || h / 2), half = w / 2;
    const way = `M${half} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`, mask = `craft-sewn-${this.nth}`, time = fast ? SEWS_AGAIN : SEWS;
    const seam = document.createElement('div'); seam.className = 'seam'; seam.style.cssText = `left:${on.x - w / 2}px;top:${on.y - h / 2}px;width:${w}px;height:${h}px`;
    seam.innerHTML = `<svg width="${w}" height="${h}"><mask id="${mask}" maskUnits="userSpaceOnUse" x="-6" y="-6" width="${w + 12}" height="${h + 12}"><path class="shows" d="${way}" pathLength="1" fill="none" stroke="#fff" stroke-width="9" stroke-dasharray="1 1"/></mask><path d="${way}" fill="none" stroke="${color}" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="8 6.5" mask="url(#${mask})"/></svg><i style="offset-path:path('${way}')">${NEEDLE}</i>`;
    this.seam?.remove(); this.seam = seam; this.layer.append(seam);
    const ease = 'cubic-bezier(.45, .1, .6, .95)';
    seam.querySelector('.shows')!.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: time, easing: ease, fill: 'both' });
    seam.querySelector('i')!.animate([{ offsetDistance: '0%', opacity: 1 }, { opacity: 1, offset: 0.92 }, { offsetDistance: '100%', opacity: 0 }], { duration: time, easing: ease, fill: 'both' });
    void this.ends(seam.animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: time + 420 }), seam);
  }

  /** The rules made it. picture: what it looks like. lands: takes it on from where it stands to its place. from: where it comes from if nobody pressed a button. */
  done(picture: string, many: number, from: DOMRect | undefined, lands: Lands | null) {
    const g = this.going; this.going = null;
    if (!g || calm.matches || !g.on.w) { craftSounds.play('done', false); if (from) lands?.(from); return; }
    const pop = () => { clearTimeout(this.waits); this.pops = null; this.pop(g, picture, many, lands); };
    this.pops = pop; this.waits = window.setTimeout(pop, Math.max(0, g.began + (g.fast ? SEWS_AGAIN : SEWS) - performance.now()));
  }
  private pop({ on, fast, button, color }: Going, picture: string, many: number, lands: Lands | null) {
    craftSounds.play('done', fast);
    if (button.isConnected) button.animate([{ transform: 'scale(1.05, .8) translateY(4px)', filter: 'brightness(1.1)', easing: 'cubic-bezier(.2, .8, .3, 1)' }, { transform: 'scale(.97, 1.12) translateY(-2px)', offset: 0.35 }, { transform: 'scale(1.012, .97)', offset: 0.68 }, { transform: 'none', filter: 'none' }], { duration: 300 });
    const size = 62, high = on.h / 2 + 46, it = this.add('thing', size), to = { x: on.x, y: on.y - high };
    it.innerHTML = `${cloth(color)}<div>${picture}</div>${many > 1 ? `<b>${many}</b>` : ''}`;
    const from = this.put(on.x, on.y, size, 0, 0.35);
    it.animate([{ transform: from, easing: 'cubic-bezier(.15, .75, .35, 1)' }, { transform: this.put(to.x, to.y - 11, size, 0, 1.14, 0.9, 1.12), offset: 0.5, easing: 'ease-in-out' }, { transform: this.put(to.x, to.y + 2, size, 0, 1, 1.07, 0.93), offset: 0.78, easing: 'ease-out' }, { transform: this.put(to.x, to.y, size) }], { duration: RISES, fill: 'both' });
    it.querySelector('.cloth')!.animate([{ transform: 'rotate(-40deg) scale(.2)' }, { transform: 'rotate(7deg) scale(1.14)', offset: 0.6 }, { transform: 'rotate(-5deg) scale(1)' }], { duration: RISES, delay: 40, easing: 'ease-out', fill: 'both' });
    this.scraps(on, color, fast);
    const go = () => {
      clearTimeout(timer); if (this.stands === go) this.stands = null;
      if (!lands) { void this.ends(it.animate([{ opacity: 1 }, { opacity: 0 }], 140), it); return; }
      // A little wider, because what flies is drawn at four fifths of where it comes from. This one goes in the next picture, when that one is there.
      const wide = size / 0.8; lands(new DOMRect(to.x - wide / 2, to.y - wide / 2, wide, wide));
      const cut = it.querySelector('.cloth')!; it.querySelector('b')?.remove(); requestAnimationFrame(() => it.querySelector('div')?.remove());
      void this.ends(cut.animate([{ transform: 'rotate(-5deg) scale(1)', opacity: 1 }, { transform: 'translateY(14px) rotate(22deg) scale(.55)', opacity: 0 }], { duration: 190, easing: 'ease-in', fill: 'forwards' }), it);
    };
    const timer = window.setTimeout(go, fast ? STANDS_AGAIN : STANDS); this.stands = go;
  }
  /** A few snips of cloth and thread, thrown up and to the sides, which then fall. */
  private scraps(on: Box, color: string, fast: boolean) {
    const many = fast ? 4 : 8;
    for (let i = 0; i < many; i++) {
      const size = 13 + (i * 5) % 7, side = i % 2 ? 1 : -1, far = side * (26 + (i >> 1) * 21 + Math.random() * 12), up = 58 + ((i * 37) % 46), turn = side * (150 + (i * 67) % 160), x = on.x + side * on.w * 0.12, y = on.y - on.h * 0.35;
      const it = this.add('scrap', size); it.innerHTML = `<svg viewBox="0 0 20 20">${SCRAPS[i % SCRAPS.length]!(i % 3 === 0 ? color : CLOTH[(this.nth + i) % CLOTH.length]!)}</svg>`;
      const steps = Array.from({ length: 9 }, (_, s): Keyframe => { const t = s / 8; return { transform: this.put(x + far * (1 - (1 - t) ** 2), y - up * 4 * t * (0.72 - t * 0.62), size, turn * t, 1), opacity: t < 0.7 ? 1 : (1 - t) / 0.3 }; });
      void this.run(it, steps, { duration: 430 + (i * 53) % 130 });
    }
  }

  /** The window closes, or something else opens: nothing stays hanging in the air. */
  clear() { this.going = null; this.pops?.(); this.stands?.(); }

  private put(x: number, y: number, size: number, turn = 0, scale = 1, wide = 1, tall = 1) { return `translate(${(x - size / 2).toFixed(1)}px, ${(y - size / 2).toFixed(1)}px) rotate(${turn.toFixed(1)}deg) scale(${(scale * wide).toFixed(3)}, ${(scale * tall).toFixed(3)})`; }
  private add(kind: string, size: number, inside?: Element) { const e = document.createElement('div'); e.className = kind; e.style.width = e.style.height = `${size}px`; if (inside) e.append(inside); this.layer.append(e); return e; }
  private run(e: HTMLElement, steps: Keyframe[], how: KeyframeAnimationOptions) { return this.ends(e.animate(steps, how), e); }
  private ends(a: Animation, e: HTMLElement) { return a.finished.catch(() => null).then(() => e.remove()); }
}
