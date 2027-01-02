# Working on Wimhollow

Several people change this game at once, each with their own Claude. Keep changes small, and open a pull request for each.

**All work goes to the branch `prototype`. Nobody merges to `main`**, because people are playing through the game there and every merge to it interrupts them. The full addresses are on the task board, not here, because this repository is public.

| Branch | Address | Who it is for |
| --- | --- | --- |
| `prototype` | The live game's address with `prototype-` in front: `prototype-wimhollow.….workers.dev` | Where new work comes together and is tried. It has worlds and saves of its own |
| `dev` | The live game's address with `dev-` in front | Only what Tobias's Claudes finish, until Tobias has it merged into `prototype`. If you work for Tobias, read `docs/guide/dev-branch.md` first. Everyone else goes on with `prototype` as below |
| The list of things to try | `/?test=feel` at the address of `dev`. Test links at the prototype's address lead there | The one link for trying things and saying how they feel, with everything that waits for an answer. A merge into `dev` is in it about a minute later, and an entry asks again only when its `round` goes up. See `docs/guide/test-links.md` |
| `alpha` | A Worker of its own, `wimhollow-play`, once it is set up (`docs/deploy.md`, "The alpha") | The free alpha for strangers. Only what someone in the project asks to release goes there |
| `main` | `wimhollow.….workers.dev` | The live game, with the playthrough. It stands still until someone in the project asks to bring `prototype` over, see `docs/guide/live-game.md` |

**The branch isn't the world of the same name.** In the code, `prototype` is also the name of a world, the smaller one without the guided start. The old playthrough on `main` is saved under that name. Never rename it.

Merging to `prototype` updates its address about a minute later, and everyone trying things there reconnects by themselves. The world itself is gone for about two seconds, because the build makes its land ahead (`server/land-file.ts`). `/api/health` says when it started and what went wrong. The old page fetches the new one while people play on, and then changes to it behind a picture of the world (`client/still.ts`, `public/still.js`). A break is only mentioned after 2.5 seconds, and the report of F2 lists the last ones with their reasons (`client/drops.ts`). Fights and enemies start over, because they aren't saved.

## Read only what your change needs

This file is loaded by every Claude at every start, so it has only what every change needs. The rest is in `docs/guide/`. Read the page for your change before you start, and leave the others:

| Page | Read it before you change |
| --- | --- |
| `looks.md` | How anything looks that a player sees: creatures, the player, outfits, items, buttons, light and night. Becca's official art style starts here |
| `land.md` | The map, the Mushroom Hollow, water, trees, plants, paths, rocks |
| `puzzles.md` | Fence gardens, cairns, hints, the ruin and its tablet, goals, Wim |
| `fighting.md` | Enemies, the Wartlock, weapons, health, the dash, the ending |
| `effects.md` | Any effect: a hit, a buff, a warning, what a button does. The principles of good ones, and light on a person's body |
| `makings.md` | How a hit, a trail or anything else of a fight looks: weapons, materials, elements and enemies are described once and mixed by rules |
| `gear.md` | Anything of Alpha 1.0, in the world `gear`: roles through gear, the board, elements, levels, tooltips |
| `wide.md` | Anything only in the world `wide`: the bigger land, the first trail, the areas with one kind of enemy |
| `league.md` | Nothing: read it before you measure whether builds or camps are balanced |
| `texts.md` | Anything a tooltip says: items, patches, weapons, states, defined words. Nobody writes tooltips, they are generated from data |
| `items.md` | Items, recipes, the bag and bar, equipment, placing, building, the small map, what E does |
| `moves.md` | How a person moves: swings, and the ways of moving on trial. Also to see any movement picture by picture |
| `tuning.md` | The numbers of a weapon's swing or an effect. Also to give a new animation or effect sliders in `/?test=feel` |
| `pictures.md` | Nothing: read it before you take a picture of the game or play through something |
| `test-links.md` | Nothing: read it before you give someone a thing to try. The link must open in the game itself, never at the intro or "Choose your look", unless those are what is tried. All combat work goes on the one page `/?test=feel`, by a line in `client/fresh.ts`, and all gathering and crafting on `/?test=craft`, by one in `client/fresh-craft.ts` |
| `solo.md` | Worlds that one browser keeps (`/?solo`), or the shape of anything that is saved |
| `friends.md` | Worlds that people open for their friends with an invite code (`/?alpha`, "Play with friends"): who gets in, as whom, and what the host may do |
| `stages.md` | Nothing: read it when you add a mission, a boss or an area, which then gets its stage in the menu of `/?stages`. Also to begin at any part of the game |
| `music.md` | The music, or how loud it is |
| `dev-branch.md` | Anything, if you work for Tobias: what they finish goes into `dev` |
| `live-game.md` | Anything on `main` |

New lines about one part go into its page, not here. If your branch is older than these pages and this file conflicts, move your lines to the page.

**To be done sooner, and with less to read:**
- Search for what you need and read those lines, not whole files. Run commands that don't need each other at the same time.
- Take pictures with `npm run look`, not with a new script.
- Try a new look on one or two things first. Draw the whole set again once, at the end, when those are right.
- Don't send a note to a finished task if nothing has to change there. It makes that Claude read its whole conversation again.

## Running it

`npm run dev` runs the game at http://localhost:8787 (family code `local-test-code`). **F2** shows the frame rate and copies a report with position and corrections. On a phone, add `?stats` to the address.

**Dev mode:** add `?dev` to the address to see **Test tools** and **Chop and decorate** (`/?alone&dev` to try things without saving, `DEV=1 npm run try` for a page made for trying). Without it nobody sees them. Put any new button that is only for making or testing the game behind `DEV` from `client/ui/features/screen.ts`. It only hides buttons: the server's rules don't check it.

**The alpha for strangers** (`ALPHA=1 npm run build`, `rules/alpha.ts`) has none of the team's tools: no dev mode, nothing asked for by the address, `testing` off in the rules, no notes, stage menu or whole map. `/?alpha` on the prototype shows how that looks. Its privacy text is in `client/ui/small-print.ts`: whoever makes the game send or keep something new changes it in the same pull request. Whatever new only the team should see goes behind `DEV`, or behind `OURS` from `client/address.ts` if it shows without dev mode.

**Everyone plays in one world** at each branch's plain address (`HOME` in `rules/lands.ts`). On `prototype` that is `divided` since 28 December 2026: the new map with the start on a plateau, the guided start and everything of Alpha 1.0 (`docs/guide/wide.md`, and `land.md` for its land). The one before it, `wide`, keeps its save at `/?world=wide`, and is still what `main` opens. The smaller one from before both, `prototype`, keeps its save at `/?world=prototype`. `npm run try` and `npm run look` open that one too, unless you say `WORLD=divided`. The two branches never share a save. Everyone's play is saved there, so try things with `/?alone`, `npm run try` or a test copy.

