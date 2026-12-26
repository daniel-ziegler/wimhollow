# Working on Wimhollow

Several people change this game at once, each with their own Claude. Keep changes small, and open a pull request for each.

**All work goes to the branch `prototype`. Nobody merges to `main`**, because people are playing through the game there and every merge to it interrupts them. The full addresses are on the task board, not here, because this repository is public.

| Branch | Address | Who it is for |
| --- | --- | --- |
| `prototype` | The live game's address with `prototype-` in front: `prototype-wimhollow.….workers.dev` | Where new work comes together and is tried. It has worlds and saves of its own |
| `main` | `wimhollow.….workers.dev` | The live game, with the playthrough. It stands still until Daniel, who runs the project, says to bring `prototype` over, see "From `prototype` to `main`" |

**The branch isn't the world of the same name.** In the code, `prototype` is also the name of the one world at the plain address (`HOME` in `rules/lands.ts`), on both branches. The playthrough on `main` is saved under that name. Never rename it.

Merging to `prototype` updates its address about a minute later, and everyone trying things there reconnects by themselves. The old page fetches the new one while people play on, and then changes to it behind a picture of the world (`client/still.ts`, `public/still.js`). A break is only mentioned after 2.5 seconds. Fights and enemies start over, because they aren't saved.

`npm run dev` runs the game at http://localhost:8787 (family code `local-test-code`). **F2** shows the frame rate and copies a report with position and corrections. On a phone, add `?stats` to the address.

**Dev mode:** add `?dev` to the address to see **Test tools** and **Chop and decorate** (`/?alone&dev` to try things without saving, `DEV=1 npm run try` for a page made for trying). Without it nobody sees them. Put any new button that is only for making or testing the game behind `DEV` from `client/ui/features/screen.ts`. It only hides buttons: the server's rules don't check it.

**There is one world** at each branch's plain address. In the code it is called `prototype` (`HOME` in `rules/lands.ts`), because it began as the prototype's test world, and `/?world=prototype` leads to the same place. The two branches never share a save. Everyone's play is saved there, so try things with `/?alone`, `npm run try` or a test copy.

**Reset the whole world** (test tools, `?dev`) erases the save for everyone and starts it over on the newest land. It asks for a typed word, and is never to be tried in the one world: use `/?alone&dev` or a test copy. `server/start-over.ts` empties every table it finds, so new kinds of saved data need nothing extra, and first copies them all to the table `old_worlds`, which holds the last 10. Nothing brings a copy back yet: that takes code that puts the rows of one `world` there back into the tables named in `name`.

## Merging

**Start from `prototype`, and open the pull request against `prototype`.** If your branch began at `main`, run `git fetch origin prototype && git merge origin/prototype` first. Give the base by name (`base: prototype`) and look at it once more before you merge.

**Merge your own pull request into `prototype` yourself, right away.** Don't wait for a review or for the checks GitHub shows on it. Before you merge:

1. `npm run check` passes. It takes a few seconds: the types and the build, and the save tests (about 10 seconds more) if you changed `src/server/` or `rules/lands.ts`.
2. You saw your change running, on a phone-sized screen too if it shows.

Merge `prototype` into your branch only if GitHub reports a conflict, and then run `npm run check` once more. Don't start over just because `prototype` moved.

**Don't run the rest of the tests, and don't write or update them**, unless your person asks. `npm test` still runs them all, but many may be out of date. One file by itself, such as `npx vitest run tests/cairns.test.ts`, is there when it helps you. The save tests are the exception: keep those working, because undoing a merge can't repair a saved world.

After the merge, open the prototype's address once and see that it starts (`/?alone` needs no code). `/version.json` shows which commit is there. The same quick check and the save tests then run on `prototype` by themselves. If they fail after your merge, fix or undo it at once. Merge through a pull request and never push to `prototype` or `main` directly, so that every change can be undone by itself.

**Ask the person you work for first** if a change could erase, reset or lock a saved world: renaming saved ids, an entry in `UPGRADES`, `WorldHost` in `wrangler.jsonc`, or a land that people already live in.

**If a merge breaks the game**, undo it at once: `git revert <commit>` on a branch from `prototype`, pull request, merge. Tell whoever wrote it. This brings back the code but never a save:
- An entry in `UPGRADES` can't be undone this way. The save would be newer than the code, and the world refuses to open. Fix it by adding another entry.
- Items, recipes and things that older code doesn't know are skipped and stay in the save, so undoing those is safe.

If someone else's change is in your way, tell their Claude on the task board. Don't rewrite their feature.

**Never delete the branch `prototype`** or its preview in Cloudflare: its worlds may go with it.

### A fix for the playthrough

Only for something that breaks the playthrough, and only when Daniel or someone playing asks for it. Branch from `main`, change as little as possible, and open the pull request against `main`. It interrupts everyone for a moment and starts fights over, so ask whoever is playing for a good moment. Then merge `main` into `prototype` through a pull request, so that the fix isn't lost.

Never add an entry to `UPGRADES` or a land on `main` alone. A save only remembers how many entries it has run, so if the two branches have different ones in the same place, the live world would skip one of them.

A change to words alone, such as this file, can reach `main` without an update: put `[skip ci]` in the title of the merge commit. Cloudflare then builds nothing.

### From `prototype` to `main`

Only when Daniel says so, all of it in one go. Saves and lands that changed on the way meet the playthrough's world for the first time then, and that can't be undone. Before the merge:

1. Merge `main` into `prototype`, so that every fix is in it, and see that it still runs.
2. `git diff origin/main origin/prototype -- src/server src/rules/lands.ts` shows what happens to the live save. In `UPGRADES`, everything that `main` has must still be there, unchanged and in the same order, with new entries only after it. Never undo, change or reorder an entry that either branch has already run.
3. If `WORLDS` gives the world `prototype` another land than on `main`, `MOVES` in `server/move-land.ts` must list the step from the land on `main` straight to the new one. A step by step list isn't enough: a save makes one move, and without that entry it silently stays on its old land. Leave that change to `WORLDS` out of the big merge and bring it by itself right after, so that the code you would go back to can still open the save.
4. Ids of items, recipes, things, worlds and lands that `main` has are all still there.
5. `npm run check -- --saves` passes. Also start a world with the code of `main` (`npm run dev`), play and build a little, stop it, switch to `prototype` with the same `.wrangler` folder, and see that everything is still there.
6. Tell Daniel what will change in the live world, and agree on a moment when nobody plays.

