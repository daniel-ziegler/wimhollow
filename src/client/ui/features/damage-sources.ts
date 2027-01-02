// Where each number over an enemy comes from: your own blow, an ability, an element, a patch or food (rules/features/sources.ts says which).
// Only your own damage has numbers: those of friends, computer ones too, were only clutter in a fight with four people. The enemy's health bar shows what they do.
// Every blow has a number of its own, whole and rounded up. Only the bites of one element on one enemy add up (`SUMS`), because their letters still say what they are.
// The game uses `joined`: a number is born white where the blow lands, in the same picture as the flash and the sound, and jumps to the place of its source on a way of its own. Its letters say what it is (damage-letters.ts), without a sign.
// The others are there to compare in /?test=feel&source=both: a small sign beside the number, only the way it moves, and only a fixed place.
import { overHeads } from '../over-heads';
import { whole } from '../../../rules/numbers';
import { TRICKS } from '../../../rules/element-tricks';
import { VERBS } from '../../../rules/element-verbs';
import type { Source } from '../../../rules/features/sources';
import { elementsOf } from '../../elements';
import { fightOf, type Harm } from '../../fight';
import { myShadow } from '../../tricks';
import { barHeight } from '../../view/features/bar-height';
import { FIGURES } from '../../view/features/figures';
import type { Pin } from '../../view/view';
import { plainSymbol } from '../stack-symbols';
import { CREAM, GOLD, OVER, TALL, TINTS } from './damage-colors';
import { BRIGHT, EM, lettersFor, type Drawn } from './damage-letters';
import type { App } from './screen';

export const WAYS = { joined: 'Places and paths', places: 'A place for each', paths: 'Only paths', both: 'Signs and paths', signs: 'Only signs', before: 'As before' } as const;
export type Way = keyof typeof WAYS;
/** How your own numbers show when you hit many enemies at once, in the version with places and paths. */
export const BUSY = { all: 'As with one enemy', quiet: 'Quieter' } as const;
export type Busy = keyof typeof BUSY;
/** How the numbers of one fight go together, in the version with places and paths. The number of a blow comes out of the point that was hit, lands halfway between the wound and the head and goes on up a little.
 * All kinds are about equally easy to notice: how large a number is goes by how much it is next to your usual blow and not by its kind, and older ones stay readable. Every number is near the middle of its enemy and they may overlap a little. All of them appear a little higher than that (`LIFT`). `front`: the more a number is, the further in front, and all are a little smaller (`SCALE`). `high`: the newest is in front, and they are larger. */
export const BIRTHS = { front: 'New', high: 'As before' } as const;
export type Birth = keyof typeof BIRTHS;
export const SOURCES: { way: Way; busy: Busy; birth: Birth } = { way: 'joined', busy: 'all', birth: 'front' };

