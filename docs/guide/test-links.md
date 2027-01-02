# Links that open right in the thing to test

Read this before you hand anything to a person to try. A test link opens the game already in the situation: it holds the item, faces the enemy, stands beside the place. It asks for no name, code or look, saves nothing, and runs in that browser alone, so it never reaches a world that anyone plays in.

**Everything on offer in `/?test=feel` puts people right in it.** The plain link begins with the first thing that waits for them, and “Next”, “Try it”, a link to one entry and a reload all set up its gear, patches, enemies, friends, waves and food. `npm run build && npm run lab:opens` tries every one of these ways in a browser (`--only shield-taps` for one, `--all` with the old ones too, `--log` to see each). `npm run lab` and the workflow run it before they put anything online, and so does `git push` to the lab branch (`scripts/lab/hook.mjs`). If it says WRONG, fix the entry or the page, never the check. A new kind of thing that an entry can set up needs a line in `client/ui/features/feel-ready.ts`.

**There is one list, at one address, and nobody is asked twice.** `/?test=feel` at the address of the branch `dev` begins with the first thing that waits, whatever kind it is, and “Next” goes on until the bar says that nothing waits. Several files make that list together (`client/one-list.ts` has the order), and which one a line stands in only decides what page it opens:

| File | For | Its own link |
| --- | --- | --- |
| `client/fresh.ts` | Fights and the Patchwork | `/?test=its-id` |
| `client/fresh-camps.ts` | Camps, and `AHEAD`, the fights that come before them | `/?test=camp-…` |
| `client/fresh-rest.ts` | Puzzles, story, map, farming, or anything else that has an address | `/?test=rest&item=its-id` |
| `client/fresh-craft.ts` | Gathering and crafting | `/?test=its-id` |
| `client/fresh-screens.ts` | Windows and menus. The bar stays while one is open | `/?test=screens&item=its-id` |
| `client/fresh-tonight.ts` | The best of one night. `stop('its-id', …)` takes a line of another list, `more(…)` anything else | `/?test=tonight&item=its-id` |

- `/?test=rest`, `/?test=screens` and `/?test=tonight` open the first that waits of their kind, and then the list goes on as always. `/?test=craft` is the page for trying things out.
- `covers` names other lines that the same answer settles.
- **A merge into `dev` is in the list about a minute later.** There is no other version to wait for, and nobody has to put anything online.
- **About eight things come first.** `FIRST` in `client/one-list.ts` names them in order, and they are the number in the bar. All others stand folded under “More, when you have time”. Whoever adds something that matters more takes another one out. A small thing that hardly needs anyone's taste goes into `FINE` in `client/quiet.ts` with its round: it counts as fine, and one line at the end of the list names it.
- **An answer in the chat counts too.** Whoever reads it adds the line and its round to `client/given.ts`, so that the list doesn't ask the same thing again. The next `round` does.
- **How many things wait** is what `npm run lab:waiting` says, from the same list and the answers on the server. Never count by hand.
- **A line asks again only when its `round` goes up.** Do that with every change that needs an answer, and take away `old` and its line in `client/quiet.ts` if it has one. `quiet.ts` has what nobody needs to answer now.
- **An answer counts on all devices.** The page keeps it in the browser and tells the server (`rules/marks.ts`, `server/mark-save.ts`): only the line and its round, never words. Somebody without a name there counts as Tobias, because nearly everything asks them. `client/given.ts` has what was answered before.
- **Test links at the prototype's address lead there** (`client/old-link.ts`), with the answers of that browser. They stay where they are if a comment still waits to be sent, or with `&own` in the address, which `npm run look --commit` adds by itself to check a merge. `/?test=tray` stays at the prototype (`OWN_PAGES` in `src/rules/lab.ts`), because building is only worked on there.
- What you merge into `dev` is in the list about a minute later. `npm run lab:opens -- --parts plain` goes through all that waits.
- The page that sends people on comes from the **lab**, the build of the branch named in `src/rules/lab.ts`, as test pages at the prototype's address always did (`src/server/lab.ts`). If it doesn't answer, the prototype's own page opens (the header `X-Lab` says why).