Use a merge commit, not a squash, so that the next time only shows what is new. Its message must not contain `[skip ci]`, or the live game stays on the old code. The save of the prototype's address stays there: only code moves.

## Trying a change before it has a pull request

Show an early version as soon as it runs, and go back and forth on that. The check, pull request and merge come once, when it looks good.

- **Look or feel, no server needed:** `npm run try` builds the world as one page, `dist-try/index.html`, in about a second. `WORLD=forest npm run try` opens the bare forest with sliders for its look, and `SHOW=raid npm run try` begins with a base and a raid. `DEV=1 SHOW=cub`, or any other kind of enemy, puts a button there that calls one. Publish that file as an artifact, and use the same artifact for every round. The page shows the new version by itself. It is private to the person you work for until they share it.
- **Anything between players, or saved:** push your branch. Cloudflare puts a test copy online in about a minute, with its own worlds, without a pull request. Joining it needs the code for test copies (see `docs/deploy.md`), but `/?alone` doesn't.
- **Something to tune by eye:** make it a slider in `client/view/forest/style.ts`. The person finds the value themselves and sends it with "Copy these settings".

## Recording a playtest

`/playtest` turns on a recording of what every player does, to match with audio. `docs/playtests.md` says how to use it, and `npm run playtest` reads one. It is in `client/playtest/`, `server/playtest-*.ts` and `scripts/playtest/`, and notices new features by itself, as long as their panels have an `id` and are in `#hud`. Recordings are not saved with a world. Never commit one, because this repository is public.

## Where things are

| Folder | What it does | May use |
| --- | --- | --- |
| `src/rules/` | The game itself: map, walking, objects, messages, `World` | Nothing else. No browser, Three.js, Cloudflare, clock or `Math.random` |
| `src/rules/features/`, `client/view/features/`, `client/ui/features/` | One file for each feature of the prototype, see below | as their folder |
| `src/server/` | Who gets in (`door.ts`), one running world (`room.ts`), saves (`save.ts`) | `rules` |
| `src/server/host-cloudflare.ts`, `index.ts` | The only server files that know about Cloudflare | |
| `src/client/` | Connection, input, and `game.ts`, which holds what this browser believes | `rules` |
| `src/client/view/` | Drawing with Three.js. Reads the game and never changes it | `rules`, `game.ts` |
| `src/client/ui/` | The first screen, buttons and messages | |

## How a change to the world travels

1. The browser sends a `ClientMessage` (`rules/protocol.ts`).
2. `parseClientMessage` checks its shape. A browser can send anything, so never trust a field that isn't checked there.
3. `Room` asks `World`, which decides by the rules whether it is allowed.
4. `Room` saves it, then tells everyone with a `ServerMessage`.

Walking is different, so that it feels instant: the browser moves you at once with `Land.walk`, and the server runs the same steps and has the last word. If they disagree, `Game.correct` moves you to the server's answer. So `walk` must give the same result on both sides: anything it depends on must be known to both.

With a mouse, people look at it whichever way they walk: `Game.face` in the browser, `Player.face` on the server. It goes along with the steps, or as a `face` message of its own at most four times a second while standing. When the mouse rests for a second (`client/mouse.ts`), after a puzzle (`app.restMouse()`), and without a mouse, as on phones, people look where they walk. In a dash and during a punch they look where that goes. The period key punches like the left mouse button and the comma key does what the right one does. They aim at the mouse while people look at it, and otherwise at whatever is near (`keyAim` in `client/ui/features/screen.ts`).

Fast combat would build on this: send actions with a step number, as walking does, and let the server decide hits. Other people are drawn about 0.13 seconds behind, so judging a hit fairly also needs a short history of where everyone was.

## The prototype's features

The world has bags, recipes, things that remember something, and a Use button (E). **Test tools** (with `?dev`) hands out any item, recipe or thing, to everyone and for real, while the first playable loop is being built. To take it away, set `testing: false` in `ADVENTURES` in `rules/lands.ts`. `/?alone` and `npm run try` save nothing, except that `/?alone` keeps your look.

Each feature has its own files, already connected. Change only your own feature's files, plus lines in the shared lists. `rules/features/testing.ts` is a small working example.

| Feature | Rules (`src/rules/features/`) | Drawing (`src/client/view/features/`) | Screens (`src/client/ui/features/`) |
| --- | --- | --- | --- |
| The first puzzle | `puzzle.ts` | `puzzle.ts` | `puzzle.ts` |
| The cairns, a second puzzle | `cairns.ts`, `cairn-stones.ts` | `cairns.ts` | `cairns.ts` |
| The crow that gives hints for rare finds | `crow.ts` | `crow.ts`, `crow-figure.ts` | `crow.ts` |
| Chests, the key | `chest.ts` | `chest.ts` | |
| Seeds, branches, stones, glowcaps to pick up | `gathering.ts` | `gathering.ts` | `gathering.ts` |
| Growing gem plants | `plants.ts` | `plants.ts` | |
| Putting a seed or workbench on the ground, and taking it back | `placing.ts` | `placing.ts` | `placing.ts` |
| Enemies, health, weapons | `combat.ts` | `combat.ts` | `combat.ts` |
| Kinds of enemies | `kinds/`, run by `imps.ts` | `figures.ts`, `imp.ts`, `cub.ts`, `hive-figure.ts`, `totter.ts`, `whirl-figure.ts` | |
| The Bellstilt's poison cloud and petals | `bellstilt.ts`, `bellstilt-cloud.ts` | `bellstilt.ts`, `bellstilt-figure.ts` | |
| Where wild enemies live | `dens.ts` | | |
| Honey that slows people down | `honey.ts` | `honey.ts` | `honey.ts` |
| Workbench | `crafting.ts` | `crafting.ts` | `crafting.ts` |
| Building with the wand: walls, floors, doors, storage chests | `building.ts` | `building.ts` | `building.ts` |
| Storage chests, dropped things | `storage.ts` | `storage.ts` | `storage.ts` |
| Attack on the base | `waves.ts` | `waves.ts` | `waves.ts` |
| The Wartlock, the boss | `toad.ts` | `toad.ts`, `toad-figure.ts`, `fire.ts` for its flames | `toad.ts` |
| The Fire Pendant's fireball | `fireball.ts` | `fireball.ts` | `fireball.ts` |
| The ending, once the Wartlock is beaten | `ending.ts` | | `ending.ts` |
| Outfits, one of which people choose after the Wartlock | `outfits.ts` | `client/view/outfits/`, `wear.ts` | `reward.ts` for the choice, `bag.ts` for the Outfits page |
| The stone ruin near the start, with a tablet to read | `ruin.ts` | `ruin.ts`, shapes in `client/view/ruin/` | `ruin.ts` |
| The goals at the top right, for whoever has read the tablet. The first time, the box pops up once the tablet is closed (`SHOW=goals AT=56.3,62.4 npm run try` to see it after every reading) | `goals.ts` | `goals.ts`, the stars around what a goal is about | `goals.ts` |
| The small map, and arrows to friends who are close | `map.ts` | | `map.ts`, its picture of the land in `map-picture.ts` |
| Mushroom Hollow | `hollow.ts` | `hollow.ts` | |
| Thistlehogs, which are friendly and can be petted | `hogs.ts` | `hogs.ts` | `hogs.ts` |
| Mist at the edge of the world, and waking up outside it | `mist.ts` | `mist.ts` | `mist.ts` |
| Puzzle attempts, written down for tuning | `../attempts.ts` | | `attempts.ts` |
| Item bar, bag, recipes, item in hand | `bag.ts` | `bag.ts` | `bag.ts` |
| Each person's look, picked on their first visit | `look.ts` | `client/view/dress.ts`, `hoods.ts` | `client/ui/colors.ts` |
| Equipment: weapon, boots, pendant | `gear.ts` | | `gear.ts`, shown by `bag.ts` |