/** size: 1 is a letter of 1.05rem where a tile is `NEAR` points wide. On a larger screen the numbers grow with the enemies. */
const STYLE: Readonly<Record<Source, { color: string; size: number }>> = {
  swing: { color: CREAM, size: 1.65 }, ability: { color: CREAM, size: 1.95 },
  fire: { color: TINTS.fire![1], size: 1.4 }, lightning: { color: TINTS.lightning![1], size: 1.5 }, shadow: { color: '#cf82ff', size: 1.4 }, radiance: { color: TINTS.radiance![1], size: 1.4 }, life: { color: TINTS.life![1], size: 1.4 }, wind: { color: TINTS.wind![1], size: 1.4 },
  patch: { color: '#ffb0cf', size: 1.45 }, simmer: { color: '#ff7f97', size: 1.5 }, food: { color: '#e8c39a', size: 1.4 },
};
/** Your own strong blows, as before: from so much on, or the last of a combo. */
const MUCH = 15, STRONG = 1.4;
/** What counts as strong goes by your own blows: so many times what the middle one of your last ones took. Otherwise every blow is golden with late gear, and a critical hit is nothing special. Until there are `least` of them it is `MUCH`. What took less than `weak` of the most, such as blows on a shield, isn't usual. */
const USUAL = { last: 24, least: 6, times: 1.6, weak: 0.35 } as const;
/** In the version with places and paths everything is a little smaller, strong blows most. */
const SMALLER = 0.92, CALMER = 0.88;
const NEAR = 40, LEAST = 1, LARGEST = 2.2;
/** What takes more is a little larger. Bites of 1 or 2 come in swarms, so they are the smallest. */
const weight = (much: number, blow: boolean) => (blow ? Math.min(1.2, 0.9 + much / 50) : much <= 2 ? 0.8 : 1);
/** In milliseconds: how long a number stays, how long before its end it begins to fade, and how quickly it is in its place. */
const STAYS = 1000, FADES = 280, COMES = 120;
/** In the version with places and paths: so long it stays where the blow landed, before it jumps to its place, and so long it is white, as the enemy is. Bites of a burn and the like go sooner than blows, and strong blows, the golden ones, stay longest. In a crowd none of them goes sooner than `READ`. */
const BORN = 25, WHITE = 50, BLOWS = 780, TICKS = 470, READ = 360, HEAVY = 1100, BURNS = 150;
/** Your own blow throws its number: pressed flat by it at first, `press` along the blow. Then it flies up to its place, which it reaches after `takes`, and springs back into shape on the way. */
const THROWN = { press: 0.34, takes: 210, springs: 230 } as const;
/** How far a number goes on rising after the throw, in tiles, slower and slower, and how far beside its place each second number is, in its widths, so that both can be read where they overlap. stays: how much of the usual time it has. rises: for so many milliseconds. */
const WAY = { on: 0.95, aside: 0.16, stays: 1.15, rises: 620 } as const;
/** How much of the way from the wound to the head a number lands, but never farther than `most` tiles, because a boss is tall. */
const BETWEEN = { up: 0.6, most: 1 } as const;
/** So long a number has left at most once one, two, three newer ones are on the same enemy. None goes before `READ`, and a strong one has `strong` times as long. */
const LEFT = { after: [520, 380, 280], strong: 1.25 } as const;
/** What is older gets out of the way of a newer number on the same enemy: so much smaller and fainter with each. */
const OLDER = { size: 0.95, seen: 0.9, most: 3, takes: 120 } as const;
/** In the even version: how much of its way out to the side a number of an element or a patch still goes, how much of the wound's distance from the middle a blow keeps, and how much of a number others may cover before it looks for room. */
const CLOSE = { out: 0.42, wound: 0.15, covers: 0.3 } as const;
/** So much higher than in the middle of its enemy every number appears, whatever it is from, in tiles of height. */
const LIFT = 0.4;
/** In the even version: how large all numbers are. */
const SCALE: Readonly<Record<Birth, number>> = { front: 0.9, high: 1 };
/** In the even version. size: of a number as large as your usual blow. Another is `by` the power of how many times as much it is, within `least` and `most`, so that a tick can still be read and a critical hit doesn't cover the rest. golden: so much larger on top is a strong blow. At first, `usual` is a usual blow. How long a blow, a strong one and anything else stays, in milliseconds. */
const EVEN = { size: 1.85, by: 0.32, least: 0.74, most: 1.2, golden: 1.04, usual: 9, blows: 800, heavy: 900, others: 800 } as const;
/** In the even version: what burns or bites somebody again and again adds up in one number for each element, as long as the last bite came within `within` and the first within `most` milliseconds. Its letters say which element it is, so this hides nothing, and many bites of 0.3 no longer look like as many of 1. It jumps a little with each, `jumps` times as large. */
const SUMS = { of: new Set<Source>(['fire', 'shadow', 'life', 'wind', 'radiance']), within: 650, most: 1500, stays: 650, jumps: 1.16, takes: 130 } as const;
/** Shadow on trial: each blow of your shadow has a number of its own, which takes the place of the one before, because one sum that began anew with each combo looked as if the stacks did too. The more stacks are on your target, the larger it is, from `least` up to `most` times with `full` of them. Only what one blow sets off within `within` milliseconds adds up. out: how far beside its enemy it stands, on the side of your shadow, so that it covers neither of you. */
const SHADES = { within: 110, least: 1, most: 1.7, full: 20, out: 1.2 } as const;
const shades = (from: Source) => from === 'shadow' && TRICKS.on && TRICKS.of === 'shadow';
/** In the even version: numbers of one sweep on enemies side by side, which land within so many milliseconds, don't cover each other either. */
const SWEEP = 200;
/** A number is in its place this soon, before the next quick blow lands. */
const QUICK = 160;
/** What lands on one enemy within so many milliseconds is one moment. */
const AT_ONCE = 60;
/** So long a number that this browser guessed waits for the server's word (Harm.guess), and it fades this quickly if none comes. */
const UNSURE = 700, TAKEN_BACK = 120;
/** How large it is in its first picture, next to how it stays. It is at its largest right away, because that is the moment to connect it with the blow. */
const POPS = { strong: 1.5, ability: 1.5, swing: 1.35, tick: 1.1 } as const, POP = 1.35;
/** Quieter in a crowd: with up to `few` enemies everything is as always, and from `many` on all of this counts. One number of each blow leads, the largest or else the nearest. The others and small bites are smaller and gone sooner, and what is new on an enemy sends off what was there before. Every hit keeps a number of its own: adding them up would hide where it comes from. */
const CROWD = { few: 2, many: 5, lead: { size: 0.9, stays: 0.7 }, rest: { size: 0.62, stays: 0.45 }, bites: { size: 0.75, stays: 0.65 } } as const, SENT_OFF = 110;
/** So long an enemy counts as one of the crowd after you hit it, and so long a blade takes to sweep through all of them, which is one blow with one number that leads. */
const COUNTS = 1500, SWEEPS = 260;
/** So many at once. Then what isn't a blow goes first, the oldest first. */
const MOST = 26;
/** Where a number looks for room if others are in its way: so many of its widths to the side, and of its heights up. */
const ROOM = [[0, 0], [0, 1], [1, 0], [1, 1], [0, 2], [-1, 1], [1, 2], [2, 0], [2, 1], [0, 3]] as const, LOOSE = [[0, 0], [0.6, 0], [-0.6, 0], [1, 0], [-1, 0]] as const;
/** The same in the even version: first up or down, and only a little to the side. */
const NEXT = [[0, 0], [0, 0.7], [0, -0.7], [0.3, 0.7], [-0.3, 0.7], [0.35, 0], [-0.35, 0], [0, 1.3]] as const, OVER_IT = [[0, 0], [0, 0.7], [0, -0.7], [0.35, 0], [0.35, 0.7], [0.35, -0.7], [0, 1.4], [0.5, 1.4]] as const;
const INK = '#1d1830';
/** Their letters reach up or down. */
const TALLER: ReadonlySet<Source> = new Set<Source>(['fire', 'shadow', 'radiance', 'life']);

