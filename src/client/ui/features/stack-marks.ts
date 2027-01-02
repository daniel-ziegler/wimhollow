// How many stacks each enemy has, over its head: a small symbol for each element that fills up (../stack-symbols.ts), side by side above its health bar. They make room for the "!", and for stars where those are shown.
// /?test=feel can switch them off, under Elements.
import './stack-marks.css';
import { overHeads } from '../over-heads';
import { largerOf, kindOf } from '../../../rules/features/kinds';
import { tierOf } from '../../../rules/features/kinds/ranks';
import { frameOver } from '../../view/features/health-bar';
import { overStars } from '../../view/features/rank-stars';
import { rankWays } from '../../view/features/rank-ways';
import { isBase, TRICKS } from '../../../rules/element-tricks';
import { HEAT, VERBS } from '../../../rules/element-verbs';
import { ELEMENTALS } from '../../../rules/elementals';
import { clamp } from '../../../rules/numbers';
import { ELEMENT_IDS, type Element } from '../../../rules/patchwork';
import { hueOf, signOf } from '../../pack/heat';
import { elementsOf } from '../../elements';
import { fightOf, type SeenImp } from '../../fight';
import { tuned } from '../../tune';
import { isMarked, leading, onFoes } from '../../on-foes';
import { BODIES } from '../../view/features/element-bodies';
import { barHeight } from '../../view/features/bar-height';
import type { Pin } from '../../view/view';
import { stackSymbol } from '../stack-symbols';
import { TINTS } from './damage-colors';
import type { App } from './screen';

/** size: how high a symbol is, in tiles. above: how far over the health bar it floats, in tiles. */
export const MARKS = tuned('fire_patch', 'Symbols over their heads', { size: 0.34, above: 0.22, opacity: 0.85 }, { opacity: ['How solid they are', 0.1, 1], size: ['Size', 0.15, 0.8], above: ['How high they float', 0, 1] });
/** Whether they show. */
export const SHOWN = { on: true };
/** A tile counts for so many pixels at least and at most, so that they can be read from far away and don't grow over the enemy up close. */
const TILE = { least: 53, most: 84 };
/** So much higher, in tiles, over the stars of a tier and over a "!". And how quickly they move there, in milliseconds. */
const ROOM = { stars: 0.24, warns: 0.42, takes: 45 };
/** How much room is taken above the health bar of this enemy, below the symbols. */
export const roomOver = (imp: SeenImp) => (rankWays.tier === 'body' || tierOf(imp.rank) === 'grunt' ? 0 : ROOM.stars + overStars(imp.kind, imp.rank, kindOf(imp).power?.size ?? 1)) + (imp.warns ? ROOM.warns : 0);
/** Over the head of a boss, in tiles. Its health is at the top of the screen. */
const BOSS = { wartlock: 3.9, bellwether: 3.6, seamantis: 3.9, knightshift: 2.5, snufferer: 4.6 } as const;
/** So many times as large and as high where people are to watch them fill up, clear of the numbers over the health bar. */
const READS = { size: 1.9, above: 2.2 };
/** How long a full Wind shows before it is in the flames, in milliseconds, and how long it stands where nothing may move. */
const FLIES = { takes: 520, waits: 300 };
/** They fade in the last moments of their stacks, in milliseconds. */
const FADES = 500;
/** Over the frame of the bar, in tiles. The view looks down at this angle, so a tile that stands up is shorter on the screen than one that lies across it. */
const BAR = 0.025, UPRIGHT = Math.cos(40 * Math.PI / 180);

const ORDER: readonly Element[] = ELEMENT_IDS;

interface Mark { box: HTMLElement; many: number; most: number; level: number; until: number; /** Until when the last gust in it lasts. */ blown: number }
interface Row { pin: HTMLElement; at: Pin; /** How much room they make right now, in tiles. */ room: number; marks: Map<Element, Mark> }

export class StackMarks {
  private readonly rows = new Map<number, Row>(); private last = 0;
  /** Those of enemies that are gone, for the next ones. Whenever something comes to the page or leaves it, the browser looks at the styles of all buttons and bars again. */
  private readonly spare: HTMLElement[] = [];
  private readonly fight; private readonly elements;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  constructor(private readonly app: App) { this.fight = fightOf(app.game); this.elements = elementsOf(app.game); }

  clear() { for (const id of this.rows.keys()) this.drop(id); }
  private drop(id: number) { const row = this.rows.get(id); if (row) { this.app.pin(row.pin, null); row.pin.hidden = true; row.pin.replaceChildren(); this.spare.push(row.pin); this.rows.delete(id); } }

