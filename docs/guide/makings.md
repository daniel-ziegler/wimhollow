# Combat effects from parts

Read this before you add or change an effect of a fight: a hit, a trail, a ring, pieces that fly, what goes on in an enemy.

Tobias wants any mix of weapon, material, element and enemy to look right **without anyone designing that mix**. So nothing asks "is this the silver sword with fire?". Each part is described once in `client/makings/`, rules put them together, and whoever draws asks for the result:

```ts
const { item, body, stays } = mixOf(weapon, element, imp.kind); // element: what a pendant gives, or null
```

- `item` is the weapon's half and `body` the enemy's. Each has `colors` (four, from shade to edge of light), how far it became the element (`tint`), how much it shines (`bright`), and what comes off it: `sorts` for the weapon, `pieces` for the enemy, with all numbers for their flight.
- `stays` is how long the element goes on in this enemy, next to an imp.
- `air` is the wind of a swing and of a slam's ring: its lit side and its shade. Wood, stone and amber get theirs from their colors by rule.
- `making` is how the weapon hits (`way`), and its material. It never brings an element: that comes from a pendant or something else that adds one. `ways.ts` says which way each blow of a combo goes (`acrossOf`, `wayOf`).

**The descriptions** are in `matter.ts`, and a missing one doesn't build:

| What is new | Its one line |
| --- | --- |
| A weapon | `MAKINGS`: how it hits, its material by what strikes in its picture and not by its name, and a `hint` of something else on it. Never an element |
| A material | `MATERIALS`: four colors, what it breaks into, and its traits |
| An enemy or a boss | `BODIES`: the same, with what flies out of it |
| An element | its look in `pack/look.ts`, and `POWERS`: what it does to anything (`always`) and to whatever has a trait (`on`), and what goes on in an enemy after a blow (`after`). `wears` is what is loose around a weapon and dragged behind by a swing: leaves, ice, smoke, motes of light (`view/wind/carried.ts`). Without `coat` nothing is drawn on the blade itself |

**Traits** are what makes this work for mixes that nobody thought of: `hard`, `shines`, `glows`, `burns`, `leads`, `lives`, `wet`, each from 0 to 1. An element only knows traits. Fire makes what `glows` hot and turns what `burns` into embers, whether that is a thistle sword or a woolly enemy. So never write the name of a material, an element or an enemy where something is drawn. If a mix looks wrong, a trait or a rule is wrong, and mending that mends all others like it.

**Air without a weapon**, such as a horn, a landing or a shot that rushes by: `airOf(game).burst({ element, x, z, far, at, ends })` (`view/wind/burst.ts`). It draws the ring, the swirls behind it and what they carry, and all of its looks come from `wears` and `air` of the element. `dir` and `half` make it a cone, `inward` a breath, and `air: 0` leaves only what is carried. `body` names an enemy or a boss: the air takes its color, and some of its wool or petals fly along, with or without an `element`. For a claw or a horn that sweeps past there is `airOf(game).sweep(…)`, for a plain ring `.ring(…)` and for a stab `.stab(…)`, with `tintOfBody(enemy, element)` as their color. Use these for enemies, bosses and off-hands instead of drawing rings and wisps of your own.

**An arc in the air is one smooth curve**, and it is over when the blow is. It also begins with the fast stroke: nothing trails a weapon while it is drawn back, held or brought home. A boss whose blades leave air by themselves says which stroke it is in (`stroke`, `view/features/blade-trail.ts`). After a hit the arm draws the blade in and the wrist turns, so whatever goes on following the blade gets a hook at its end. The wind and most elements draw the cut itself and stop with it. Fire remembers where the blade really was (`pack/blaze.ts`), so it stops by itself once the blade is slower than a part of its highest speed (`SLOWS`, `OVER`), and a hit that holds the blade up for a moment doesn't cut it in two. An element with a trail like that belongs into `WAKES` in `pack/edge.ts`, and gets the same. After any change to a swing or a trail run `npm run arcs`: it plays the combo of every weapon in a few seconds and names each arc with a bend.

**Small loose stuff** from something big: `airOf(game).bits?.scatter('dust', …)`, also `ember`, `fire`, `silk` and `petal` (`view/features/bits.ts`). What a hit throws off comes from `mixOf` by itself. Only solid stones and pieces of shell are drawn on their own, because they have edges and a shadow.

**Where an element sits on a weapon:** a weapon with a clear source of its power, such as the stone in the curl of a staff, has the element only there, or all of it looks like a big torch. These are the Wooden Staff, the Silver Wand and the Silver Staff (`CORES` in `pack/stone.ts`). The stone glows on the back too, and in the hand it has a small light and one small thing that the element does. Blades, hammers, bows and shields have the element on what strikes, as before. A jewel on a blade is no source. A new staff or wand needs a line in `CORES`.

**To try them:** the section "Mix anything" of `/?test=feel` has every material on every weapon, all seven elements, also the four that no pendant gives yet, and sliders for the traits and rules that count in what is worn. New ones stand there by themselves. It only changes what is drawn. In the link it is `&mix=wood,frost,…`.

**To see many at once:** `npm run mixes` takes a picture of each mix at the moment of a hit and puts them side by side, in about 3 seconds each:

`npm run mixes -- --weapons "Silver Sword,Silver Hammer" --materials "As made,Wood" --elements "Fire,Frost" --foes "Imp,Grumblehive"`

The names are those on the buttons of the page. `--at 60,120,200` takes several moments of each, `--late 130` waits so long after the hit, `--near 300` goes closer, and `--link "&hit=edge"` adds anything to the address.

## How it sounds

`client/makings/sounds.ts` puts the sound of a blow together from the same descriptions: a swing, a hit, an element and what rings or falls off after it. It asks how long the attack takes and how hard it hits, and gives a list of parts. `client/ui/features/woven.ts` plays them from any set of recordings, and brings those to the same loudness by itself. Every fight sounds like this. In `/?test=feel`, the section "Sounds" has a board for any weapon, element, enemy and length, and `&woven=off` has the sounds from before.

- **Short sounds are never stretched.** They play between 0.78 and 1.28 times as fast (`RATES`). A harder blow goes over from `thump` to `deep`, which is another recording.
- **Air and elements are steady recordings** of 2 to 3 seconds without a beginning or an end. A piece as long as needed is cut out at a random place, and it swells, opens and fades by the rules. Longer than the recording, two pieces lie over each other. So their length has no limit.
- **An element never goes on for less than 0.35 seconds** (`SHORTEST`). Measured on 28 December 2026: in a shorter one the hit covers most of them. Lightning and frost, and life and wind, are the closest to each other.
- A new element needs a line in `VOICES` and a steady recording. A new material or enemy needs nothing, because its traits and pieces say how it sounds.
- What stands in for the elements is made in code (`codedSources`). Recordings that were bought or generated may not lie in this repository.

**A trail shows only on the real slash.** Nothing trails behind a weapon while it is drawn back, brought home or carried over into the next slash, be it air, an element or fire. `slashes` in `client/view/features/combat.ts` is the one place that says from when to when, and everything asks it (`cutOf`, `isSlashing`). For the Silver Staff, whose combo is one long movement, those moments are `CUTS` in `view/moves/storm-dance.ts`. `tests/slash-trails.test.ts` fails if a trail shows while the weapon hardly moves. Bosses with blades do the same through `stroke` (`view/features/blade-trail.ts`).