/** The signs that aren't elements, in a square of 24: a stitched patch, a berry, and somebody's head and shoulders. */
const sign = (inside: string) => `<svg viewBox="-3 -3 30 30" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${inside}</svg>`;
const drawn = (d: string, color: string) => `<path d="${d}" fill="${color}" stroke="${INK}" stroke-width="4.500" paint-order="stroke"/>`;
function signOf(from: Source): string {
  const { color } = STYLE[from];
  switch (from) {
    case 'swing': case 'ability': return '';
    case 'patch': return sign(`${drawn('M2 2H22V22H2Z', color)}<path d="M6 6H18V18H6Z" fill="none" stroke="${INK}" stroke-width="2.200" stroke-dasharray="3 3.500"/>`);
    case 'simmer': return sign(drawn('M3 9H21V15C21 20 17 22 12 22S3 20 3 15ZM8 5A2 2 0 1 0 8 1A2 2 0 0 0 8 5ZM15 6A2.500 2.500 0 1 0 15 1A2.500 2.500 0 0 0 15 6Z', color));
    case 'food': return sign(`${drawn('M12 8C5 4 1 9 2 14C3 20 8 23 12 21C16 23 21 20 22 14C23 9 19 4 12 8Z', color)}${drawn('M12 7C12 3 15 0 19 0C19 4 16 7 12 7Z', color)}`);
    default: return plainSymbol(from, color);
  }
}
/** One stroke of a blade below the number of an ability. */
const STROKE = `<svg class="stroke" viewBox="0 0 60 14" preserveAspectRatio="none" aria-hidden="true"><path d="M2 5C18 13 42 13 58 2C44 8 20 9 2 5Z" fill="${GOLD}" stroke="${INK}" stroke-width="3.500" stroke-linejoin="round" paint-order="stroke"/></svg>`;

/** Everything in points of the screen, up as minus, from where the pin is. */
interface Path { x0: number; y0: number; x: number; y: number; /** How far it goes on rising from there. */ rises: number; /** How long it stays where it began. */ waits?: number; /** It jumps this high in between, in points. */ hops?: number; /** Which way the blow threw it, 1 long, and the point that it flies towards at first. */ thrown?: { x: number; y: number; toX: number; toY: number }; /** It goes on rising by so much, from `from` on, slower and slower. */ on?: { y: number; from: number; ms: number }; /** How long the throw takes, in milliseconds. */ takes?: number }
/** Where it is after `t` milliseconds. */
function placeOn({ x0, y0, x, y, rises, waits = 0, hops = 0, thrown, on, takes = THROWN.takes }: Path, t: number) {
  const part = (from: number, ms: number) => Math.max(0, Math.min(1, (t - from) / ms)), up = rises * part(waits, STAYS) - (on ? on.y * (1 - (1 - part(on.from, on.ms)) ** 1.5) : 0);
  if (thrown) {
    const q = 1 - (1 - part(waits, takes)) ** 2.4, p = 1 - q;
    return { x: p * p * x0 + 2 * p * q * thrown.toX + q * q * x, y: p * p * y0 + 2 * p * q * thrown.toY + q * q * y - up };
  }
  const come = 1 - (1 - part(waits, COMES)) ** 3;
  return { x: x0 + (x - x0) * come, y: y0 + (y - y0) * come - up - hops * 4 * come * (1 - come) };
}
/** When it is in its place. */
const thereOn = (path: Path) => (path.waits ?? 0) + (path.thrown ? path.takes ?? THROWN.takes : COMES);
interface Live { /** When its first and its last bite came, where bites add up. */ summed?: { from: number; at: number }; /** So many newer numbers of your blows came on the same enemy, and when the last did. */ older: number; aged: number; who: Harm['who']; from: Source; pin: HTMLElement; word: HTMLElement; at: Pin; /** Which part of its enemy's height it is at, and so much above. */ part: number; over: number; path: Path; began: number; w: number; h: number; follows: boolean; stays: number; strong: boolean; /** How much smaller and shorter it is in a crowd. */ less: { size: number; stays: number } | null; /** The size of its letters, in points. */ px: number; much: number; extra: boolean; /** Not said by the server yet. */ guess: boolean; text: string; /** How large the picture was when its size was set (`near`), because the camera may come closer while it is there. */ k: number; /** Its letters, where they are drawn, and which of their pictures shows. */ drawn?: Drawn; face?: HTMLCanvasElement; shows?: string; moves?: Animation; /** So long before its end it begins to go. */ fades: number }

/** With Radiance everybody whom a blow hits shines on all the others, so each of three enemies took two bites at once, and six small numbers stood over them. What comes from it in the same picture is one number for each enemy. */
function together(harmed: readonly Harm[], you: Harm['by']): readonly Harm[] {
  const shone = new Map<string, Harm>(), all: Harm[] = [];
  for (const h of harmed) {
    const key = h.from === 'radiance' && !h.guess ? `${h.by} ${h.who}` : null, had = key === null ? undefined : shone.get(key);
    if (had) { had.much += h.much; continue; }
    const one = key === null ? h : { ...h }; all.push(one); if (key !== null) shone.set(key, one);
  }
  return VERBS.on ? oneRing(all, [...shone.values()], you) : all;
}
/** From so many enemies on, in the lab, what one picture of light did is one number for all of them, or a crowd disappears behind fives. It stays over the same enemy as long as the light reaches that one. */
const RING = 3; let over: Harm['who'] | null = null;
function oneRing(all: readonly Harm[], shone: readonly Harm[], you: Harm['by']) {
  const mine = shone.filter(h => h.by === you);
  if (mine.length < RING) return all;
  const first = mine.find(h => h.who === over) ?? mine[0]!; over = first.who;
  first.much = mine.reduce((sum, h) => sum + h.much, 0);
  return all.filter(h => h === first || !mine.includes(h));
}

