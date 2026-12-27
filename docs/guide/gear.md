# Alpha 1.0: gear and roles

Read this before you change anything in the world `gear`: `/?world=gear`, `/?alone&dev&world=gear` to try things without saving, `WORLD=gear DEV=1 npm run try` for a page. The spec and the item list on the task board say what everything should do.

**The switch:** `gear: true` in `ADVENTURES` (`rules/lands.ts`). Rules ask `adventure.gear`, screens and drawing `game.gear`, and a `Feature` with `gear: true` only runs there. **No other world may change.** Its items and recipes are in `rules/gear-items.ts`, and `itemsOf(gear)` and `recipesOf(gear)` leave them out elsewhere.

**Four buttons:** main hand (left click or period), off-hand (right click or comma), boots (Space), pendant (Shift or F). Waits only, no energy. The slots left of the bar show each ability and how long it waits (`client/ui/slot-waits.ts`, told by `ui/features/abilities.ts`): a shade that uncovers the picture, the seconds, and a short glow when it is ready. An empty main hand shows the fist. The round buttons on the right are only there for whoever plays with their fingers, and never show a wait.

**Both buttons at once:** the newest press of left and right click wins at once, and whichever is still held goes on between two swings (`between` in `client/ui/features/abilities.ts`, asked by `combat.ts` beside it). A held off-hand is used again whenever it is ready, except the shield, which stays up or down. A left click drops the Silver Storm Staff's charge without a bolt. While one mouse button is down, browsers send no `pointerdown` or `pointerup` for the other, so listen to `mousedown` and `mouseup` too.

