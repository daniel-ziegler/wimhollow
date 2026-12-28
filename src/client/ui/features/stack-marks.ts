// How many stacks each enemy has, over its head: a small number for each element, at the ends of its health bar. There, "!", stars and damage numbers never cover them.
// Three looks are on trial in /?test=feel, under Elements. The game shows none of them yet.
import './stack-marks.css';
import { fullHealth, kindOf } from '../../../rules/features/kinds';
import { clamp } from '../../../rules/numbers';
import { ELEMENT_IDS } from '../../../rules/patchwork';
import { elementsOf } from '../../elements';
import { fightOf } from '../../fight';
import type { Element } from '../../pack/look';
import { FIGURES } from '../../view/features/figures';
import { wideFor } from '../../view/features/health-bar';
import type { Pin } from '../../view/view';
import { TINTS } from './damage';
import type { App } from './screen';

/** badge: a number on a round spot of its element's color. number: only the number, in that color. dots: a row of dots under the bar, one for each stack. */
export const STACK_LOOKS = { badge: 'Round badges', number: 'Only numbers', dots: 'Dots under the bar', none: 'None, as before' } as const;
export type StackLook = keyof typeof STACK_LOOKS;

/** The height of a mark in tiles, and in pixels at least and at most, so that they can be read from far away and don't grow over the enemy up close. */
const SIZE = { tiles: 0.27, least: 14, most: 26 };
/** Over the head of a boss, in tiles. Its health is at the top of the screen. */
const BOSS = { wartlock: 3.9, bellwether: 3.6, seamantis: 3.9 } as const;
/** They fade in the last moments of their stacks, in milliseconds. */
const FADES = 500;
/** The view looks down at this angle, so a tile that stands up is shorter on the screen than one that lies across it. */
const UPRIGHT = Math.cos(40 * Math.PI / 180);

const ORDER: readonly Element[] = ELEMENT_IDS;

interface Mark { box: HTMLElement; many: number }
interface Row { pin: HTMLElement; at: Pin; marks: Map<Element, Mark> }

export class StackMarks {
  look: StackLook = 'none';
  private drawn: StackLook = 'none';
  private readonly rows = new Map<number, Row>();
  private readonly fight; private readonly elements; private readonly hud = document.getElementById('hud')!;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  constructor(private readonly app: App) { this.fight = fightOf(app.game); this.elements = elementsOf(app.game); }

  clear() { for (const id of this.rows.keys()) this.drop(id); }
  private drop(id: number) { const row = this.rows.get(id); if (row) { this.app.pin(row.pin, null); row.pin.remove(); this.rows.delete(id); } }

  /** Call it once the fight has moved on, and before the picture is drawn. */
  frame(now: number) {
    if (this.look !== this.drawn) { this.clear(); this.drawn = this.look; }
    if (this.look === 'none') return;
    const seen = new Set<number>();
    for (const [id, { has }] of this.elements.stacks) {
      const place = this.over(id), all = has.filter(h => h.many > 0 && h.until > now); if (!place || !all.length) continue;
      seen.add(id);
      const row = this.rows.get(id) ?? this.row(id, place), foot = this.app.onScreen(place), tile = (foot.y - this.app.onScreen({ ...place, y: place.y + 1 }).y) / UPRIGHT, high = Math.min(SIZE.most, Math.max(SIZE.least, SIZE.tiles * tile));
      Object.assign(row.at, place); row.pin.style.fontSize = `${high.toFixed(1)}px`;
      // Always in the same order, so that nothing changes places.
      all.sort((a, b) => ORDER.indexOf(a.element) - ORDER.indexOf(b.element));
      for (const e of row.marks.keys()) if (!all.some(h => h.element === e)) { row.marks.get(e)!.box.remove(); row.marks.delete(e); }
      all.forEach(({ element, many, until }, i) => {
        const mark = row.marks.get(element) ?? this.mark(row, element);
        if (mark.many !== many) this.write(mark, many);
        // The first at the left end of the bar, the second at the right one, and more of them outward in turn.
        const side = i % 2 ? 1 : -1, out = place.wide * tile / 2 + high * ((place.wide ? 0.42 : 0.6) + 1.05 * Math.floor(i / 2)), [x, y] = this.look === 'dots' ? [0, high * (0.55 + 0.5 * i)] : [side * out, 0];
        mark.box.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`; mark.box.style.opacity = String(clamp((until - now) / FADES));
      });
    }
    for (const id of this.rows.keys()) if (!seen.has(id)) this.drop(id);
  }
  /** Where the health bar of this enemy is, and how wide. Without one, its marks stand side by side. */
  private over(id: number): { x: number; y: number; z: number; wide: number } | null {
    if (!id) { const { boss } = this.fight; return boss && { x: boss.x, y: BOSS[boss.name], z: boss.z, wide: 0 }; }
    const imp = this.fight.imps.get(id); if (!imp || imp.hp <= 0 || imp.state === 'dead') return null;
    const { tall, tallNow } = FIGURES[imp.kind], kind = kindOf(imp);
    return { x: imp.x, y: (tallNow?.(imp) ?? tall) * (kind.power?.size ?? 1), z: imp.z, wide: imp.barred ? wideFor(fullHealth(kind, imp, !!imp.gear)) : 0 };
  }
  private row(id: number, { x, y, z }: Pin): Row {
    const pin = document.createElement('div'), row: Row = { pin, at: { x, y, z, free: true }, marks: new Map() };
    pin.className = `stack-marks ${this.look}`;
    // The first on the page, so that every button is in front of it.
    this.hud.prepend(pin); this.app.pin(pin, row.at); this.rows.set(id, row);
    return row;
  }
  private mark(row: Row, element: Element): Mark {
    const box = document.createElement('span'), mark = { box, many: 0 };
    box.style.setProperty('--tint', TINTS[element]![1]); box.append(document.createElement('b')); row.pin.append(box); row.marks.set(element, mark);
    return mark;
  }
  private write(mark: Mark, many: number) {
    const face = mark.box.firstElementChild as HTMLElement, more = many > mark.many;
    mark.many = many;
    if (this.look === 'dots') face.replaceChildren(...Array.from({ length: many }, () => document.createElement('i'))); else face.textContent = String(many);
    if (more && !this.calm.matches) face.animate([{ transform: 'scale(1.45)' }, { transform: 'scale(1)' }], { duration: 180, easing: 'ease-out' });
  }
}