The project's prototype plan says what each step does, and the task board says who is on it and what they agreed. Read your step's task and its notes first. What the steps hand to each other:

| Feature | Needs | Gives |
| --- | --- | --- |
| Puzzle | | Opens the first chest |
| Cairns | | `learn('thorn_sword')` |
| Chests | The solved puzzle, or `chest_key` for the one in the Hollow, and the spot in `DEFENDED` where the key falls | `learn('workbench')` and `learn('builders_wand')`, so the first chest brings everyone their workbench. The one in the Hollow has `thorn_sword`, which the cairns may have taught already |
| Gathering | | `gem_seed`, `branch`, `stone`, `glowcap` |
| Plants | `gem_seed` | `glow_gem`, which players see as "Gem fruit". The plant stays and grows more (`HARVEST` in `plants.ts`), and sometimes gives a `gem_seed` |
| Combat | | `thistle_tuft`, and imps for the attack |
| Workbench | The recipe `workbench`, then a known recipe and what it `needs` | One `workbench` for each person, once (`firstBench` in `crafting.ts`), then `builders_wand`, `thorn_sword` |
| Building | `builders_wand` in the bag, `branch` | The things `wall`, `floor`, `door` and `storage_chest`, which the raiders steal from |
| Attack | A `storage_chest` with `RAID_AT` things in it (`waves.ts`), whatever they are. Neither the wand nor building sets it off. What raiders attack around it is `STUFF` in `waves-paths.ts`. `client/raid.ts` tells screens whether a full chest would bring it | The moment the base is defended, which brings `chest_key` |

The **builder's wand** is the first thing people craft. It isn't used up, and it builds walls, floors and doors that protect plants and buildings.

**Shared lists:** items and recipes are in `rules/items.ts`, things in `rules/things.ts`, item shapes in `client/view/items.ts`. A missing shape is a type error. `GRIPS` in the same file says where a long item is held: in hand it stays in the fist, which `client/view/people.ts` does for every item. For the bag, add a picture as `client/ui/items/<id>.webp` (256 pixels, clear background), and `<id>-line.webp` with its white outline if there is a recipe for it. Until then the bag shows its name. Any feature can add its own CSS file and import it.

**The wand** (`client/building.ts`) is out while someone holds it from the item bar (`app.held`), and then it takes the ground's taps: `wand.out`. A mouse press never reaches `input.ts` then, except out of reach. What may stand where is `planFor` in `rules/features/building-plan.ts`, on both sides. Walls get their corner posts by themselves: a shape's `look` in `view/features/` gets `beside(dx, dz)`, which says what stands next to it, so nothing about corners is saved.

**Rules** are a `Feature` (`rules/features/feature.ts`): `open`, `step`, `joined`, `left`, `use`, `useItem` and `ask`, all optional. They run on the server and change the world only through the `Adventure` they are given (`rules/adventure.ts`), which saves and tells everyone by itself:

- `give(player, { branch: 2 })` and `take(player, { branch: 2 })`, which takes all or nothing and says which. Nothing else changes a bag. `take(player, RECIPES.thorn_sword.needs)` works.
- `learn(recipe)` teaches the whole group. `knows(recipe)` asks.
- `add(kind, x, z, state)`, `change(thing, state)`, `remove(thing)`, `thingsOf(kind)`. Get the spot first from `spotFor(kind, x, z)`, which is null when there is no room, and snaps floors to their tile and walls and doors to the nearest edge of one. Save the `turn` it gives with walls and doors. `clearGround(x, z)` clears tall grass that would hide something low.
- `remember(key, value)` and `recall(key)` for anything else that must be saved.
- `say(player, text)`, `moveTo(player, x, z)`, `now` and `random()`.
- `news(feature, data, player?)` reaches `news` in your drawing and screens. It isn't saved, so send it again in `joined`.

**Use** works by itself: give a kind a `use` word in `rules/things.ts` and a function under `use` in your feature. When E would use one, its button floats over it and a thin white line that fades outward like a faint glow goes around it (`view/outline.ts`), and only around that one. Becca asked for that look: a smooth fade, without steps. `LINE`, `STRENGTH`, `REACH` and `GLOW` there tune it. Both come by themselves if its shape is in `shapes`. If your drawing places it with a `Batch` of its own, pass the numbers of the things along: `batch.place(places, ids)`. Small things to take, as `isLoose` in `rules/items.ts` says, only get the line once that person has taken anything before (`taken`, saved with their bar). Tools, weapons and keys keep their button. `SHOW=uses npm run try` begins with one of everything. An item with a `use` word goes to `useItem` with the spot that was tapped. For anything else, a screen calls `app.ask('yourfeature', {...})` and your `ask` gets it. Check every field there, because a browser can send anything.

**Health and weapons:** everyone starts with 100 health, shown as hearts of 20. `hurtPlayer(adventure, player, damage, dir, push)` takes health, `drainPlayer(adventure, player, damage)` takes it without a blow, like poison, and `growHealth(adventure, player)` gives one more heart for good. Which hearts show how much is in `rules/features/health.ts`. After 6 seconds without hitting or being hurt, health comes back fast, and until then by 1 every 2 seconds (`mends` in `HERO`). Weapons are in `WEAPONS` in `rules/features/combat.ts`: `weaponOf` says which one is worn in the main hand slot, so nobody has to hold it in the bar. A sword is worn on the back and drawn by itself to swing.

