// The moment the two moths have each other back: warm light, a few rising notes, and what you got for it, which then flies into your bag.
import { soundVolume } from '../volume';
import { ITEMS, type ItemId } from '../../rules/items';
import { leaf, LEAF, star, type Leaves } from './leaves';
import { picture } from './pictures';
import { pop } from './recipe-card';
import './reunion.css';
import { clamp, out3 as ease } from '../../rules/numbers';

const RIBBON = '<svg viewBox="0 0 560 104" aria-hidden="true"><g stroke="#1d1830" stroke-width="4" stroke-linejoin="round"><path d="M62 30H4l22 34L4 98h84V70Z" fill="#5c58c4"/><path d="M498 30h58l-22 34 22 34h-84V70Z" fill="#5c58c4"/><path d="M62 82h26v16ZM498 82h-26v16Z" fill="#35317f"/><rect x="58" y="3" width="444" height="80" rx="9" fill="#a5a4f2"/></g><path d="M70 14h420M70 72h420" stroke="#dcdcff" stroke-width="3" stroke-dasharray="9 7"/></svg>';

/** Seconds: when the ribbon and the prize pop up, how long all of it stays, and how long the prize flies. */
const RIBBON_AT = 0.1, PRIZE_AT = 0.65, POPS = 0.45, STAYS = 5.2, FLIES = 0.6;

/** Notes in hertz, and when each one begins. */
const NOTES = [[523.25, 0], [659.25, 0.11], [783.99, 0.22], [1046.5, 0.36], [1318.5, 0.62], [1568, 0.74]] as const;
let audio: AudioContext | null = null;
/** Call it from a press, because browsers keep quiet until one. */
export function wakeChime() {
  if (typeof AudioContext === 'undefined') return;
  audio ??= new AudioContext();
  if (audio.state === 'suspended') void audio.resume();
}
function chime() {
  try { if (localStorage.getItem('sound') === 'off') return; } catch { /* private browsing */ }
  if (!audio) return;
  const out = audio.createGain(); out.gain.value = 0.16; out.connect(soundVolume.speakers(audio));
  // Each note is a small bell: the tone, and a softer one above it that fades sooner.
  for (const [pitch, after] of NOTES) for (const [times, volume, lasts] of [[1, 1, 1.5], [2.76, 0.22, 0.5]] as const) {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + 0.02 + after;
    o.frequency.value = pitch * times;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(volume, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + lasts);
    o.connect(g).connect(out); o.start(t); o.stop(t + lasts + 0.05);
  }
}

export class Reunion {
  readonly element = document.createElement('div');
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  private age = 0;
  private bursts = 0;
  /** When it began to go. */
  private left: number | null = null;

  /** into: what the prize flies into. */
  constructor(private readonly leaves: Leaves, private readonly into: () => Element | null) {
    this.element.id = 'reunion'; this.element.hidden = true;
    this.element.setAttribute('role', 'status');
  }
  get open() { return !this.element.hidden; }

  /** prize: what you got. */
  show(prize: ItemId) {
    this.element.innerHTML = `<i class="glow"></i><h2>${RIBBON}<b>You reunited the sibs!</b></h2><span class="thing"><svg viewBox="0 0 200 200" aria-hidden="true"><polygon points="${star(14, 98, 74)}" fill="#ffdf86"/><polygon points="${star(14, 80, 62)}" fill="#fff8dc"/></svg><svg class="leaves" viewBox="0 0 200 200" aria-hidden="true">${leaf(48, 150, -128, 1, LEAF.rose)}${leaf(152, 150, 128, 1, LEAF.lilac)}${leaf(42, 132, -100, 0.8, LEAF.lime)}${leaf(158, 132, 100, 0.8, LEAF.mint)}</svg>${picture(prize)}</span><strong><small>You got the</small>${ITEMS[prize].name}!</strong>`;
    this.age = 0; this.bursts = 0; this.left = null;
    this.element.hidden = false;
    chime();
    this.frame(0);
  }
  /** The prize goes into the bag right away. */
  close() { if (this.open && this.left === null) this.left = this.age; }
  hide() { this.element.hidden = true; }

  frame(seconds: number) {
    if (!this.open) return;
    this.age += seconds;
    const calm = this.calm.matches, t = this.age, [glow, ribbon, thing, words] = this.element.children as unknown as [HTMLElement, HTMLElement, HTMLElement, HTMLElement];
    if (this.left === null && t > STAYS) this.left = t;
    const p = this.left === null ? 0 : clamp((t - this.left) / FLIES), e = p * p * (3 - 2 * p), x = innerWidth / 2, y = thing.offsetTop + thing.offsetHeight / 2, unit = Math.min(1, innerWidth / 480, innerHeight / 640);
    const up = (at: number) => (calm ? Number(t >= at) : t < at ? 0 : Math.max(0, pop(clamp((t - at) / POPS))));
    if (this.bursts === 0 && t > RIBBON_AT + 0.1) { this.bursts = 1; this.leaves.burst(x, y, { count: 46, speed: 1150, unit, from: 60, front: 0.4, seconds: 2.2 }); }
    if (this.bursts === 1 && t > PRIZE_AT + 0.1) { this.bursts = 2; this.leaves.burst(x, y, { count: 22, speed: 700, unit, size: 0.8, from: 60, front: 0.4, seconds: 1.8 }); }
    glow.style.opacity = String(ease(clamp(t / 0.35)) * (1 - 0.65 * clamp((t - 0.35) / 1.6)) * (1 - p));
    ribbon.style.transform = `scale(${up(RIBBON_AT)})`; ribbon.style.opacity = words.style.opacity = String(1 - clamp(p * 3));
    words.style.visibility = t < PRIZE_AT ? 'hidden' : 'visible';
    const to = this.into()?.getBoundingClientRect(), goX = to && !calm ? (to.left + to.width / 2 - x) * e : 0, goY = to && !calm ? (to.top + to.height / 2 - y) * e - Math.sin(e * Math.PI) * 70 : 0;
    thing.style.transform = `translate(${goX}px, ${goY}px) scale(${up(PRIZE_AT) * (calm ? 1 : 1 - 0.8 * e)})`;
    thing.style.opacity = calm ? String(1 - p) : '1';
    const [light, tucked] = thing.children as unknown as [SVGElement, SVGElement];
    light.style.rotate = `${calm ? 0 : t * 14}deg`; light.style.opacity = tucked.style.opacity = String(1 - clamp(p * 3));
    if (p < 1) return;
    this.hide();
    if (to) this.leaves.burst(to.left + to.width / 2, to.top + to.height / 2, { count: 14, speed: 380, unit: Math.max(0.6, unit * 0.8), size: 0.6, seconds: 1.1, lift: 160 });
  }
}