export class SourceNumbers {
  private all: Live[] = [];
  /** From 0, a few enemies, to 1, a crowd. Only where numbers are quieter then. */
  private crowd = 0; private usual: number[] = []; private aside = 1; private lead: Harm | null = null; private led = { at: -1e9, much: 0 }; private readonly recent = new Map<Harm['who'], number>();
  private readonly fight; private readonly elements;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  constructor(private readonly app: App) { this.fight = fightOf(app.game); this.elements = elementsOf(app.game); }

  clear() { for (const n of this.all.splice(0)) this.drop(n); }
  private drop(n: Live) { this.app.pin(n.pin, null); n.pin.remove(); }

  frame(now: number, harmed: readonly Harm[]) {
    BRIGHT.even = this.even;
    if (this.all.length || harmed.length) this.measure(now);
    for (const n of this.all) this.follow(n);
    this.all = this.all.filter(n => { if (now < n.began + n.stays) return true; this.drop(n); return false; });
    for (const n of this.all) {
      if (n.guess && now - n.began > UNSURE) this.fade(n, now, TAKEN_BACK);
      if (n.drawn) { this.paint(n, now); this.pose(n, now); }
    }
    this.look(harmed, now);
    for (const h of together(harmed, this.app.game.you)) {
      if (h.by === this.app.game.you && !this.settles(h, now) && !this.sums(h, now)) this.add(h, now);
    }
  }
  /** The server's word on a number that shows already. A blow that took much more than expected, such as a critical hit, jumps out once more. */
  private settles(h: Harm, now: number) {
    if (h.guess) return false;
    const n = this.all.find(o => o.guess && o.who === h.who && o.extra === h.extra && (!h.extra || o.from === h.from));
    if (!n) return false;
    n.guess = false;
    if (whole(h.much) === whole(n.much) && (n.from === h.from)) return true;
    const { path, at, part, over } = n, more = h.much > n.much * 1.3, was = now - n.began;
    this.away(n);
    if (n.from !== h.from) return false;
    const again = this.add(h, more ? now : n.began, n);
    again.path = path; again.part = part; again.over = over; Object.assign(again.at, at);
    // What only needs another digit goes on where it was.
    if (more) { const { thrown: _, ...rest } = path; again.path = { ...rest, x0: placeOn(path, was).x, y0: placeOn(path, was).y, waits: 0 }; this.move(again, now); } else { this.move(again, now); if (again.moves) again.moves.currentTime = was; if (again.drawn) { again.older = n.older; again.aged = n.aged; again.stays = n.stays; again.fades = n.fades; } }
    return true;
  }
  private get even() { return SOURCES.way === 'joined'; }
  /** Adds a bite to the number that the same element has on this enemy already. */
  private sums(h: Harm, now: number) {
    if (!this.even || !SUMS.of.has(h.from) || h.guess) return false;
    const one = shades(h.from), n = this.all.find(o => o.who === h.who && o.from === h.from && o.summed && now - o.summed.at < (one ? SHADES.within : SUMS.within) && now - o.summed.from < (one ? SHADES.within : SUMS.most));
    if (!n?.summed || !n.face) { if (one) for (const o of this.all) if (o.who === h.who && o.from === h.from) this.fade(o, now, SENT_OFF); return false; }
    n.much += h.much; n.summed.at = now; n.stays = Math.max(n.stays, now - n.began + SUMS.stays);
    const text = String(whole(n.much)), k = this.near(n.at), px = this.sized(n.much, false) * this.grown(h) * k; n.k = k;
    if (text !== n.text || Math.abs(px - n.px) > 0.5) this.letter(n, text, px, now);
    this.stack(n);
    return true;
  }
  /** Draws it with these letters, as large as this. */
  private letter(n: Live, text: string, px: number, now: number) {
    const { from } = n, drawn = n.drawn = lettersFor(text, n.strong && from === 'swing' ? 'strong' : from), face = n.face!;
    n.text = text; n.px = px; n.shows = undefined; n.w = text.length * 0.62 * px + 5; n.h = px * (TALLER.has(from) ? 1.3 : 1.05); n.word.style.fontSize = `${px / 16}rem`;
    face.width = drawn.wide; face.height = drawn.high; face.style.width = `${drawn.wide / EM}em`; this.paint(n, now);
  }
  /** In the even version: the size of its letters in points, where a tile is `NEAR` points wide. */
  private sized(much: number, strong: boolean) {
    const last = [...this.usual].sort((a, b) => a - b), usual = last.length < USUAL.least ? EVEN.usual : last[last.length >> 1]!;
    return 16.8 * SMALLER * EVEN.size * SCALE[SOURCES.birth] * Math.max(EVEN.least, Math.min(EVEN.most, (much / Math.max(1, usual)) ** EVEN.by)) * (strong ? EVEN.golden : 1);
  }
  /** How much larger your shadow's numbers are with the stacks that are on your target. */
  private grown({ from }: Harm) { return shades(from) ? SHADES.least + (SHADES.most - SHADES.least) * Math.min(1, (myShadow(this.app.game)?.many ?? 0) / SHADES.full) ** 0.7 : 1; }
  private near(at: Pin) { return Math.max(LEAST, Math.min(LARGEST, this.tile({ x: at.x, y: 0, z: at.z, free: true }) / NEAR)); }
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