| To add | Do this |
| --- | --- |
| What an off-hand piece or a pendant does | Put `{ wait, use }` into `ABILITIES` in `features/abilities.ts`. The press, the wait and what the slot shows are done. Import only types from there in a file that it imports. The Fire Pendant keeps its own way in `fireball.ts`. An off-hand that lives off the main hand's hits listens to `STRUCK` in `combat.ts`, and `offhands.ts` shows how one swing counts once. Harm it with `harm`, which never sets off `STRUCK`, so nothing runs in circles |
| Something on top of a weapon's blow, such as an element or grudge | Add a function to `STRUCK` in `features/combat.ts`. It is called after each blow that landed, only here. `SWUNG` is called once for each swing after that, also for one that hit nobody |
| What fire, lightning or life does | `features/elements.ts`: the numbers are at the top, `BLOWS` has what each adds to a blow, and `cast` what the pendants throw. `harm`, `stun`, `heal` and `enemiesNear` in `combat.ts` do the rest |
| How lightning jumps, and the zap on whoever it hits | `client/pack/arc.ts` has all its numbers, with sliders in `?test=feel`. Anything new that jumps calls `Effects.leap` and `Effects.zap` (`client/pack/fx.ts`) between the bodies that `middleOf` finds (`client/view/features/cores.ts`), so it lands in the middle of every size and shows in front |
| How an element looks | Only `client/pack/look.ts`. Its settings are final and shared with the effects playground, so ask before you change them. `client/pack/fx.ts` has the effects, `pack/sting.ts` how enemies react, and `view/features/elements.ts` draws what the server tells |
| How a charm or the board changes anything | Never look at the board. Ask `buildOf(adventure, player)` in `features/build.ts`: for each slot its `element`, `efficacy`, `stronger` (Efficacy is already in it), `quicker`, `bigger`, `grudge`, `twice` and `mends`, and `health`, `guards` and `buckled` for the person. |
| Something on top of a heal by a weapon | Add a function to `HEALED` in `features/healing.ts`. `heal` in `combat.ts` only gives health: no grudge, no glow |
| What a piece lends through the Buckle | `LENT` in `features/buckle.ts`. A new weapon or off-hand needs a line there. When a slot has ended its own move, call `borrow(adventure, player, slot, at, dir)`: weapons, shield, dashes and thrown knives (where they hit) do it already. The rule for every pair: finishing a move with one uses the other for free, where the first one hit. A piece with a move of its own, as the knives with their fan, has it in `LENDS` |
| Taking an item out of the game | Remove it everywhere, and give its id, name and what it was made of a line in `rules/gone-items.ts`. `features/given-back.ts` then gives everyone the materials once, from bags, chests and piles. The save keeps the item, so a revert brings it back. Never use the id again |
| What boots do at the end of a dash | `landed` in `features/boots.ts`, which also makes the dash quicker or gives a second one. How much faster people walk in them is `pace` in `rules/gear-items.ts`, which server and browser both give to `Land.stride` |
| Whether numbers still fit together | `npm run balance`: computer players fight the bosses with boards for the level where people meet each boss, by the real rules, in about a minute. `npm run balance -- wartlock 10` does ten fights of that one only. Compare its numbers with each other: people are slower. The aim is 40 to 50 seconds for every group, and each boss a little harder than the one before. The boards are in `scripts/balance/boards.mjs` |
| Something when a shield stops a whole blow | Add a function to `BLOCKED` in `features/combat.ts` |
| Another weapon | Its numbers in `WEAPONS` in `features/combat.ts`, and the item and a recipe in `rules/gear-items.ts`. If it fights like an older one, a line in `KIN` is enough for how it is held, swung and heard (`kinOf`). Otherwise the type checker asks for its swing in `WAYS` in `view/features/combat.ts` and the rest. Then its shape, its squares in `PIECES`, a line in `LENT`, its text and, for long pictures on the patchwork, `client/ui/shaped-art.ts` |
| A weapon's name and what it is made of | First tier: thistle, second tier: silver, in the name, the recipe and the look, because Tobias wants it straightforward: Thistle Hammer, Silver Hammer. Only the Bloom Staff stays as it is. `thistle` in `client/view/gear/worn.ts` draws a thistle's head for a new one. Ids are older than the names: `acorn_maul` is the Thistle Hammer, `willow_bow` the Thistle Bow, `harvest_sickle` the Thistle Sickle and `thorn_sword` the Thistle Sword |
| A weapon of the second tier | As above, and what it does on top of its blows in `features/tiers.ts`, whose waves only hit whoever the blow itself didn't. Each has a combo of its own: its moves in `WEAPONS`, how they swing in `OWN` in `client/view/features/combat.ts` (each one ends close to where the next begins, so change both together; the Silver Greatsword's first two go across as low as the enemies and curl up only past them, see `CURL`, how far it goes back before its smash is `HEAVE`, its tip is kept on the grass by `skimming`, and only `bites` lets a blow go into the ground; its spin is `features/twirl.ts`, where `turnsOf` and `bladeWay` say for both sides how many turns fit into its fixed time and where the blade is, so an enemy is cut just as the blade comes past), and which way they hit in `ACROSS` in `hit-marks.ts`. All are made of one metal, whose name is `METAL` in `rules/gear-items.ts` and whose colors are in `client/view/gear/dawnsilver.ts`. Their ids are older than their names: `moonsliver` is the Silver Sword, `frostfang` the Silver Greatsword, `bellringer` the Silver Hammer, `ramhorn_bow` the Silver Bow, `cloud_staff` the Silver Wand and `edelweiss_spear` the Silver Spear. Names stay plain, because more tiers come later. The Silver Storm Staff (`storm_staff`, `features/storm-staff.ts`) is the one for attacking with lightning. It takes both hands, and its right click goes off when the button is let go: `ui/features/abilities.ts` tells the server when it began to hold, the server measures how long, and `fight.charging` says who is charging for the drawing. A weapon helps you toward an enemy from as far as its `from`, about its reach and 1.25 tiles, and one with `walks` slows you less. The recipes of these are simple ones until there is more to craft with |
| The Silver Spear | It is for both hands. Left: two quick stabs, one with a step, and a bigger one. Right: hold to charge, let go to dash with one, two or three stabs (`RUSH` and `stabsOf` in `features/spear.ts`). Those stabs are moves in `WEAPONS` after the four of the combo, and `then` in `combat.ts` plays them one after another. The dash ends as the first stab lands, and the others follow on the spot, `LUNGE.gap` apart. `LUNGE` in `features/spear.ts` says how far and how fast. The browser bends it to the enemy closest to the aim and stops it in front of whoever is in the way (`dashTo` in `client/fight.ts`), and tells the server how far it goes, which lends that many tiles (`Adventure.lunge`). `holds` keeps the point out until the dash is over, on both sides. The light, the flat body and the streak are in `view/features/spear.ts`, with sliders in `/?test=feel`. In the drawing, `springing` in `view/features/combat.ts` hands the speed of one stab to the next (`sped` in `moves/springs.ts`), and `SLIDES` in `view/people.ts` lets the front hand slide along the shaft. The hold is a real spear guard: side-on, the back hand low at the hip, the front hand ahead of the belly, and no arm across the neck. So `twist` stays below 0 even in a stab, or the front arm has to stretch too far |
| A weapon for both hands | `both: true` on the item. `heldIn` says what a slot holds, `special` in its numbers is the right mouse button, and on the patchwork it takes the squares of both hands |
| What a weapon does that isn't a blow | `CASTS` in `features/combat.ts`, as for the Bloom Staff |
| A piece for the board, or what one does | Its line in `PIECES` in `rules/patchwork.ts`, its text in `client/ui/tips.ts`, and for a patch the stitch that says what it does (`WORK` in `client/ui/features/patchwork-cloth.ts`, otherwise it gets the chain of connectors). A new kind of change also needs a field in `SlotBuild` and a line in `factsOf` in `client/ui/board-text.ts` |
| A number that the board shows, such as a weapon's damage or a wait | The rule itself. `client/ui/numbers.ts` reads it, for the board and the tooltips |
| XP | `gainXp(adventure, player, amount, why)` in `features/levels.ts`, with the amounts in `XP`. Picking up what grows back, harvests, crafting, enemies and the Wartlock give it already. A puzzle needs nothing either: when a thing's `solved` turns true, whoever is beside it gets 50 and everyone else 25. Call `madeMove(adventure, player, thing)` at each move, and the 50 goes to exactly those who made one |
| Someone's level | `levelOf` and `pocketsOf` in the rules, `standingOf(game)` from `client/levels.ts` in the browser |
| Shrines in a new biome | A line in `BIOMES` in `features/shrine-spots.ts` that says where the biome is. Three shrines then come by themselves, also into worlds that people already play in, and the highest level rises by three, up to 10. Where a biome has no tiles, as on the mountain, `at` lists the spots. `SHOW=shrine WORLD=gear DEV=1 npm run try` begins beside one |
| How a shrine looks | The light, its movement and the marks are in `client/view/features/levels.ts`: `WHIRL` is drawn with the paint of Wim (`STUFF` in `wim.ts`), but mint and never with a body, so that nobody takes it for Wim. The stones are in `client/view/shrine/ring.ts`. They break like the ruin's and have the same paint, ahead as pictures: once as each stone stands, and again as it lies in the grass (`LYING`). After a change to a stone or to how it lies, run `node scripts/rocks/paint.mjs ring`. Never draw the lit and the dark mark in the same place, because they flicker: the dark one is only in the picture |
| A tooltip for something that isn't an item | `MORE_TIPS.set('word', () => html)` from `client/ui/tip.ts`, and `data-tip="word"` on the element |
| What puzzles teach or give | `rules/teaches.ts`. Each solved puzzle teaches everyone one recipe: those of `FIRST` in their order, whichever puzzle it is, then any other at random, but no patches before the first Needle. `KNOWN` are there from the start, `FROM_BOSSES` come with what a boss drops, `LATE` wait for the way to the mountain, also where nothing else is left to teach (the puzzle then gives a golden acorn), unless it is the last puzzle, and `ALONG` come together with another recipe. A world whose puzzles are all solved learns new recipes when it opens. Only the chest's garden has a recipe of its own. `teach(adventure, puzzle)` in `features/teaching.ts` picks. A new recipe joins the random ones by itself, so add a puzzle with it: if there are more recipes than puzzles, some puzzles teach two |
| Another puzzle | A line in `EXTRA` or `CAIRN_PLACES` in `features/puzzle-places.ts`. At all stones but the first, every step that is no `warmup` is a puzzle of its own |
| Another board, or another puzzle | One line in `features/puzzle-places.ts`: `EXTRA` for fence gardens, `CAIRN_PLACES` for cairns. Look at the spot in the game too: rocks, vines and what is painted ahead can hide a puzzle. Trees and bushes in front of it are felled by `features/views.ts` |
| What an enemy drops | `DROPS` in `features/drops.ts`. The first of a kind always drops its thing, later ones half the time. `LUCKY` there has the rare finds |
| Something to pick up | `GEAR_LYING` in `features/gathering.ts`, where it lies in `gathering-spots.ts`, and in `BACK_AFTER_MS` how soon it comes back |
| What wakes the Wartlock, and what it drops | `wakesFor` and `prizeFor` in `features/toad.ts` |
| A big creature that nobody walks into | `land.setBodies('its name', circles)`, on both sides. It leaves everyone else's alone |
| Land, such as a new biome | This world has land of its own, `gear-2`: the forest and Hollow with the Seamantis’s glade and the mountain. Add the next one to `LANDS`, built with `withGlade` (`rules/mantis-glade.ts`), or she loses her home, and `withMountain`, and call it `gear-3`, so that saves can go on to it. Read `land.md` first |
| A place on the map, such as a shrine, a boss or a puzzle | One function in `PLACES` in `client/ui/features/map-places.ts`: its spot, icon, name and at most one short line. `boss: true` makes the icon bigger, and `faded` is for what is solved or used up. Every place shows only once someone has seen it. `wanted: true` keeps it at the edge of the small map while it is out of range, as with the closest shrine they have found once they can level up (`shrineFor` in `client/levels.ts`). A new icon goes into `client/ui/features/map-icons.ts`. Mark it also before people can use or fight it |
| Crops that grow wild, and where | `WILD` in `rules/crops.ts` and `features/wild-crops.ts`. On a wide land each area has its own amount, in `features/area-mix.ts`. A new kind comes by itself into worlds that people already play in. How crops look, from the seed to ripe: `client/view/crops.ts`, most of them drawn in `client/view/farm-plants.ts`. `WORLD=wide SHOW=crops npm run try` begins below one of every crop, ripe |
| What grows in planters, how long, and what water does | `CROPS` and `WATER` in `rules/crops.ts`. Planters, garden plots and the pail are in `features/farming.ts`, their shapes in `client/view/planter.ts`. `WORLD=gear SHOW=farm npm run try` begins in a garden, and the test tools can make everything ready. The pail's look, its drops and the scoop follow `FarmingNews`, which everyone hears |
| What people can eat, and what it does | `FOODS` in `rules/food.ts`: one line for each food. Eating is in `features/food.ts` in `rules`, `client/ui` and `client/view`. One food works at a time |
| A character who answers what people type | `askingFor` in `rules/talks.ts`, once for each message. It gives null without a key on the server and after too many messages, so have written words for that too, and a way to judge without Claude. An answer may only pick between things that the rules allow anyway. The moth and the heron do it like this: `rules/folk/talks.ts`, with who they are in `story.ts` and their written words in `written.ts`. Keep their story out of tasks and pull requests |
| How the kind of an item shows | Nothing, for a new item. `client/ui/kinds.ts` works it out from the rules, and `picture()` puts it into every picture: a stitched patch in the shape of its pockets for what goes on the board, a badge with the slot for what people wear, a round medal for keys and what belongs to a boss, and nothing for materials and tools. The order of recipes is in `recipe-order.ts`, and patches have a tab of their own in the bag. `picture(item, false, true)` is without it, where the place says it already |
| How an item looks | Its shape in one of the files in `client/view/gear/`, listed in `client/view/gear-items.ts`. Then `node scripts/items/paint.mjs <id>` paints its bag picture from that shape. **Not for patches:** their pictures are drawn, small felt figures with a face, so painting one again would replace it. What people wear has a second picture like that in `client/ui/items/cloth/`, for its copy on the patchwork and nowhere else (`clothUrl`). A long weapon also needs one lying flat, handle on the left, in `client/ui/items/parts/`, and its line in `LONG` in `client/ui/shaped-art.ts`. How it is turned for that is in `scripts/items/poses.ts`. Charms have a small gold ring, connectors a teal band, pendants share the gold drop, and materials have none of these, so that people see what kind an item is |