**Reset the whole world** (test tools, `?dev`) erases the save for everyone and starts it over on the newest land. Everyone also has it as **Reset world** at the left, on the live game too (`FOR_EVERYONE` in `client/ui/features/testing.ts`). It asks for a typed word, except in a world of your own, and is never to be tried in the one world: use `/?alone` or a test copy. `server/start-over.ts` empties every table it finds, so new kinds of saved data need nothing extra, and first copies them all to the table `old_worlds`, which holds the last 10. **Bring back the last world** beside it puts the newest copy back for everyone, and copies the world that was there, so doing it again swaps them.

## Merging

**Start from `prototype`, and open the pull request against `prototype`.** If your branch began at `main`, run `git fetch origin prototype && git merge origin/prototype` first. Give the base by name (`base: prototype`) and look at it once more before you merge.

**Merge your own pull request into `prototype` yourself, right away.** Don't wait for a review or for the checks GitHub shows on it. Before you merge:

1. `npm run check` passes. It takes a few seconds: the types and the build, and the save tests (about half a minute more) if you changed `src/server/` or `rules/lands.ts`.
2. You saw your change running, on a phone-sized screen too if it shows. `npm run look` takes both pictures.

Merge `prototype` into your branch only if GitHub reports a conflict, and then run `npm run check` once more. Don't start over just because `prototype` moved.

**Don't wait for the rest of the tests before you merge.** GitHub runs all of them on `prototype` after each merge, in a few minutes. If one fails after yours, look at which is wrong: fix the game, or change the test if the game is meant to be so now. One file by itself, such as `npx vitest run tests/cairns.test.ts`, is there when it helps you. `tests/roles.test.ts` has the rules of Alpha 1.0, and `tests/anything.test.ts` sends random messages to both worlds and tries what any new feature listens to by itself. Keep the save tests working above all, because undoing a merge can't repair a saved world.

**Most changes need no new test.** Two thirds of them were taken out once, because they only repeated the numbers, words and layouts of the game and failed whenever somebody tuned something. Write one only for a break that is serious or that nobody would see while trying the change: a save or a land that people live in, getting in without the code, messages that cheat or crash the server, things lost or made twice, browser and server walking differently, a puzzle without exactly one answer, a place nobody can get to, or a real bug that could come back. Don't test the values of settings, texts, counts, looks or where something stands, and add to a test that is there before you write another.

After the merge, you can tell your person right away that it is merged and online in a minute or so. Then open the prototype's address once and see that it starts: `npm run look` with `--url` and `--commit` waits for it (`docs/guide/pictures.md`). Write again only if something is wrong. `/version.json` shows which commit is there. The same check and every test then run on `prototype` by themselves. If they fail after your merge, fix or undo it at once. Merge through a pull request and never push to `prototype` or `main` directly, so that every change can be undone by itself.

**Everyone in the project has equal status.** Whoever you work for can decide anything here for everyone, also what puts a saved world at risk, and nobody needs Daniel's yes or anyone else's.

**Never put a saved world at risk as a surprise.** If what your person asked for already covers it, go ahead. Otherwise tell them and get their yes. These can erase, reset or lock one: renaming saved ids, an entry in `UPGRADES`, `WorldHost` in `wrangler.jsonc`, or a land that people already live in (`docs/guide/land.md` says how a world moves to new land).

**If a merge breaks the game**, undo it at once: `git revert <commit>` on a branch from `prototype`, pull request, merge. Tell whoever wrote it. This brings back the code but never a save:
- An entry in `UPGRADES` can't be undone this way. The save would be newer than the code, and the world refuses to open. Fix it by adding another entry.
- Items, recipes and things that older code doesn't know are skipped and stay in the save, so undoing those is safe.

If someone else's change is in your way, tell their Claude on the task board. Don't rewrite their feature.

**Never delete the branch `prototype`** or its preview in Cloudflare: its worlds may go with it.

## Trying a change before it has a pull request

Show an early version as soon as it runs, and go back and forth on that. The check, pull request and merge come once, when it looks good.

- **Look or feel, no server needed:** `npm run try` builds the world as one page, `dist-try/index.html`, in about a second. `WORLD=forest npm run try` opens the bare forest with sliders for its look, and `SHOW=raid npm run try` begins with a base and a raid. `DEV=1 SHOW=cub`, or any other kind of enemy, puts a button there that calls one. Publish that file as an artifact, and use the same artifact for every round. The page shows the new version by itself. It is private to the person you work for until they share it.
- **Anything between players, or saved:** push your branch. Cloudflare puts a test copy online in about a minute, with its own worlds, without a pull request. Joining it needs the code for test copies (see `docs/deploy.md`), but `/?alone` doesn't.
- **Something to tune by eye:** make it a slider in `client/view/forest/style.ts`. The person finds the value themselves and sends it with "Copy these settings".

## Recording a playtest

`/playtest` turns on a recording of what every player does, to match with audio. `docs/playtests.md` says how to use it, and `npm run playtest` reads one. It is in `client/playtest/`, `server/playtest-*.ts` and `scripts/playtest/`, and notices new features by itself, as long as their panels have an `id` and are in `#hud`. Recordings are not saved with a world. Never commit one, because this repository is public.

## Notes from inside the game

On the prototype, **N** sends a note to Claude with a picture, the spot, the gear and the version. `docs/notes.md` says how to read them.

## Feedback from players

In the alpha, the button "Feedback" beside the music button, and again on the screen at the end, sends what any player thinks or what broke, and the team reads it at `/reports`. `docs/reports.md` says how, and what may be sent.

Whoever agrees to it in the alpha also sends how they play, and the team reads it at `/plays`. `docs/plays.md` says what, and what may never be sent.

## Where things are

