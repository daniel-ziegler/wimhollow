# Alpha 1.0: gear and roles

Read this before you change anything in the world `gear`: `/?world=gear`, `/?alone&dev&world=gear` to try things without saving, `WORLD=gear DEV=1 npm run try` for a page. The spec and the item list on the task board say what everything should do.

**The switch:** `gear: true` in `ADVENTURES` (`rules/lands.ts`). Rules ask `adventure.gear`, screens and drawing `game.gear`, and a `Feature` with `gear: true` only runs there. **No other world may change.** Its items and recipes are in `rules/gear-items.ts`, and `itemsOf(gear)` and `recipesOf(gear)` leave them out elsewhere.

**Four buttons:** main hand (left click or period), off-hand (right click or comma), boots (Space), pendant (Shift or F). An empty slot shows no button. Waits only, no energy.

| To add | Do this |
| --- | --- |
| What an off-hand piece or a pendant does | Put `{ wait, use }` into `ABILITIES` in `features/abilities.ts`. The press, the wait and the button that fills up are done. Import only types from there in a file that it imports. The Fire Pendant keeps its own way in `fireball.ts` |
| Something on top of a weapon's blow, such as an element or grudge | Add a function to `STRUCK` in `features/combat.ts`. It is called after each blow that landed, only here |
| How a charm or the board changes anything | Never look at the board. Ask `buildOf(adventure, player)` in `features/build.ts`: for each slot its `element`, `stronger`, `quicker`, `bigger`, `grudge`, `twice` and `mends`, and `health`, `grudge` and `buckled` for the person. Until there is a real board, the buttons "Board: Tank" and so on in the test tools choose a ready-made one, kept until the world restarts |
| XP | `gainXp(adventure, player, amount, why)` in `features/levels.ts`. `levelOf` and `pocketsOf` are there too, for now always 1 and 2 |
| What a puzzle teaches or gives | `TEACHES` in `rules/teaches.ts`. `teach(adventure, place)` in `features/teaching.ts` hands it out, also to people who come later |
| Another board, or another puzzle | One line in `features/puzzle-places.ts`: `EXTRA` for fence gardens, `CAIRN_PLACES` for cairns. Look at the spot in the game too: treetops, rocks and vines hide a puzzle easily |
| What an enemy drops | `DROPS` in `features/drops.ts`. The first of a kind always drops its thing, later ones half the time. `LUCKY` there has the rare finds |
| Something to pick up | `GEAR_LYING` in `features/gathering.ts`, where it lies in `gathering-spots.ts`, and its shape on the ground in `client/view/gear-finds.ts` |
| What wakes the Wartlock, and what it drops | `wakesFor` and `prizeFor` in `features/toad.ts` |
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