## Tank, healer and damage

- **Grudge** (`features/grudges.ts`): every enemy keeps a number for each person and goes for the highest. Damage and healing add to it by themselves, through `resent` in `combat.ts` and `heal` in `healing.ts`. Shield, board and pieces change how much. The numbers are in `GRUDGE`. Never set `imp.target` yourself here: ask `grudgesOf(adventure).against(id)`.
- **Taunt** (`TAUNT`, same file): for 4 seconds nothing else counts. The latest one wins.
- **The red line** flashes from an enemy to whoever has nearly caught up, and is solid for the second before it turns. Nothing else shows who is after whom.
- **Shield** (`GUARD` in `features/shield.ts`, the rest in `guard.ts`): right click raises and lowers it. Raised less than a second before a blow, it stops all of it, after that half. To balance it, change only `GUARD`.
- **Blows that a shield can stop** go through `hurtPlayer(…, foe)` with the enemy's id. Without the last argument nothing stops them, which is right for poison and fire on the ground.
- **Life steal:** a Life Pendant attached to a main hand gives back part of the damage of its blows, with a limit for each second (`LIFE.steal` in `features/elements.ts`). Nobody casts it, so it shows only a firefly or two on whoever is healed. The beam is for heals that someone casts. A combination should join what both things are for, as here, and not add a second effect beside the first.
- **The Life Pendant's spell** only heals (`lifePendant` in `features/elements.ts`). It goes to whoever someone points at, friend or themselves, if they are hurt and in range, and otherwise to whoever has the least of their health left. An enemy under the mouse counts as nobody. If nobody is hurt, it stays ready. `app.pointedAt` is the friend with the line around them, also one that a finger tapped a moment ago.
- **The Bloom Staff's beam** starts with one press and stops with the next, with no wait in between. The browser asks for one cast after the other (`channel` in `client/fight.ts`), and the beam stays on whoever it began on until they are gone or out of reach (`Kept` in `features/healing.ts`). How it looks is in `client/view/bloom-beam.ts`. `/?test=bloom` opens it with two friends to heal.
- **The ethereal sword** is only to try, with `?alone&dev` and the button "Try the ethereal sword": a Life Pendant fully melded into a main hand (`ETHEREAL` in `features/combat.ts`, `ethereal` in `SlotBuild`). It does little damage, pushes nobody, and heals every friend it touches. No item gives it yet.
- **Glow** (`features/glow.ts`): 40% more damage for 4 seconds for someone who was healed by a friend's weapon. Multiply new kinds of damage by `glowOf(adventure, player)`.
- **Bosses:** everything in `bosses/boss.ts` already goes for its biggest grudge, obeys taunts, and is shaken by a clean block. A new kind only needs a number of its own in `BOSS_IDS` (`grudges.ts`), and `fight.boss.name` in the browser must be the same word. `pick()`, for several blows in a row, still takes anybody, unless somebody taunts. Any other `Foe` can do the same with a `mind`, as the Wartlock does in `toad.ts`. The Wartlock's health here is in `TOAD.gear`.
- **Drawing:** `client/view/features/guard.ts` and `healing.ts`. The shield of light and the fireflies are the ones in `client/pack/`. To use fireflies, push a function to `elementsOf(game).life` that draws with the effects it gets.

