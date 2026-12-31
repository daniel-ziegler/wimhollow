# How people move

Read this before you change how a person moves, or when you want to see a movement picture by picture.

**On trial:** `/?test&show=moves&wear=thorn_sword,leather_boots` shows walking and the dash in two ways, and the sword's three swings in four, side by side, at full speed or slower. Everyone in the game still moves as in "Today" until one way is chosen. `ways` in `client/view/moves/ways.ts` says who moves in which way, and only that page fills it in.

| Way | File | What it is |
| --- | --- | --- |
| Today | `CUTS` in `client/view/features/combat.ts` | Three poses for each swing, and one clock for the whole body |
| Springs | `moves/springs.ts` | Today's swing as the goal, which each part follows with a weight of its own. The Silver Spear moves this way in the game. Between its quick stabs the body follows softly (`CALM`), because Tobias found it jerky. `offGround` in `view/people.ts` keeps both of its ends above the ground in any pose, and its white line is worked out from the spear as it is drawn (`view/wind/thrust.ts`) |
| Key poses | `moves/poses.ts` | Five to eight poses for each swing, each with its moment in milliseconds. `AFTER` lets some parts come earlier or later |
| Animator's clips | `moves/clips.ts`, `clips-data.ts` | Read off KayKit Character Animations 1.1 by Kay Lousberg (CC0), squeezed so that the blow lands when the rules say |

**Walking, stopping and the dash** of everyone in the game are in `moves/gait.ts`, and the same page shows them beside the way from before. Springs carry starting, stopping and landing, and the dash has drawn poses (`DASH_KEYS`). `walkAll` gives everyone theirs, and `GAITS.on` is off only to compare. How calm it is stands in `CALM_WALK`, with sliders under the boots. Stopping never swings past its end. `raised` keeps the walk off an arm that punches, throws or eats: any new pose for empty hands goes through `arms` for that.

All of the swings give a `Body` (`moves/body.ts`): the parts there are to move, now also the weight over the feet, each foot, the head and the free arm. When a blow lands is up to the rules, never to the drawing.

**In the game already:** the Silver Staff's combo is one curve through the keys in `moves/storm-dance.ts`, over all five swings (three slashes to and fro, the third the biggest, then a spin of the whole body, and one long sweep out of it, which is the strongest), so that nothing stops between them. In that spin `spin` plus the twist of the body has to rise without a stop, and `slide` lets the hands slide down to the end of the staff. A combo with another number of hits also needs its list of pauses in `client/fight.ts` (`STOP_OWN`: every hit, the special, and beating one) and its place in `held.moves` in `features/combat.ts`, or a hit plays no movement at all. How the staff turns isn't in the keys but in `goAt`: for each hit in `BLOWS` a swell that is highest as it lands, and after the fourth it stays where it ran out, drifting only slowly (`TURNS.drifts`, with a slider), while the body already turns away from it, until the fifth whips it around. The first three swing back the way they came, as the last sweep does, so the body can wind up, go ahead and pull the staff behind it. Before each of them the staff still draws back slowly (`DRAWS`), and the whip itself is short (`rises` and `falls`): Tobias wants the time in the windup and the recovery, and never a faster attack. How high follows from where the staff has to point then, so two hits need enough time and angle between them. The body goes ahead of it before each hit. All five hits are with the crystal, as Tobias wanted. The staff is long behind the hands, so hold them well away from the body (`far`, `slide`), or its back end goes through the robe. When a swing goes another way, change `BLADE_WAYS` and `ACROSS` in `makings/ways.ts` too. Its clock is the `time`s in `WEAPONS` added up (`BEGINS`): change both together. Only a first slice out of standing still begins as a cut in `features/combat.ts`. All of it is one closed round of `ROUND` milliseconds, which has to be the `time`s of all five together: the last sweep runs on behind them into the first slice of the next round, if a press comes within `GOES_ROUND` after it. `EVEN` rounds off every number of the keys, and so the arcs. Each swing takes over the place and the speed of the one before, its trail reaches back into that, and whoever stops lets it run out. `GOES_ON` in `client/fight.ts` lets it creep on through its hits, so that they are felt but nothing stops.
**The right click of the Silver Staff** is in `moves/storm-charge.ts`: how they wind up in five steps, and the kick that throws them around once. How far it is charged is shown by `view/features/charge-marks.ts`, as a bar over the head, which Tobias chose. `&charge=staff` or `&charge=orbit` in the address shows the other two ways in `CHARGE_LOOKS`.

**To see it:** `npm run film` puts pictures from exact moments side by side, one row for each way, in `/tmp/film/`. It takes about 40 seconds.

