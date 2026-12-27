// The numbers over an enemy that say how much health you took from it. Only your own hits show: what friends do is in the enemy's health bar. Health that you lose shows in your hearts, and healing in green, in view/features/healing.ts.
// They are always whole and rounded up (`whole`), and never change what a hit really does.
import './damage.css';
import type { Element } from '../../../rules/features/build';
import { whole } from '../../../rules/numbers';
import { elementsOf } from '../../elements';
import { fightOf, type Harm } from '../../fight';
import { FIGURES } from '../../view/features/figures';
import type { Pin } from '../../view/view';
import type { App } from './screen';

export interface NumberLook {
  /** 1 is a letter of 1.05rem. */
  size: number;
  /** float: up and away. pop: it jumps out and stays. total: one number over each enemy, which adds up. */
  motion: 'float' | 'pop' | 'total';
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
  total: { size: 1.3, motion: 'total', colors: 'plain', strong: 'last', letters: 'round' },
} as const satisfies Record<string, NumberLook>;

const CREAM = '#fff3c0', GOLD = '#ffc93d';
const TINTS: Record<Element, readonly [usual: string, strong: string]> = { fire: ['#ffb27a', '#ff7a2e'], lightning: ['#b8f4ff', '#5fe3ff'], life: ['#d3f7b0', '#8fe06a'] };
/** From here on a hit takes a lot. A strong number is so much bigger. */
const MUCH = 15, BIGGER = 1.62;
/** What comes on top of a blow, such as a burn, is smaller. */
const SMALLER = 0.85;
/** In milliseconds: hits this close together are one, burns go on adding up for this long, and so does a total. */
const TOGETHER = 90, BURNS = 700, COMBO = 1100;
/** How long a number stays after the last thing was added, in milliseconds. */
const STAYS = { float: 900, pop: 800, total: 450 } as const;
/** So many at once. Then the oldest go. */
const MOST = 18;
/** How far over the head it begins, in tiles, clear of the health bar, and how tall the bosses are. */
const OVER = 0.32, TALL = { wartlock: 3.9, bellwether: 3.6, seamantis: 3.9 } as const;
/** Free places over a head to try in turn: numbers to the side, and lines up. */
const PLACES = [[0, 0], [-1, 0], [1, 0], [0, 1], [-1, 1], [1, 1], [0, 2], [-1, 2], [1, 2]] as const;

interface Live { who: Harm['who']; extra: boolean; much: number; strong: boolean; look: NumberLook; pin: HTMLElement; word: HTMLElement; at: Pin; /** It follows its enemy until that is beaten. */ follows: boolean; began: number; added: number; /** When it goes, once nothing more is added. */ ends: number; leaves: boolean; px: number; dx: number; dy: number }