**Nobody goes through Wim's call or "Choose your look" to try something else.** Becca asked for this. `/?test=…`, `/?stage=…`, `/?stages`, anything with `alone`, and every address of a branch's test copy go straight into the game, by day, with the look last picked in that browser or a plain one (`BEGINS` in `client/intro.ts`). So never send someone to the plain shared address to try a change. Give the link that is closest to it:

- one weapon, enemy, item or puzzle: `/?test=…`, below;
- a part of the real game, with what people have by then: `/?stage=trader`, also with `&at=x,z` (`stages.md`);
- a place: `/?alone&at=x,z`, with `&show=…` for a scene and `&time=night` for a time of day. The first trail is still at its beginning there, so prefer a stage when that matters;
- the beginning itself: `/?alone&wake` or `/?stage=waking`. Only these two show it to one person alone.

Put it behind the address of the prototype, or of your branch's test copy:

- **Any mix of material and element** is under "Mix anything" on `/?test=feel`, and `&mix=wood,frost` behind that opens it with one. `makings.md` says how the parts work.
- `/?test=knives` is a link with a name. All of them are in `src/client/test-links.ts`.
- `/?test&wear=moonsliver,silver_knives&foes=imp*5` describes everything itself. **It needs no code at all**, so begin with this.

**`/?speedtest` is for anyone's computer, also a stranger's.** It needs no code, walks through the land everyone plays on by itself for about two minutes, ends with a fight alone and one with three friends, and then says whether the game runs well there, with a line to read out and a button to copy all numbers. `&world=wide` tests another land. `/?speedtest=friends` has only the two fights. It is `client/ui/speed-check.ts`; how to read a result is in `docs/speeds.md`.

What can be asked for, also together. Names are the ids in the code, `*5` is how many:

| In the address | What it does |
| --- | --- |
| `wear=moonsliver,silver_knives,leather_boots,fire_pendant,buckle` | Puts these on: a main hand, an off-hand, boots, a pendant and one patch. Without a main hand it is the Wooden Sword |
| `first` | The very first visit to the Patchwork: only the two white pockets, nothing on them yet. With `wear` and `bag=quick_feather` it is what a new player sees (`/?test=first-patch`) |
| `step=4` | The Patchwork as it is when that step of the patches opens (`rules/patch-order.ts`): the gear, the pockets and every patch people can know by then. `plan=` is an order that somebody made. `/?test=patches` has all steps on one screen, and a bar goes from step to step while you play |
| `bag=branch*10,gem_seed*3` | Has these in the bag |
| `foes=imp*5,cub` | These come at once, up the screen from you, and again 2.5 seconds after the last one fell or you did. The ids are in `rules/features/kinds/index.ts`. `foes=wartlock`, `seamantis` or `bellwether` calls that giant |
| `still` | The enemies only stand there, never hit back and never fall |
| `space=1.7` | The enemies begin that much further apart |
| `put=workbench,storage_chest` | Things that stand around you, from `rules/things.ts` |
| `lies=glowcap*3,stone` | Items on the ground around you, to pick up |
| `learn=canoe` | Recipes. In the meadow you know them all |
| `knows=workbench,thorn_sword` | Only these recipes and the plain ones, to see a short list |
| `learned=gathering*214,farming*14` | So many points in a profession (`FROM` in `rules/professions.ts`). Only professions with points show. `picks=light_feet` is what was picked. Both work with `stage=` too |
| `new=pail` | These recipes still say "New!" |
| `quiet` | The same outside the meadow, so that no scroll with a new recipe comes up over what you want to show |
| `hearts=5` | That many more hearts |
| `friends=2` | Helpers that fight beside you |
| `called` | The computer's friends have made-up names like people's over their heads, in place of “Tank” or “Healer” |
| `hurt` | Those helpers only stand there and lose health again and again, to heal them |
| `finds=thread` | On trial: what shows that a find of the Treasure map is near, `thread`, `sign` or `both`, with buttons to switch (`client/find-leads.ts`). It needs `picks=treasure_map` |
| `open=crafting` | Begins with that window open: any name of `KEY` in `client/keys.ts`, `use` for whatever stands beside you (E), or `shop` beside Ondalo. It works behind a stage too. `pick=pail` also chooses that recipe (`client/ui/opens-window.ts`) |
| `lacks=pale`, `compare` | How recipes look that you know but can't craft yet: `wash`, `pale` or `sign`. `compare` adds a small box that switches between them (`client/ui/lacking.ts`) |
| `say=PRESS throws it.` | One line on the screen at the start. PRESS becomes "Right click", or the round button on a phone |
| `time=night` | The time of day. It is day otherwise |
| `world=wide&at=125,127` | The real land at that spot, in place of the meadow. It takes longer to load |
| `show=mining` | Any of the scenes that `SHOW=` has in `vite.config.ts`, with the `world` it needs |
| `dev` | The test tools too |