  /** was: the guessed number that this one replaces. It stays as large and as long as that one. */
  private add(h: Harm, now: number, was?: Live): Live {
    const { app } = this, way = SOURCES.way, joined = way === 'joined', { from } = h, blow = from === 'swing' || from === 'ability', strong = blow && (h.last || this.stands(h.much)), { color, size } = STYLE[from], k = this.near({ x: h.x, y: 0, z: h.z }), { even } = this;
    const part = CROWD[!blow ? 'bites' : h === this.lead ? 'lead' : 'rest'], less = was?.less ?? (this.crowd ? { size: 1 + (part.size - 1) * this.crowd, stays: 1 + (part.stays - 1) * this.crowd } : null);
    if (less && !was) for (const o of this.all) if (o.who === h.who && (blow ? o.from === 'swing' || o.from === 'ability' : o.from === from) && now - o.began > COMES) this.fade(o, now, SENT_OFF);
    const px = (less?.size ?? 1) * (even ? this.sized(h.much, strong) * this.grown(h) * k : 16.8 * size * (strong ? (from === 'ability' ? 1.2 : STRONG) : 1) * (joined ? SMALLER * (strong ? CALMER : 1) : 1) * weight(h.much, blow) * k), text = String(whole(h.much)), signs = way === 'both' || way === 'signs';
    const pin = document.createElement('div'), word = document.createElement('b'), shows = signs ? signOf(from) : '';
    pin.className = 'damage'; word.className = `round from${strong || from === 'ability' ? ' strong' : ''}`;
    if (!joined) word.innerHTML = `${shows}<span>${text}</span>${signs && from === 'ability' ? STROKE : ''}`;
    word.style.fontSize = `${px / 16}rem`; word.style.color = strong ? GOLD : color; pin.append(word);
    const n: Live = { who: h.who, from, pin, word, at: { x: h.x, y: 0, z: h.z, free: true }, part: 1, over: OVER, path: null!, began: now, older: 0, aged: 0, fades: 0, w: (text.length * 0.62 + (shows ? 1.1 : 0)) * px + 5, h: px * (joined && TALLER.has(from) ? 1.3 : 1.05), follows: true, less, stays: Math.max(READ, (less?.stays ?? 1) * (!joined ? STAYS : even ? (strong ? EVEN.heavy : blow ? EVEN.blows : EVEN.others) : (strong ? HEAVY : blow ? BLOWS : TICKS) * (blow ? WAY.stays : 1))), strong, px, much: h.much, extra: h.extra, guess: h.guess === true, text, k, ...(even && SUMS.of.has(from) && { summed: { from: now, at: now } }) };
    if (joined) {
      n.face = document.createElement('canvas'); word.className = 'drawn'; word.append(n.face); this.letter(n, text, px, now);
    }
    n.path = joined ? this.joined(n, h) : way === 'both' || way === 'paths' ? this.along(n, h) : way === 'places' ? this.placed(n) : { x0: 0, y0: 0, x: 0, y: 0, rises: 34 };
    n.path.rises *= k;
    n.at.y = this.height(h.who) * n.part + n.over;
    this.follow(n); this.settle(n, now); if (this.rising(n) && !was) this.makeWay(n, now); this.move(n, now);
    this.stack(n); app.pin(pin, n.at); this.all.push(n);
    if (this.all.length > MOST) {
      const gone = this.all.find(o => o.from !== 'swing' && o.from !== 'ability') ?? this.all[0]!;
      if (gone !== n) this.away(gone);
    }
    return n;
  }
  /** Puts it behind every number that is more, and in front of the rest, so that a burn never hides a big hit. All of them stay behind what else is over heads. */
  private stack(n: Live) {
    const bySize = this.even && SOURCES.birth === 'front', others = new Map(this.all.filter(o => o !== n).map(o => [o.pin as Element, o.much]));
    let behind: Element | null = null;
    for (const pin of overHeads().children) { const much = others.get(pin); if (much !== undefined && (!bySize || much <= n.much)) behind = pin; }
    if (behind) { if (behind.nextElementSibling !== n.pin) behind.after(n.pin); } else if (overHeads().firstElementChild !== n.pin) overHeads().prepend(n.pin);
  }
  /** Whether a blow of yours stands out from your last ones. */
  private stands(much: number) {
    const last = this.usual, top = Math.max(0, ...last), full = last.filter(m => m > top * USUAL.weak).sort((a, b) => a - b), middle = full[full.length >> 1] ?? 0, early = last.length < USUAL.least;
    last.push(much); if (last.length > USUAL.last) last.shift();
    return early ? much >= MUCH : much >= middle * USUAL.times;
  }
  /** It is gone after so many milliseconds, if it isn't sooner anyway. */
  private fade(n: Live, now: number, within: number) {
    const ends = now - n.began + within;
    if (n.stays <= ends) return;
    const seen = Math.min(1, (now - n.began < n.stays ? n.stays - (now - n.began) : 0) / (n.fades || 1));
    n.stays = ends;
    // From as faint as it is already, because a second newer number may shorten it once more.
    if (n.drawn) { n.fades = within / Math.max(0.05, seen); return; }
    n.word.animate([{ opacity: getComputedStyle(n.word).opacity }, { opacity: 0 }], { duration: within, fill: 'forwards' });
  }
  /** How many enemies you are hitting, and which number of this blow leads. */
  private look(harmed: readonly Harm[], now: number) {
    this.crowd = 0; this.lead = null;
    if (SOURCES.busy === 'all' || SOURCES.way !== 'joined') return;
    const you = this.app.game.you, me = this.app.game.position, mine = harmed.filter(h => h.by === you), far = (h: Harm) => Math.hypot(h.x - me.x, h.z - me.z);
    for (const h of mine) this.recent.set(h.who, now);
    for (const [who, at] of this.recent) if (now - at > COUNTS) this.recent.delete(who);
    this.crowd = Math.max(0, Math.min(1, (this.recent.size - CROWD.few) / (CROWD.many - CROWD.few)));
    const first = mine.filter(h => h.from === 'swing' || h.from === 'ability').sort((a, b) => b.much - a.much || far(a) - far(b))[0];
    // Whom the blade reaches a moment later is part of the same blow, unless it takes much more there.
    if (first && (now - this.led.at > SWEEPS || first.much > this.led.much * 1.3)) { this.lead = first; this.led = { at: now, much: first.much }; }
  }
  private away(n: Live) { this.all.splice(this.all.indexOf(n), 1); this.drop(n); }