## The patchwork board

**It begins with the Needle**, which the Seamantis throws to each person who beats her for the first time (`gifts` in `bosses/seamantis.ts`). `canSew` says whether someone has one, in the rules and in `client/sewing.ts`. Until then:

- There is no page "Patchwork" and no tab for patches, and tooltips leave out every sentence with "attached". What people wear works as it is, through the slots.
- Puzzles teach no patches. The first Needle in the group brings `WITH_NEEDLE` (`rules/teaches.ts`), and one patch more for each puzzle that had nothing left to teach. If all puzzles are solved, it brings all the rest.
- Patches that people win early wait in the bag, and pockets from levels are saved up.
- Whoever had beaten her or used their board before there was a Needle gets one when they join (`makeUp`).

The ready-made boards of the test tools give a Needle too, and "+1 Needle" gives only that.

The page "Patchwork" in the bag. Players only ever read "patchwork" for it, while the code calls it the board. `rules/patchwork.ts` has all its rules and changes nothing, so the browser can show what a move does before the server knows of it. `settle()` turns any board into one that can be: only what someone has, everything they wear, and no more pockets than `pocketsOf` says. What doesn't fit goes back in the bag. `work()` says what every arrow does.

- What people wear lies on the board itself and never in a pocket. Charms, hearts and connectors lie in pockets, except for the Buckle.
- Putting a weapon on the board wears it, and wearing one puts it on the board. `gear.ts` still says what is worn.
- R or the scroll wheel turns a piece, and F turns over one that has `over`: in hand, or what the mouse points at.
- Nobody changes their board or their gear until 6 seconds after their last blow (`inFight` in `features/patchwork.ts`).
- `buildOf` gives the same object until something changes, so it is fine to ask at every step.

