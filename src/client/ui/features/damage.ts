// The numbers over an enemy that say how much health you took from it. Only your own hits show: what friends do is in the enemy's health bar. Health that you lose shows in your hearts, and healing in green, in view/features/healing.ts.
// They are always whole and rounded up (`whole`), and never change what a hit really does.
import './damage.css';
import { LOOK, type Element } from '../../pack/look';
import { whole } from '../../../rules/numbers';
import { elementsOf } from '../../elements';
import { fightOf, type Harm } from '../../fight';
import type { Game } from '../../game';
import { barHeight } from '../../view/features/bar-height';
import type { Pin } from '../../view/view';
import type { App } from './screen';

export interface NumberLook {
  /** 1 is a letter of 1.05rem. */
  size: number;
  /** float: up and away. pop: it jumps out first, and then does the same. */
  motion: 'float' | 'pop';
  /** plain: cream, and gold for strong hits. element: the color of your weapon's element. */
  colors: 'plain' | 'element';
  /** Which hits stand out: those that take a lot, or also the last of every combo, or none. */
  strong: 'much' | 'last' | 'none';
  /** soft: thin, with a dark glow. round: thick, with a line of ink around it. */
  letters: 'soft' | 'round';
}
export const LOOKS = {
  today: { size: 1, motion: 'float', colors: 'plain', strong: 'much', letters: 'soft' },
  bouncy: { size: 1.25, motion: 'pop', colors: 'plain', strong: 'last', letters: 'round' },
  elements: { size: 1.1, motion: 'float', colors: 'element', strong: 'last', letters: 'round' },
} as const satisfies Record<string, NumberLook>;

const CREAM = '#fff3c0', GOLD = '#ffc93d';
/** The numbers of each element, on any ground. */
export const TINTS: Partial<Record<Element, readonly [usual: string, strong: string]>> = { fire: ['#ffb27a', '#ff7a2e'], lightning: ['#b8f4ff', '#5fe3ff'], life: ['#d3f7b0', '#8fe06a'], wind: ['#dcfbee', '#a5efda'], shadow: ['#dc9cff', '#c565ff'], radiance: ['#fff0a6', '#ffdf5c'] };
/** From here on a hit takes a lot. A strong number is so much bigger. */
const MUCH = 15, BIGGER = 1.62;
/** What comes on top of a blow, such as a burn, is smaller. */
const SMALLER = 0.85;
/** What comes out of a Simmering Pot, in the color of its bubbles (view/features/simmer.ts). */
const SIMMERS = '#ff7f97';
/** In milliseconds: hits this close together are one, and burns on the same enemy belong together for this long. */
const TOGETHER = 90, BURNS = 700;
/** How long every number stays, in milliseconds. */
const STAYS = 900;
/** So many at once. Then the oldest go. */
const MOST = 18;
/** How far over the head it begins, in tiles, clear of the health bar, and how tall the bosses are. */
const OVER = 0.32, TALL = { wartlock: 3.9, bellwether: 3.6, seamantis: 3.9 } as const;
/** Free places over a head to try in turn: numbers to the side, and lines up. */
const PLACES = [[0, 0], [-1, 0], [1, 0], [0, 1], [-1, 1], [1, 1], [0, 2], [-1, 2], [1, 2]] as const;

interface Live { who: Harm['who']; extra: boolean; /** From a Simmering Pot. */ simmers: boolean; much: number; strong: boolean; look: NumberLook; pin: HTMLElement; word: HTMLElement; at: Pin; /** It follows its enemy until that is beaten. */ follows: boolean; began: number; px: number; dx: number; dy: number }

/** The beats of a Simmering Pot that came with the harm of this picture: how much each was, by enemy (simmer.ts). */
const beats = new WeakMap<Game, Map<Harm['who'], number>>();
export const beatsOf = (game: Game) => beats.get(game) ?? beats.set(game, new Map()).get(game)!;