  /** White at first, with the flash of whoever was hit. Then only what burns or drips is drawn again, a few times a second. */
  private paint(n: Live, now: number) {
    const { drawn, face } = n, t = now - n.began;
    if (!drawn || !face) return;
    const white = t < WHITE, frame = drawn.frames > 1 ? Math.floor(t / BURNS) % drawn.frames : 0, shows = white ? 'white' : `${frame}`;
    if (n.shows === shows) return;
    n.shows = shows; drawn.make(frame);
    const to = face.getContext('2d')!; to.globalCompositeOperation = 'source-over'; to.clearRect(0, 0, face.width, face.height);
    to.drawImage(drawn.sheet, frame * drawn.wide, 0, drawn.wide, drawn.high, 0, 0, drawn.wide, drawn.high);
    // Adding light leaves the line of ink dark enough to read it.
    if (white) { to.globalCompositeOperation = 'source-atop'; to.fillStyle = 'rgba(255, 255, 255, .72)'; to.fillRect(0, 0, face.width, face.height); }
  }

  /** How many points of the screen a tile is there. */
  private tile(at: Pin) { return Math.abs(this.app.onScreen({ x: at.x + 1, y: 0, z: at.z }).x - this.app.onScreen({ x: at.x, y: 0, z: at.z }).x) || 60; }
  /** Which way it is on the screen from whoever hit to whom they hit, 1 long. */
  private wayTo(h: Harm) {
    const { game } = this.app, by = h.by === game.you ? game.position : game.people.get(h.by)?.shown, a = by && this.app.onScreen({ x: by.x, y: 0, z: by.z }), b = this.app.onScreen({ x: h.x, y: 0, z: h.z }), dx = a ? b.x - a.x : 0, dy = a ? b.y - a.y : -1, long = Math.hypot(dx, dy) || 1;
    return { x: dx / long, y: dy / long };
  }
  /** Each source has a way of its own, which says what it is: a blow flies on along the swing, a burn climbs beside the flames, a bolt comes from above, shadow out of the ground and a ghost from the side. */
  private along(n: Live, h: Harm): Path {
    const tile = this.tile(n.at), way = this.wayTo(h), wide = (h.who === 'boss' ? 1.3 : 0.3 + 0.14 * this.height(h.who)) * tile, side = way.x < 0 ? -1 : 1;
    const at = (part: number, over = 0) => { n.part = part; n.over = over; };
    switch (n.from) {
      case 'swing': return { x0: 0, y0: 0, x: way.x * tile * 0.6, y: -(0.1 + 0.3 * Math.max(0, -way.y)) * tile, rises: 26 };
      case 'ability': return { x0: 0, y0: 0, x: way.x * tile * 0.8, y: -(0.3 + 0.3 * Math.max(0, -way.y)) * tile, rises: 26 };
      case 'lightning': return { x0: 0, y0: -1.5 * tile, x: 0, y: -0.1 * tile, rises: 22 };
      case 'fire': at(0.7); return { x0: -side * wide, y0: 0, x: -side * wide, y: 0, rises: 34 };
      case 'shadow': at(0.1); return { x0: -side * wide * 1.1, y0: 0.35 * tile, x: -side * wide * 1.1, y: 0, rises: 22 };
      case 'simmer': at(1); return { x0: 0, y0: 0, x: 0, y: -0.1 * tile, rises: 30 };
      case 'radiance': case 'life': case 'wind': at(1); return { x0: 0, y0: 0, x: -side * wide * 1.2, y: -0.1 * tile, rises: 22 };
      case 'patch': case 'food': at(0.55); return { x0: side * (wide + tile), y0: 0, x: side * (wide + 0.2 * tile), y: 0, rises: 18 };
    }
  }
  /** The place of each source, and its own way there. Yours are over the head, elements at the right, patches and food at the left.
   * A blow begins where it landed, on the side of whoever struck, and jumps up. A burn climbs out of the flames, shadow comes up from the ground, a bolt drops from above, and what a patch does hops in from the side. */
  private joined(n: Live, h: Harm): Path {
    const tile = this.tile(n.at), tall = this.height(h.who), wide = (h.who === 'boss' ? 1.3 : 0.3 + 0.14 * tall) * tile, out = (wide + n.w / 2) * CLOSE.out, up = Math.abs(this.app.onScreen({ ...n.at, y: tall }).y - this.app.onScreen({ ...n.at, y: 0 }).y);
    const at = (part: number, over = 0) => { n.part = part; n.over = over + LIFT; };
    switch (n.from) {
      case 'swing': case 'ability': at(1, OVER); return this.thrown(n, h);
      case 'fire': at(0.55); return { x0: out * 0.55, y0: up * 0.25, x: out, y: 0, rises: 34, waits: 15 };
      case 'shadow': {
        at(0.15); const mine = shades('shadow') ? myShadow(this.app.game) : null; if (!mine) return { x0: out * 0.75, y0: up * 0.3, x: out, y: 0, rises: 8, waits: 15 };
        const beside = (mine.x < n.at.x ? -1 : 1) * (wide + n.w / 2) * SHADES.out; return { x0: beside * 0.6, y0: up * 0.3, x: beside, y: 0, rises: 8, waits: 15 };
      }
      case 'lightning': at(0.85); return { x0: out * 0.5, y0: -1.3 * tile, x: out, y: 0, rises: 10 };
      // Out of the bubbles on the enemy, on the other side than burns, so that both can be read.
      case 'simmer': at(0.75); return { x0: -out * 0.4, y0: up * 0.2, x: -out, y: 0, rises: 26, waits: 15 };
      case 'radiance': case 'life': case 'wind': at(0.75); return { x0: 0, y0: 0, x: out, y: 0, rises: 14, waits: 15 };
      case 'patch': case 'food': at(0.6); return { x0: -out - 0.5 * tile, y0: 0, x: -out, y: 0, rises: 12, hops: tile * 0.3 };
    }
  }
  /** Out of the very point where the weapon met the enemy, where its flash is too (`spot` in view/features/hit-looks.ts), and off the way that the blow drives them. */
  private thrown(n: Live, h: Harm): Path {
    const { game } = this.app, imp = h.who === 'boss' ? undefined : this.fight.imps.get(h.who), on = imp ?? h, tall = this.height(h.who), me = game.position;
    const dir = imp && imp.hitBy === game.you ? imp.hitDir : Math.atan2(on.x - me.x, on.z - me.z), off = h.who === 'boss' ? 0.8 : FIGURES[imp?.kind ?? 'imp'].wide * 0.55;
    const pin = this.app.onScreen({ x: on.x, y: tall + OVER, z: on.z }), y = Math.min(1.15, Math.max(0.45, (h.who === 'boss' ? tall : FIGURES[imp?.kind ?? 'imp'].tall) * 0.48)), spot = this.app.onScreen({ x: on.x - Math.sin(dir) * off, y, z: on.z - Math.cos(dir) * off });
    const tile = this.tile(n.at), x0 = spot.x - pin.x, y0 = spot.y - pin.y, side = (this.aside = -this.aside) * WAY.aside * n.w, head = -n.h * 0.45;
    const x = x0 * CLOSE.wound + side, lands = y0 - Math.min((y0 - head) * BETWEEN.up, BETWEEN.most * tile), far = Math.hypot(x - x0, lands - y0) || 1;
    return { x0, y0, waits: BORN, takes: QUICK, x, y: lands, rises: 0, thrown: { x: (x - x0) / far, y: (lands - y0) / far, toX: x0 + (x - x0) * 0.6, toY: y0 + (lands - y0) * 0.6 }, on: { y: -WAY.on * tile, from: BORN, ms: WAY.rises } };
  }
  /** Always the same place: blows over the head, elements to the right, patches and food to the left. */
  private placed(n: Live): Path {
    const wide = (n.who === 'boss' ? 1.3 : 0.3 + 0.14 * this.height(n.who)) * this.tile(n.at) + 12, still = (x: number, part: number): Path => { n.part = part; n.over = part === 1 ? OVER : 0; return { x0: x, y0: 0, x, y: 0, rises: 22 }; };
    switch (n.from) {
      case 'swing': case 'ability': return still(0, 1);
      case 'patch': case 'food': case 'simmer': return still(-wide, 0.6);
      default: return still(wide, 0.6);
    }
  }