Without `world` you are in the **meadow** (`rules/meadow.ts`), open grass with nothing on it. It loads in about a seventh of the time of the big land, because the page leaves out what can't come up there: trees, rocks, other flowers, creatures that the link doesn't name (`APART` in `client/address.ts`). Use another world only when the place itself matters.

**One click puts gear on.** On test links, a click on a weapon, off-hand, boots or pendant in the bag wears it at once, also in a fight (`client/ui/quick-gear.ts`, `rules/features/quick-gear.ts`). The real game's bag still asks for the slot. A page with its own way to put things on, such as `?test=feel`, takes the click with `onQuickGear`.

**It has to stay fast.** Don't put anything into the meadow for everyone: let a link ask for it. `npm run load-speed` compares the link with the whole game after a build. GitHub runs it after each merge and fails if the link got slow. What takes long and nobody needs at once there is made after the page opened: ask `QUICK` in `client/address.ts`, and do it in small parts with `gently` (`client/view/ahead.ts`), as the small map does.

**The next line of `/?test=rest` is ready before anyone asks for it.** Each line there is a page of its own, so Chrome and Edge on a computer open the next one in the background (`client/ui/next-ready.ts`), and its world stands still until somebody comes (`client/waiting.ts`). Whatever a page does at its start happens there too, before anyone sees it: ask `isWaiting()` first if that would be heard, sent or kept. In Playwright this is off, so try it in a browser of your own.

**It is always the newest game,** because it is the same page with the same code and not a copy. So don't make a page of its own with a copy of the game for people to try. Each merge to `prototype` is in the links there about a minute later. For work that isn't merged yet, push your branch: its test copy has the same links, and `?test` needs no code there. What changes on `main` arrives once it is merged into `prototype`, see `live-game.md`.

Whatever the game doesn't know, it says on the screen. Open your link once before you hand it over: `npm run look -- --on desk --url "https://<address>/?test=knives" --commit <commit>`.

**Everything about combat is tried on one page: `/?test=feel`.** Weapons, boots, pendants, patches, their animations and effects: Tobias wants one link for all of it, so **don't make a page or a link of your own for them**. Add a line at the top of `FRESH` in `client/fresh.ts` instead: a name, what to do, what to wear, whom to meet, and allies to heal if it needs them. The line at the top of the page (`client/ui/newer.ts`) then offers it with "Try it", which sets all of it up (`tryFresh`), and `/?test=<its id>` opens the page with it chosen. Give people the plain `/?test=feel`. How it gets into the list, and comes back after a change, is under “The list of what to try” below.

**There is one kind of gear there:** weapon, pendant and boots, with spirit energy. Old links and setups with an off-hand or an elemental pendant are changed over as they open (`feelOf` in `rules/features/feel-try.ts`).

**A whole board to try** for patches that do more than lie between two pieces of gear: give it a name in `SEWN` (`rules/features/feel-try.ts`), and `board.<name>` after the boots in `feel` opens it.

**`/?test=feel` is the playground for how fighting feels.** Weapon, off-hand, pendant and the patches between them are swapped with one press while you fight, and a strip shows the hits of the combo and which patch fires on which. A setup can stand in the address: `&feel=moonsliver,silver_knives,lightning_pendant,leather_boots,finish.buckle,answer.firefly`. The places are `finish` (combo to off-hand), `answer` (off-hand to combo), `dash` (dash to combo) and `away` (combo to dash). The board for it is found by `boardOfFeel` in `rules/features/feel-try.ts`, and the screen is `client/ui/features/feel-try.ts`. On the left are sliders for whatever is worn, see `tuning.md`. "Copy this setup" makes the link, with the sliders that were moved in `&tune=`. The address always holds the same link, so a note with N has it too. `fight=imps` is whom you meet: a name from `FOES` in the rules file, or `imp*4,cub,wartlock,still`, as the Enemies section writes it, where each press adds one. `ally=2` is how many hurt friends stand beside you, and `about=spear` which entry of `FRESH` is being tried. The two sides are made of sections (`client/ui/sides.ts`), which people drag by the heading and fold. To add one, call `section({ id, name, side, element })` and leave out a heading and a box of your own.