- **Patches lie between pieces.** Most charms join the piece behind them with the piece in front (`sewn` in `PIECES`), and most have a cost, so that where something lies is a choice:

| Kind | Which | What it does |
| --- | --- | --- |
| `pull` | Quick Feather, Twin Cherry | The front gains, the piece behind pays (`PRICE`): a main hand 25% of its damage, anything else waits 1.5 times as long. One piece pays for one patch at most |
| `moment` | Queen Bee, Firefly, Balm Leaf | When the piece behind is used, the one in front gets something once. `features/between.ts` runs it, with its numbers in `MOMENT` |
| `push` | Bramble Thorn | The front gains, and what lies on its left is hurt: gear pays, a patch stops |
| `area` | Beehive, Hot Coal, Sunflower | Something for everything within `REACH` steps. The Coal stops patches that touch it. The Sunflower only reaches the patches that touch it |
| `spread` | Hearts | Health, a quarter less for each other heart within reach |

- **Nothing may run away.** A moment never sets off another moment, each patch rests for `MOMENT.every`, bonuses of one kind add up, and `SOFT` halves what goes over +100% and stops at twice as fast. `tests/between.test.ts` tries boards that point in circles. Keep it so for every new patch.
- **Efficacy multiplies whatever something does** and never what it costs. All bonuses to one thing add up, `SOFT` halves what goes over +100%, and then it multiplies once.
  - On gear it is `efficacy` in `buildOf`: damage and healing, Burn and what else an element adds, and how long Stun, Taunt and a glow last. Not range, Speed or cooldowns. `stronger` already includes it, so use `efficacy` by itself only for an effect that `stronger` doesn't touch, and never both.
  - On a patch it is `much` in `work()`: all it gives, also Speed, range, Grudge, health and what it does on trigger. A new kind of patch must multiply by `muchOf(id)`.
  - Nothing that only happens or doesn't gets more of it: the Buckle, Twine, Forked Twig, Root Knot and Twin Cherry. Patches that give Efficacy to patches, the Sunflower and the Beehive, never get any, so nothing runs in circles (`scales`).
