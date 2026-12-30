// Where each number over an enemy comes from: your own blow, an ability, an element, a patch, food or a friend (rules/features/sources.ts says which).
// Every tick has a number of its own, whole and rounded up. Nothing is added up, because that hides the source.
// Three ideas, to compare in /?test=damage-sources: a small sign beside the number, where it comes from and goes to, and a fixed place for each source. The game uses the first two together.
import { whole } from '../../../rules/numbers';
import type { Source } from '../../../rules/features/sources';
import { elementsOf } from '../../elements';
import { fightOf, type Harm } from '../../fight';
import { barHeight } from '../../view/features/bar-height';
import type { Pin } from '../../view/view';
import { plainSymbol } from '../stack-symbols';
import { CREAM, GOLD, OVER, TALL, TINTS } from './damage-colors';
import type { App } from './screen';

export const WAYS = { both: 'Signs and paths', signs: 'Only signs', paths: 'Only paths', places: 'A place for each', before: 'As before' } as const;
export type Way = keyof typeof WAYS;
/** What shows of friends: nothing, their blows, or their burns and the like too. */
export const FRIENDS = { none: 'Nothing', hits: 'Their hits', all: 'Hits and burns' } as const;
export type Friends = keyof typeof FRIENDS;
export const SOURCES: { way: Way; friends: Friends } = { way: 'both', friends: 'hits' };

type From = Source | 'ally';
/** size: 1 is a letter of 1.05rem where a tile is `NEAR` points wide. On a larger screen the numbers grow with the enemies. */
const STYLE: Readonly<Record<From, { color: string; size: number }>> = {
  swing: { color: CREAM, size: 1.65 }, ability: { color: CREAM, size: 1.95 },
  fire: { color: TINTS.fire![1], size: 1.4 }, lightning: { color: TINTS.lightning![1], size: 1.5 }, shadow: { color: '#cf82ff', size: 1.4 }, radiance: { color: TINTS.radiance![1], size: 1.4 }, life: { color: TINTS.life![1], size: 1.4 }, wind: { color: TINTS.wind![1], size: 1.4 },
  patch: { color: '#ffb0cf', size: 1.45 }, food: { color: '#e8c39a', size: 1.4 }, ally: { color: '#c6cfdf', size: 1 },
};
/** Your own strong blows, as before: from so much on, or the last of a combo. */
const MUCH = 15, STRONG = 1.4;
const NEAR = 40, LEAST = 1, LARGEST = 2.2;
/** What takes more is a little larger. Bites of 1 or 2 come in swarms, so they are the smallest. */
const weight = (much: number, blow: boolean) => (blow ? Math.min(1.2, 0.9 + much / 50) : much <= 2 ? 0.8 : 1);
/** In milliseconds: how long a number stays, how long before its end it begins to fade, and how quickly it is in its place. */
const STAYS = 1000, FADES = 280, COMES = 170;
/** Friends' go sooner, and only so many are over one enemy at once, or four people would bury it in numbers. */
const QUIET = { stays: 650, most: 2 };
const staysOf = (from: From) => (from === 'ally' ? QUIET.stays : STAYS);
/** So many at once. Then friends' go first, then what isn't a blow, the oldest first. */
const MOST = 26;
const INK = '#1d1830';

/** The signs that aren't elements, in a square of 24: a stitched patch, a berry, and somebody's head and shoulders. */
const sign = (inside: string) => `<svg viewBox="-3 -3 30 30" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${inside}</svg>`;
const drawn = (d: string, color: string) => `<path d="${d}" fill="${color}" stroke="${INK}" stroke-width="4.500" paint-order="stroke"/>`;
function signOf(from: From): string {
  const { color } = STYLE[from];
  switch (from) {
    case 'swing': case 'ability': return '';
    case 'patch': return sign(`${drawn('M2 2H22V22H2Z', color)}<path d="M6 6H18V18H6Z" fill="none" stroke="${INK}" stroke-width="2.200" stroke-dasharray="3 3.500"/>`);
    case 'food': return sign(`${drawn('M12 8C5 4 1 9 2 14C3 20 8 23 12 21C16 23 21 20 22 14C23 9 19 4 12 8Z', color)}${drawn('M12 7C12 3 15 0 19 0C19 4 16 7 12 7Z', color)}`);
    case 'ally': return sign(`${drawn('M12 12.500A5.700 5.700 0 1 0 12 1A5.700 5.700 0 0 0 12 12.500ZM1.500 23C1.500 17.500 6 14.500 12 14.500S22.500 17.500 22.500 23Z', color)}`);
    default: return plainSymbol(from, color);
  }
}
/** One stroke of a blade below the number of an ability. */
const STROKE = `<svg class="stroke" viewBox="0 0 60 14" preserveAspectRatio="none" aria-hidden="true"><path d="M2 5C18 13 42 13 58 2C44 8 20 9 2 5Z" fill="${GOLD}" stroke="${INK}" stroke-width="3.500" stroke-linejoin="round" paint-order="stroke"/></svg>`;