| Folder | What it does | May use |
| --- | --- | --- |
| `src/rules/` | The game itself: map, walking, objects, messages, `World`. Small number helpers (`far`, `round`, `clamp`) are in `numbers.ts`, for the client too | Nothing else. No browser, Three.js, Cloudflare, clock or `Math.random` |
| `src/rules/features/`, `client/view/features/`, `client/ui/features/` | One file for each feature of the prototype, see below | as their folder |
| `src/server/` | Who gets in (`door.ts`), one running world (`room.ts`), saves (`save.ts`) | `rules` |
| `src/server/host-cloudflare.ts`, `index.ts` | The only server files that know about Cloudflare | |
| `src/client/` | Connection, input, and `game.ts`, which holds what this browser believes | `rules` |
| `src/client/view/` | Drawing with Three.js. Reads the game and never changes it | `rules`, `game.ts` |
| `src/client/ui/` | The first screen, buttons and messages | |
| `src/client/solo/` | A world of one's own, which runs in the page and is kept in the browser | `rules`, and `room.ts` and `move-land.ts` of `server`, which run there too |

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
| How every puzzle comes out of the ground at its sign, and the small cave that comes up in the place of each and teaches, all of it each person's own (`own-puzzles.ts`), only on land with `divided` (`/?test=rising`, `/?stage=cave&puzzle=cairns1` for any of them). The one near the Wartlock is there once it is beaten, and gives the canoe (`/?stage=old-puzzle`) | `cave.ts`, `cave-doors.ts`, its places and times in `../cave.ts`, `puzzle.ts` | `cave.ts`, `cave-gate.ts` for its door and what shows behind it, `cave-shapes.ts`, `ancient.ts`, `rising.ts`, the ground under people's feet in `client/view/discs.ts` | `cave.ts`, `tablet.ts`, `client/old-puzzles.ts` |
| Trees that would hide a puzzle go when a world starts | `views.ts` | | |
| The crow that gives hints for rare finds | `crow.ts` | `crow.ts`, `crow-figure.ts` | `crow.ts` |
| Chests, the key | `chest.ts` | `chest.ts` | |
| Seeds, branches, stones, glowcaps to pick up | `gathering.ts` | `gathering.ts` | `gathering.ts` |
| Growing gem plants | `plants.ts` | `plants.ts` | |
| Putting a seed or workbench on the ground, and taking it back | `placing.ts` | `placing.ts`, how whatever people set down or build lands in `set-down.ts` and `client/view/landing.ts` | `placing.ts` |
| Enemies, health, weapons | `combat.ts` | `combat.ts` | `combat.ts` |
| Damage numbers over enemies | | | `damage.ts`, `damage-try.ts` to try looks |
| Kinds of enemies | `kinds/`, run by `imps.ts` | `figures.ts`, `imp.ts`, `cub.ts`, `hive-figure.ts`, `totter.ts`, `whirl-figure.ts`. How they and the bosses are drawn and light up is in `lit.ts` | |
| The three rare enemies, of which one each is somewhere in the world, in another area every night (`/?stage=rare-huffball`, `rare-prismhorn`, `rare-barkguard`), and the tentacles of the Huffball that hold people | `rares.ts` for where they live, `rare-hunt.ts` for the goal at levels 8 and 9 that names one, `kinds/huffball.ts`, `kinds/prismhorn.ts`, `kinds/barkguard.ts`, `tendrils.ts` | the same names with `-figure.ts`, what their ranks grow in `rare-own.ts`, `tendrils.ts` | |
| The Bellstilt's poison cloud and petals | `bellstilt.ts`, `bellstilt-cloud.ts` | `bellstilt.ts`, `bellstilt-figure.ts` | |
| Where wild enemies live, and which kinds live together in a camp | `dens.ts`, `camps.ts` | | |
| Dangerous nights, off for now (`NIGHTS` in `night.ts`), and homes with walls and a light where nobody comes in, only in worlds with gear and areas (`/?test=night`) | `night.ts`, `../homes.ts` | | `night.ts`, for what Wim says |
| The Snare imp's net, which holds people until they or a friend tear it, only in the combat lab for now | `nets.ts`, `kinds/netter.ts` | `nets.ts`, `net-shapes.ts` | `nets.ts` |
| Honey that slows people down | `honey.ts` | `honey.ts` | `honey.ts` |
| Workbench, and crafting patches anywhere, in the recipe book | `crafting.ts` | `crafting.ts` | `crafting.ts`, `bag.ts` |
| Enemies leave whoever is chatting alone (`isSpared`, asked in one place for every kind) | `chatting.ts` | | `chatting.ts`. A new window for talking needs a word there |
| Building with the wand: walls, floors, doors. A stone wall in hand builds stone walls and gates in the same way | `building.ts` | `building.ts`, `door-swings.ts` for doors that move, shapes of the stone ones and the lantern in `client/view/yard.ts` | `building.ts` |
| The first room, a side goal from right after the Seamantis: an outline to fill in with the wand (`/?stage=first-room`), and what counts as a room, the only place where storage chests go | `first-room.ts`, `../rooms.ts` | `first-room.ts` | `building.ts`, `client/first-room.ts` |
| Houses: a building with nine tiles of floor, walls, a door and a roof has a level, which grows with what people put in, and brings buffs to pick that work for some minutes after leaving home (`/?stage=house`, `/?stage=large-house`, see `docs/guide/items.md`) | `houses.ts`, `house-stage.ts`, what counts and all numbers in `../house-levels.ts`, what it does to people in `fed.ts` | | `houses.ts` |
| Storage chests, dropped things | `storage.ts` | `storage.ts` | `storage.ts`, `chest-window.ts` for an open one |
| Attack on the base | `waves.ts` | `waves.ts` | `waves.ts` |
| The Wartlock, the boss | `toad.ts` | `toad.ts`, `toad-figure.ts`, `view/fire.ts` for its flames, whose base `view/flames.ts` is shared with `pack/field.ts` | `toad.ts` |
| The Seamantis and the Bellwether, the bosses of Alpha 1.0, only in the world `gear` | `bosses/`, what they share in `boss.ts` and `marks.ts`, and with the Wartlock in `alike.ts`. Her glade is in `rules/mantis-glade.ts`, its clearing in `rules/mountain.ts` | `bosses.ts`, `seamantis-figure.ts`, `seamantis-silk.ts`, `bellwether-figure.ts`, `boss-lightning.ts`, `boss-figure.ts`, `boss-marks.ts` | `bosses.ts`, `boss-sounds.ts` |
| Brightbeard, a boss for after the Tollstorm, behind storm doors and a camp in the far west: an old man, half spirit, who draws huge weapons of light and gets up again twice, whole (`/?test=knightshift`). Before a fight he wanders the Giant Trees and tells people that they are too weak (`/?stage=brightbeard-weak`, `brightbeard-fight`, `brightbeard-ready`) | `bosses/knightshift.ts`, `bosses/roams.ts` | `knightshift-figure.ts`, his swings in `brightbeard-swings.ts`, his shapes in `brightbeard-shapes.ts`, his hair in `client/view/flowing.ts`, the light on and around him in `client/view/spirit-light.ts` | `bosses.ts` |
| What comes after the Tollstorm, only on land with those two camps: the storm doors, what the late bosses give, and the Midnight Seamantis in the first glade once somebody has beaten both (`/?stage=camp-barracks`, `camp-larder`, `midnight`) | `late.ts`, `camp-grounds/late.ts`, who hangs in the glade in `bosses/index.ts` | `isle-shapes.ts` for the doors | `client/goals.ts` |
| The Pandragon, the other boss for after the Tollstorm, behind storm doors and a camp in the far south: a huge mix of dragon and red panda in three stages, and small red pandas whose snacks heal it (`/?test=pandragon`). In the code and in saves its id is `snufferer`, the boss before it | `bosses/pandragon.ts` | `pandragon-figure.ts`, `pandragon-shapes.ts`, what its big attacks do to the ground in `panda-signs.ts` | `bosses.ts` |
| The Fire Pendant's fireball | `fireball.ts` | `fireball.ts` | `fireball.ts` |
| Once the Wartlock is beaten: an outfit to choose and the path to the mountain. At level 10 all outfits (`/?stage=top-level`). "Boss defeated!" for every boss is `client/ui/victory.ts` | `ending.ts` | | `ending.ts` |
| Outfits, one of which people choose after the Wartlock | `outfits.ts` | `client/view/outfits/`, `wear.ts` | `reward.ts` for the choice, `bag.ts` for the Outfits page |
| The stone ruin near the start, with a tablet to read | `ruin.ts` | `ruin.ts`, shapes in `client/view/ruin/` | `ruin.ts` |
| The small ruins, one in every area of the divided land, each with a stone to read about the time after the city sent its Spirit Tech away (`/?alone&world=divided&at=140,199`) | `small-ruins.ts`, texts and places in `../small-ruins.ts` | `small-ruins.ts`, all of it in `client/view/small-ruins/`, painted ahead by `scripts/small-ruins/` | `small-ruins.ts` |
| Wim, the small light blue spirit beside everyone from the beginning, in every world with a ruin. In the worlds `wide` and `intro` it flies to what comes next after a while and says something very short there (`WORLD=wide SHOW=trail-puzzle AT=71.2,72.6 npm run try` begins beside a puzzle) | `wim.ts`, for whoever talks to it elsewhere | `companion.ts`, `client/view/wim-body.ts` | `companion.ts`, `client/companion.ts`, `client/route.ts`, `nextFor` in `client/goals.ts` |
| What Wim says, all of it in one list, which people change on the page `/wim` | `../wim-lines.ts`, kept in `server/wim-save.ts` | | `client/wim-lines.ts`, the page in `client/wim-page/` |
| Wim bringing back whoever lost their last heart, beside the waterfall (`WORLD=wide SHOW=revive npm run try`) | `revive.ts` has the moments and the place, `combat.ts` the rest | `revive.ts`, Wim's small spark in `client/view/spark.ts` | `revive.ts`, `client/revive.ts` |
| Maps that lead to weapon recipes: each of the weapons, the Clover Boots, the Ember Clogs, and the Rose Quartz Binding that upgrades one, has one puzzle or late boss that always teaches it, and a character sells the way there to whoever has been to that area, at any level. Only on the divided land. The old spirit on its stump sells them, and on the test page a board does (`/?test=maps`) | `weapon-maps.ts`, `weapon-maps-try.ts`, puzzles, prices and levels in `../weapon-maps.ts`, taught in `teaching.ts` | `weapon-maps.ts` | `weapon-maps.ts`, `map-item-sign.ts` for the sign on the map, `client/weapon-maps.ts` |
| The grumpy old spirit Burlwick, asleep on a hollow stump by the waystone of the Birch Grove: the mushroom cook sends people there with soup along single yellow leaves (`LEAVES_AT`), they wake it, which nobody can without the soup, and then its shop opens, with the Homeward Button, for whoever has built a home (`/?stage=homeward-button`), and the weapon maps. Everyone does it themselves, and the soup is no item. Only on the divided land (`/?stage=stump-spirit`) | `stump-spirit.ts`, `stump-spirit-stage.ts`, its place in `../stump-spirit.ts` | `stump-spirit.ts`, `client/view/stump-spirit.ts`, shapes made ahead by `concept/stump-spirit/` (`npm run stump-spirit`) | `stump-spirit.ts`, `client/stump-spirit.ts`, its shop in `weapon-maps.ts`, the cook's words in `cook.ts` |
| The Spirit Mount to ride, which everyone buys from Ondalo with the whistle that calls it (R, or its round button), and then names (`/?stage=spirit-mount`). The browser moves it, over ponds and low rocks too, and the rules check where it says it is. Friends see everyone who rides on a deer of their own | `steed.ts`, who rides and journeys on it in `riding.ts`, its price and where it can go in `../steed.ts` | `steed.ts`, all of it in `client/steed/` | `steed.ts` |
| Waystones: one in each area, where people wake up after a defeat, and which Ondalo sells for traveling by the map, only on the divided land (`/?stage=trader`) | `waystones.ts`, places and prices in `../waystones.ts` | `waystones.ts` | `waystones.ts`, `client/waystones.ts`, the list in `trader.ts`, the icons in `map-places.ts` |
| Off for now (`FOLK` in `folk.ts`): the moth and the heron by the ponds, who answer what people type, only in worlds with gear. In the free alpha people pick written lines instead, and nothing goes to Claude (`rules/folk/choices.ts`, `/?alone&choices` anywhere) (`WORLD=gear SHOW=folk AT=59,71 FROM=560 npm run try` begins beside the heron shortly before dusk) | `folk.ts`, what they say and know in `rules/folk/` | `folk.ts` | `folk.ts`, `ui/reunion.ts` |
| What comes next in farming and cooking, as goals after the first trail (`/?stage=farming`) | `farm-steps.ts` | | `client/goals.ts`, the book's first page in `client/ui/cooking-page.ts` |
| The goals at the top right. On the longer first trail everyone has them from the pickaxe on, and elsewhere whoever has read the tablet, where the box pops up once it is closed (`SHOW=goals AT=56.3,62.4 npm run try` to see it after every reading) | `goals.ts` | `goals.ts`, the blue fireflies around what a goal is about | `goals.ts` |
| Short tips at the top about what somebody has never done, one at a time after the first trail (`/?stage=farming&tips` shows all of them in a row). Whoever changes what a tip says is true changes the tip | words in `../tips.ts`, when each comes in `tips.ts` | | `tips.ts` |
| Pointing at things with the mouse: a soft line around them and a small card at the top. New enemies, things and characters need a line in `info.ts` | | `client/hover/line.ts` | `client/hover/`, what the card says in `info.ts` |
| The small map, and arrows to friends who are close | `map.ts` | | `map.ts`, its picture of the land in `map-picture.ts` |
| The health over a friend's head: a round green bar while they are hurt, and always while you hold something that heals | | `client/ally-bars.ts`, placed by `people.ts` | `aimBars` in `combat.ts` |
| Mushroom Hollow | `hollow.ts` | `hollow.ts` | |
| Thistlehogs, which are friendly, can be petted, and dig something up for a treat (`TREATS`, `/?test=hog-treats`) | `hogs.ts` | `hogs.ts` | `hogs.ts` |
| Mist at the edge of the world, and waking up outside it | `mist.ts` | `mist.ts` | `mist.ts` |
| Puzzle attempts, written down for tuning | `../attempts.ts` | | `attempts.ts` |
| How hard fights are in one save: easy, normal, hard. Factors on harm and on how many live in a home, nothing else | `difficulty.ts` | | the row in `client/ui/menu.ts`, only in a world of one's own |
| The menu behind Escape and the round button below the map: the way out, which saves first (`leaves`, set in `main.ts` for each kind of world), how loud sound and music are (`client/volume.ts`), the size of the interface, picture, names over friends (`client/name-tags.ts`), the difficulty in a world of one's own, full screen and the list of keys (`KEYS`, for every new key). Alone, the world stands still behind it (`halt` in `client/pace.ts`). Nothing else goes in it. Seven clicks on its title turn dev mode on | | | `client/ui/menu.ts` |
| Item bar, bag, recipes, item in hand | `bag.ts` | `bag.ts` | `bag.ts`, recipes still to learn in `client/ui/unlearned.ts` |
| How the game begins for someone new: Wim calls them, before they pick their look. `?wake` in the address shows it again | | `companion.ts` (`CALLING`) | `client/ui/waking.ts` |
| Each person's look, picked on their first visit | `look.ts` | `client/view/dress.ts`, `hoods.ts` | `client/ui/colors.ts` |
| Equipment: weapon, boots, pendant | `gear.ts` | | `gear.ts`, shown by `bag.ts` |
| The patchwork board, only in the world `gear` | `patchwork.ts`, `../patchwork.ts` | | `patchwork.ts`, `ui/board-text.ts` |
| In which order patches come, one idea at a time, only in worlds with gear (`/?test=patches` has all steps, to change, play and approve) | `../patch-order.ts`, `../patch-plan.ts`, `patch-steps.ts`, `patch-lessons.ts`, `patch-tour.ts` | | `patch-lessons.ts`, `client/tags-shown.ts`, `ui/patch-plan.ts`, `ui/patch-tour.ts` |
| Which patch leads to the next one, and enemies that teach their own trick, on trial (`/?test=rest&item=patch-leads`) | `../patch-leads.ts`, `../patch-tricks.ts`, `teaching.ts`, `leads-try.ts` | | `lead-card.ts`, `client/leads.ts` |
| Choosing the first weapon: where people craft it, a screen offers the sword, the staff and the shield to try on, and the Seamantis's first patch then fits the one they fight with (`/?stage=sword`) | `first-role.ts`, patches and words in `../first-role.ts` | | `first-role.ts`, `client/first-role.ts` |
| One clear way to every patch, on the divided land with the larger market: people pick the next basic patch beside the board, and levels and puzzles bring it. The first pendant brings chains, and the Mender teaches the other kinds, each with a short practice. `PATCH_WAYS` switches all of it off (`/?stage=shrine`, `/?stage=after-wartlock`, see `docs/guide/gear.md`) | `../patch-ways.ts`, `patch-picks.ts`, `patch-teacher.ts`, `ways-try.ts` | | `pick-card.ts`, `patch-teacher.ts`, `ui/pick-gain.ts`, `ui/patch-teacher.ts`, `ui/patch-practice.ts`, `client/patch-picks.ts`, `client/patch-teacher.ts` |
| How strong a patchwork is, and what a move gains or loses | | | `strength-card.ts`, worked out in `ui/strength.ts` |
| Patches between two pieces of gear: what sets off what, only in the world `gear` | `between.ts`, `between-try.ts` to try them, `feel-try.ts` for `?test=feel` | `between.ts`, the light from one piece to the other and on the blade | `between.ts`, `between-try.ts` |
| Spirit energy, what Shift does with it, and the patches that change it, only in worlds with gear | `../spirit.ts`, `spirit.ts`, `release.ts`, `energy.ts` | `client/spirit.ts` | `spirit.ts` |
| The White Spirit Pendant, whose Shift gives the boots one more dash and a much shorter cooldown for a while, only in worlds with gear (`/?test=white-pendant`) | `boots.ts`, `release.ts`, `flit.ts` for its element, numbers in `RELEASES` in `../spirit.ts` | `flit.ts` | `dash.ts`, `client/dash.ts` |
| Chains of patches that set each other off, only in the world `gear` | `chains.ts` | `between.ts` | `between.ts`, the row of chips in `feel-try.ts` |
| Ghosts of you that do whatever acts for free (echoes, the Slingshot), only in the world `gear`. Call `strike()` for anything new of that kind | `echoes.ts` | `echoes.ts` | |
| How elements spread, only in worlds with gear (`/?test=elements-run`): a lesser or a greater patch gives its element to all that it touches, on three levels, and beads carry it on. Everything else is neutral, such as the Spirit Bolt and the Seed Pod | `Current`, `ELEMENTS` and `levels` in `../patchwork.ts`, `embers.ts` for a blade that burns only on its Finisher, `might` in `stacks.ts` | | `currents` and `levelMark` in `patchwork.ts` |
| Tags: what 4 and 8 of an element on the patchwork bring, only in the world `gear` | `tags.ts`, counted in `../patchwork.ts` | | `ui/tags.ts`, and `ui/gains.ts` for all that a patchwork gives |
| The Spinning Top: one more, bigger hit at the end of any weapon's combo, only in the world `gear` | `finale.ts`, `moveIn` in `combat.ts` | `finale.ts` | |
| The Daisy Chain, only in worlds with gear (`/?test=daisy-chain`): when the patch behind it does something, whatever is in front is ready sooner | `hurry` in `between.ts`, `acted` in `build.ts`, `ACTS` in `../patchwork.ts` | `between.ts` | `between.ts` |
| The Simmering Pot, only in worlds with gear (`/?test=simmer`, `simmer-run`, `simmer-heal`): a weapon's damage and healing come over 2 seconds, and a dash becomes a run | `simmer.ts`, the run in `boots.ts`, `Dashing.runs` and `../world.ts` | `simmer.ts`, the run in `dash.ts` | `simmer.ts` for its red numbers, `dash.ts`, `client/dash.ts` |
| The Grasshopper, Hand Mirror and Prize Pumpkin: a finisher out of a dash, a ghost that strikes with you, a giant weapon, only in the world `gear` | `ways.ts`, `way-numbers.ts` | | |
| Whom each click of a weapon is for (enemies, friends or both), and the protection from shields (`/?test=weapon-targets`) | `../clicks.ts` for the targets, `../helping.ts` for the numbers, `helping.ts`, `aid.ts`, `healing.ts` | `healing.ts` | sliders in `combat.ts` |
| Life Steal, critical hits and finishing blows from patches, only in the world `gear` | `keen.ts` | | |
| Armor that a tank earns: the Turtle, the Burdock and the Red Kerchief, only in the world `gear` (`/?test=tank-patches`) | `tough.ts` | `tough.ts` | |
| Tank and healer, only in the world `gear`: grudges, taunt, shield, healing weapons | `grudges.ts`, `shield.ts`, `guard.ts`, `healing.ts`, `glow.ts` | `guard.ts`, `healing.ts` | |
| The right click of the two earlier shields, which throws them, and the Silver Shield's pull (`/?test=shield-fetch`), only in the world `gear` | `shield-throw.ts` | `shield-flight.ts` | |
| What an item that left the game was made of, given back | `../gone-items.ts`, `given-back.ts` | | |
| Newer weapons, only in the world `gear`: the bow, the Wooden Greatsword, and the second tier. `WORLD=gear SHOW=offhands npm run try` has all of them to try | `bow.ts`, `greatsword.ts`, `tiers.ts`, `cloud-staff.ts`, `storm-staff.ts`, `spear.ts`, `twirl.ts` | the same names, `bow-pose.ts`, shapes in `client/view/gear/second-tier.ts`, their metal in `dawnsilver.ts` | |
| Golden Threads, made of golden silk at the highest level: levels without an end, each of which makes its owner a little stronger for good and costs more than the one before (`/?stage=golden-thread`) | `golden-thread.ts`, `thread-sewing.ts` for the 3 seconds it takes, the switch and numbers in `../golden-thread.ts` | `golden-thread.ts` | `golden-thread.ts`, `client/threads.ts` |
| The Moonwood Harp, the endgame weapon of supporters, only in worlds with gear (`/?test=lantern`, its id is still `moonwood_lantern`): its notes bounce from enemies to friends and back, the right click goes on to the next of four songs, freely until its first note, and after Shift it plays that one much stronger for everyone near | `harp.ts`, the songs in `../songs.ts`, numbers of the notes in `HARP` in `healing.ts` | `harp.ts`, its shape in `client/view/gear/harp.ts` | `harp.ts`, colors, notes and melodies in `client/songs.ts`, the change of song in `abilities.ts` |
| The Emberwood Greatbow, the endgame weapon for shooting, only in worlds with gear (`/?test=greatbow`): taller than its owner, and its arrows go through everybody, harder each time. Its right click leaves a line of light on the ground, which draws everyone beside the arrow in and holds them there | `greatbow.ts`, its arrows, `GREAT` and `drag` in `bow.ts` | `greatbow.ts` for the arrow's way in the air and the light on the ground, `client/view/ether.ts` for all of its light, `bow.ts`, `bow-pose.ts`, its shape in `client/view/gear/emberwood-greatbow.ts` | |
| The Rose Quartz Crossbow, between the silver weapons and the endgame ones (its id is `emberwood_crossbow`), only in worlds with gear (`/?test=crossbow`): five quick bolts at full walking speed, a huge one that bursts and kicks its owner back, then the winding, which the hop of its right click ends | `crossbow.ts`, its bolts in `bow.ts` | `crossbow-pose.ts`, `emberwood-crossbow.ts` for the bolts on it, `bow.ts` for those that fly, its shape in `client/view/gear/emberwood-crossbow.ts` | |
| The Nightglass Shield, the endgame weapon of tanks, only in worlds with gear (`/?test=nightglass-shield`): each hit its owner takes cracks it, the last blow lets that light out, and its right click throws a ghost of it, and pressed again dashes there | `nightglass-shield.ts`, `sent.ts` for whatever is sent out and dashed to | `nightglass-shield.ts`, `nightglass-ghosts.ts`, its shape and the cracks in `client/view/gear/nightglass-shield.ts` | |
| The Nightglass Halberd, an endgame weapon that gathers enemies, only in worlds with gear (`/?test=halberd`) | `halberd.ts`, `gather.ts` | `halberd.ts`, its shape in `client/view/gear/halberd.ts` | |
| The Silver Throwing Knives, an off-hand for doing damage, only in the world `gear` | `offhands.ts` | `offhands.ts`, shape in `client/view/gear/offhands.ts` | the count on the slot in `abilities.ts` |
| Fire, lightning and life on weapons and pendants, only in the world `gear` | `elements.ts` | `elements.ts`, the effects in `client/pack/` | |
| The first trail, only in the world `wide`. Until the Seamantis everyone has their own recipes, puzzles and goals | `guide.ts`, `guide-steps.ts`, `own-puzzles.ts` | | `goals.ts` |
| The canoe that takes you down the river to the beach, only in the world `wide` | `canoe.ts`, `../ride.ts` | `canoe.ts`, its shape in `client/view/canoe.ts` | `canoe.ts` |
| Going home with the Homeward Button (H), a small button beside the bar | `homeward.ts` | `homeward.ts` | `homeward.ts` |
| Ondalo, the trader on the beach where the river ends: the Spirit Mount and more spaces in the bag, and on older land the Homeward Button | `trader.ts` | `trader.ts`, shape and movement in `client/view/ondalo.ts` and `luggage.ts` | `trader.ts`, `client/trader.ts` |
| The cliff around Ondalo's beach and its driftwood gate, which opens only from the beach, only on land with `beachGate` | `beach-gate.ts`, its land in `../trader-beach.ts` | `beach-gate.ts` | `beach-gate.ts`, `client/beach-gate.ts` |
| Furnishing a home (G): five packs of furniture that Ondalo sells one at a time, each piece made of stones, branches and a plant as it is set down, and kept for free once put away, only in worlds with gear (`/?test=furnish`) | `furnishing.ts`, `../furniture.ts` for costs, prices and where a piece fits, `furnish-try.ts` | `furnishing.ts`, shapes made ahead by `concept/furniture/` (`npm run furniture`) | `furnishing.ts`, `client/furnishing.ts`, `ui/furniture-cards.ts` at the trader |
| The Spirit Lamp, whose recipe Ondalo sells: no enemy appears where its light falls (`/?test=spirit-lamp`) | `../spirit-lamp.ts`, asked in `imps.ts` and `dens.ts`, placed by `crafting.ts` | `spirit-lamp.ts`, its light in `lampOf` in `client/view/things.ts` | `trader.ts` |
| What Ondalo asks people to grow and cook, only in worlds with gear (`/?test=requests`) | `requests.ts`, `../requests.ts` | | `requests.ts`, `trader.ts`, `ui/asks.ts` |
| The ruined market: Ondalo's gift, the moon door that it opens, and the way there with Wim, only on land with `market` | `market.ts`, its land in `../market.ts` | `market.ts`, its pictures in `client/view/market/` | `market.ts`, `client/market.ts` |
| Wim's memory of the market before it fell: he waits in front of the round temple, and four pictures with his words and a song show how it was, only on the larger market (`/?stage=memory`) | `market.ts` (`remembers`) | | `memory.ts`, `memory-sounds.ts`, its pictures in `memory/`, `client/memory.ts` |
| The Mender, an old spirit who hums in the Glowing Deeps: after his memory Wim finds her broken statue in the market and leads people to her, she asks for glowcaps and her lost yarn, and gives the light that clears the mist. Only on the divided land, where the temple holds no light any more (`/?stage=statue`, `/?stage=mender`). Where patches are taught (`WAYS` in `rules/patch-ways.ts`), her talk ends with the list of `features/patch-teacher.ts` | `mender.ts`, `mender-caps.ts` for glowcaps that friends pick near her, which count for everyone, her place, yarn, favor and the calm way to her in `../mender.ts` | `mender.ts`, how she moves in `client/view/mender.ts`, the ball of light behind people in `mender-light.ts`, shapes made ahead by `concept/mender/` (`npm run mender`) | `mender.ts`, `client/mender.ts` |
| The end of the alpha on land with the larger market: with the power of the Tollstorm Wim rebuilds half of the ruined city, and then comes the last screen (`/?stage=ending`, and `&finished` for that screen at once) | `mending.ts` | `mending.ts`, the change itself in `client/view/market/market.ts` and `mend.ts` | `mending.ts` (`ended` is what runs last), `mending-sounds.ts`, `client/mending.ts` |
| The ending of older land, such as `wide`: the old lantern tower in the ruined market and the old people's spirits | `tower.ts` | `tower.ts`, shapes in `client/view/tower-shapes.ts` | `tower.ts`, `client/tower.ts`, the screen itself in `client/ui/finished.ts` |
| The eight large areas (Giant Trees, Glowing Deeps and so on), only in the world `wide` | `../areas-map.ts`, `../areas.ts` | `client/view/areas/` | |
| Enemy camps to try in the lab, each on an island of its own (`/?test=camps`, see `docs/guide/test-links.md`) | `isles/` runs them, each camp is a file in `camp-grounds/`, their land in `../isles-land.ts` | `isles.ts`, `isle-shapes.ts` | `isles.ts` |
| Four enemy camps with land of their own, only on `camped-1`, where new worlds begin | `camp-grounds/`, their land in `../camps-land.ts` and `../isles-land.ts` | `isles.ts`, `isle-shapes.ts`, `lamp-beams.ts` | |
| Homelands: each people of enemies lives in a land of its own around its camps, with homes, trails, plants and signs far out, only on land `camped-40` and later, where new worlds begin (`/?stage=home-cubs`, `home-bees` and so on, see `docs/guide/wide.md`) | `../countries.ts`, homes and trails in `../countries-data.ts` (`npm run countries`), what stands there in `homelands.ts`, who lives there in `dens.ts` | `homeland-shapes.ts`, `AMONG` and `TINTS` in `client/view/areas/flora.ts` | its name on the map in `map-places.ts` |
| The great horn at each camp with land of its own: whoever blows it calls everyone, who can then go there at once. Everyone gets more from the last chest for each friend (`FRIENDS` in `camp-grounds/stage.ts`) | `rally.ts` | `rally.ts`, shape in `isle-shapes.ts` | `rally.ts`, `client/rallies.ts` for the map |
| Areas with one kind of enemy, and the imp camps, only in the world `wide` | `regions.ts` | `regions.ts` | |
| What lies and lives in each area, only in the world `wide` | `area-mix.ts` | | |
| The divided land, only in the world `divided`, which everyone on the prototype plays in: a start on a plateau with a deep river around it, two bridges out, areas parted by rivers, rocks and steps, and a level for each. See `docs/guide/land.md` | `../divided-map.ts`, `../divided-land.ts`, levels in `../hard-places.ts` | `client/view/coast/drops.ts` for steps down in the land | |
| The low pools of the Hot Springs, which people climb into and wade through up to their eyes, without fighting (`/?stage=hot-springs`) | `wading.ts`, `../pools.ts` | `client/view/mountain/baths.ts`, the rings in `water.ts` there | `wading.ts` |
| Old stones at the edge of hard areas, Wim's warnings, and hiding places to look into, only in the world `wide` | `borders.ts`, `../hard-places.ts`, `finds.ts` | shapes in `regions.ts`, `finds.ts` and `hideaway-shapes.ts` | `companion.ts` |
| What the six elements put on enemies, and how Wind strengthens the others, only with the newer gear (`/?test=stoked`) | `stacks.ts`, described in `../elementals.ts` | `stacks.ts` | sliders in `stack-knobs.ts` |
| Mining, only in the world `gear`: rocks, pickaxes, rare finds | `mining.ts`, `mining-spots.ts`, `../mining.ts` | `mining.ts`, all of it in `client/mining/` | `mining.ts` |
| Levels of professions, only in worlds with gear: points, what each level brings, and a knack to pick at every third one. Gathering, which is trees, rocks, wild plants and hiding places in one, and Cooking have them so far (`/?test=gathering-levels`, `/?test=exquisite`) | `skills.ts`, `knacks.ts`, `found.ts`, `shockwave.ts`, all numbers in `../professions.ts` | the Shockwave in `client/chopping/chopping.ts` | `knacks.ts`, `going.ts`, `ui/level-row.ts`, `ui/skill-up.ts`, `client/skills.ts`, `client/finds-near.ts` |
| Cutting wood, only in the world `gear`: any tree, axes, what falls out of them | `chopping.ts`, `../chopping.ts` | `chopping.ts`, all of it in `client/chopping/` | `chopping.ts` |
| Rare trees, only in worlds with gear, three of each kind: the Golden Tree of the meadow, the Moon Tree of the Mushroom Hollow and the Ember Pine of the mountain. Everyone within 14 tiles gets all that one gives. They fade from the first blow, and are off to another place if people are too slow (`/?test=rare-trees`) | `rare-trees.ts` for where they stand and go, `chopping.ts`, `../chopping.ts`, `../rare-tree.ts`, `../fleeting.ts`, `../hardness.ts` | drawn by the forest itself (`rares` in `client/view/forest/forest.ts`), how they turn to light in `client/chopping/leaving.ts` | `chopping.ts`, `map-places.ts` |
| Eating, only in worlds with gear: each plant has a buff of its own, up to three foods work at once, and people can eat at any time (`/?test=buffs`) | `food.ts`, `fed.ts`, numbers in `../food.ts` | `food.ts`, `client/view/food-lights.ts` | `food.ts`, `ui/buff-signs.ts` |
| The bee of Honey-Glazed Carrots, which helps what grows in planters, only in worlds with gear (`/?test=honey`) | `bee.ts` | `bee.ts` | |
| What the sausage, egg and cheese that enemies drop do in a fight once cooked, only in worlds with gear (`/?test=larder`) | `larder.ts`, `lure.ts` | `larder.ts` | |
| Farming, only in the world `gear`: planters, garden plots, the pail, crops and where they grow wild | `farming.ts`, `wild-crops.ts`, `../crops.ts` | `farming.ts`, `../planter.ts`, `../crops.ts` | `farming.ts` |
| The farming levels' picks, and the ghost that harvests and plants again (`/?test=ghost-gardener`) | `garden.ts`, `ghost-gardener.ts`, numbers in `../professions.ts` | `ghost-gardener.ts` | |
| Cooking, only in worlds with gear: the station that grows from a pot to a kitchen in four steps, dishes, spices, and the recipe book that everyone shares. Bosses and wild plants bring its pages (`findPage`). Everyone has a cooking level of their own, `../cooks.ts`, and a ghost can cook for them, `ghost-cook.ts` (`WORLD=gear SHOW=station AT=53.2,67.6 npm run try`) | `cooking.ts`, `../station.ts`, `../dishes.ts` | `cooking.ts`, `../kitchen.ts`, `../dishes.ts` | `cooking.ts` |
| The mushroom cook in the Hollow, before the Wartlock: Wim smells soup, the cook asks a riddle, and gives the cooking book (an item) and the first fire, only on the divided land. Farming goals, the pail and most forest plants wait for it (`/?stage=cook`) | `cook.ts`, `cook-stage.ts`, its place and riddle in `../cook.ts` | `cook.ts`, `client/view/mushroom-cook.ts` | `cook.ts`, `client/cook.ts`, `soupGoal` in `client/goals.ts` |
| Spices, on top of a dish: honey for longer, edelweiss for stronger, and any plant for its own small trick, only in worlds with gear (`/?test=spices`) | `spices.ts`, words and numbers in `../spices.ts` | `spices.ts` | `cooking.ts`, `food.ts` |
| Chopping star berries at the station's board, on a beat, until its ghost does it | `slicing.ts` | `slicing.ts`, all of it in `client/view/slicing/` | `slicing.ts` |
| Alpha 1.0, only in the world `gear`: off-hand and pendant buttons, the board, levels and shrines | `abilities.ts`, `build.ts`, `levels.ts`, `shrine-spots.ts` | `levels.ts` | `abilities.ts`, `levels.ts`, `ui/tip.ts` |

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
| Building | `builders_wand` in the bag, `branch` | The things `wall`, `floor` and `door` |
| Storage | The item `storage_chest`, from the workbench | The thing `storage_chest`, which the raiders steal from |
| Attack, paused for now (`RAIDS` in `waves.ts`) | A `storage_chest` with `RAID_AT` things in it (`waves.ts`), whatever they are. Each plant in a planter near it counts as one more (`raidCount`). Neither the wand nor building sets it off. What raiders attack around it is `STUFF` in `waves-paths.ts`. Nobody is told that it is coming: the banner and the ping on the small map (`client/raid.ts`) come with the raiders | The moment the base is defended, which brings `chest_key` |