- People may lay as many of one patch as they have, except for the Buckle (`mostOf`).
- Twine, the Forked Twig and the Raindrop pass on or copy these patches too, the Raindrop with their cost.
- Every cost shows on the board without a tooltip: a red arrow at whatever pays, and a red X on a patch that is stopped.
- When a patch changes its shape or its rules, boards that people have stay as they are where that still fits. The rest goes back in the bag by itself (`settle`), so nothing is ever lost.
- `WORLD=wide SHOW=between npm run try` begins with boards and fights to try (`features/between-try.ts`).
- A charm that would do nothing for a piece isn't attached to it: its arrow stays gray and takes none of the piece's arrows. `helps` in `rules/patchwork.ts` decides that, for example for the Leather Boots, which have no damage without a pendant.

**What it is:** magic cloth that copies what you wear. The real thing is in its slot, its sewn copy appears on the cloth by itself (`settle`, and `greet` shows it), and patches around the copy give the real one power. So everywhere else items look real, and only patches, which are for nothing but this, are cloth in the bag too. All words about it tell this story.

**How it looks:** woven patches on cloth the color of dusk, with a hem of light, in `client/ui/features/patchwork-cloth.ts`. `WORLD=gear SHOW=board npm run try` begins there, with nearly everything on it. Nothing on it is only for show:
- The canvas stays blank. Its light is only at the hem, around the copies and in a few small motes that rise (`GROUND`, `auras`, `MOTES`). Lights that meet melt together and never add up.
- **It has to stay fast and calm.** Cloth is a small picture that repeats (`weave`), light is drawn as lines (`halo`) and what steps back gets a veil: CSS filters on pieces, and thousands of drawn threads, made the page slow. `draw` only touches what changed, and a drag draws once for each square. Behind the open bag and the workbench the world goes on, but isn't drawn (`covered` in `view.ts`).
- The spaces for patches are one plain, light cloth with a single stitch around all that touch (`linen`), so that the only edges on it are those of the patches and people see at once which are one space and which are two. The lines between spaces only show while something is in hand that goes there.
- Pointing at things never moves or resizes anything: the columns and the line below the field (`--told`) keep their size, and while something is dragged no card on the right gets smaller.
- The kind of stitch says what a patch does: zigzag is stronger, slanted is faster, crosses are health and so on (`WORKS`). A card beside it explains them.
- The color of a patch's thread and cloth is the slot of the gear that it helps right now, and gold is for the person. A patch that does nothing is gray.
- An attached patch and its piece become one cloth with a sewn seam (`seam`), not something laid on top.
- Outlines are a soft brown, thinner than the ink elsewhere (`LINE`).
- Pictures stay inside their own squares. `client/ui/shaped-art.ts` draws those that aren't a square: the Twin Cherry, the Forked Twig, the Thistle Sickle, boots and long weapons.

**The words for patches.** Each means one thing. Use these everywhere, also in tooltips, and no others:

| Word | Means |
| --- | --- |
| patch | Whatever lies in a pocket: a charm, a connector or a heart |
| attached | The patch's arrow points at a piece that people wear, and the arrow is gold. Not "touches" |
| Attached ability | What that piece does with its button: left click, right click, Space or Shift |
| Triggered by | The name of the green arrow, only where the arrows are explained |
| On trigger | What a triggered patch does: "On trigger: +60% damage with the next Thistle Sword Combo". Never say what triggers it, because its green arrow shows that. The word itself is explained in `client/ui/words.ts` |
| on hit | Each time a main hand hits an enemy, or heals |
| damage, healing | Each with a number or a percentage: "+20% damage and healing" |
| Efficacy | Everything good that a piece or patch does is stronger, also healing and how long Stun lasts: "+15% Efficacy". Never for damage alone |
| Speed | Swings are faster and cooldowns shorter: "+20% Speed" |
| range | How far and how wide: "+30% range" |
| Grudge | A number that each enemy keeps for each person. It attacks whoever has the most: "+40% Grudge". Never "enemies go for you more" |
| You: | For the person and not for one piece: "You: +15 health" |

- **A patch's own text** is its rows (`client/ui/rows.ts`): its bonus, or "On trigger:" and what that brings, and its penalty in red, each with the real number. `about` in `tips.ts` is only for what the rows don't say.
- **What it does right now** is said once it is attached, by `client/ui/board-text.ts`, in the same rows with the names of the gear. That shows beside the board, in the tooltips of both pieces, and before you let go of a patch.
- **No two patches do the same.** The Acorn Rattle changes the Grudge of one piece of gear, and the Bluebell protects you and friends beside you (`SHELTER` in `features/combat.ts`).

