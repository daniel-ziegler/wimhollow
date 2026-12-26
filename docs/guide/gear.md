# Alpha 1.0: gear and roles

Read this before you change anything in the world `gear`: `/?world=gear`, `/?alone&dev&world=gear` to try things without saving, `WORLD=gear DEV=1 npm run try` for a page. The spec and the item list on the task board say what everything should do.

**The switch:** `gear: true` in `ADVENTURES` (`rules/lands.ts`). Rules ask `adventure.gear`, screens and drawing `game.gear`, and a `Feature` with `gear: true` only runs there. **No other world may change.** Its items and recipes are in `rules/gear-items.ts`, and `itemsOf(gear)` and `recipesOf(gear)` leave them out elsewhere.

**Four buttons:** main hand (left click or period), off-hand (right click or comma), boots (Space), pendant (Shift or F). An empty slot shows no button. Waits only, no energy.

| To add | Do this |
| --- | --- |
| What an off-hand piece or a pendant does | Put `{ wait, use }` into `ABILITIES` in `features/abilities.ts`. The press, the wait and the button that fills up are done. Import only types from there in a file that it imports. The Fire Pendant keeps its own way in `fireball.ts` |
| Something on top of a weapon's blow, such as an element or grudge | Add a function to `STRUCK` in `features/combat.ts`. It is called after each blow that landed, only here |
| How a charm or the board changes anything | Never look at the board. Ask `buildOf(adventure, player)` in `features/build.ts`: for each slot its `element`, `stronger`, `quicker`, `bigger`, `grudge`, `twice` and `mends`, and `health`, `grudge` and `buckled` for the person. Until there is a real board, the buttons "Board: Tank" and so on in the test tools choose a ready-made one, kept until the world restarts |
| XP | `gainXp(adventure, player, amount, why)` in `features/levels.ts`, with the amounts in `XP`. Picking up what grows back, harvests, crafting, enemies and the Wartlock give it already. A puzzle needs nothing either: when a thing's `solved` turns true, whoever is beside it gets 50 and everyone else 25. Call `madeMove(adventure, player, thing)` at each move, and the 50 goes to exactly those who made one |
| Someone's level | `levelOf` and `pocketsOf` in the rules, `standingOf(game)` from `client/levels.ts` in the browser |
| Shrines in a new biome | A line in `BIOMES` in `features/shrine-spots.ts` that says where the biome is. Three shrines then come by themselves, also into worlds that people already play in, and the highest level rises by three, up to 10. `SHOW=shrine WORLD=gear DEV=1 npm run try` begins beside one |
| A tooltip for something that isn't an item | `MORE_TIPS.set('word', () => html)` from `client/ui/tip.ts`, and `data-tip="word"` on the element |
| What a puzzle teaches or gives | `TEACHES` in `rules/teaches.ts`. Nothing reads it yet |
| A big creature that nobody walks into | `land.setBodies('its name', circles)`, on both sides. It leaves everyone else's alone |
| How an item looks | Its shape in `client/view/gear-items.ts`, and `client/ui/items/<id>.webp` |

## Tooltips

Simple, easy to read, and nothing more than people need. All texts are in `client/ui/tips.ts`, and `client/ui/tip.ts` shows them for anything on the screen with `data-tip="<item id>"`. A panel of its own can use `tipText(item)`. Don't build a second one.

1. **The name.**
2. **What it is:** its slot and button, or "Charm · 1 pocket". On the right, how long it takes until it is ready again.
3. **What it does:** at most three short sentences, the most important first, each with its number.

- Always the same words: health, damage, stronger, quicker, bigger, grudge, touches. Seconds as "4 s".
- Say what happens, not how it works inside. No story, no "allows you to".
- Leave out what people see anyway, or learn by using it once, such as that the shield slows them down.
- If three sentences aren't enough, make the item simpler, not the text longer.
- When a number in the rules changes, change it here in the same pull request.