- `--swing 2 --at 40,60,80,100` looks closer at one swing. The times are milliseconds after it began.
- `--who "Today,Key poses"` takes only those rows.
- `--do steps.mjs` films anything else: that file has `export default async ({ page, tick, strip, named, out }) => { ... }`. `await tick(100)` lets a tenth of a second pass, and `await strip(path, [{ title, box: { x, y, w, h } }], [0, 50, 100])` takes the pictures.

## Does it jitter?

**Run this after every change to how something moves:** `npm run build && npm run shakes -- --weapons willow_bow,moonsliver`. Without `--weapons` it plays all of them in about a minute and a half. It holds the button, clicks slowly, uses the right click, walks back and forth, turns, dashes and swings while walking, and writes down where the body, head, hands, feet, scarf and weapon are in every picture.

- **"jumps"**: a part went much further in one picture than in those around it. Something was switched and not carried over: an angle that took the other way around, a direction that flipped, an easing that starts at full speed.
- **"shakes"**: it went back and forth within a few pictures.
- **"IN THE FACE"**, **"IN THE COAT"**: a drawn bow went into the face, the hood, the clothes or the feet.
- The numbers are in the figure's own units, which is 42 tall, and the time is counted from the start of that act. Under 3 nobody sees it. The short stop of a heavy weapon as it hits shows up as a jump and is meant.
- `--acts "swings,walking"` plays only those, and `--again` reads the last recordings again. They are in `/tmp/shakes/`, one list of places for each picture.

- **Dashes and swings:** `dash into swings` and `dash into right click` go from one into the other, also away from the mouse, and `all around` swings in all eight directions. Between the two, `gait.ts` lets the body lean only as far as the further one asks for (`leans`). Never add the two up.
- **Turning around for a blow** is in `pivot.ts`: from the click on, also while a dash still carries them the other way, head first, and the same way around as the blow goes. The blow itself is never later for it. `?test=feel&pivot=today` is the way from before.
- **"IN THE GROUND"**: how long and how deep something held or worn was below the grass. In `resting`, `walking` and `turning` that should be nothing, apart from the blow that `resting` begins with. `clears` in `people.ts` tips everything up just as far as it needs, except in a blow (`strikes` in the pose) and except a bow in the hand, so a new weapon needs nothing of its own. If one is tipped a lot, give it a better place in `wornAt` or `HELD`.

**A weapon between the back and the hand** (`person.drawn`, 0 to 1, in `people` in `view/features/combat.ts`) never stays there. Attacks draw it and something from the bar puts it away, and either can be broken off at any moment, as when someone only taps the Wooden Staff's beam. Then it goes on into the hand by itself. `npm run holds` stops every weapon halfway and looks.

What caused it before, so that it doesn't come back: something eased with `x += (to - x) * share`, which starts at full speed (`turning` in `game.ts` speeds up first), an angle worked out from a direction that passes through 0, a part that hangs on another but was moved as if that one stood still (the scarf, `cloth.ts`), and a turn that picks its shorter side anew in every picture (`turnedOn` in `people.ts`).

## The throw of the Wooden Sickle

One movement from drawing back to the catch.
- **The body** is in `view/moves/hurl.ts`: the throw as keys for each part, then `awaiting`, where the arm stays out, follows the sickle and gives way as it lands.
- **The flight** is in `view/sickle-flight.ts`. It is the same sickle as in the hand, put somewhere else (`flying` in `people.ts`), so its element comes along. It must leave with the turn that the swing gave it, and arrive turned as the hand holds it, or the throw falls apart into two movements.
- **What it leaves behind** is drawn along the loops of its blade (`coils` in the same file) with what an element makes of a slash that flies (`pack/flying-slash.ts`), and what an element tears off as wisps winds around its way (`smoke`). Nothing in it asks for the weapon's look, so a new element shows by itself. It never turns more than 83 degrees from one picture to the next (`SEEN`): its two ends look alike, so beyond a quarter turn it seems to go backwards. On a slow computer it therefore spins slower.
- **The hits** are small ones, two for everyone it passes on the way out and two on the way back, and one more each time for every 25% of attack speed (`cutsOf`). By themselves they do little damage, but whatever works with each hit (stacks, patches) gets all of them. Only the first of a pass staggers and counts for an enemy's temper. Each hit shows a cut of its own (`shows` in `view/sickle-flight.ts`), drawn as the sickle passes on this screen, and the sickle spins faster the more hits there are.
- **With Shadow** each hit brings a shadow of its own, from any side, to whoever was hit (`apart` in `Struck`, `way` in `EchoNews`). It needs no 10 stacks and doesn't go to the enemy with the most, unlike the one that copies swings. Beyond `COUNT.most` at once in `view/features/echoes.ts` it is one more cut in the air.
- **The way** is `flyOn` in `rules/features/right-clicks.ts`, for the rules and the drawing alike. `THROW.bow` is how far it curves. Up to 0.6, whoever is straight ahead is hit both ways, and whoever stands half a tile beside that mostly once.
- **What it leaves behind** is drawn along the loops of its blade (`coils` in the same file) with what an element makes of a slash that flies (`pack/flying-slash.ts`), and what an element tears off as wisps winds around its way (`smoke`). Nothing in it asks for the weapon's look, so a new element shows by itself. It never turns more than 83 degrees from one picture to the next (`SEEN`): its two ends look alike, so beyond a quarter turn it seems to go backwards. On a slow computer it therefore spins slower.
- **The hits** are small ones, two for everyone it passes on the way out and two on the way back, and one more each time for every 25% of attack speed (`cutsOf`). By themselves they do little damage, but whatever works with each hit (stacks, patches) gets all of them. Only the first of a pass staggers and counts for an enemy's temper. Each hit shows a cut of its own (`shows` in `view/sickle-flight.ts`), drawn as the sickle passes on this screen, and the sickle spins faster the more hits there are.
- **With Shadow** each hit brings a shadow of its own, from any side, to whoever was hit (`apart` in `Struck`, `way` in `EchoNews`). It needs no 10 stacks and doesn't go to the enemy with the most, unlike the one that copies swings. Beyond `COUNT.most` at once in `view/features/echoes.ts` it is one more cut in the air.