/** Everything in points of the screen, up as minus, from where the pin is. */
interface Path { x0: number; y0: number; x: number; y: number; /** How far it goes on rising from there. */ rises: number; /** Its size at first. */ grows: number }
/** Where it is after `t` milliseconds. */
function placeOn({ x0, y0, x, y, rises }: Path, t: number) {
  const come = 1 - (1 - Math.min(1, t / COMES)) ** 3, up = rises * Math.min(1, t / STAYS);
  return { x: x0 + (x - x0) * come, y: y0 + (y - y0) * come - up };
}
interface Live { who: Harm['who']; from: From; pin: HTMLElement; word: HTMLElement; at: Pin; /** Which part of its enemy's height it is at, and so much above. */ part: number; over: number; path: Path; began: number; w: number; h: number; follows: boolean }

export class SourceNumbers {
  private all: Live[] = [];
  private readonly fight; private readonly elements; private readonly hud = document.getElementById('hud')!;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  constructor(private readonly app: App) { this.fight = fightOf(app.game); this.elements = elementsOf(app.game); }

  clear() { for (const n of this.all.splice(0)) this.drop(n); }
  private drop(n: Live) { this.app.pin(n.pin, null); n.pin.remove(); }

  frame(now: number, harmed: readonly Harm[]) {
    for (const n of this.all) this.follow(n);
    this.all = this.all.filter(n => { if (now < n.began + staysOf(n.from)) return true; this.drop(n); return false; });
    for (const h of harmed) {
      if (h.by !== this.app.game.you && (SOURCES.friends === 'none' || (SOURCES.friends === 'hits' && h.extra))) continue;
      this.add(h, now);
    }
  }
  private height(who: Harm['who']) {
    if (who === 'boss') return TALL[this.fight.boss?.name ?? 'wartlock'];
    const imp = this.fight.imps.get(who);
    return imp ? barHeight(imp) : 1.3;
  }
  private follow(n: Live) {
    if (!n.follows) return;
    const { boss } = this.fight, imp = n.who === 'boss' ? null : this.fight.imps.get(n.who), on = n.who === 'boss' ? boss : imp?.hp ? imp : null;
    // Whoever is beaten flies off, and the number stays where that happened.
    if (!on) { n.follows = false; return; }
    n.at.x = on.x; n.at.z = on.z; n.at.y = this.height(n.who) * n.part + n.over;
  }

