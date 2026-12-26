# The world `wide`: the first trail and the distinct areas

Read this before you change anything in the world `wide`: `/?world=wide`, or `/?alone&dev&world=wide` to try things without saving. It has everything of Alpha 1.0 (`gear.md`) on a land of its own, `wide-1`, with about twice the ground. No other world's land or save has any of it.

**The land** is made in `rules/wide-land.ts` from the lists in `rules/wide-map.ts`: ponds, dirt paths, the puzzles, the hedge around the first trail, and `REGIONS`. Once people play there, never change `wide-1`: a newer map needs new lists and a new name in `rules/lands.ts`. A world that is already open keeps the land it was opened with, so a new layout doesn't move it (`land.md`). `map.places` is what tells the rules that a land has a trail and areas. Without it, everything below is off.

**The first trail** (`features/guide.ts`, its steps in `guide-steps.ts`) teaches one thing after the other: Wim's lantern, the three fence puzzles, putting down the workbench that comes with the first recipe, planting a seed, an imp, and the Thorn Sword. A hedge of roses closes in the start and the puzzles. Once Wim is out of its lantern, the roses in front of the first puzzle shake and clear away. Each puzzle opens the way to the next, and the last one clears the whole hedge.
- The puzzles come before gathering, because nobody knows what to gather for until they have a recipe.
- The three lie where they do in every other world, so they aren't in `WIDE_GARDENS`. The gates at the `doors` in `rules/wide-map.ts` don't open by themselves, and go with the rest.
- The heron and his lanterns live by the next pond to the south here, not by the waterfall (`folkPlaces` in `features/folk.ts`), because the start should stay calm.
- The group goes through it once, together. The step is saved as the note `guide:step`, so never rename one.
- What a step needs lies inside the hedge from the start (`lay` in `guide.ts`, `WIDE_LYING` in `gathering-wide.ts`), so nobody is stuck for want of luck. Keep it so.
- What Wim and the goals say is in `HOW_ON_TRAIL` (`wim.ts`) and `client/goals.ts`.
- A page made for trying: `WORLD=wide SHOW=trail`, `SHOW=trail-seed` for one step, `SHOW=opened AT=183,90` for any place outside. In the test tools, "Open the first trail" does it.

**The areas** (`REGIONS`): the Imp Camp (183,86), Thistle Down (106,200), Honeywood (247,126), the Far Camp (356,128), the South Down (160,358), the Cap Stacks (304,188), the Spinning Floor (228,262) and the Bell Marsh (318,268). Each has one kind of enemy, close together, and other enemies keep off (`planAreas` in `dens.ts`).
- What stands in one, and the chests of the two camps, is in `features/regions.ts`, its shapes in `client/view/features/regions.ts`. A camp's chest opens once no imp is near, and fills again after ten minutes.
- Things are put there when a world first opens, so a change to them only shows in a new world.
- Imps here notice only who comes close (`BUMPS` in `imps.ts`), and always drop a thistle tuft. After the trail, whoever is beaten wakes at the nearest shrine.