**To try things** (`?dev`): "Patchwork: Tank" and so on lay a whole board for level 4 and give you its pieces. "Patchwork: every piece, 11 pockets" gives everything there is. The extra pockets last until the world restarts.

## Tooltips

Simple, easy to read, and nothing more than people need. All texts are in `client/ui/tips.ts`, and `client/ui/tip.ts` shows them for anything on the screen with `data-tip="<item id>"`. A panel of its own can use `tipText(item)`. Places on the map use the same tooltip. Don't build a second one.

1. **The name.**
2. **What it is:** its slot and button, or "Charm · 1 pocket".
3. **What it does,** exactly and with numbers. What it is good for stands in `GOOD_FOR` in `tips.ts`, for where people pick what to craft, and not in the tooltip.
4. **Its numbers,** as a table, for what people wear and for seeds. `client/ui/stats.ts` reads them from the rules, always in the same order and with the same names, and shows how much better or worse each is than what you wear in that slot. The workbench and the bag's recipes show the same. For something that people wear, these are the real numbers with everything attached to it: the last hit of a combo shows its whole damage, burn and pendant included, and what changed is green, or red if it got worse. `client/ui/numbers.ts` works them out, also for the board, and `tests/shown-numbers.test.ts` compares some of them with what the game does. When a pendant or patch does something else than before, change it there.
5. **What else it does:** at most two more short sentences.
6. **"Only one fits on your patchwork"** for whatever has a `most` in `rules/patchwork.ts`, by itself. That is only the Buckle now.
7. **What people make from it,** which `usesOf` adds by itself.

- **An item says only what it does by itself.** What another item does to it stands on that other item. The pendant says that an attached sword burns enemies, and the sword says nothing about pendants. Otherwise every tooltip gets long.
- Every item needs a text: the type checker asks for it.
- Always the same words: health, damage, healing, speed, range, cooldown, Grudge, attached. What each means is under "The words for patches". Seconds as "4 s".
- **The game's own words** (Grudge, Taunt, Perfect Block, Stun and so on) are explained in one place, `WORDS` in `client/ui/words.ts`. Every tooltip underlines them by itself, and holding Control or C, or tapping one on a phone, explains them. A panel of its own calls `withWords(html)`, or `underlined(html)` where there is no room for the explanations. A new word like these needs a line there. Everyone walks with W, and Ctrl+W closes the tab, which no page can stop: the browser is made to ask first.
- Say what happens, not how it works inside. No story, no "allows you to".
- Leave out what people see anyway, or learn by using it once, such as that the shield slows them down.
- If three sentences aren't enough, make the item simpler, not the text longer.
- Read a number from the rules, also inside a sentence. Don't type it.

**The first workbench:** in the world with gear it is crafted anywhere, straight from the bag (`byHand` in `rules/features/crafting.ts`), and everything else at a workbench. Its card is first among the recipes until you have put one down. What it needs and the button that makes it only open once someone clicks that card. Whoever makes one gets no free one with the first puzzle.

## Mining

Rocks (`ore_rock`) that people break with a pickaxe, only in worlds with gear. Tobias tried several ways and chose this one: **all of it is timing.** Hold the mouse, a finger or E anywhere at a rock, and let go when the closing ring is in the band. The gold middle is a perfect hit. Nobody aims.

- **The numbers** are in `rules/mining.ts`: what a rock gives and when it comes back (`ORES`), the pickaxes (`PICKS`), how exact people have to be, and the chances of a rare find. `rules/features/mining.ts` decides everything. The browser shows your own blow at once and the server's word follows.
- **A harder rock** (stone, amber, silver) takes more blows and closer timing, and has a lower chance of something rare. A better pickaxe and good blows in a row make it faster. The best pickaxe in the bag is used by itself, and none wears out.
- **Bad timing** only costs time and stamina. When fewer than 60% of the blows were good (`WHOLE`), the pieces are chipped and there are fewer.
- **A rare find comes on top of what a rock always gives,** never in its place, and the usual pieces lie in sight until it is in the bag. Each rock has one rare and one extremely rare find (`FINDS`), always a bit of a gem or mineral. Perfect hits, a better pickaxe and Clover Boots make both likelier. Strong gear takes the rare ones, so with an Amber Pickaxe about one in 6 plain, 10 amber and 13 silver rocks has one. The extremely rare ones are for very strong recipes, which don't exist yet.
- **Everyone who helped** gets all of it, and has their own chance of a rare find.
- **In reach, people strike from wherever they stand,** also from behind a rock. Nobody is walked around to a side of it. Only a press from out of reach walks there first, and stops at the closest spot. The place that glints is on their side of the rock.
- **While someone swings,** they and the camera stand still until they let go. Nothing there may jitter.
- **Where rocks stand** is `rules/features/mining-spots.ts`. Silver is only on the mountain, on spots that were looked at one by one. Amber begins about 95 tiles from where people arrive (`from`), because Tobias wants the beginning to be about stone tools. After a change to where amber stands, raise `LAID` in `features/mining.ts`, and saved worlds get it too.
- **Amber comes only from rocks,** never from the ground, a chest or an enemy, because Tobias asked for that. Any pickaxe breaks them. So nothing that people need before they get that far may take amber, nor oak, which takes an Amber Axe.
- **How it looks and sounds** is in `client/mining/`. An "+2 Stone" line and new recipe cards wait until the pieces have reached you (`client/arriving.ts`).