  /** Makes room for it where others are, also those of an enemy beside it: further up, or further out. */
  private settle(n: Live, now: number) {
    const { path, w } = n, here = this.app.onScreen(n.at), out = path.x < 0 ? -1 : 1;
    const loose = this.rising(n), others = this.all.filter(loose
      // Numbers of one moment, as of three arrows, stand side by side. On top of each other an 18 and a 19 read as 189.
      ? o => this.rising(o) && now - o.began < (this.even ? SWEEP : AT_ONCE) && (o.who === n.who ? now - o.began < AT_ONCE : this.even)
      : o => now < o.began + o.stays - FADES).map(o => { const at = this.app.onScreen(o.at), p = placeOn(o.path, Math.max(now - o.began, thereOn(o.path))); return { x: at.x + p.x, y: at.y + p.y, w: o.w, h: o.h }; });
    // Nor over your own name, or the "!" of whoever is about to attack.
    const me = this.app.game.position, name = this.app.onScreen({ x: me.x, y: 1.62, z: me.z }), tile = this.tile(n.at);
    others.push({ ...name, w: 44, h: 24 });
    for (const imp of this.fight.imps.values()) if (imp.warns && imp.hp) others.push({ ...this.app.onScreen({ x: imp.x, y: barHeight(imp) + OVER + 0.12, z: imp.z }), w: tile * 0.24, h: tile * 0.6 });
    // Nor over the symbols of its stacks, right above the health bar.
    if (!loose) for (const [id, { has }] of this.elements.stacks) { const imp = this.fight.imps.get(id); if (imp?.hp && has.length) others.push({ ...this.app.onScreen({ x: imp.x, y: barHeight(imp) + 0.4, z: imp.z }), w: tile * 0.36 * has.length, h: tile * 0.36 }); }
    const end = placeOn(path, thereOn(path)), goes = loose ? end.y - placeOn(path, n.stays - n.fades).y : 0, h = n.h + goes; // What it passes on its way up counts too.
    let least = Infinity, best = [0, 0];
    for (const [side, up] of (loose ? this.even ? NEXT : LOOSE : this.even ? OVER_IT : ROOM)) {
      const dx = side * out * w, dy = -up * h, x = here.x + end.x + dx, y = here.y + end.y + dy - goes / 2;
      const covers = others.reduce((sum, o) => sum + Math.max(0, (w + o.w) / 2 - Math.abs(x - o.x)) * Math.max(0, (h + o.h) / 2 - Math.abs(y - o.y)), 0);
      if (covers < least - 1) { least = covers; best = [dx, dy]; }
      // A little is fine for what follows itself, such as one bite of a burn after the other.
      if (covers < w * h * (this.even ? CLOSE.covers : loose ? 0.02 : 0.12)) break;
    }
    path.x += best[0]!; path.y += best[1]!; if (!n.drawn) { path.x0 += best[0]!; path.y0 += best[1]!; }
  }