export class DamageNumbers {
  /** Which look a number over this enemy has. The page for trying them changes it. */
  lookFor: (who: Harm['who']) => NumberLook = () => LOOKS.today;
  private readonly all: Live[] = [];
  private readonly fight; private readonly hud = document.getElementById('hud')!;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private readonly app: App) { this.fight = fightOf(app.game); }
  clear() { for (const n of this.all.splice(0)) this.drop(n); }
  private drop(n: Live) { this.app.pin(n.pin, null); n.pin.remove(); }

  /** Call it once the fight has moved on, and before the picture is drawn. */
  frame(now: number) {
    for (const n of this.all) this.follow(n);
    for (const h of this.fight.harmed) if (h.by === this.app.game.you) this.add(h, now);
    for (let i = this.all.length - 1; i >= 0; i--) {
      const n = this.all[i]!;
      if (now >= n.ends) { this.all.splice(i, 1); this.drop(n); }
      else if (n.look.motion !== 'float' && !n.leaves && now >= n.ends - 250) { n.leaves = true; n.word.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'forwards' }); }
    }
  }
  private follow(n: Live) {
    if (!n.follows) return;
    if (n.who === 'boss') { const { boss } = this.fight; if (boss) { n.at.x = boss.x; n.at.z = boss.z; } else n.follows = false; return; }
    const imp = this.fight.imps.get(n.who);
    // Whoever is beaten flies off, and the number stays where that happened.
    if (!imp || !imp.hp) { n.follows = false; return; }
    n.at.x = imp.x; n.at.z = imp.z; n.at.y = this.top(n.who);
    // One that stays makes room for the "!", which matters more.
    if (imp.warns && !n.dx && n.word.textContent && (n.extra || n.look.motion !== 'float')) { n.dx = this.wide(n) / 2 + 14; this.place(n); }
  }
  private top(who: Harm['who']) {
    if (who === 'boss') return TALL[this.fight.boss?.name ?? 'wartlock'] + OVER;
    const imp = this.fight.imps.get(who), figure = imp && FIGURES[imp.kind];
    return (figure ? figure.tallNow?.(imp) ?? figure.tall : 1.3) + OVER;
  }

  private add(h: Harm, now: number) {
    const look = this.lookFor(h.who), total = look.motion === 'total', extra = h.extra && !total;
    const had = this.all.find(n => n.who === h.who && n.look === look && !n.leaves && n.extra === extra && now - (total || extra ? n.added : n.began) < (total ? COMBO : extra ? BURNS : TOGETHER));
    const last = look.strong === 'last' && h.last;
    if (had) { had.much += h.much; had.strong ||= last; had.added = now; this.write(had, now, false); return; }
    const pin = document.createElement('div'), word = document.createElement('b'), at: Pin = { x: h.x, y: this.top(h.who), z: h.z, free: true };
    const n: Live = { who: h.who, extra, much: h.much, strong: last, look, pin, word, at, follows: true, began: now, added: now, ends: 0, leaves: false, px: 0, dx: 0, dy: 0 };
    pin.className = 'damage'; word.className = look.letters; pin.append(word);
    this.follow(n); this.write(n, now, true);
    // The first on the page, so that every button is in front of it.
    this.hud.prepend(pin); this.app.pin(pin, at); this.all.push(n);
    if (this.all.length > MOST) this.drop(this.all.shift()!);
  }

  private write(n: Live, now: number, fresh: boolean) {
    const { look, word } = n, counts = look.motion === 'total' || n.extra, text = String(whole(n.much)), changed = word.textContent !== text;
    // A total stands out for its last blow, not for being large.
    if (!counts && look.strong !== 'none' && n.much >= MUCH) n.strong = true;
    const element = look.colors === 'element' ? elementsOf(this.app.game).edges.get(this.app.game.you) : undefined, [usual, strong] = element ? TINTS[element] : [CREAM, GOLD];
    n.px = 16.8 * look.size * (n.extra ? SMALLER : n.strong ? BIGGER : 1);
    word.textContent = text; word.style.fontSize = `${n.px / 16}rem`; word.style.color = n.strong ? strong : usual;
    if (fresh) this.settle(n, now);
    n.ends = now + (look.motion === 'total' ? COMBO + STAYS.total : n.extra ? BURNS + STAYS.total : STAYS[look.motion]);
    if (!fresh && !counts) n.ends = n.began + STAYS[look.motion];
    if (fresh || (counts && changed)) this.move(n, fresh);
  }

  /** In points of the screen. */
  private wide(n: Live) { return n.word.textContent!.length * n.px * 0.62 + 5; }
  private to({ dx, dy }: Live, up: number, size = 1, turn = 0) { return `translate(calc(-50% + ${dx.toFixed(1)}px), calc(${-50 - up}% - ${dy.toFixed(1)}px)) scale(${size}) rotate(${turn}deg)`; }
  private place(n: Live) { for (const a of n.word.getAnimations()) if (!n.leaves) a.cancel(); n.word.style.transform = this.to(n, 0); }

  private move(n: Live, fresh: boolean) {
    const { look, word, strong, extra } = n, to = (up: number, size = 1, turn = 0) => this.to(n, up, size, turn);
    word.style.transform = to(0);
    if (this.calm.matches) return;
    if (look.motion === 'float' && !extra) word.animate([{ transform: to(0), opacity: 1, easing: 'ease-out' }, { transform: to(40, 1.2), offset: 0.15, opacity: 0.85, easing: 'ease-out' }, { transform: to(210), opacity: 0 }], { duration: STAYS.float, fill: 'forwards' });
    else if (look.motion === 'pop' && !extra) word.animate([{ transform: to(-30, 0.3), easing: 'ease-out' }, { transform: to(25, strong ? 1.6 : 1.35, strong ? -8 : 0), offset: 0.3, easing: 'ease-in-out' }, { transform: to(8, 0.94), offset: 0.65 }, { transform: to(10) }], { duration: 260, fill: 'forwards' });
    else word.animate([{ transform: to(fresh ? -20 : 0, fresh ? 0.5 : strong ? 1.6 : 1.28) }, { transform: to(0) }], { duration: strong ? 240 : 150, easing: 'ease-out' });
  }

  /** Finds a place over its enemy where no other number is, also none of an enemy beside it. */
  private settle(n: Live, now: number) {
    const size = (o: Live) => ({ w: this.wide(o), h: o.px * 1.05 }), { w, h } = size(n), here = this.app.onScreen(n.at);
    const others = this.all.filter(o => now < o.ends - 350).map(o => {
      const at = this.app.onScreen(o.at), s = size(o), t = Math.min(1, (now - o.began) / STAYS.float), rises = o.look.motion === 'float' && !o.extra ? 2.1 * s.h * (1 - (1 - t) ** 2) : 0;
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