  private add(h: Harm, now: number) {
    const { app } = this, way = SOURCES.way, mine = h.by === app.game.you, from: From = mine ? h.from : 'ally', blow = from === 'swing' || from === 'ability', strong = blow && (h.much >= MUCH || h.last), { color, size } = STYLE[from], k = Math.max(LEAST, Math.min(LARGEST, this.tile({ x: h.x, y: 0, z: h.z, free: true }) / NEAR));
    const px = 16.8 * size * (strong ? (from === 'ability' ? 1.2 : STRONG) : 1) * weight(h.much, blow || !mine) * k, text = String(whole(h.much)), signs = way === 'both' || way === 'signs';
    const pin = document.createElement('div'), word = document.createElement('b'), shows = signs ? signOf(from) : '';
    pin.className = 'damage'; word.className = `round from${strong || from === 'ability' ? ' strong' : ''}${from === 'ally' ? ' ally' : ''}`;
    word.innerHTML = `${shows}<span>${text}</span>${signs && from === 'ability' ? STROKE : ''}`;
    word.style.fontSize = `${px / 16}rem`; word.style.color = strong ? GOLD : color; pin.append(word);
    const n: Live = { who: h.who, from, pin, word, at: { x: h.x, y: 0, z: h.z, free: true }, part: 1, over: OVER, path: null!, began: now, w: (text.length * 0.62 + (shows ? 1.1 : 0)) * px + 5, h: px * 1.05, follows: true };
    n.path = way === 'both' || way === 'paths' ? this.along(n, h) : way === 'places' ? this.placed(n) : { x0: 0, y0: 0, x: 0, y: 0, rises: 34, grows: 0.5 };
    n.path.rises *= k;
    n.at.y = this.height(h.who) * n.part + n.over;
    this.follow(n); this.settle(n, now); this.move(n);
    this.hud.prepend(pin); app.pin(pin, n.at); this.all.push(n);
    const others = mine ? [] : this.all.filter(o => o.from === 'ally' && o.who === h.who);
    if (others.length > QUIET.most) this.away(others[0]!);
    if (this.all.length > MOST) {
      const gone = this.all.find(o => o.from === 'ally') ?? this.all.find(o => o.from !== 'swing' && o.from !== 'ability') ?? this.all[0]!;
      this.away(gone);
    }
  }
  private away(n: Live) { this.all.splice(this.all.indexOf(n), 1); this.drop(n); }

  /** How many points of the screen a tile is there. */
  private tile(at: Pin) { return Math.abs(this.app.onScreen({ x: at.x + 1, y: 0, z: at.z }).x - this.app.onScreen({ x: at.x, y: 0, z: at.z }).x) || 60; }
  /** Which way it is on the screen from whoever hit to whom they hit, 1 long. */
  private wayTo(h: Harm) {
    const { game } = this.app, by = h.by === game.you ? game.position : game.people.get(h.by)?.shown, a = by && this.app.onScreen({ x: by.x, y: 0, z: by.z }), b = this.app.onScreen({ x: h.x, y: 0, z: h.z }), dx = a ? b.x - a.x : 0, dy = a ? b.y - a.y : -1, long = Math.hypot(dx, dy) || 1;
    return { x: dx / long, y: dy / long };
  }
  /** Each source has a way of its own, which says what it is: a blow flies on along the swing, a burn climbs beside the flames, a bolt comes from above, shadow out of the ground, a ghost from the side, and a friend's stays on their side. */
  private along(n: Live, h: Harm): Path {
    const tile = this.tile(n.at), way = this.wayTo(h), wide = (h.who === 'boss' ? 1.3 : 0.3 + 0.14 * this.height(h.who)) * tile, side = way.x < 0 ? -1 : 1;
    const at = (part: number, over = 0) => { n.part = part; n.over = over; };
    switch (n.from) {
      case 'swing': return { x0: 0, y0: 0, x: way.x * tile * 0.6, y: -(0.1 + 0.3 * Math.max(0, -way.y)) * tile, rises: 26, grows: 0.5 };
      case 'ability': return { x0: 0, y0: 0, x: way.x * tile * 0.8, y: -(0.3 + 0.3 * Math.max(0, -way.y)) * tile, rises: 26, grows: 1.9 };
      case 'lightning': return { x0: 0, y0: -1.5 * tile, x: 0, y: -0.1 * tile, rises: 22, grows: 1 };
      case 'fire': at(0.7); return { x0: -side * wide, y0: 0, x: -side * wide, y: 0, rises: 34, grows: 0.5 };
      case 'shadow': at(0.1); return { x0: -side * wide * 1.1, y0: 0.35 * tile, x: -side * wide * 1.1, y: 0, rises: 22, grows: 0.5 };
      case 'radiance': case 'life': case 'wind': at(1); return { x0: 0, y0: 0, x: -side * wide * 1.2, y: -0.1 * tile, rises: 22, grows: 0.4 };
      case 'patch': case 'food': at(0.55); return { x0: side * (wide + tile), y0: 0, x: side * (wide + 0.2 * tile), y: 0, rises: 18, grows: 0.7 };
      case 'ally': at(0.35); return { x0: -way.x * tile * 1.1, y0: 0, x: -(Math.abs(way.x) < 0.3 ? 0.3 * side : way.x) * (wide + 0.35 * tile), y: 0.1 * tile, rises: 14, grows: 0.7 };
    }
  }
  /** Always the same place: blows over the head, elements to the right, patches and food to the left, friends at the feet. */
  private placed(n: Live): Path {
    const wide = (n.who === 'boss' ? 1.3 : 0.3 + 0.14 * this.height(n.who)) * this.tile(n.at) + 12, still = (x: number, part: number): Path => { n.part = part; n.over = part === 1 ? OVER : 0; return { x0: x, y0: 0, x, y: 0, rises: 22, grows: 0.5 }; };
    switch (n.from) {
      case 'swing': case 'ability': return still(0, 1);
      case 'patch': case 'food': return still(-wide, 0.6);
      case 'ally': return still(0, -0.1);
      default: return still(wide, 0.6);
    }
  }