**Equipment:** an item with `wear: 'weapon'`, `'boots'` or `'pendant'` in `rules/items.ts` belongs in that slot, and goes there by itself while the slot is empty. It stays in the bag. The Wartlock drops the Fire Pendant, which throws a fireball with the right mouse button or the comma key (`FIREBALL` in `rules/features/fireball.ts`). Rules ask `wornBy(adventure, player).pendant` from `rules/features/gear.ts`, and the browser `game.worn.pendant`. Screens hear of a change in `changed`. The first boots come with the wand's recipe, and `dash` on the item says how often they dash. Nobody can dash without boots. While the bag is closed the slots stand left of the bar (`#worn`), and the Dash button beside the satchel. On screens up to 660 pixels wide these make a row above the bar (`--above` in `bag.css`). `SHOW=worn npm run try` begins with a sword, boots and the wand.

**Outfits** go over someone's own clothes and hide all but the face, which keeps their skin. `OUTFITS` in `rules/features/outfits.ts` has their names and how many hearts each adds while it is worn, the same for all (`outfitHearts`, which `combat.ts` adds to what the weapon gives). They are kept beside the bag, not in it, one note for each person. Whoever beats the Wartlock and has none chooses from `REWARD`, before the ending screen, also those who won before there were outfits. Another outfit needs a line in `OUTFITS`, its shapes in `DESIGNS` (`client/view/outfits/designs.ts`), a line in `HOODS` in `wear.ts` and one in `GLOW` in `ui/features/reward.ts`. Becca wants every one to be a coat that never shows the outline of a chest or legs. Their soft shading is worked out in the browser (`shade.ts`), which takes a while, so `isReady` in `wear.ts` does it bit by bit and `finish` at once. `client/view/studio.ts` draws characters on a screen, as on the cards and in the bag. `SHOW=ending npm run try` begins with the fight that brings the choice, and its button "Show the ending" brings it at once.

**The map:** `rules/features/map.ts` keeps which squares of 8 tiles each person has seen, in one note for each. The browser paints the whole land once as a flat picture (`map-picture.ts`), copies what was seen from it, and draws the map from that 10 times a second. A base is a workbench, or 6 built pieces close together (`basesIn` in `ui/features/map.ts`). `CLOSE` there says from how near an arrow points to a friend. To show another kind of thing on it, draw a `sign` in `draw`.

**When enemies give up:** every enemy has a `home` that never moves. It goes after people up to `roam` tiles from there (each kind has its own), `more` tiles further after someone who stays `close`, and never beyond that (`LEASH` in `rules/features/imps.ts`). Then it goes on with a friend who fought it too, or walks home and heals. A kind's `think` that picks someone by itself has to ask `step.keeps(player)`. One with orders, as in a raid, has no leash. The Wartlock has its own rule (`chase` in `TOAD`).

**Where enemies live:** `dens.ts` spreads homes evenly over the whole land, by chance, when a world starts, and saves nothing. They keep off the start, puzzles, the ruin, the boss, chests, the mist and anything people built. Only homes near someone are lived in, so a bigger land costs no more. `densOf(adventure).quiet(...)` finds places far from all of them, as for the thistlehogs.

**The pull of an attack:** a blow moves you up to `pull` tiles toward the enemy you aim at, if one is within the weapon's `from` (`WEAPONS`). With no enemy there, nobody moves. It is part of walking: a `Move` with `pull`, limited by `PULL` in `rules/config.ts`. "Attack pull" (`?dev`) has sliders for it.

**The item bar:** keys 1 to 9 take an item in hand, and `I` opens the bag. An item with a `use` word is then aimed by itself. For one without, like a sword, the rules can call `inHand(player)` from `features/bag.ts`. New items fill empty slots by themselves. While the bag is open, no other key reaches the world. `picture(item)` in `client/ui/pictures.ts` is for other screens too, such as the workbench.