export class DamageNumbers {
  /** Which look a number over this enemy has. The page for trying them changes it. */
  lookFor: (who: Harm['who']) => NumberLook = () => LOOKS.elements;
  /** What burned each enemy in the last moments, of which only whole parts have shown. */
  private readonly burns = new Map<Harm['who'], { sum: number; at: number }>();
  private readonly all: Live[] = [];
  private readonly beats;
  private readonly fight; private readonly hud = document.getElementById('hud')!;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private readonly app: App) { this.fight = fightOf(app.game); this.beats = beatsOf(app.game); }
  clear() { for (const n of this.all.splice(0)) this.drop(n); this.burns.clear(); }
  private drop(n: Live) { this.app.pin(n.pin, null); n.pin.remove(); }

  /** Call it once the fight has moved on, and before the picture is drawn. */
  frame(now: number) {
    for (const n of this.all) this.follow(n);
    for (const h of this.fight.harmed) if (h.by === this.app.game.you) this.add(h, now);
    if (this.fight.harmed.length) this.beats.clear();
    while (this.all[0] && now >= this.all[0].began + STAYS) this.drop(this.all.shift()!);
    for (const [who, { at }] of this.burns) if (now - at > BURNS) this.burns.delete(who);
  }
  private follow(n: Live) {
    if (!n.follows) return;
    if (n.who === 'boss') { const { boss } = this.fight; if (boss) { n.at.x = boss.x; n.at.z = boss.z; } else n.follows = false; return; }
    const imp = this.fight.imps.get(n.who);
    // Whoever is beaten flies off, and the number stays where that happened.
    if (!imp || !imp.hp) { n.follows = false; return; }
    n.at.x = imp.x; n.at.z = imp.z; n.at.y = this.top(n.who);
  }
  private top(who: Harm['who']) {
    if (who === 'boss') return TALL[this.fight.boss?.name ?? 'wartlock'] + OVER;
    const imp = this.fight.imps.get(who);
    return (imp ? barHeight(imp) : 1.3) + OVER;
  }

  private add(h: Harm, now: number) {
    let { much } = h;
    // A beat is one number of its own, and no part of a burn.
    const beat = this.beats.get(h.who), simmers = h.extra && beat !== undefined && Math.abs(beat - much) < 0.11;
    if (simmers) this.beats.delete(h.who);
    // Burns come in bites such as 0.5. Each shows only what makes the next whole number full, so together they show what they took, rounded up once.
    if (h.extra && !simmers) {
      const sum = this.burns.get(h.who)?.sum ?? 0;
      this.burns.set(h.who, { sum: sum + much, at: now });
      much = whole(sum + much) - whole(sum);
      if (much <= 0) return;
    }
    const look = this.lookFor(h.who), last = look.strong === 'last' && h.last, had = this.all.find(n => n.who === h.who && n.look === look && n.extra === h.extra && n.simmers === simmers && now - n.began < TOGETHER);
    if (had) { had.much += much; had.strong ||= last; this.write(had); return; }
    const pin = document.createElement('div'), word = document.createElement('b'), at: Pin = { x: h.x, y: this.top(h.who), z: h.z, free: true };
    const n: Live = { who: h.who, extra: h.extra, simmers, much, strong: last, look, pin, word, at, follows: true, began: now, px: 0, dx: 0, dy: 0 };
    pin.className = 'damage'; pin.append(word);
    this.follow(n); this.write(n); this.settle(n, now); this.move(n);
    // The first on the page, so that every button is in front of it.
    this.hud.prepend(pin); this.app.pin(pin, at); this.all.push(n);
    if (this.all.length > MOST) this.drop(this.all.shift()!);
  }

  private write(n: Live) {
    const { look, word } = n;
    if (!n.extra && look.strong !== 'none' && n.much >= MUCH) n.strong = true;
    const element = look.colors === 'element' ? elementsOf(this.app.game).edges.get(this.app.game.you) : undefined, [usual, strong] = element ? TINTS[element] ?? [LOOK[element].numbers, LOOK[element].middle] : [CREAM, GOLD];
    n.px = 16.8 * look.size * (n.extra ? SMALLER : n.strong ? BIGGER : 1);
    word.className = n.strong ? `${look.letters} strong` : look.letters;
    word.textContent = String(whole(n.much)); word.style.fontSize = `${n.px / 16}rem`; word.style.color = n.simmers ? SIMMERS : n.strong ? strong : usual;
  }

  /** In points of the screen. */
  private wide(n: Live) { return n.word.textContent!.length * n.px * 0.62 + 5; }
  /** Every number floats up, whatever it is for. */
  private move({ look, word, strong, dx, dy }: Live) {
    const to = (up: number, size = 1, turn = 0) => `translate(calc(-50% + ${dx.toFixed(1)}px), calc(${-50 - up}% - ${dy.toFixed(1)}px)) scale(${size}) rotate(${turn}deg)`, gone = { transform: to(210), opacity: 0 };
    word.style.transform = to(0);
    if (this.calm.matches) return;
    const frames: Keyframe[] = look.motion === 'float' ? [{ transform: to(0), opacity: 1, easing: 'ease-out' }, { transform: to(40, 1.2), offset: 0.15, opacity: 0.95, easing: 'ease-out' }, gone]
      : [{ transform: to(-30, 0.3), opacity: 1, easing: 'ease-out' }, { transform: to(25, strong ? 1.6 : 1.35, strong ? -8 : 0), offset: 0.1, opacity: 1, easing: 'ease-in-out' }, { transform: to(30), offset: 0.3, opacity: 1, easing: 'ease-in' }, gone];
    word.animate(frames, { duration: STAYS, fill: 'forwards' });
  }

  /** Finds a place over its enemy where no other number is, also none of an enemy beside it. */
  private settle(n: Live, now: number) {
    const size = (o: Live) => ({ w: this.wide(o), h: o.px * 1.05 }), { w, h } = size(n), here = this.app.onScreen(n.at);
    const others = this.all.filter(o => now < o.began + STAYS - 350).map(o => {
      const at = this.app.onScreen(o.at), s = size(o), t = Math.min(1, (now - o.began) / STAYS), rises = 2.1 * s.h * (1 - (1 - t) ** 2);
      return { x: at.x + o.dx, y: at.y - o.dy - rises, ...s };
    });
    // Nor over your own name, or the "!" of whoever is about to attack.
    const me = this.app.game.position, name = this.app.onScreen({ x: me.x, y: 1.62, z: me.z }), tile = this.app.onScreen({ x: me.x, y: 0.62, z: me.z }).y - name.y;
    others.push({ ...name, w: 44, h: 24 });
    for (const imp of this.fight.imps.values()) if (imp.warns && imp.hp) others.push({ ...this.app.onScreen({ x: imp.x, y: this.top(imp.id) + 0.12, z: imp.z }), w: tile * 0.24, h: tile * 0.6 });
    let least = Infinity;
    // Burns begin beside the blow that they belong to.
    for (const [side, up] of n.extra ? [PLACES[2], PLACES[1], ...PLACES] : PLACES) {
      const dx = side * Math.max(w, 22), dy = up * h, x = here.x + dx, y = here.y - dy;
      const over = others.reduce((sum, o) => sum + Math.max(0, (w + o.w) / 2 - Math.abs(x - o.x)) * Math.max(0, (h + o.h) / 2 - Math.abs(y - o.y)), 0);
      if (over < least - 1) { least = over; n.dx = dx; n.dy = dy; }
      if (over < 1) break;
    }
  }
}