**One attack at a time** (`rules/features/one-attack.ts`) lets any enemy or giant do the same attack again and again on that page, and nobody falls: `fight=fleecer.elite,only.fleecer.bites`, or `fight=seamantis,only.seamantis.sew`. A new attack needs a line in `ATTACKS`.

**Endless waves** (`rules/features/endless.ts`, `client/ui/features/endless.ts`) are a real fight on that page: random enemies from all sides until you fall, with the health, healing and gear of the game. `/?test=endless` begins at once. Each wave has a budget and buys from all kinds and steps of the ladder at the price of `threatOf`, so a new kind comes by itself. `LEADS` says from which wave each step comes, and after the first Champions their level goes on rising. The same number gives the same waves. The best run with each gear stays in the browser.

**Food in a real fight** is the group Food on that page, `/?test=food-fight` (`rules/features/food-try.ts`, `client/ui/features/food-try.ts`): every plant and dish is eaten with one click, and the endless waves start and stop there. A new food is in it by itself. `food: true` in a line of `fresh.ts` fills the bar with food.

**Every sound of a fight is tried on `/?test=sound`:** one by one, with sliders, versions, a comment and Approve (`client/ui/sounds/`). Versions are in `makings/sound-takes.ts` and `voices.ts`, and which one each begins with in `heard.ts`. The game only takes what stands in `TUNES` (`makings/tunes.ts`), and only then loads the recordings that today's sounds don't use. A moment without a sound, such as a gate or a new level, gets one by a name in `makings/scene-sounds.ts`, a `note` where it happens and a line in `SCENES` in `client/ui/sounds/list.ts`. The normal game plays it only once its version stands in `TUNES`. To hear all new versions in a whole fight, add `&sounds=new` to any stage, camp or boss of the team's pages (not in the alpha). Only then does the new mix run too, in which you and your friends step back for a moment when an enemy strikes (`ROOM` in `ui/features/combat-sounds.ts`).

**One sound at a time in a real fight:** `client/fresh-sounds.ts` has an entry on `/?test=feel` for each weapon and each frequent sound, such as `/?test=sound-moonsliver`. Only the sounds that its `hears` names are heard there. New versions must not ring or hold a note: many blows at once turn that into a melody, which nobody notices when a sound is judged alone (`makings/dry-sounds.ts`). Listen to ten at once before you call one done.

**Everything about gathering and crafting is tried on `/?test=craft`:** trees, rocks, what lies around, crops, tools, recipes, the workbench, the chest and the cooking station. What the line at the top offers is `FRESH_CRAFT` in `client/fresh-craft.ts`, and it works like the list for combat: a name, what to do, what is in the bag, and maybe which recipes people know. `/?test=<its id>` opens the page with that line chosen. In the address, `bag=` is what you have, `stage=0` to `3` the recipes you know, `speed=10` how fast things grow, `find=rare` what falls out of everything, and `recipe=moonsliver` the recipe whose materials are listed. The ids of both lists are links of one kind, so an id may stand in only one of the two, or the later one takes the link.
- **What stands there** is laid by `rules/features/yard-try.ts`, on the land `rules/craft-yard.ts` (the meadow with trees and a pond). A new ore, crop, wild crop or item that comes back stands there by itself, and a new recipe or material is in the panels by itself.
- **A new station** needs a line in `STATIONS` there. If it changes with time in a field `until`, add its kind to `GROWS`, so that "Everything grows back now" and the speeds work for it too.
- **A new part of a panel** goes into one of the five groups at the right (Recipes, Cooking, Tools, Materials, Equipment), in `client/ui/features/craft-try.ts`. What it asks of the rules goes through `askYard`.
- **Sliders** for the numbers of the rules are in `client/ui/features/craft-knobs.ts`, one line for each group.