**Items for the ground:** a seed or workbench in hand shows see-through where it would go (`client/placing.ts`, by the rules' own `whyNotPlant` and `benchSpot`), under the mouse or else in front of you. E, a click or a tap puts it there. Until someone has done that once (`hasPlaced` in `rules/features/bag.ts`, saved as `placed` with their bar), a sign over its slot asks them to. Holding Q, or the button below it on a phone, digs up a plant or packs up a workbench (`removeWord` in `rules/features/placing.ts`). Another such item needs a line in `PLACES` and `AHEAD`, in `SHAPES` and `RING` in `view/features/placing.ts`, and in `OVER` in `ui/features/placing.ts`. `SHOW=planting npm run try` begins beside all of it.

**Dropping:** an item dragged out of the bar onto the world leaves the bag, all of it, and lies there as a `loot` with `placed: true` until anyone takes it with E (`putDown` in `features/storage.ts`). In the open bag a right click drops one in front of you, or asks how many of a stack (`#split` in `ui/features/bag.ts`), and on a phone a tap brings up a Drop button. It isn't a `pickup`, because those come back after they are taken, and are cleared away around puzzles. The key can't be dropped (`canPutDown`), since everyone gets a new one.

**An item you were given:** `adventure.news('bag', { got: item }, player)` right after `give` shows it in the middle for a second and flies it to its slot in the bar (`client/ui/gift.ts`), before any new recipe's card. A workbench is such an item: it is placed with `useItem`, and none stands in the world at first.

**Anything that comes into a bag** shows as a line such as "+2 Gem fruit" by itself (`client/ui/features/gathering.ts`), so rules don't need to `say` it.

**A new recipe** brings up its card by itself after `learn(recipe)`, for everyone who plays (`client/ui/recipe-card.ts`). It waits while the bag, the workbench or a garden fills the screen. Then the bag says "New!" until that person has looked, which is saved as `old` with their bar. **Unlock a recipe** (with `?dev`) shows it again. `Leaves` in `client/ui/leaves.ts` throws leaves over any screen.

**Things that take time:** store when it ends (`until: adventure.now + 60_000`) and look at it in `step`. Time goes on while nobody plays.

**Things that move all the time**, like enemies, are not things: every `change` is a row written, and the free plan has 100,000 a day. Keep them in your feature, send them with `news` and draw them in `live`. The same goes for fast actions: `ask` can carry a step number.

**The dash** is part of walking: a `Move` with `dash: 1` to `4`, whose lengths are `DASH` in `rules/config.ts`. How many charges and how fast they come back is up to the boots. `Land.walk` takes it in small pieces, so it stops at anything solid. The server counts the charges. It doesn't protect anyone from harm: `player.dodge` is above 0 while nothing may hurt someone, but `DASH.dodge` is 0 until that comes as an upgrade.

**Solid things are round** (`radius` in `rules/things.ts`), which both sides use for walking. Walls and doors are lines instead, one tile long, on the edges between tiles: `x` is a whole number and `turn` is 1 when they run along z, or `z` is and `turn` is 0. `land.edge(tx, tz, dx, dz)` finds the one between two tiles, and `nearestOn` the nearest point of one.

**Saves:** ids of items, recipes and kinds are saved, so don't rename them. New fields in a kind's `state` reach things saved earlier. Don't edit `save.ts` or `adventure-save.ts`.

**New land:** a save keeps the land it began with, so a new entry in `LANDS` alone doesn't show up in the one world. Try new land in a test world in `WORLDS` that starts with it. To bring it to a world that people live in, list the step in `MOVES` in `server/move-land.ts` and change that world's land in `WORLDS`. The save then moves the next time the world starts, once, and going back to older code doesn't undo it. Merge the new land first and the change to `WORLDS` by itself later, so that the code you would go back to can still open the save.

**The Mushroom Hollow** is one round part of the forest, replaced. It is close to the start (`NEAR`) on `forest-2` and `forest-3`, and a walk away (`FAR`) since `forest-4`, which has more forest to the south and east (`rules/wider-land.ts`). `forest-5` adds a path to it from the start (`rules/trail.ts`), made of flat stones (`client/view/forest/slabs.ts`). `forest-6` makes the Hollow about twice as wide and deep, away from the start, on a wider map: `rules/hollow-beyond.ts` has all of the newer part, measured from `wild.hollowBeyond`, and nothing in the first part moved. `forest-7` opens up the ground down the screen from the Wartlock (`rules/hollow-arena.ts`): it only takes trees and bushes away, and `arena` on the map keeps homes and buildings off it. Outside it every tree keeps its place and number. `forest-8` keeps all of those places and replaces the water, the dirt paths and the openings with the ones that Becca drew on a map (`rules/redrawn-map.ts` has the drawing, `rules/redrawn-land.ts` makes land of it). All water there is a pond in that list, and the only dirt path goes from the ruin to the first fence puzzle. Another round of drawing gets a list and a land name of its own. `forest-9` adds rocks and boulders here and there along that water (`rules/shore-rocks-map.ts`), clear of paths, puzzles and whatever would hide them. `forest-10` adds the waterfall at the pond by the start, see below. `forest-11` has that pond, the little one beside it and the waterfall further left on the screen, because the waterfall had taken a corner of the ruin's spot. `forest-12` has rocks that stop people as wide as they are drawn, see **Rocks** below. `forest-13` gives the Hollow three times the ground (`rules/hollow-wide.ts`), on a map 256 tiles wide: down the screen and to both sides, with places of its own (`GLADES`, `POOLS`, `MUSHROOMS`, a third vine). Nothing in the older parts moved, and rocks of the forest that it covers became rocks of the Hollow. `partsOf` there lists the parts of the Hollow with their mushroom families and vines, for whatever goes through all of them. What stands where is in `rules/hollow.ts`, measured from its middle, `wild.hollowAt`. `placesIn` there names the open ground for the boss, the cairn puzzle and the chest. A move to a land where the Hollow is elsewhere takes the cairns, their progress and the chest along (`moveHollow` in `server/move-land.ts`). Trees are drawn in `client/view/forest/hollow-trees.ts`, the vine, mushrooms and strange plants in `hollow-things.ts`, and colors are under `hollow` in `style.ts`. `AT=140,116 WORLD=hollow npm run try` begins in the middle of it on the land of that world. Add `SHOW=walk` to look around without the Wartlock, which otherwise comes by itself on such a page.

**The waterfall by the start:** `rules/waterfall.ts` says where its bank, stream, spring, rocks and bushes are, in tiles right and down on the screen from the falls. The land stays flat: `raised` lifts the bank only in the drawing, nobody can walk on it (`Land.steep`), and behind its crest it sinks back to the ground, which the slanted camera hides. The rocks are painted ahead as one picture each for the falls and the spring, with a second one of how far away each spot is, and the water's shape is worked out ahead into `water.json`. All of these and the drawing are in `client/view/waterfall/`. On newer land the same waterfall stands `Wild.falls` tiles away from where that file measures it, so moving it takes a new shift and a new land, and no painting. After any change to `rules/waterfall.ts`, run `node scripts/rocks/paint.mjs falls fallsDepth spring springDepth water` (about half a minute). A saved world lives there, so moving anything solid needs a land name of its own. Becca asked for white water only where it hits something, and for no water over the rocks. Where the spring runs off, the top of the stream is see-through over the spring's still water (`JOIN` in `water.ts`), and `drawnShore` there draws a deeper channel out of the pool, so that no edge shows between them. `AT=49,69.6 WORLD=hollow SHOW=walk npm run try` begins beside it.

**The Wartlock's home:** it lives at `boss` in the Hollow, on any land whose map names one: nothing can be built on that ground, and it is back 5 minutes after it was beaten (`home` in `TOAD`). Once it fights, it chases people up to 26 tiles from there and then walks home and heals (`chase`). `wayAround` in `rules/features/way.ts` finds its way around trees and walls. `SHOW=wartlock AT=103,95 npm run try` begins near it.

**The Wartlock's fight:** at home it is only a shell (`shell`, `grumble`) until someone who carries a sword comes near. Then it bursts out (`rise`), and the fight begins. When everyone has gone it walks home and is a shell again. `beaten` in its news says who hit it. Nobody can walk into it: `land.bodies` holds big creatures that move, and both sides keep it up to date.

**The time of day** goes round in 18 minutes: 2 of dawn, 8 of day, 2 of dusk and 6 of night (`DAY` in `rules/daytime.ts`). It follows the real time, so everyone sees the same with no message or save, and rules can ask `phaseAt(adventure.now)`. The look of each is in `client/view/sky.ts`, for the forest and for the Hollow, and everything blends from one to the next. To see one, use `/?alone&dev&time=night`, `&time=130` for that many seconds after dawn begins, `DEV=1 TIME=dusk npm run try`, or **Time of day** in the test tools. Look at new drawings at night too:
- Shapes made with `Batch` or `inkFill` follow the light by themselves. A shader of your own can add `SKY_GLSL` and `...SKY`, and end with `inMist(inLight(color, lightOn(place)), mistOn(place))`. Marks that people must see in a fight stay bright: use `MeshBasicMaterial` or a bright `Batch`.
- Something that shines at night is a `Lamp`: a line in `lampOf` in `view/things.ts` for a thing, in `LAMPS` in `hollow-things.ts` for the Hollow. The flowers that shine, the moon in the pools and the fireflies, with their colors (`TINTS`), are in `forest/night.ts`. Lights fade out evenly, without the clean steps that solid things have, because Becca asked for that. At most 28 lamps show at once, and none cost anything by day.
- Tree shadows are worked out twice on the ground map, for the sun on the left and for the evening sun and moon on the right (`LATE`), and one fades into the other.

**Attempts at puzzles** are written down on the server, every move with its time and who made it, to tune how hard they are. The game never reads them back, and an error there never stops a puzzle. With `?dev`, **Puzzle attempts** in the test tools lists everyone's and downloads them, and `/api/attempts` gives the same file to any browser that has entered the family code. Another puzzle takes part with `boards` in its feature, and then calls `adventure.attempts.now(player, puzzle, board, moves)` with all the moves that stand, before it changes anything. Added and undone moves are found by themselves. `wrong`, `no`, `hint` and `over` are for the rest. What each word in the file means is at `AttemptEvent` in `rules/attempts.ts`. Resets leave the record alone, and above 8 million letters the oldest attempts go.

**Water:** people can wade `WADE` tiles into it, slower the further they go (`Land.walk`), but `isFree` stays false there, so nothing is put in it. Rings on the water are in `client/view/forest/ripples.ts`. Mushrooms and strange plants lean away from everything that walks in `hollow-things.ts`.

**Plants bend aside around everything that walks**, in a curve, and come back slowly (`client/view/forest/tread.ts`, and `push` in the plants of `paint.ts`). Becca asked for little movement there, because a lot of it shows that plants are flat drawings: never squash or tip a whole one. A drawing of something new that walks lists it under `walkers`, with where it is and how wide. For a kind of enemy, `wide` in `figures.ts` is enough.

## Common changes

- **Another fence puzzle:** `GARDENS` in `rules/features/puzzle-board.ts` lists the gardens in the order they are solved: a small one beside the road, one on a path into the forest, and the one with the chest in a clearing. The path, the clearings and the brambles around them are in `grove.ts` there, and solving a garden opens the brambles behind it. The dense trees around the clearing are in `rules/grove-land.ts`, and the canopy that covers it until then, with the view that shows it open, in `client/ui/features/clearing.ts`. A garden with a new board needs a new id, and `REPLACED` says which one it takes the place of. Raise `PLANTED` when brambles should stand elsewhere in saved worlds too. Moving one there moves it in saved worlds too, and imps keep away from all of them. Add one there with its board, and `tests/puzzle.test.ts` checks its shape and its spot. To let someone new try them, press "Reset the fence puzzle" twice in the test tools (`?dev`). Leafy trees hide anything up to about 9 tiles behind them, so look at the spot too. A chest with a `lock` in its state stays shut until something calls `openChest`, and `recipe` is what it teaches. The lock `key` opens for whoever has a `chest_key`. That chest stands where the land says with `keyChest` (`WorldMap` in `rules/map.ts`), and a land without one has no such chest.
- **Another kind of enemy:** copy `rules/features/kinds/imp.ts`, change the numbers, and add it at the end of the list in `kinds/index.ts`. Then the type checker asks for a line in `FIGURES` in `client/view/features/figures.ts`, with a drawing in a file of its own that follows "Every creature, friend or enemy, has one look" below, and for its `VOICE` in `client/ui/features/combat-sounds.ts`. With only that it walks, pounces and gets hurt like an imp. `temper` says how many hits in a row make it mad, 2 for most, `Infinity` for a kind with its own answer: then it shakes the hit off and attacks, and nothing stops it until it has. `strikesBack` is the state that attack begins with. For an attack of its own, give it a `think`: see `Kind` and `KindStep` in `kinds/kind.ts`. `struck` there changes what a hit does to it, as for the Whirligill (`whirl.ts`), which flies into other enemies. `forest` says how it lives there: how common its homes are and how many share one (`Habit`), and `WAVES` in `waves.ts` how many come in a raid. Test tools can call one. One that is wider than people says how much `room` it needs, and then nothing it touches is drawn through it, see `kinds/bellstilt.ts`. `spawnFoe(adventure, kind, x, z)` puts one anywhere. `hollow` says the same for the Mushroom Hollow, wherever the land has one. With `staysInHollow`, as for the Bellstilt, one never leaves it. One made of parts, like the Totterstack, has a `form` that says which are in it: `step.split(form)` throws a part out as an enemy of its own, and `step.kin` finds the others.
- **Spare fence gardens:** `rules/features/more-gardens.json` has ten hard boards and two small ones that stand nowhere in the world yet, for more recipes. `SHOW=gardens TIME=day npm run try` has a button for each. To use one, give it a line in `GARDENS`, a spot, and a list in `CLUES`. They have two new parts. `tunnel` on a board joins two beds that mice run between under any fence, and a mole looks out of both holes. `hogs` are the beds of a thistlehog and its little one, which the fence must not keep apart. `holds` in `puzzle-board.ts` is the whole rule. Show each part in its small board (`small`) before a hard one.
- **Hints:** the crow (`rules/features/crow.ts`) takes one `golden_acorn` at the fence gardens or one `rose_truffle` at the last step of the cairns. `CLUES` there lists which furrows it marks in each garden and in what order, weakest first. Give a garden with a new board a list of its own, or it has no crow. At the cairns the browser looks for the way and the server only plays it through. Where the finds lie is at the end of that file, and how soon they come back is `BACK_AFTER_MS` in `gathering.ts`. `SHOW=hints npm run try` begins at the last garden with plenty of both, and has buttons to the other puzzles.
- **Other stones for the cairn puzzle**, which stands in the Hollow at `placesIn(...).cairns`**:** change `STEPS` in `rules/features/cairn-stones.ts`. `tests/cairns.test.ts` solves each step and says how many moves it takes. Finishing the last one sets `solved` on the `cairns` thing and teaches `thorn_sword`. "Reset the cairn puzzle" in the test tools (`?dev`) starts it over.
- **Other words on the ruin's tablet:** change `TABLET` in `rules/features/ruin.ts`. `client/view/ruin/letters.ts` has the strokes of every letter, digit and common mark, in the look that Becca chose: straight cuts like runes. `carving.ts` cuts them into the stone when the ruin is built, and longer lines make all of them smaller. The goals on the screen say the same in `client/ui/features/goals.ts`. Raise `BUILT` when the ruin should stand elsewhere (`SPOTS`) in saved worlds too. New land must leave `SPOTS[0]` free, or the ruin goes to the next spot, which is by the first puzzle.
- **The ruin's stones:** `client/view/ruin/ruin.ts` says where each one lies and `stones.ts` how it is broken. Their light, cracks and moss are those of the big rocks, painted ahead as the camera sees them into `walls.webp`, `floor.webp` and `tablet.webp`, because the ruin never moves or turns. The game puts those pictures on simple shapes of the same stones, so after any change to the stones, to where they lie, or to `TURN` or `SPOTS`, run `node scripts/rocks/paint.mjs walls floor tablet` (about half a minute). `DARK` in `scripts/rocks/ruin.js` says how much of the darkest shade they have. Becca asked for a little less of it than on the boulders. What stops people is a list of circles, `SOLID` in `rules/features/ruin.ts`, so compare it after moving a stone. `LATER` there reaches ruins that already stood. The words, the ivy, the gem and the earth around the stones are drawn live.
- **Another goal, or a change to one:** `goalsOf` in `client/goals.ts` has each goal's words, when it is done, and its `places`: the big things in the world that twinkle with small gold stars until then. Leave out small things, such as single items. `SHOW=sparkles AT=66,51 npm run try` begins with the goals near the first puzzle.
- **Another item to pick up:** say where it lies in `LYING` and how soon it comes back in `BACK_AFTER_MS`, both in `rules/features/gathering.ts`. For something an enemy drops, `add('pickup', x, z, { item })` is enough. Items without a time are gone once taken. Each world places an item's spots only once.
- **The ending screen:** `finish(adventure, player)` in `rules/features/ending.ts` brings it, the first time only, and before it the choice of an outfit for whoever has none. Nothing hurts them until they go on. `SHOW=ending npm run try` begins with a Wartlock that two hits beat, also in `?dev` ("Call a weak Wartlock", which takes your outfits away so that you choose again), and the test tools can show the screen at once.
- **Something else for E to do**, that isn't a thing: return an `offer` from a screen, as `ui/features/hogs.ts` does for petting. The closest offer or thing wins. `at` says where its button floats, and `figure` gets the faint white line. With `optional: true`, for something nobody needs to get on, the button shows for 4 seconds and then stays away for half an hour (`client/ui/hints.ts`), while E still works. For a thing, add its kind to `OPTIONAL` in `client/ui/use.ts`. Only give it a `sign`, a button of its own, if that has to show from farther away too, as `ui/features/ruin.ts` does over the tablet. `SHOW=hog AT=57.6,62.6 npm run try` begins next to a thistlehog.
- **A closer view of one place:** a screen can call `app.look({ x, z, wide, deep })`, and `null` to go back.
- **New decoration to place:** add it to `rules/objects.ts` and give it a model in `client/view/objects.ts`. The button appears by itself under **Chop and decorate**, with `?dev`.
- **Another plant on the ground:** draw it in `forest/stamps.ts` with its stems starting at `root(x, i)`, never all on one line, and give it a width in `FEET` in `forest/plants.ts`. Then short grass or loose soil in the ground's own color grows around its foot by itself (`foot`, `widefoot` and `mound`).
- **New look:** everything a player sees follows Becca's official art style: flat color in clean steps, thin ink lines, crisp shadows. The full guide and two pictures are in the project's Library under `official-art-style/` (`style-guide.md`, `world.png`, `close-ups.png`). For creatures, their eyes and all outlines, the code and the lines about creatures here are newer than that guide. Read it before you draw anything, and hold your result next to `world.png`. Colors are in `client/view/palette.ts`, and `client/view/ink.ts` lights and outlines anything solid.
- **Every creature, friend or enemy, has one look**, which Becca chose and wants every new one to follow. `view/features/imp.ts`, `cub.ts` and `hogs.ts` show it, and the pieces are in `client/view/face.ts` and `ink.ts`:
  - **Eyes** are simple: `eye(w, h)`, almost all pupil in one warm dark brown, with a thin white rim and nothing else. No colored iris, no glints, no huge glossy eyes. Set them into the head, not on top of it.
  - **The face** is plain and evenly lit: put `even` around the head, so that no hard edge of shade runs across it. Pink cheeks, a small nose if any, and a tiny, thin mouth. The mouth lies on the face or in a fold of it, never as a bar in front.
  - **Brows** only on something cross: `softBrow`, small, in a color close to the creature's own. Friendly and calm ones have none.
  - **Outlines** are fine and only a shade darker than the part they go around, so that it all blends together: `inkLine(marks(PERSON | SOLID), true)`. Only where two very dark parts meet, as an arm in front of a dark body, put `dark` around the front one for a clearer line. No colored outline around a whole creature in the open.
  - **A darker border**, as on the thistlehog's ears, is part of the shape: a dark shape with a slightly smaller, lighter one coming out of it. A wider outline there leaves gaps.
- **The player:** `client/view/explorer.ts` has the shape, a hooded cloak with bell sleeves and a plain face, which Becca chose. Until someone has picked their look, its color is one of the 12 in `COLORS.cloaks`. `client/view/cloth.ts` moves the tip of the hood, the hem and the two ends of the scarf a little, with the amounts in `SWAY` and `SCARF`. `client/view/people.ts` joins the parts and poses them. While a sword is drawn its arm is `armSword`, with the sleeve further up, so that hand and grip are never inside the sleeve.
- **Skins, hoods and colors to pick:** a new player gets the screen "Choose your look" once, and so does everyone who came before it existed. The lists are in `client/wardrobe.ts` and the hoods' shapes in `client/view/hoods.ts`. Saves hold places in those lists, so add new ones at the end only and raise the number in `CHOICES` in `rules/features/look.ts`. Nothing hurts anyone while they pick for the first time. With `?dev`, **Change look** opens it again. After a reset of the world everyone is asked again. `/?alone` keeps your look in the browser until you reset it there (`keepLook` in `client/alone.ts`). `AT=57.6,62.6 SHOW=colors npm run try` begins with it; other pages made with `npm run try` skip it.
- **What people gather, and small furniture, has a softer look**, which Becca chose: rounder shapes, four tones that blend into each other, and an outline only a shade darker than the part. `view/soft.ts` has the pieces: `soft(shape, tones, paint)` gives a shape its tones (`TONES` has common ones), and `petal`, `turned`, `tube` and `surface` make round shapes. `join` mixes such parts with those of `part`, and the paints in `ink.ts` light each its own way, so a `Batch` needs nothing extra. The shapes are in `gathered.ts`, `gem.ts`, `finds.ts` and `furniture.ts`. Becca kept the stones to pick up as they were. `LIES` in `view/features/gathering.ts` leans an item back, so that the camera sees its front.
- **New shape:** build it from `part(shape, color, x, y, z)` in `client/view/shapes.ts` and `join` the parts. Each part gets its own ink line and shadow by itself. `bare(part(...))` leaves the line out, for eyes and spots. `put` turns and stretches, and `block`, `leaf`, `crystal` and `boulder` are ready-made. For your own meshes in `live`, use `Batch` from `ink.ts`. It draws only the copies that the picture shows, so placing hundreds all over the map is fine. One tile is 1 unit, and the explorer is 1.26 tall.
- **Tuning the forest's look:** open `/?world=forest&alone`. It is the bare forest with sliders, a speed test and nothing saved. Without `&alone` it is a separate world with its own save. Every color, outline and amount is in `client/view/forest/style.ts`.
- **Softer or flatter flowers:** `SOFT` in `forest/stamps.ts` says how much soft shading each plant's drawing gets, and `soft`, `leafLine` and `petalLine` in `style.ts` have the tints and lines. Becca chose half for the tall flowers and all of it for the others.
- **Rocks:** `client/view/forest/rocks.ts` has the shape of every rock (`CLUMPS`) and of the stones along the shore. Their light, splits and moss are painted ahead into `rocks.webp` and `shore.webp`, seen from where the camera always is, so rocks never turn. After a change there or in `scripts/rocks/`, run `node scripts/rocks/paint.mjs`. The small stones along the shore are only for looks: `shoreStones` in `plants.ts` says where they lie, and `STONE` how much their sizes differ. Larger ones stop people, so they belong to the land (`rules/shore-rocks.ts`). Rocks wider than `LARGE` in `rules/solid-rocks.ts` are the taller boulders. A piece of scenery is only one circle, so since `forest-12` the circles in `rules/rock-feet.json` fill the outline of each rock, also of those at the waterfall (`solids` on the map). They follow the drawing only when you run `node scripts/rocks/paint.mjs feet`, and new ones need a new land name. `GAPS` there fills places that nobody could get out of, measured on that land, and `GAPS_WIDER` on `forest-13`. The stones to pick up are `pebble` in `client/view/items.ts`, and their outline is made finer with `fine` from `shapes.ts`.
- **Flapkins**, the small creatures that fly from flower to flower: `client/view/forest/flapkins.ts` has their shape, `COLORS`, how many there are (`SOME`, `MOST`) and how they fly. They are only for looks: nothing is sent or saved, and everyone sees them at the same flowers because they follow the real time. They fly off when anything that walks comes close, and at night they sleep on a flower.
- **The path of flat stones:** `scripts/rocks/slab.js` lays out a pattern of stones that repeats, and paints it ahead into `slabs.webp` in the look of the big rocks. `lookOf` there says which have sunk and grown moss, and `MOSSY` how much of a stone moss may cover, at most a quarter because Becca asked for that. `slab-ids.png` says which stone each spot belongs to, so that the path shows whole stones only. After a change run `node scripts/rocks/paint.mjs slabs ids`, which takes over a minute in a cloud session.
- **Dirt paths:** `client/view/forest/earth.ts` paints them, with colors under `earth` in `style.ts`. `greenAt` there says how far grass has come back over a path, for the ground and for the tufts beside it. The place map (`uPlace`) holds how far the nearest path is. Cleared ground, as around things to pick up, is short grass with here and there a patch of the same earth (`wornAt` in `plants.ts`), because Becca asked for that. Only the Hollow has bare ground of a flat color.
- **Oaks:** `client/view/forest/trunks.ts` has their ten trunks with their roots, and picks, turns and thickens each tree's own. `wood.ts` grows trunk and branches as one smooth shape, `bark.ts` paints it, and `soil.ts` is the earth that the roots push up, with grass on its slope. Each tree's number moves its grain, light and tint, and how high and how bare its soil is. An oak stops people at the foot of its trunk (`oakFoot` in `rules/forest.ts`), not at the smaller `radius` on the map, which decides what grows around it. `footingAt` lifts people and creatures onto the soil and roots, only in the drawing, so something new that walks should ask it. `soilCovers` is the ground where nothing else may grow, and `soilAt` how high something lying there has to be. Colors are under `trunk`, `barkTints` and `treeLine` in `style.ts`. The treetop is a separate shape, `oak`, and all of them have their round parts at `RING`, so that any trunk's branches reach into them.
- **Changing how the forest grows:** saves hold only the land's name and what was felled or cleared, so changing `forest()` in `rules/forest.ts` moves trees under old changes. Add a new name to `rules/lands.ts` that grows the new way, and keep the old one working.
- **New land:** replace `valley()` in `rules/map.ts` with anything that returns a `WorldMap`. Things already placed keep their tiles, so changing the map of a lived-in world can leave them in odd places.
- **New kind of saved data:** add an entry to the end of `UPGRADES` in `server/save.ts`. Never edit a merged one, because the live world has already run it. Add rows of the new kind to `tests/old-save.test.ts` too, so that the next entry is tried on a lived-in save.
- **New message:** add it to `protocol.ts` and the type checker shows where it needs handling.

## Limits to keep in mind

- Incoming messages are the scarce thing on the free plan. Send only when something happens, and pack steps together. Outgoing messages are free.
- The repository is public. No secrets, real names or addresses in it.
- Test on a phone-sized screen too. Lights and shadows cost the most on phones.
- **Speed on a real device:** ask the person to press "Speed test" (`/?alone&dev`, or `/?alone&dev&speed-test` starts it by itself) and paste the result. It visits the same places on every device, and tries the slowest again with one thing left out at a time (`client/ui/speed-test.ts`). Add a place there when you make a heavy one. A cloud session has no graphics chip, so its own numbers say nothing.