  /** What happens to the numbers that are on the same enemy already. */
  private makeWay(n: Live, now: number) {
    for (const o of this.all) {
      // Two that land together, as of two blades, are the same moment.
      if (o.who !== n.who || !this.rising(o) || now - o.began < BORN) continue;
      o.older++; o.aged = now;
      const { after, strong } = LEFT;
      this.fade(o, now, Math.max(READ - (now - o.began), after[Math.min(after.length, o.older) - 1]! * (o.strong ? strong : 1)));
    }
  }
  /** From 1 down by `each` with every newer number, softly. */
  private aged(n: Live, now: number, each: number) { const all = Math.min(OLDER.most, n.older), q = Math.min(1, (now - n.aged) / OLDER.takes); return n.older ? each ** (Math.min(OLDER.most, n.older - 1) * (1 - q) + all * q) : 1; }
  private rising(n: Live) { return !!n.path.on; }

  /** Where the drawn letters are now, and how large. By the clock of the fight and not as an animation of the page, so that they go slowly in slow motion too and never leave their blow. */
  private pose(n: Live, now: number) {
    const { word, path, from, stays, strong } = n, calm = this.calm.matches, waits = path.waits ?? 0, there = waits + COMES, t = calm ? Math.max(now - n.began, thereOn(path)) : now - n.began, { x, y } = calm ? placeOn(path, thereOn(path)) : placeOn(path, t);
    const { even } = this, pops = calm ? 1 : even ? POP : POPS[from === 'ability' ? 'ability' : from !== 'swing' ? 'tick' : strong ? 'strong' : 'swing'], stay = Math.max(0, Math.min(1, (stays - (now - n.began)) / n.fades)), since = Math.max(0, t - waits);
    const size = (t < waits ? pops : t < there ? pops + (0.94 - pops) * (t - waits) / COMES : Math.min(1, 0.94 + (t - there) / 1000)) * (0.85 + 0.15 * stay) * (n.strong && !even ? 1 : this.aged(n, now, OLDER.size)) * (even ? this.near(n.at) / n.k : 1) * (n.summed && !calm ? 1 + (SUMS.jumps - 1) * Math.max(0, 1 - (now - n.summed.at) / SUMS.takes) : 1);
    // Flat against the blow at first, then long the way it flies, and back into shape.
    let shape = '';
    if (path.thrown && !calm && t < waits + THROWN.springs) {
      const q = since / THROWN.springs, flat = THROWN.press * Math.cos(q * Math.PI * 1.5) * (1 - q), turn = Math.atan2(path.thrown.y, path.thrown.x);
      shape = ` rotate(${turn.toFixed(3)}rad) scale(${(1 - flat).toFixed(3)}, ${(1 + flat * 0.6).toFixed(3)}) rotate(${(-turn).toFixed(3)}rad)`;
    }
    word.style.transform = `translate(calc(-50% + ${x.toFixed(1)}px), calc(-50% + ${this.below(n, x, y, size).toFixed(1)}px)) scale(${size.toFixed(3)})${shape}`;
    word.style.opacity = (stay * (n.strong && !even ? 1 : this.aged(n, now, OLDER.seen))).toFixed(3);
  }
  /** The boss's health at the top of the screen, which hides what goes behind it. Measured now and then, because it comes, goes and changes its size. */
  private bar: DOMRect | null = null; private measured = -1e9;
  private measure(now: number) {
    if (now - this.measured < 400) return;
    this.measured = now; this.bar = document.querySelector('#boss-bar:not([hidden]), #toad-bar:not([hidden])')?.getBoundingClientRect() ?? null;
  }
  /** How high a number may be there, so that it stays below that bar: on a phone held sideways a boss's head is right under it. */
  private below(n: Live, x: number, y: number, size: number) {
    const { bar } = this; if (!bar) return y;
    const at = this.app.onScreen(n.at), px = at.x + x;
    return px < bar.left - n.w / 2 || px > bar.right + n.w / 2 ? y : Math.max(y, bar.bottom + n.h * size / 2 + 3 - at.y);
  }
  private move(n: Live, now: number) {
    const { word, path, from, stays, strong } = n, waits = path.waits ?? 0, there = waits + COMES, seen = 1;
    const put = (t: number, size = 1) => { const { x, y } = placeOn(path, t); return `translate(calc(-50% + ${x.toFixed(1)}px), calc(-50% + ${y.toFixed(1)}px)) scale(${size.toFixed(2)})`; };
    if (n.drawn) { n.fades = Math.min(FADES, stays * 0.4); this.pose(n, now); return; }
    word.style.transform = put(there); word.style.opacity = String(seen);
    if (this.calm.matches) return;
    // It is there at once and at its largest, stands still for a moment where it can be read, and only then floats away.
    const fades = Math.min(FADES, stays * 0.4), pops = POPS[from === 'ability' ? 'ability' : from !== 'swing' ? 'tick' : strong ? 'strong' : 'swing'], at = (t: number, size: number, opacity = seen): Keyframe => ({ transform: put(t, size), offset: t / stays, opacity });
    const way = [0.2, 0.4, 0.7].map(q => at(waits + COMES * q, pops + (0.94 - pops) * q));
    n.moves = word.animate([at(0, pops), ...(waits ? [at(waits, pops)] : []), ...way, at(there, 0.94), at(there + 60, 1), at(stays - fades, 1), at(stays, 0.85, 0)], { duration: stays, fill: 'forwards' });
  }
}
