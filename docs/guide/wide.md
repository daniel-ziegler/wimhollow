# The world `wide`: the first trail and the distinct areas

Read this before you change anything in the world `wide`, which everyone plays in: the plain address on the branch `prototype` opens it, and so does `/?world=wide`. `/?alone&dev` tries things without saving. It has everything of Alpha 1.0 (`gear.md`) on a land of its own, `wide-4`, 720 tiles along each side. No other world's land or save has any of it.

**The land** is made in `rules/wide-land.ts` from the lists in `rules/wide-map.ts`: ponds, dirt paths, the puzzles, the hedge around the first trail, and `REGIONS`. Never change `wide-1` to `wide-6`: a newer map needs new lists and a new name in `rules/lands.ts`. A world that is already open keeps the land it was opened with, so a new layout doesn't move it (`land.md`). `map.places` is what tells the rules that a land has a trail and areas. Without it, everything below is off.

**The eight large areas** came with `wide-2`: the Giant Trees, the Birch Grove, the Giant Flowers and the Boulder Brook in the meadow, and the Mushroom Forest, the Glowing Deeps, the Shelf Stumps and the Puffball Field in a larger Mushroom Hollow. `wide-2` is `wide-1` with these around it, at the same places, so a world that people play in moves over with everything they made.
- **Where they lie** is in `rules/areas-map.ts`: each area is a list of overlapping `spots`, with uneven edges, and the new paths, the river, its fords and the old gates are beside it. `rules/areas.ts` makes the land from it. Both are part of the land, so a change needs a new one.
- **What stands there** is one kind of scenery, `grand`, whose `look` is its number in `GRANDS`. Each was painted ahead with a picture of how near its points are, and is drawn as one flat card (`client/view/areas/things.ts`). An area's pictures load when somebody comes close. They are painted with `scripts/areas/paint` (`README.md` there) and cut by `scripts/areas/pack.py`.
- **Nobody walks into any of it, and what grows leans a little when bumped.** Becca asked for both in every new biome or area. `rules/area-solids.json` has the circles that stop people, up to a person's height, down to the roots. `scripts/areas/solids.py` works them out from the painted pictures, so run it for anything new and use it in a new land (`wide-3` is `wide-2` with these). Leaning needs nothing: everything in `GRANDS` with a `foot` does it, except trunks and stumps (`yields` in `things.ts`).
- **What hides you opens around you**, from when it covers one side of you, and quickly wider the more it covers. Nothing opens while you only stand beside it. The painted things of the areas open in a plain circle, each by itself. Treetops keep an edge of whole leaves, which Tobias and Daniel asked for. Ruins never open, because a hole looks like a gap between broken halves. You show through them as a pale shape.
- **Dirt paths turn dusky plum in the Hollow** (`hollow.earth` in `style.ts`).
- **Plants, light and grass** of each area are in `client/view/areas/flora.ts`. The Glowing Deeps are dark by day too (`DEEPS` in `client/view/sky.ts`).
- **A giant trunk shows only once its foot is in the picture**, because one that stands lower would hide everything else.
- **The earth at a giant trunk's foot** is a real heap around the painted trunk (`client/view/areas/heaps.ts`), in the oaks' soil, so its roots dive into it. `things.ts` bends the painted roots and lets the soil cover their lowest edge unevenly. Becca wants the tree itself in wood or moss, never tinted with dirt. It is only for the eye: `footingAt` lifts people onto it, and what stops them is unchanged. `PAINTED` there must match the trunks in `scripts/areas/paint/areas.ts`.
- **Ruins** stand where people would have built them, and never look like something to use: nothing on them glows.
- **The Boulder Brook** is made in `rules/brook.ts` since `wide-4`, after its concept picture: `BENDS` is its course, with smaller bends laid on it, and `crossings` picks where people get over it, about every 21 tiles. Bridges, stepping stones and shallow water take turns. `rules/decks.ts` says where people walk over water and how high, for the server too. Its boulders are ordinary rocks 2.3 to 4.5 times the usual size. No tree stands where its top would hide the water.
- **Its water runs.** `client/view/forest/river.ts` lays a band along the course that knows how far the water has come and which stones it meets, and `paint.ts` moves streaks and foam by that (`RIVER`). Becca wants still banks, few white streaks, and foam only where the water meets something.
- **Bridges and stepping stones** are painted by `bake.cjs /tmp/painted crossings`, and `scripts/areas/crossings.py` puts them on the brook's sheet.
- **To see one:** `WORLD=wide SHOW=opened AT=80,470` is the Giant Trees, `505,88` the birches, `560,275` the flowers, `258,415` the brook, `424,545` the mushrooms, `590,604` the Deeps, `505,520` the stumps and `550,440` the puffballs.
- **The edge is an island's since `wide-5`:** `rules/coast.ts` says where the land ends (`coastOf(size).land`, in tiles inland), with a short beach at each of `BEACHES` and mist only near the mountain (`misty`), which falls off into it. `wide-6` has the outline of a real island: `RAGGED` there lists its corners, with every bay, inlet and point, and `coastOf` roughens what lies between them. A beach needs a corner right at its middle. After a change to an outline raise `SPREAD` in `features/area-mix.ts`, so that resources that would lie in the sea are laid again. A base that would stand in the sea goes ashore in one piece (`server/ashore.ts`). Everything past the edge is `water` tiles, which stop people. Ponds end before it, and only the brook flows out. `withCoast` takes away what would stand there and keeps all numbers.
- **The coast is drawn** in `client/view/coast/`, piece by piece as people come near: `rock.ts` has the shapes (`face` for the Meadow's brown cliffs, `columns` for the Hollow, `stack` and `arch` in the water), `paint.ts` their colors, the sand and the sea, whose foam only lies where the water meets something. Swamps and other new biomes get their own rock there. Pieces must meet exactly, so everything along the rim goes by `CoastLine`, which follows the edge once around the island and fits a whole number of them.

**The first trail** (`features/guide.ts`, its steps in `guide-steps.ts`) teaches one thing after the other: Wim's lantern, one easy fence puzzle, putting down the workbench that comes with the first recipe, planting a seed, an imp, and the Thorn Sword. A hedge of roses closes in the start, the ruin and that puzzle. Once Wim is out of its lantern, the red flag hops to the puzzle (`LESSON` in `puzzle-places.ts`), and solving it clears the whole hedge. The three gardens of `GARDENS` lie just outside, at the end of the dirt path, and open one after the other. They were part of the trail once, so a world where one of them is solved counts as past the puzzle (`isLessonDone`).
- The ruin stands off the dirt path to the south-east (`RUIN` in `rules/wide-map.ts`), and not beside the waterfall as elsewhere, so that people have to look for Wim. The map shows it once they have been there.
- Wim stays vague: it says to solve a puzzle and never what that gives. The goals at the top right say plainly what is next.
- The hedge is `HEDGE`. `FIRST_TRAIL` is what the trees made room for, and part of the land, so it never changes.
- The puzzles come before gathering, because nobody knows what to gather for until they have a recipe.
- Those three lie where they do in every other world, so they aren't in `WIDE_GARDENS`. All gates in `rules/wide-map.ts` go with the rest of the hedge. The first gem plants and seeds lie around the first of the three (`lay` in `guide.ts`).
- The heron and his lanterns live by the next pond to the south here, not by the waterfall (`folkPlaces` in `features/folk.ts`), because the start should stay calm.
- The group goes through it once, together. The step is saved as the note `guide:step`, so never rename one.
- What a step needs lies there from the start (`lay` in `guide.ts`, `WIDE_LYING` in `gathering-wide.ts`), inside the hedge until the puzzle is solved and close by after that, so nobody is stuck for want of luck. Keep it so.
- What Wim and the goals say is in `HOW_ON_TRAIL` (`wim.ts`) and `client/goals.ts`.
- A page made for trying: `WORLD=wide SHOW=trail`, `SHOW=trail-seed` for one step, `SHOW=opened AT=183,90` for any place outside. In the test tools, "Open the first trail" does it.

**Puzzles get harder with the distance from the start.** Tobias asked for rings, and for nothing really hard until pretty far out. Where each lies is `WIDE_GARDENS` and `WIDE_CAIRNS` in `rules/wide-map.ts`, in tiles from where people arrive:

| Tiles | Fence gardens | Cairns |
| --- | --- | --- |
| 11 | `dawn`, 5 beds, on the first trail | |
| 31 to 64 | `first`, `pen` and `glen`: 4, 10 and 12 beds, one after the other | |
| 60 to 120 | `even-1` with 12 beds, `hogs-small` and `mole-small` with 10, `even-2` with 14 | |
| 120 to 230 | `hogs-mid` with 14, `mole-mid` with 15 | `cairns6`, 7 to 13 moves |
| 230 to 320 | `more-2`, `more-3`, `mole-2`, `mole-3`, `more-1`, `hogs-1`, with 18 to 20 | `cairns1`, `cairns2`, `cairns3`, 18 to 24 moves |
| 320 and more | `hogs-2`, `both-1`, `hogs-3`, `both-2` | `cairns5` |

- `mole-1` and `cairns4` are on the mountain. They are close in tiles, but nobody gets there before the Wartlock is beaten, so they may be hard.
- How hard a board is was judged by its beds and by how many stretches somebody tries who backs out at each dead end. No person has compared them yet.
- Moving a puzzle or changing which lies where is safe: a saved world moves it along at its next start, solved or not (`tests/rings.test.ts`). `PUZZLE_ROOM` is where trees made room and is part of the land, so it never changes. Any other spot has to be open by itself, on every land that `wide` may have, with no treetop in front of it.

**What each area has of its own** is in `features/area-mix.ts`, as Becca chose it: `AMOUNTS` is how many of each thing lie in each area, `LIVES` which enemies live there, `ON_WIDE_MOUNTAIN` the spots on the mountain, picked by hand, and `PEAKS` who lives in its six areas.
- Raise `SPREAD` there after changing where things lie, and worlds that people already play in are laid again as they open. Enemies need nothing, because their homes are new at every start.
- Gem seeds lie close to the start, and no farther out in the plain forest than `SEEDS_NEAR` (`gathering-wide.ts`). Branches and stones lie at the start itself (`FIRST`) and just outside its hedge (`NEAR`).
- Nothing says an area's name as you walk in, because Becca didn't like it. The map still does.

**The areas with one kind of enemy** (`REGIONS`): the Imp Camp (183,86), Thistle Down (106,200), Honeywood (247,126), the Far Camp (356,128), the South Down (160,358), the Cap Stacks (304,188), the Spinning Floor (228,262) and the Bell Marsh (318,268). Each has one kind of enemy, close together, and other enemies keep off (`planAreas` in `dens.ts`).
- What stands in one, and the chests of the two camps, is in `features/regions.ts`, its shapes in `client/view/features/regions.ts`. A camp's chest opens once no imp is near, and fills again after ten minutes.
- Things are put there when a world first opens, so a change to them only shows in a new world.
- Imps here notice only who comes close (`BUMPS` in `imps.ts`), and always drop a thistle tuft. Whoever is beaten always wakes beside the waterfall, however far they were.