  /** Makes room for it where others are, also those of an enemy beside it: further up, or further out. */
  private settle(n: Live, now: number) {
    const { path, w, h } = n, here = this.app.onScreen(n.at), out = path.x < 0 ? -1 : 1;
    const others = this.all.filter(o => now < o.began + staysOf(o.from) - FADES).map(o => { const at = this.app.onScreen(o.at), p = placeOn(o.path, now - o.began + COMES); return { x: at.x + p.x, y: at.y + p.y, w: o.w, h: o.h }; });
    // Nor over your own name, or the "!" of whoever is about to attack.
    const me = this.app.game.position, name = this.app.onScreen({ x: me.x, y: 1.62, z: me.z }), tile = this.tile(n.at);
    others.push({ ...name, w: 44, h: 24 });
    for (const imp of this.fight.imps.values()) if (imp.warns && imp.hp) others.push({ ...this.app.onScreen({ x: imp.x, y: barHeight(imp) + OVER + 0.12, z: imp.z }), w: tile * 0.24, h: tile * 0.6 });
    // Nor over the symbols of its stacks, right above the health bar.
    for (const [id, { has }] of this.elements.stacks) { const imp = this.fight.imps.get(id); if (imp?.hp && has.length) others.push({ ...this.app.onScreen({ x: imp.x, y: barHeight(imp) + 0.4, z: imp.z }), w: tile * 0.36 * has.length, h: tile * 0.36 }); }
    const end = placeOn(path, COMES);
    let least = Infinity, best = [0, 0];
    for (const [side, up] of [[0, 0], [0, 1], [1, 0], [1, 1], [0, 2], [-1, 1], [1, 2], [2, 0], [2, 1], [0, 3]] as const) {
      const dx = side * out * w, dy = -up * h, x = here.x + end.x + dx, y = here.y + end.y + dy;
      const covers = others.reduce((sum, o) => sum + Math.max(0, (w + o.w) / 2 - Math.abs(x - o.x)) * Math.max(0, (h + o.h) / 2 - Math.abs(y - o.y)), 0);
      if (covers < least - 1) { least = covers; best = [dx, dy]; }
      // A little is fine for what follows itself, such as one bite of a burn after the other.
      if (covers < w * h * 0.12) break;
    }
    path.x += best[0]!; path.y += best[1]!; path.x0 += best[0]!; path.y0 += best[1]!;
  }

  private move({ word, path, from }: Live) {
    const put = (t: number, size = 1) => { const { x, y } = placeOn(path, t); return `translate(calc(-50% + ${x.toFixed(1)}px), calc(-50% + ${y.toFixed(1)}px)) scale(${size})`; }, stays = staysOf(from), seen = from === 'ally' ? 0.8 : 1;
    word.style.transform = put(COMES); word.style.opacity = String(seen);
    if (this.calm.matches) return;
    // It jumps out a little larger than it stays, or comes down heavy, so that every hit is felt. Then it floats up.
    const over = from === 'ally' ? 1.08 : path.grows > 1 ? 0.92 : 1.25, at = (t: number, size: number, opacity = seen): Keyframe => ({ transform: put(t, size), offset: t / stays, opacity, easing: 'ease-out' });
    word.animate([at(0, path.grows), at(COMES * 0.5, path.grows + (over - path.grows) * 0.75), at(COMES, over), at(COMES * 1.8, 1), at(stays - FADES, 1), at(stays, 0.8, 0)], { duration: stays, fill: 'forwards' });
  }
}