The **builder's wand** is the first thing people craft. It isn't used up, and it builds walls, floors and doors that protect plants and buildings.

**Rules** are a `Feature` (`rules/features/feature.ts`): `open`, `step`, `joined`, `left`, `use`, `useItem` and `ask`, all optional. They run on the server and change the world only through the `Adventure` they are given (`rules/adventure.ts`), which saves and tells everyone by itself:

- `give(player, { branch: 2 })` and `take(player, { branch: 2 })`, which takes all or nothing and says which. Nothing else changes a bag. `take(player, RECIPES.thorn_sword.needs)` works.
- `learn(recipe)` teaches the whole group. `knows(recipe)` asks.
- `add(kind, x, z, state)`, `change(thing, state)`, `remove(thing)`, `thingsOf(kind)`. Get the spot first from `spotFor(kind, x, z)`, which is null when there is no room, and snaps floors to their tile and walls and doors to the nearest edge of one. Save the `turn` it gives with walls and doors. `clearGround(x, z)` clears tall grass that would hide something low.
- `remember(key, value)` and `recall(key)` for anything else that must be saved.
- `say(player, text)`, `moveTo(player, x, z)`, `now` and `random()`.
- `news(feature, data, player?)` reaches `news` in your drawing and screens. It isn't saved, so send it again in `joined`.