**`/?test&show=numbers&foes=imp*4&still&space=1.5` is for the look of the damage numbers** (`client/ui/features/damage.ts`): the game's own look, whose size, motion, colors and strong hits can be changed, or all looks side by side, one over each enemy. "Copy this look" makes the link, with `&numbers=` in it.

**To compare a place with how it looked before,** give its look a switch in `client/view/prettier.ts` and a line in `client/ui/features/look-try.ts`, which has buttons for before and new, day and night, and a few spots there: `/?test=crystal-night`, `springs-meadow` and `brook-flowers`. Once it is decided, take the switch out.

**To give a link a name,** add a line to `src/client/test-links.ts`. What stands in the address goes before what the name stands for, so `/?test=slot&foes=cub*3` works too. `?test=feel` and its lines take `fight=` instead.

**A new kind of situation,** such as a half-solved puzzle, goes into `rules/features/situation.ts`: read your own word from the address in `prepare` (before anyone sees anything) or `begin` (once the loading screen is gone).

## Handing it over

Put buttons for the answer into the game itself with one command, using the link's name as the id: see "Something to try" in `docs/notes.md`.

Give the link as soon as it runs, and go on checking meanwhile. On the task board, set the task to blocked on whoever should try it, put the direct https link in it, and say whether your checks are still running. The status page of what is ready to play takes both from there.

## Working with someone who is trying things in the lab

They have `/?test=craft` or `/?test=feel` open the whole time and never need another link. Each round goes like this:

1. **Merge as soon as it runs.** Once `npm run check` passes and you have seen it once, open the pull request to `dev` and merge it yourself, with `tests: 'running'` on its entry. Don't wait for GitHub's tests. About a minute later it is in the list.
2. **Test in the background.** Go on testing after the merge. Fix what you find with another small merge, and take the entry to `tests: 'done'`.
3. **Tell them to reload the moment it is there.** The page asks every 15 seconds, and "Load the latest" lights up in the bar by itself, with your pull request's title. Look at `/version.json?test=craft` until it has your merge, then say in the chat: "Press Load the latest: …", with what to look at. Never say it earlier. Nothing reloads by itself, and their setup and spot come back.
4. **Look for their comments every minute or two** while they try things (`docs/notes.md`): `npm run notes`. Answer each at once with `--state working`, and with `--state ready --commit <the merge>` once it is there, so that they see both in the game.

**Before the first round, try the way back once.** Ask them to press N, type "test" and press Enter. If you can read it, all is well. The first time it asks for the family code. While a comment is still on its way, a yellow button at the bottom left says so, and it is sent again by itself. Without the notes key you can't read any: ask for the key at once, and until then ask them to write in the chat.

If a merge isn't there after ten minutes, compare `/version.json` at the address of `dev` with your commit. Cloudflare's build fails now and then, and the next merge builds again.

## The list of what to try

`?test=feel` and `?test=craft` share one list (`client/ui/to-try.ts`), the newest first. What is being tried stands on top until it is answered, and nothing else moves. Any later page of this kind uses the same one.

**Whatever is only for trying stands outside the game's own windows,** in the panels at the sides or the bar at the top, never in the bag, the Patchwork or another window of the game. Otherwise whoever tests can't tell what players will get, and comments on things that aren't in the game.

**Everything on these pages has one place, and nothing lies over anything at any window size** (`client/ui/newer.css`). The bar at the top is the only one: the thing being tried, its answers, "Load the latest" and how many are left. The list takes the place of the left side while it is open. Sections go into the sides (`sides.ts`), and what belongs to the fight goes into the strip at the bottom. Don't add a floating box or a second button for something that is there already. L hides all of it. **Keys of these pages** are in `LAB` in `client/keys.ts`, and the game uses none of them, not even in a window: `tests/keys.test.ts` fails otherwise. For a new one, look there for what is still free.