## Swings that whip

`view/moves/whip.ts` moves everyone in the game, for the weapons in `WHIPPED`. `/?test=feel&whip=off` shows the swings from before. It takes a weapon's own cuts from `combat.ts` and changes three things:

- **Whippy:** hips, chest, arm and blade set off one after the other (`LEADS`), and the hand goes ahead of the blade (`LOOP.drag`). The slider "Whip of the new swings" moves all of it.
- **Connected:** every part leaves a strike as fast as it came, and goes to where the next strike begins in one curve. The blade turns around in a loop.
- **Snappy:** the strike itself is the cut from `combat.ts`, at the same times, so hits land as before.

**How quick a cut is:** `SNAPS` in `view/features/combat.ts` makes the cut of a blow shorter without changing when it lands or when the next begins, so attack speed and damage stay. The windup and the recovery get the time. Measure `BLADE_WAYS` again after changing it.

**How calm an attack is:** `CALMER` beside it says for how much longer each blow is drawn back and rests, on top of the cut as it was drawn. `contact` and `time` in `WEAPONS` already hold that time, so change both together. Two sliders on `/?test=feel`, Windup and Wait, move it for all swinging weapons at once (`RHYTHM` in `swing-knobs.ts`), and the time of a combo with what is worn stands below them. Patches make it quicker.

`npm run paths -- --weapons moonsliver,frostfang` draws the way of the tip through the whole combo, before and after, into `/tmp/paths/paths.png`: slow is blue and fast is red, and the red ring is the hit. Below are the speed of the tip (red), the body (green), the arm (blue) and the blade (black). A good strike is one clean arc with one peak. A corner between two strikes is a kink, unless it is dark blue and tiny.

**A light weapon that comes down from above** isn't given the timing of a heavy one (`slams()`, for the Silver Greatsword and the Thistle Hammer): the Wooden Sword got worse with it. It has `hangs` instead (`BEST` in `features/combat.ts`): the blade flows out of the slash before, is drawn back until it hangs still, and falls on its own arc, with its own timing. The body stays upright for it (`lean` near 0, which would tip the legs too) and only the chest arches (`bend`), while the blade goes back much further than the arm (`FURTHER`): Tobias wants every overhead blow so. How far that arc leans to the side (`FURTHER.tip`) also decides whether the camera sees its trail from the edge.

**A weapon on the back rests on the robe or the scarf**, because the Wooden Sword's sheath seemed to float behind people. `LIES` in `client/view/people.ts` has a place of its own for each weapon, since a thicker one lies further back. Whoever adds a weapon or changes the shape of one gives it a depth there, and looks at it from the side, standing and walking, with the pointed and the long hood and with an outfit. In a dash the hood flies over it for a moment.
## Knocked out

The last hit throws people onto their back. `client/view/moves/knockout.ts` says how they fall, lie and get up on the spot, as poses by the milliseconds since the last hit. `slips.ts` beside it is the weapon that slips from the hand and comes back. `view/features/revive.ts` decides whose turn it is, and has the way back with Wim. How long all of it takes is in the rules (`FALLS` and `REVIVE` in `rules/features/revive.ts`), so a change of the look never keeps anyone out of a fight for longer.
