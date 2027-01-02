# The stages of the game, to begin at any of them

`/?stages` opens the whole game for one person alone, with a menu at the side of every stage from waking up to the last boss. A press begins there, with what somebody would usually have by then: bag, gear, patches, recipes, level, solved puzzles and beaten bosses. `/?stage=canoe` begins at one right away. With `&at=491.6,279.6` it begins at that place instead of the stage's own. It is the real game in every other way, so playing on from there works. Nothing is saved. Only `/?stage=waking` has Wim's call and "Choose your look", every other stage and `/?stages` leave them out.

In a world that people play in, dev mode or `?whole` in the address brings the same menu, folded up (`JUMPS` in `client/played.ts`), and `?alone` has it always. Picking a stage there leaves that world as it is, and **Leave** goes back to it. The live game and the pages for trying one thing (`?test=`) don't have it.

**Go to a subbiome**, the button under it (`client/ui/go-to.ts`), jumps to the middle of any subbiome of the world you are in, because Becca wants to look places over without walking there. It is wherever that menu is, and never on the live game. The spots are worked out from the land (`client/subbiomes.ts`), so new land needs nothing. A new island of the mountain needs its name in `ISLANDS` there. In a world that people share it moves you for real, but changes nothing else.

**When you add a mission, a boss or an area, add its stage.** It is one entry in `STAGES` in `src/rules/features/stages.ts`, at its place in the order. The menu needs nothing else.

```ts
{ id: 'trader', part: 'Down the river', name: 'The trader', about: 'Ondalo on the beach, with enough to trade',
  at: a => ..., gets: { homeward_button: 1 }, bag: { reed: 10 }, level: 5, xp: 90 },
```

- Every entry goes on from the one before it. `gets`, `learns`, `solves`, `stacks`, `wears` and `beats` add to what is there, and `gone` takes away what was made into something else. `bag`, `sewn`, `level` and `xp` replace what was there. What you leave out stays.
- What people get **in** your mission belongs in `gets` of the **next** stage.
- `at` is where it begins: in sight of what there is to do, but not so close that a boss wakes (6 tiles). `below(spot, 5)` is 5 tiles down the screen from somewhere.
- `falls` begins with the last blow to the Wartlock, and the game itself plays the rest: the fall, the prizes, the outfits and the light. For the Tollstorm (`tollstorm-falls`) it lies there dazed until the player hits it once. Such a stage starts with what the one before it has.
- `camp` begins on the way to an enemy camp with land of its own. It only shows where the land has that camp, and the button **Go to a subbiome** lists it by itself, also for friends in a shared world.
- `market` is how far someone is on the way to the ruined market. Such a stage only shows where the land has one.
- Recipes that come with a material, a step or a boss come by themselves. Only what puzzles teach needs `learns`.
- Anything else that has to be remembered for your mission goes into `beginStage`, before its last `wait`. It runs before the player is told anything, so nothing is announced.
- The bag has 12 spaces for loose things, and 9 more with each Deeper Backpack. What doesn't fit falls on the ground, and `npx vitest run tests/stages.test.ts` finds that for some of the stages.

Then open `/?stage=your-id` once, and do the first thing there is to do.