- **Merge early, then go on testing.** Add your entry to `FRESH` or `FRESH_CRAFT` with `tests: 'running'`, which shows as "Early, still being tested". Take it to `'done'` with a later merge.
- **`name` is a title that says it all:** the weapon or part first, then what changed, in up to about 45 letters. "Spear: faster dash", not "New dash". People have thirty of these and read only the title. Give the new name when you raise `round`. When it answers a comment, the comment gets the same title through `--entry` (`docs/notes.md`).
- **A fix or polish needs nothing.** The build reads the last merges (`scripts/merged.ts`). The button "Load the latest" lights up, and your entry shows "Better since:" with the **title of your pull request**. So write that title for a player: what got better, in plain words.
- **It works out by itself** which page a merge belongs to, by its files, and whose entry it goes on with, by the Claude session in the commit. A merge that fits a page and belongs to no entry is only told, folded under “Also changed” at the end of the list. Nobody is asked about it, because a title brings no gear and no enemies. **So whoever wants something tried writes an entry.** If a new folder of combat or crafting isn't noticed, add it to `ABOUT` there.
- **`about` is for whoever hasn’t followed the work.** The small button beside the title in the bar opens it, with `line`, their last feedback and what was merged for it. Say what it is, how it was before, and end with what feedback would help (“Useful to hear: …”). Two to four sentences. The rest fills in by itself.
- **Raise `round`** (1, 2, …) only when the feel changed enough to ask again. The id stays. It then returns to the top as "Changed since your feedback". Small fixes don't ask again.
- **After feedback** set `old: true` and `said: 'Feels good'`, or what was said. When you raise `round`, take `old` out and leave `said`, so that people see what they had said.
- **`by`** is for work by somebody else than the merge says. Tobias's name is left out, because nearly everything there is made with them.
- **Feedback given elsewhere**, such as in a chat: `npm run notes -- --said <id> "Feels good"` marks it at once, without a merge (`docs/notes.md`).

**What the two pages have in common is made once,** so that a change reaches both: rows, buttons, pictures of items with the game's tooltip, folded lines and the guard against a slider that froze the page are in `ui/features/try-parts.ts`, the sides and their groups in `ui/sides.ts`. Don't write a copy of any of these into one page.

**Fights for a group are tried with allies that the computer plays** (`src/client/allies/`). “Your group” on `/?test=feel`, at the left, and in the panel of `/?test=camps` lets you be the tank, the healer or somebody who deals damage, with fitting gear, and the others fill in for a group of 2 to 4. This works with every entry and every enemy, without a line of code.
- An entry in `client/fresh.ts` begins with a group through `party: 'damage.4.good.first'` in place of `ally`: your role (`tank`, `healer`, `damage`), how many you are (2 to 4), how well they play (`average`, `good`) and what they wear (`first` is a weapon, a pendant and boots, `later` has patches, and `best` is a whole board of level 10). The bosses after the Tollstorm (Brightbeard, the Pandragon and the Midnight Seamantis) are only met with `damage.4.good.best`, because Tobias wants them tried with nothing else: the page brings that group by itself whatever a link says, and leaves only the choice of your role and your weapon (`isLate` in `client/ui/features/feel-try.ts`). Give it the `feel` of your role. Any link can have it too: `&party=healer.3.average.first`, or `&party=none`. A link without `feel` puts your role's gear on you.
- They see only what a person sees (`threats.ts`), need a moment for it and miss some (`PLAYS` in `brain.ts`). A mark that a boss or a camp shows is dodged by itself. **A new wind-up of a small enemy needs a line in `strikeOf`** (`threats.ts`), or they only step back from in front of it.
- `npm run balance:allies` lets a whole group play and says who the enemies went for, who was hurt, healed and fell. `ONLY=toad,watch WHO=good,average,nohealer,notank GEAR=first RUNS=3` picks fights and groups (`eight`, `fourteen` and `fourteenaverage` are the large ones). `BOARDS=late.damage.chain,late.tank.loud,late.healer.light,late.damage.bow` gives a group boards of the league instead, and `BOARDS=any` other ones in every fight. **After a change to patches or elements** run `npm run balance:whole` before and after it: it says in a minute how much damage and healing whole boards of level 10 do, without the luck of who wins a fight. The `best_` boards in `feel-try.ts` are written by hand and go stale when patches change.

