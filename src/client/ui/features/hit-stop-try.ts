// The section "Hit stop" of ?test=feel (/?test=hit-stop): how long hits hold a blade, on a light, a middle and a heavy weapon, against one enemy and a group. The rule is in client/hit-stop.ts.
import type { ItemId } from '../../../rules/items';
import { GAME_STRENGTH, hitStop, type Strength } from '../../hit-stop';
import { button, inside, pick, row, type marking } from './try-parts';

/** For the address, and nothing if it is as in the game. */
export const hitStopText = () => (hitStop.strength === GAME_STRENGTH ? '' : `&stops=${hitStop.strength}`);
const SAYS: readonly (readonly [Strength, string])[] = [['before', 'As before'], ['more', 'About 50% more'], ['most', 'Clearly more']];
export const hitStopWords = () => (hitStop.strength === GAME_STRENGTH ? [] : [`Hit stop: ${SAYS.find(([s]) => s === hitStop.strength)![1]}`]);
/** One of each weight. */
const WEAPONS = ['harvest_sickle', 'moonsliver', 'bellringer'] as const satisfies readonly ItemId[];
const FOES = [['One big enemy', 'cub.elite'], ['A group', 'imp*6'], ['A group that stands still', 'imp*6,still']] as const;

export function hitStopTry({ mark, pressed }: Pick<ReturnType<typeof marking>, 'mark' | 'pressed'>, o: { weapon(): ItemId; wears(weapon: typeof WEAPONS[number]): void; foes(): string; meets(foes: string): void; changed(): void }): HTMLElement {
  const says = document.createElement('p'); says.className = 'hint';
  says.textContent = 'With the last two, heavy weapons stop longest, a hit right after another one stops less, and a stop never slows your attacks.';
  return inside(
    row('How long a hit stops your weapon', ...SAYS.map(([strength, name]) => pressed(button(name, () => { hitStop.strength = strength; mark(); o.changed(); }), () => hitStop.strength === strength))).part, says,
    row('Light, middle, heavy', ...WEAPONS.map(weapon => pressed(pick(weapon, () => o.wears(weapon)), () => o.weapon() === weapon))).part,
    row('Whom you hit', ...FOES.map(([name, foes]) => pressed(button(name, () => o.meets(foes)), () => o.foes() === foes))).part);
}
