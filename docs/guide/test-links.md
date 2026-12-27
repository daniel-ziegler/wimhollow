# Links that open right in the thing to test

Read this before you hand anything to a person to try. A test link opens the game already in the situation: it holds the item, faces the enemy, stands beside the place. It asks for no name, code or look, saves nothing, and runs in that browser alone, so it never reaches a world that anyone plays in.

Put it behind the address of the prototype, or of your branch's test copy:

- `/?test=knives` is a link with a name. All of them are in `src/client/test-links.ts`.
- `/?test&wear=moonsliver,silver_knives&foes=imp*5` describes everything itself. **It needs no code at all**, so begin with this.

What can be asked for, also together. Names are the ids in the code, `*5` is how many:

| In the address | What it does |
| --- | --- |
| `wear=moonsliver,silver_knives,leather_boots,fire_pendant,buckle` | Puts these on: a main hand, an off-hand, boots, a pendant and one patch. Without a main hand it is the Thistle Sword |
| `bag=branch*10,gem_seed*3` | Has these in the bag |
| `foes=imp*5,cub` | These come at once, up the screen from you, and again 2.5 seconds after the last one fell or you did. The ids are in `rules/features/kinds/index.ts`. `foes=wartlock` calls the Wartlock |
| `put=workbench,storage_chest` | Things that stand around you, from `rules/things.ts` |
| `learn=canoe` | Recipes. In the meadow you know them all |
| `knows=workbench,thorn_sword` | Only these recipes and the plain ones, to see a short list |
| `new=pail` | These recipes still say "New!" |
| `hearts=5` | That many more hearts |
| `friends=2` | Helpers that fight beside you |
| `say=PRESS throws it.` | One line on the screen at the start. PRESS becomes "Right click", or the round button on a phone |
| `time=night` | The time of day. It is day otherwise |
| `world=wide&at=125,127` | The real land at that spot, in place of the meadow. It takes longer to load |
| `show=mining` | Any of the scenes that `SHOW=` has in `vite.config.ts`, with the `world` it needs |
| `dev` | The test tools too |

Without `world` you are in the **meadow** (`rules/meadow.ts`), a tiny land with nothing else in it. It loads in about a third of the time of the big land, because the page leaves out what can't come up there. Use another world only when the place itself matters.

Whatever the game doesn't know, it says on the screen. Open your link once before you hand it over: `npm run look -- --on desk --url "https://<address>/?test=knives" --commit <commit>`.

**To give a link a name,** add a line to `src/client/test-links.ts`. What stands in the address goes before what the name stands for, so `/?test=knives&foes=cub*3` works too.

**A new kind of situation,** such as a half-solved puzzle, goes into `rules/features/situation.ts`: read your own word from the address in `prepare` (before anyone sees anything) or `begin` (once the loading screen is gone).

## Handing it over

Put buttons for the answer into the game itself with one command, using the link's name as the id: see "Something to try" in `docs/notes.md`.

Give the link as soon as it runs, and go on checking meanwhile. On the task board, set the task to blocked on whoever should try it, put the direct https link in it, and say whether your checks are still running. The status page of what is ready to play takes both from there.
