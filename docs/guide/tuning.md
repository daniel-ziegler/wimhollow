# Sliders for animations and effects

Read this when you change or add the numbers of a weapon's swing, an off-hand or an effect.

In `/?test=feel`, the left side has a slider for each number that the worn item reads. They come from the code, so nobody builds a panel by hand. The mark under a slider is the game's own value.

**A swing needs nothing.** Every combo in `CUTS`, `GREAT`, `OWN` and so on (`client/view/features/combat.ts`) gets its sliders from `client/view/features/swing-knobs.ts`: timing, poses, the freeze on a hit, the trail, and how it pulls you along. The time and contact of the rules move along in that page, so the blow lands when it looks like it.

**An effect needs one call** (`client/tune.ts`):

```ts
export const BEAM = tuned('bloom_staff', 'Beam', { thick: 0.6, wisps: 14 }, { thick: 'Thickness', wisps: ['Number of wisps', 0, 40] });
```

- The first is the item it belongs to, and the second the name of the group. An item can have several groups.
- The values are the game's own. Without ends, a slider goes from 0 to about two and a half times as much.
- The names are read by people who don't know the code: "Thickness", not `thick`.
- Read `BEAM.thick` where it is drawn, in every frame. What is worked out once, such as a shape, is made anew in a function given as the fifth argument.
- Two items that look the same share one set: add a line to `SAME` in `client/tune.ts`, as the Clover Boots do with the Woven Boots.
- An item with numbers of its own should not share them with another one, or its sliders change both.

**Slow motion** on both pages (`client/pace.ts`, the keys `[` for slow, `\` for a pause and `]` for one picture) slows the page's own clock, so everything that goes by `performance.now()` or `Date.now()` slows down with it, the rules too. An effect that moves by CSS or `element.animate` needs a line there. Use `realTime()` for what is kept longer than the page.

**Every slider has to work at both ends.** A number that something is divided by, or that a loop counts with, must not reach 0 there: `Math.max(0.05, long)` where it is used, or an end of its own above 0 if 0 means nothing. `npm run build && npm run sliders` moves each slider of `/?test=feel` and `/?test=craft` to both ends during a fight, and finds new ones by itself. `--only "Beam"` tries those with that in their name.

**What someone sends back** comes from the foot of a side, which shows once something was changed, on the side where that was (`client/ui/features/hand-over.ts`, `foot` in `client/ui/sides.ts`). A new kind of slider has to be in its `moved` and `words` in `feel-try.ts`, or it is neither counted, sent nor put back. "Send to Claude" sends a comment (`docs/notes.md`) with every slider that was moved in words, and `about.settings`. "Copy link" is a link with `&tune=moonsliver~Hit 2~past~250;…`: item, group, number and value. To make it the game's own, write the value into the code. For an effect it is the number in `tuned`. For a swing, `swing-knobs.ts` says what each one stands for: `wind` is `from`, `cut` is `for`, and `past` is the yaw of the second blade in degrees. `after`, `wind` and `cut` also change `time` and `contact` in `WEAPONS` (`rules/features/combat.ts`).

Numbers of an element, such as fire, are in `client/pack/look.ts` and count wherever it shows. Its values were chosen on purpose, so ask before you change them for everyone.

**What shows where a blow lands** has two halves that happen together, and both are put together from the descriptions in `client/makings/`, see `makings.md`. A new weapon or enemy needs its line there and nothing else.

- The enemy's half is what flies out of it, such as the petals of an imp (`BODIES`, thrown by `hit-marks.ts`).
- The item's half is in `hit-looks.ts`. It takes the way that the weapon really went, its material, its element from `pack/look.ts` and the weight of the blow. The element changes the material and is not drawn on top: silver gets hot and cools down again, thistle burns away, lightning jumps between the pieces, and life lets them float.

There are three ways of drawing the item's half beside the star from before. The game draws `hitLook.now`, which is `splinters` since 28 December 2026. Tobias wants few pieces: `PARTS` in `client/makings/mix.ts` lets only a tenth of the weapon's and the enemy's fly. In `/?test=feel` the section "Enemy settings" switches it and has its sliders, and the link has them as `&hit=edge,size.1.2`.

**How enemies respond to a hit** is in `rules/features/reacts.ts`, for all kinds or for one: bending, squash, the white flash, tipping over, a hop, knockback, how long until they act again, and dying. Each number is a multiple of what the figure's own code does, so 1 changes nothing, and only the hop is in tiles. The sliders are in the section "Enemy settings" (`client/ui/features/react-knobs.ts`), and the link has them as `&foe=all.bend.1.5,cub.push.2`. To make one the game's own, write it into `EVERY` or into `OWN` for that kind. `calm` is how much less a large enemy is moved than a small one, 0 for not at all. A new figure reads `reactsFor(imp)` for its pose, `springOf(imp, …)` for the squash and `whiteAt(imp, now)` for the flash (`client/view/features/reacts.ts`), because those know how large it is and that quick blows don't start it over. Bosses have none of this.

**How long a weapon slows in an enemy** is `STOP` and `STOP_OWN` in `client/fight.ts`, in milliseconds for each hit, and each hit has a slider. "Slowdown on hits, all weapons" at the top of the sliders is a multiple for all of them (`slowdown`, `&slow=0.5` in the link). Tobias found it a bit too much, so all of them were made 30% shorter on 27 December 2026, and the multiple is 0.2 since the 28th (`SLOWDOWN`). On the 31st Tobias found too little weight in the hits and asked for about 50% more on average.

**One rule for the hit stop of all weapons** is in `client/hit-stop.ts`, on top of those lists: `HEFT` says how much longer a light, a middle and a heavy weapon stops, and `WEIGHS` which weapon is what. A new weapon without a line is of middle weight, and one that is `own` gets only what its list says. `IN_A_ROW` makes a stop right after another one weaker, and `ONE_BY_ONE` in `rules/features/blade-way.ts` does so within one swing through several enemies. Only whoever swings sees a stop. It never slows attacks: the next swing begins as much sooner before the last has run out (`lent` of a `Swing`). `/?test=hit-stop` compares the strengths, `&stops=before` or `most` in a link.