  /** Call it once the fight has moved on, and before the picture is drawn. */
  frame(now: number) {
    if (!SHOWN.on) { if (this.rows.size) this.clear(); return; }
    const seen = new Set<number>();
    for (const [id, { has }] of this.elements.stacks) {
      const place = this.over(id), all = this.shown(id, has, now); if (!place || !all.length) continue;
      seen.add(id);
      const row = this.rows.get(id) ?? this.row(id, place), foot = this.app.onScreen(place), tile = (foot.y - this.app.onScreen({ ...place, y: place.y + 1 }).y) / UPRIGHT, high = MARKS.size * (VERBS.on ? READS.size : 1) * Math.min(TILE.most, Math.max(TILE.least, tile));
      row.room += (place.room - row.room) * (1 - Math.exp(-(now - this.last) / ROOM.takes));
      const up = tile * (BAR + place.frame + MARKS.above * (VERBS.on ? READS.above : 1) + row.room) + high * 0.4;
      Object.assign(row.at, place); row.pin.style.fontSize = `${high.toFixed(1)}px`;
      // Always in the same order, so that nothing changes places.
      all.sort((a, b) => ORDER.indexOf(a.element) - ORDER.indexOf(b.element));
      for (const e of row.marks.keys()) if (!all.some(h => h.element === e)) { const { box, until } = row.marks.get(e)!; row.marks.delete(e); if (VERBS.on && e === 'wind' && until - now > FADES && (row.marks.has('fire') || row.marks.has('shadow') || row.marks.has('radiance'))) this.fly(box, (row.marks.get('fire') ?? row.marks.get('shadow') ?? row.marks.get('radiance'))!); else if (VERBS.on && e === 'lightning' && until - now > FADES) this.goesOff(box); else box.remove(); }
      all.forEach(({ element, many, most, until, level, gusts = [] }, i) => {
        const mark = row.marks.get(element) ?? this.mark(row, element);
        if (mark.many !== many || mark.most !== most || mark.level !== level) this.write(mark, element, many, most, level);
        // Each comes and goes by its own time, and the news about them come a little earlier or later.
        if ((element === 'fire' || element === 'shadow' || element === 'radiance') && (mark.box.querySelectorAll('i').length !== gusts.length || Math.abs((gusts.at(-1) ?? 0) - mark.blown) > 400)) this.winds(mark, gusts, now);
        mark.until = until; mark.box.style.translate = `${((i - (all.length - 1) / 2) * high * 0.9).toFixed(1)}px ${(-up).toFixed(1)}px`; mark.box.style.opacity = (MARKS.opacity * clamp((until - now) / FADES)).toFixed(3);
      });
    }
    for (const id of this.rows.keys()) if (!seen.has(id)) this.drop(id);
    this.last = now;
  }
  /** One for each enemy at most, and only where you fight yourself. */
  private shown(id: number, has: ReadonlyArray<{ readonly element: Element; readonly many: number; readonly most: number; readonly until: number; readonly level: number; readonly gusts?: readonly number[] }>, now: number) {
    // On trial these two have no most, so nothing fills up. Nobody understood their signs, and the light and the shadow show how much there is.
    if (isBase() && TRICKS.of !== 'fire') has = has.filter(h => h.element !== 'radiance' && h.element !== 'shadow');
    const yoursAt = id ? this.fight.imps.get(id)?.yoursAt : this.fight.yoursOnBoss;
    // On trial all of yours show. With friends around, theirs filled the air over every enemy, so there it takes a blow of yours too, and one that was there stays as long as what it has on its body.
    if (!onFoes.few || VERBS.on) return has.filter(h => h.many > 0 && h.until > now && (!onFoes.few || this.app.game.people.size < 2 || (now - (yoursAt ?? -1e9) < BODIES.stays && this.elements.yours.includes(h.element))));
    if (!isMarked(yoursAt, now)) return [];
    const [was] = this.rows.get(id)?.marks.keys() ?? [], one = leading(has, this.elements.yours, now, was); return one ? [one] : [];
  }
  /** Where the health bar of this enemy is, whether it shows or not, and how much room is taken above it. */
  private over(id: number): { x: number; y: number; z: number; room: number; frame: number } | null {
    if (!id) { const { boss } = this.fight; return boss && { x: boss.x, y: BOSS[boss.name], z: boss.z, room: 0, frame: 0.065 }; }
    const imp = this.fight.imps.get(id); if (!imp || imp.hp <= 0 || imp.state === 'dead') return null;
    return { x: imp.x, y: barHeight(imp), z: imp.z, room: roomOver(imp), frame: rankWays.tier === 'body' ? frameOver(imp.rank) * largerOf(imp) : frameOver(0) };
  }
  private row(id: number, { x, y, z, room }: { x: number; y: number; z: number; room: number }): Row {
    const had = this.spare.pop(), pin = had ?? document.createElement('div'), row: Row = { pin, at: { x, y, z, free: true }, room, marks: new Map() };
    pin.hidden = false;
    // The first on the page, so that every button is in front of it.
    if (!had) { pin.className = 'stack-marks'; overHeads().prepend(pin); }
    this.app.pin(pin, row.at); this.rows.set(id, row);
    return row;
  }
  private mark(row: Row, element: Element): Mark {
    const box = document.createElement('span'), mark = { box, many: 0, most: 0, level: 1, until: 0, blown: 0 };
    box.append(document.createElement('b')); row.pin.append(box); row.marks.set(element, mark);
    return mark;
  }
  /** A small Wind over the flame, or the Shadow, for each gust that is in it, which empties while its time runs out. */
  private winds(mark: Mark, gusts: readonly number[], now: number) {
    const [light, color] = TINTS.wind!, { most } = ELEMENTALS.wind, full = stackSymbol('wind', most, most, color, light);
    mark.blown = gusts.at(-1) ?? 0;
    for (const old of mark.box.querySelectorAll('i')) old.remove();
    gusts.forEach((until, n) => {
      const one = document.createElement('i'), rest = document.createElement('em'), left = clamp((until - now) / HEAT.stays);
      one.style.translate = `${((n - (gusts.length - 1) / 2) * 0.72).toFixed(2)}em 0`; one.innerHTML = full; rest.innerHTML = full; one.append(rest); mark.box.append(one);
      const empty = (part: number) => `inset(${((1 - part) * 100).toFixed(0)}% 0 0 0)`;
      rest.animate([{ clipPath: empty(left) }, { clipPath: empty(0) }], { duration: Math.max(1, until - now), fill: 'forwards' });
    });
  }
  /** Lightning that is full goes off at once, so its sign shows full for a moment while it bursts. */
  private goesOff(box: HTMLElement) {
    const face = box.firstElementChild as HTMLElement, [light, color] = TINTS.lightning!, { most } = ELEMENTALS.lightning, gone = () => box.remove();
    face.innerHTML = stackSymbol('lightning', most, most, color, light); box.style.opacity = '1'; box.style.zIndex = '1';
    if (this.calm.matches) { setTimeout(gone, FLIES.waits); return; }
    face.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(2)', opacity: 1, offset: 0.35 }, { transform: 'scale(2.3)', opacity: 0 }], { duration: 380, easing: 'ease-out' }).finished.then(gone, gone);
  }
  /** Wind that is full flies into the flames beside it, which then burn faster. */
  private fly(box: HTMLElement, { box: fire }: Mark) {
    const face = box.firstElementChild as HTMLElement, [light, color] = TINTS.wind!, { most } = ELEMENTALS.wind, a = box.style.translate.split(' ').map(parseFloat), b = fire.style.translate.split(' ').map(parseFloat);
    face.innerHTML = stackSymbol('wind', most, most, color, light); box.style.opacity = '1'; box.style.zIndex = '1';
    const gone = () => { box.remove(); if (!this.calm.matches) fire.firstElementChild?.animate([{ transform: 'scale(2)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' }); };
    if (this.calm.matches) { setTimeout(gone, FLIES.waits); return; }
    face.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.55)', offset: 0.35 }, { transform: 'scale(1.4)', offset: 0.5 }, { transform: `translate(${(b[0] ?? 0) - (a[0] ?? 0)}px, ${(b[1] ?? 0) - (a[1] ?? 0)}px) scale(.5) rotate(-200deg)` }], { duration: FLIES.takes, easing: 'ease-in' }).finished.then(gone, gone);
  }
  private write(mark: Mark, element: Element, many: number, most: number, level: number) {
    const face = mark.box.firstElementChild as HTMLElement, hotter = level > mark.level, more = many > mark.many || hotter, quiet = element === 'radiance' && hotter;
    const [light, color] = (element === 'fire' && signOf(hueOf(level))) || TINTS[element]!;
    mark.many = many; mark.most = most; mark.level = level; face.innerHTML = stackSymbol(element, many, most, color, light) + (element === 'radiance' && level > 1 ? `<u>${'<s></s>'.repeat(level - 1)}</u>` : '');
    mark.box.classList.toggle('faster', element === 'fire' && level > 1);
    if (more && !this.calm.matches) face.animate([{ transform: `scale(${quiet ? 1.12 : hotter ? 1.9 : many >= most ? 1.35 : 1.12})` }, { transform: 'scale(1)' }], { duration: hotter ? 380 : many >= most ? 260 : 180, easing: 'ease-out' });
  }
}