`WORLD=gear SHOW=mining npm run try` begins between one rock of each kind.

## Cutting wood

Every tree of the land but the giants can be felled with an axe, only in worlds with gear. Tobias tried several ways and chose this one: a light swings past the trunk like a pendulum, and one press is one blow.

- **Beside a tree only E shows.** The light starts with the first press (E, a tap or a click on the tree) and every one after that is a blow. It goes when people walk off or do nothing for 8 seconds, and never comes by itself.
- **The light** keeps its speed until a blow lands and then gets a new one by chance, so there is no pattern to learn. About three in ten are slow and golden, and those blows count more. It stops the moment you press, exactly where the last picture showed it. The gold part of its track is exactly how far a blow is perfect. Bad timing only costs time.
- **The numbers** are in `rules/chopping.ts`: trees (`WOODS`), axes (`AXES`), how much a blow cuts (`workOf`) and the chances. `rules/features/chopping.ts` decides everything, and also that nobody strikes faster than the light swings.
- **Three levels by kind:** green trees need any axe, the purple trees of the Hollow the Amber Axe, and the white birches of the far Birch Grove the Silver Axe. The ids `birch`, `oak` and `redwood` in the code are older than that and are saved with the items: `birch` is a green tree, and `redwood` a birch, whose finds are `red_cone` (Birch catkin) and so on. Each axe is made from the wood of the level before. The best axe in the bag is used by itself.
- **Finds fall out of the tree with each blow,** on top of the wood (`FINDS`, four kinds for each tree, from uncommon to extremely rare, and a second rare one in the purple trees, the Four-leaf clover in `SECOND`). `ODDS` is for a whole tree cut with ordinary blows and `oddsOf` shares it out by how much a blow cut. A stronger axe and a perfect blow add more than that share, so that fewer, harder blows are never worse. Recipes take the uncommon and rare ones. The very and extremely rare ones are for recipes that don't exist yet.
- **What recipes take of them:** nearly all silver gear takes one or two, and two-handed weapons and the spear several. When you change `ODDS` or a cost, look at both together: a silver weapon should take about 5 to 15 minutes to gather for. The Silver Axe must never take a find from birches, which only it cuts.
- **The browser shows a blow before the server has answered.** `expects` in `client/chopping/chopping.ts` is what the server last said plus the blows it hasn't answered. Never add a blow to anything else: in a world of your own (`?test`, `?alone`) the answer comes within the same call, and a blow that counted twice made trees look done one blow early.
- **You strike from wherever you stand** in reach, and nobody is walked around the tree. The tree always falls away from where you stand.
- **Everyone who helped** gets all the wood.
- **Only felled trees cost anything.** `treesOf(land)` finds the trees that the land has anyway, so there are no things for them. The felled ones are in the land's own list and, with the time when they come back, in the note `chopping:down`. What is felled for another reason (`features/views.ts`, a base) isn't in the note and stays away. A tree waits while someone stands there, and never comes back where people built.
- **Trees that can't be cut:** the giant trees (they are meant to stay, and any that were felled before stand again when a world opens), those within 2 tiles of closed brambles (`isHeld`), because they are part of that hedge, and the firs of the mountain, which the rules don't know one by one. `tests/lands.test.ts` cuts every other tree and looks whether a closed place opened.
- **How it looks and sounds** is in `client/chopping/`. While a tree is cut, the forest itself draws it leaning, parted or as a stump (`hold` in `view/forest/forest.ts` and `view/areas/things.ts`, `held.ts`), and `trees.ts` adds the cut and the leaves.
- **Axes and pickaxes** lie over the shoulder on the way (`SHOULDERED` in `view/people.ts`), and both hands hold them in a swing (`second` in `Blade`).

`WORLD=wide SHOW=chopping npm run try` begins beside a green tree with a Stone Axe. `AT=503.4,88.1` is beside a birch and `AT=233,249.6` a purple tree. `chopping-silver` has the Silver Axe, and `chopping-uncommon`, `-rare`, `-superb` and `-epic` shake out such a find with every blow.