**Enemy camps are tried on `/?test=camps`,** each on a small island of its own, with nothing of the world around them. The panel at the right goes from one to the next without loading, starts a camp over at once, brings a group of allies and shows a camp from above. `&isle=lamps` begins at that one. Each camp has a line in `client/fresh-camps.ts`, which stands first in the list for combat, whose id is `camp-` and its name, so that the bar asks about each by itself, and a comment (N) says which camp it was, how long it took and what was left.
- A camp is one file in `rules/features/camp-grounds/`, which the lab and the world share: what stands and lives there, what happens, and what it gives. `stage.ts` has the pieces, such as squads that wake together, gates that fall, things that can be hit, a palisade, and red ground before something lands. Its ground is in `rules/isles-land.ts`, in tiles to the right and up as seen on the screen: strips of land, `rims` for steps up with stairs where a path crosses them (`stairs` says what they are made of), `boards` over water, `darkness` for purple ground. A step hides about 2.3 tiles below it, so nothing should stand there. Enemies of a camp find the stairs by themselves (`climbs`). What stands there is drawn in `client/view/features/isle-shapes.ts`, and what moves in `isles.ts` beside it.
- **What makes a camp good**, from the feedback on the first ones: a real place that whoever lives there built for a reason, ground with height and separate parts, small groups that people clear one after another, and a fight that carries it. Rolling balls, spores and gusts of wind weren't liked. Huts and other things need as much care as the ground.
- Camps come in three sizes (`size` in `camp-grounds/stage.ts`), apart from how hard they are: small is one group in one place (`camp-grounds/small.ts`), large is two to four times a medium one, with several ways, fires to rest at and a short way back (`camp-grounds/town.ts`). What wild animals live in has nothing made by hands.
- **All of them in a row** stand first in the list for combat (`client/fresh-camps.ts`), in the order of `IN_ORDER` (`isles/index.ts`): a struggle first, then hard, then nearly unbeatable. Each camp says what it's about (`idea`), for how many people, for which level and of which kind it is (`Camp` in `camp-grounds/stage.ts`). Everyone, allies too, gets the gear of that level (`client/allies/kits.ts`). `npm run balance:league` measures whether it hits the aim of its kind, see `league.md`.
- **How hard a camp is** stands in `HIGHER` in `isles/stage.ts`: so many ranks everyone there is higher than the camp's file says. It has two rows, and `scary` counts here, because the camps in the lab have the scarier Elites of `kinds/dread.ts`. “Easier”, “Harder” and “Hardest” in the panel move all of them by a rank or two, also by link (`&ranks=1`). `ONLY=watch GEAR=first WHO=good RANKS=1 npm run balance:allies` plays that with a group of four.
- `npm run balance:isles` lets computer players go through all of them, alone, as two and as four. `ONLY=lamps SAY=2` tells what happens on the way. They fight worse than people, so compare camps with each other.
- Only the lab has them. A camp that goes into the world needs its place there, and comes back at night like other camps (`dens.ts`).

**The menus of both pages stay small.** The right side has groups, one open at a time (`HOME` in `ui/sides.ts`). For combat these are Gear, Elements, Patches, Enemies, Enemy settings and Mix anything. Put new buttons into one of these and not into a section of their own. What is rarely needed goes into a folded line (`more()` in `try-parts.ts`). A switch between new and before goes away once it is decided. A line in `fresh.ts` or `fresh-craft.ts` that says “under Elements” or “under Cooking” opens the group of that name by itself.

**A puzzle:** `/?stage=cave&puzzle=hogs-small` begins beside the sign of any puzzle, asleep and with only its last move left. The word is a garden's board or the place of stacked stones (`cairns1`), see `rules/features/puzzle-places.ts`. For the first trail use `/?stage=forest-path&puzzle=pen`, and for the mountain `/?stage=mountain&puzzle=mole-1`.

**A new or changed sound or picture for the lab goes in `src/client/` and is imported there, never in `public/`.** The test pages at the prototype's address get only `/assets/…` from the lab (`server/lab.ts`). For a name in `public/` they get the prototype's file, which is older or missing, and nothing says so. Wim's hello was silent because of that.

**An element on a weapon in a `feel` link**, such as `fire.weapon`, puts the greater patch beside the weapon when it fits, so every hit has the element. A lesser one would only work on its Finisher (`turned` in `rules/features/feel-try.ts`).

**On a phone** the list has a switch at the top, "Mobile" and "Desktop". Mobile shows only the lines in `src/client/phone-list.ts`, which open well on a small screen and can be judged with fingers, and has the words for it. Put a line in there only after you opened it at 390 by 844 with touch. Answers count on both sides.
