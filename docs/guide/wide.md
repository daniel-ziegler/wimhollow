# The world `wide`: the first trail and the distinct areas

Read this before you change anything in the world `wide`, which everyone plays in: the plain address on the branch `prototype` opens it, and so does `/?world=wide`. `/?alone&dev` tries things without saving. It has everything of Alpha 1.0 (`gear.md`) on a land of its own, `wide-4`, 720 tiles along each side. No other world's land or save has any of it.

**The land** is made in `rules/wide-land.ts` from the lists in `rules/wide-map.ts`: ponds, dirt paths, the puzzles, the hedge around the first trail, and `REGIONS`. Never change `wide-1` to `wide-4`: a newer map needs new lists and a new name in `rules/lands.ts`. A world that is already open keeps the land it was opened with, so a new layout doesn't move it (`land.md`). `map.places` is what tells the rules that a land has a trail and areas. Without it, everything below is off.

**The eight large areas** came with `wide-2`: the Giant Trees, the Birch Grove, the Giant Flowers and the Boulder Brook in the meadow, and the Mushroom Forest, the Glowing Deeps, the Shelf Stumps and the Puffball Field in a larger Mushroom Hollow. `wide-2` is `wide-1` with these around it, at the same places, so a world that people play in moves over with everything they made.
- **Where they lie** is in `rules/areas-map.ts`: each area is a list of overlapping `spots`, with uneven edges, and the new paths, the river, its fords and the old gates are beside it. `rules/areas.ts` makes the land from it. Both are part of the land, so a change needs a new one.
- **What stands there** is one kind of scenery, `grand`, whose `look` is its number in `GRANDS`. Each was painted ahead with a picture of how near its points are, and is drawn as one flat card (`client/view/areas/things.ts`). An area's pictures load when somebody comes close. They are painted with `scripts/areas/paint` (`README.md` there) and cut by `scripts/areas/pack.py`.
- **Nobody walks into any of it, and what grows leans a little when bumped.** Becca asked for both in every new biome or area. `rules/area-solids.json` has the circles that stop people, up to a person's height, down to the roots. `scripts/areas/solids.py` works them out from the painted pictures, so run it for anything new and use it in a new land (`wide-3` is `wide-2` with these). Leaning needs nothing: everything in `GRANDS` with a `foot` does it, except trunks and stumps (`yields` in `things.ts`).
- **What hides you opens around you**, from when it covers one side of you, and quickly wider the more it covers. Nothing opens while you only stand beside it. The painted things of the areas open in a plain circle, each by itself. Treetops keep an edge of whole leaves, which Tobias and Daniel asked for. Ruins never open, because a hole looks like a gap between broken halves. You show through them as a pale shape.
- **Dirt paths turn dusky plum in the Hollow** (`hollow.earth` in `style.ts`).
- **Plants, light and grass** of each area are in `client/view/areas/flora.ts`. The Glowing Deeps are dark by day too (`DEEPS` in `client/view/sky.ts`).
- **A giant trunk shows only once its foot is in the picture**, because one that stands lower would hide everything else.
- **Ruins** stand where people would have built them, and never look like something to use: nothing on them glows.
- **The Boulder Brook** is made in `rules/brook.ts` since `wide-4`, after its concept picture: `BENDS` is its course, with smaller bends laid on it, and `crossings` picks where people get over it, about every 21 tiles. Bridges, stepping stones and shallow water take turns. `rules/decks.ts` says where people walk over water and how high, for the server too. Its boulders are ordinary rocks 2.3 to 4.5 times the usual size. No tree stands where its top would hide the water.
- **Its water runs.** `client/view/forest/river.ts` lays a band along the course that knows how far the water has come and which stones it meets, and `paint.ts` moves streaks and foam by that (`RIVER`). Becca wants still banks, few white streaks, and foam only where the water meets something.
- **Bridges and stepping stones** are painted by `bake.cjs /tmp/painted crossings`, and `scripts/areas/crossings.py` puts them on the brook's sheet.
- **To see one:** `WORLD=wide SHOW=opened AT=80,470` is the Giant Trees, `505,88` the birches, `560,275` the flowers, `258,415` the brook, `424,545` the mushrooms, `590,604` the Deeps, `505,520` the stumps and `550,440` the puffballs.
- The mist at the edge is to become a shore later.

**The first trail** (`features/guide.ts`, its steps in `guide-steps.ts`) teaches one thing after the other: Wim's lantern, the three fence puzzles, putting down the workbench that comes with the first recipe, planting a seed, an imp, and the Thorn Sword. A hedge of roses closes in the start and the puzzles. Once Wim is out of its lantern, the roses in front of the first puzzle shake and clear away. Each puzzle opens the way to the next, and the last one clears the whole hedge.
- The ruin stands off the dirt path to the south-east (`RUIN` in `rules/wide-map.ts`), and not beside the waterfall as elsewhere, so that people have to look for Wim. The map shows it once they have been there.
- Wim stays vague: it says to solve a puzzle and never what that gives. The goals at the top right say plainly what is next.
- The hedge is `HEDGE`. `FIRST_TRAIL` is what the trees made room for, and part of the land, so it never changes.
- The puzzles come before gathering, because nobody knows what to gather for until they have a recipe.
- The three lie where they do in every other world, so they aren't in `WIDE_GARDENS`. The gates at the `doors` in `rules/wide-map.ts` don't open by themselves, and go with the rest.
- The heron and his lanterns live by the next pond to the south here, not by the waterfall (`folkPlaces` in `features/folk.ts`), because the start should stay calm.
- The group goes through it once, together. The step is saved as the note `guide:step`, so never rename one.
- What a step needs lies inside the hedge from the start (`lay` in `guide.ts`, `WIDE_LYING` in `gathering-wide.ts`), so nobody is stuck for want of luck. Keep it so.
- What Wim and the goals say is in `HOW_ON_TRAIL` (`wim.ts`) and `client/goals.ts`.
- A page made for trying: `WORLD=wide SHOW=trail`, `SHOW=trail-seed` for one step, `SHOW=opened AT=183,90` for any place outside. In the test tools, "Open the first trail" does it.

**What each area has of its own** is in `features/area-mix.ts`, as Becca chose it: `AMOUNTS` is how many of each thing lie in each area, `LIVES` which enemies live there, `ON_WIDE_MOUNTAIN` the spots on the mountain, picked by hand, and `PEAKS` who lives in its six areas.
- Raise `SPREAD` there after changing where things lie, and worlds that people already play in are laid again as they open. Enemies need nothing, because their homes are new at every start.
- Gem seeds lie close to the start, and no farther out in the plain forest than `SEEDS_NEAR` (`gathering-wide.ts`). Branches and stones lie at the start itself (`FIRST`) and just outside its hedge (`NEAR`).
- Nothing says an area's name as you walk in, because Becca didn't like it. The map still does.

**The areas with one kind of enemy** (`REGIONS`): the Imp Camp (183,86), Thistle Down (106,200), Honeywood (247,126), the Far Camp (356,128), the South Down (160,358), the Cap Stacks (304,188), the Spinning Floor (228,262) and the Bell Marsh (318,268). Each has one kind of enemy, close together, and other enemies keep off (`planAreas` in `dens.ts`).
- What stands in one, and the chests of the two camps, is in `features/regions.ts`, its shapes in `client/view/features/regions.ts`. A camp's chest opens once no imp is near, and fills again after ten minutes.
- Things are put there when a world first opens, so a change to them only shows in a new world.
- Imps here notice only who comes close (`BUMPS` in `imps.ts`), and always drop a thistle tuft. After the trail, whoever is beaten wakes at the nearest shrine.