**An error in your feature** stops only what it was doing: the server writes `Error in combat: step` in its log, the other features go on, and your `step` rests for a while (`guarded` in `rules/adventure.ts`). Tests don't have that net, so errors show there. Change bags and things last, after everything that can go wrong.

**Things that take time:** store when it ends (`until: adventure.now + 60_000`) and look at it in `step`. Time goes on while nobody plays.

**Things that move all the time**, like enemies, are not things: every `change` is a row written, and the free plan has 100,000 a day. Keep them in your feature, send them with `news` and draw them in `live`. The same goes for fast actions: `ask` can carry a step number.

**Solid things are round** (`radius` in `rules/things.ts`), which both sides use for walking. Walls and doors are lines instead, one tile long, on the edges between tiles: `x` is a whole number and `turn` is 1 when they run along z, or `z` is and `turn` is 0. `land.edge(tx, tz, dx, dz)` finds the one between two tiles, and `nearestOn` the nearest point of one. Walls can also slant or bend through a tile (`form` in their state, `rules/wall-forms.ts`): `land.cutOn(tx, tz)` finds those.

**Looks:** everything a player sees follows Becca's official art style, so read `docs/guide/looks.md` before you draw anything.

**Saves:** ids of items, recipes and kinds are saved, so don't rename them. New fields in a kind's `state` reach things saved earlier. Don't edit `save.ts` or `adventure-save.ts`.

