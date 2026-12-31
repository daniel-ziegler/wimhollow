// The panel of an experiment in the combat lab: a combo that you put together yourself (rules/features/blows.ts). Nothing of it is in the game.
import { BLOW_IDS, FEWEST, LAY, layBlows, MOST, RELAID, readBlows, writeBlows, type BlowId, type Slot } from '../../../rules/features/blows';
import { button, inside, row } from './try-parts';

export const BLOW_NAMES: Record<BlowId, string> = { slash: 'Slash', stab: 'Stab', slam: 'Slam' };
/** What it begins with: Fire only on the Finisher. */
export const FIRST = 'mtS';
const READY: readonly (readonly [says: string, blows: string | null])[] = [['Slam, Stab, Slash', 'mtS'], ['Only slashes', 'SSS'], ['For one tough enemy', 'Mtt'], ['Six blows', 'mtsmtS'], ['The sword’s own combo', null]];

export const blowsText = () => (LAY.chain ? writeBlows(LAY.chain) : '');
export const readBlowsFrom = (text: string | null | undefined) => layBlows(readBlows(text));

export function blowsTry({ mark, pressed }: { mark: () => void; pressed: <B extends HTMLElement>(b: B, is: () => boolean) => B }, changed: () => void): HTMLElement {
  const rows = document.createElement('div'), lay = (chain: readonly Slot[] | null) => { layBlows(chain); mark(); changed(); };
  const set = (at: number, more: Partial<Slot>) => { const { chain } = LAY; if (chain) lay(chain.map((s, i) => (i === at ? { ...s, ...more } : s))); };
  /** A longer one gets more blows before the Finisher, which stays the last. */
  const resize = (long: number) => { const chain = LAY.chain ?? readBlows(FIRST)!, body = chain.slice(0, -1), last = chain.at(-1)!; lay([...Array.from({ length: long - 1 }, (_, i) => body[i] ?? { ...body[i % body.length]!, lit: false }), last]); };
  const draw = () => {
    const { chain } = LAY;
    rows.replaceChildren(...(chain ?? []).map((slot, i) => {
      const last = i === chain!.length - 1, pick = (says: string, is: boolean, act: () => void) => { const b = button(says, act); b.setAttribute('aria-pressed', String(is)); return b; };
      return row(last ? `${i + 1}. Finisher: slower and bigger` : `${i + 1}.`, ...BLOW_IDS.map(blow => pick(BLOW_NAMES[blow], slot.blow === blow, () => { set(i, { blow }); })), pick('✦ Element', slot.lit, () => { set(i, { lit: !slot.lit }); })).part;
    }));
  };
  RELAID.push(draw); draw();
  const rule = document.createElement('p'); rule.textContent = 'A Slash hits everyone around the front, a Stab one enemy further away, a Slam a spot right in front of you. Slams daze. Stabs hit dazed enemies twice as hard.';
  return inside(row('Ready-made', ...READY.map(([says, blows]) => pressed(button(says, () => { lay(readBlows(blows)); }), () => blowsText() === (blows ?? '')))).part,
    row('How many blows', ...Array.from({ length: MOST - FEWEST + 1 }, (_, i) => i + FEWEST).map(n => pressed(button(String(n), () => { resize(n); }), () => LAY.chain?.length === n))).part, rows, rule);
}
