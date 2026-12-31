// The group Food on the page for fights: every plant and dish, eaten with one click, and the endless waves to try them in. What it asks for is in rules/features/food-try.ts.
import { DISH_IDS, DISHES, INGREDIENTS, inVersion, VERSION_NAMES, type DishId, type Version } from '../../../rules/dishes';
import { FOODS, isEdible, type FoodId } from '../../../rules/food';
import type { FoodAsk } from '../../../rules/features/food-try';
import { ITEMS } from '../../../rules/items';
import type { App } from './screen';
import { button, inside, pick, row, type marking } from './try-parts';

interface Page { app: App; parts: Pick<ReturnType<typeof marking>, 'marks' | 'mark' | 'pressed'>; waves: { readonly on: boolean; start(): void; stop(): void } }
const HOWS: readonly { how: (typeof DISHES)[DishId]['how']; name: string }[] = [{ how: 'pot', name: 'From the pot' }, { how: 'pan', name: 'From the pan' }, { how: 'board', name: 'From the board' }, { how: 'oven', name: 'From the oven' }];

export function foodTry({ app, parts: { marks, mark, pressed }, waves }: Page): { element: HTMLElement; pack(): void; frame(): void } {
  const asks = (food: FoodAsk) => app.ask('testing', { food });
  let version: Version = 'plain', was = false;
  const eat = (id: FoodId) => pick(id, () => asks({ eats: id }));
  const go = button('', () => { if (waves.on) waves.stop(); else { asks({ packs: true }); waves.start(); } });
  marks.push(() => { go.textContent = waves.on ? 'Stop the fight' : 'Start a fight'; });
  const dishes = inside(), draw = () => dishes.replaceChildren(...HOWS.flatMap(({ how, name }) => {
    const ids = DISH_IDS.filter(id => DISHES[id].how === how && id in FOODS);
    return ids.length ? [row(name, ...ids.map(id => eat(inVersion(id, version)))).part] : [];
  }));
  draw();
  const raw = INGREDIENTS.filter((id): id is typeof id & FoodId => isEdible(id));
  return {
    element: inside(
      row('Enemies come in waves, a little harder each time', go).part,
      row('', button('Clear all buffs', () => asks({ over: true })), button('Lose half my health', () => asks({ hurt: true })), button('Fill my bar with food', () => asks({ packs: true }))).part,
      row('Click to eat a raw plant', ...raw.filter(id => ITEMS[id]).map(eat)).part,
      row('Click to eat a dish', ...(['plain', 'tasty', 'delicious', 'exquisite'] as const).map(on => pressed(button(VERSION_NAMES[on], () => { version = on; draw(); mark(); }), () => version === on))).part, dishes),
    pack: () => asks({ packs: true }),
    frame() { if (waves.on !== was) { was = waves.on; mark(); } },
  };
}