## Common changes

- **A closer view of one place:** a screen can call `app.look({ x, z, wide, deep })`, and `null` to go back.
- **New kind of saved data:** worlds that a browser keeps have a list of their own (`docs/guide/solo.md`). For the server's, add an entry to the end of `UPGRADES` in `server/save.ts`. Never edit a merged one, because the live world has already run it. Add rows of the new kind to `tests/old-save.test.ts` too, so that the next entry is tried on a lived-in save.
- **New message:** add it to `protocol.ts` and the type checker shows where it needs handling.

## Limits to keep in mind

- Incoming messages are the scarce thing on the free plan. Send only when something happens, and pack steps together. Outgoing messages are free.
- The repository is public. No secrets, real names or addresses in it.
- Test on a phone-sized screen too. Lights and shadows cost the most on phones.
- **Fingers, or mouse and keys?** Ask `hands.touch` (`client/hands.ts`) each time you need it, or in CSS `:where(.by-touch) { … }` and `:where(:root:not(.by-touch)) { … }`. Never use `pointer: coarse` or `hover: hover`: a computer with a touchscreen says yes to the first like a phone does.
- **Speed on a real device:** ask the person to press "Speed test" (`/?alone&dev`, or `/?alone&dev&speed-test` starts it by itself) and paste the result. It visits the same places on every device, and tries the slowest again with one thing left out at a time (`client/ui/speed-test.ts`). Add a place there when you make a heavy one. A cloud session has no graphics chip, so its own numbers say nothing.
- **Smooth windows:** draw only what changed, with `drawnIn` from `client/ui/drawn.ts`, when something is drawn again while people drag or point. Read sizes (`getBoundingClientRect`, `offsetHeight`) before you change the page and not after. `npm run smooth` counts what dragging a patch costs, and GitHub runs it after each merge.
- **Speed for everyone who plays:** their browsers measure it and tell the server, with the slowest pictures and where they happened. `docs/speeds.md` says how to read it.
