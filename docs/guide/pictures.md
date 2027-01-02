# Taking pictures of the game quickly

Read this before you take a picture of the game or play through something in a browser.

A cloud session has no graphics chip, so the game draws only about 3 pictures a second there and a script of your own mostly waits. `npm run look` lets the game run without drawing, draws only the picture you want, and holds the game still while it is taken. Use it instead of writing a new script with fixed waits.

- **What it takes:** `npm run look` builds the page of `npm run try` and saves `/tmp/look/desk.png` and `/tmp/look/phone.png`, both in about 25 seconds. `--on touchscreen` is a computer with a mouse whose screen can be touched too. `--on desk` or `--on phone,wide` takes only those, about 12 seconds each, and `--out folder` puts them elsewhere. Errors in the page are printed, and then it ends with an error.
- **What is on it:** the same words as for `npm run try`, all listed in `vite.config.ts`: `AT=57.6,62.6 SHOW=hog TIME=night npm run look`. It is day unless you say otherwise.
- **Doing something first:** `npm run look -- --do steps.mjs`, where that file has `export default async ({ page, frames, shot, size }) => { ... }`. `page` is Playwright's, `await frames(20)` lets the game go on for 20 pictures' worth, and `await shot('bag-open')` saves one. `page.evaluate(() => goTo(x, z))` puts you somewhere else on a page made for trying. Take several in one run, because opening the page is what takes long. Wait with `frames` or for something on the page, not for a number of seconds.
- **After a merge:** `npm run look -- --on desk --url "https://<the prototype's address>/?alone&dev&time=day" --commit <commit>` waits until that commit is online, then takes the picture. The loading screen and "Choose your look" are passed by themselves. With `--do`, call `pastLook()` for that.
- **Before a release:** `npm run places -- --with <the prototype's address>` after a build takes a picture of the start, the forest, the Frozen Lake and the High Peaks, here and online, and warns where more than a third of the picture is quite another color, with both files to look at. It takes about two minutes. `npm run check -- --release <the address>` runs it after everything else. A warning never stops anything: once the ground of the whole forest was white and every test passed, and this is for that.
- **Two players:** start `npm run dev`, then in a script of your own:

```js
import { open } from '/path/to/wimhollow/scripts/look.mjs';
const game = await open('http://localhost:8787/?dev');
const ann = await game.player('Ann'), bo = await game.player('Bo', 'phone');
await ann.join(); await bo.join();
await ann.frames(20);
await ann.shot('ann-sees'); await bo.shot('bo-sees');
await game.close();
```

Stop `npm run dev` with Ctrl+C or `kill -INT` on `scripts/dev.mjs` afterwards. While it runs, `npm run check` ends with "Found another Vite build process".

It can't show how smooth something is or how it moves between two pictures. For that the person tries it, or you take a few pictures in a row.

## A fight of a full group

`first1` (Seamantis), `first2` (Wartlock), `first3` (Tollstorm) and `stilts` (Bellstilts in a mixed camp) have six people in early gear who throw a shield, heal, play the harp, shoot and dash with an element on the boots. The first two win once before the picture starts, so use `--after 9800` and `--after 17800`. `late1` (Pandragon), `late2` (Brightbeard) and `late3` (Midnight Seamantis, at night) have six in the best gear. `barracks` begins outside, so its fight needs `--after 48000`.

`npm run crowds -- many town brightbeard --count 6 --gap 900 --out /tmp/a` builds nothing, so run `npm run build` first. It opens each fight with three of the computer's friends, plays you (walks to the nearest enemy, swings, right click, Shift, dash), and takes pictures every `--gap` milliseconds. Beside them lies a `.json` of where everybody was, in the land and on the screen (`window.fightWatch()`). About 50 seconds for each fight, two at a time at most. `seamantis`, `tollstorm`, `tides` (the Midnight Seamantis), `panda` and `beard` are the bosses where they live, one at a time because that land opens slowly, and `--ends` beats them, to see them fall and the prizes come. `--party healer.14.good.first` takes another group: what you do, how many, how well they play and their gear. `early`, `mantis`, `toad` and `mend` (you heal at the Wartlock) are the fights of the first hours, and `pack`, `caps` and `beams` (nearly everybody heals) ordinary camps with six people. `home-bees`, `home-nets` and `home-dancers` are homes in the homelands, and `--at 484,245` begins at another one. A second `&at=` in `--more` does nothing, because the first one counts. `--hurts` lands a blow on you at every sixth picture, to see whether you notice it in the crowd. The first boss is beaten while the page loads, so film the second one with `--after 11000`. `--more "&fights=before"` shows it without what keeps a fight clear, `--on wide` is a phone held sideways, `--stands` leaves you standing still, and `--steps 240` measures that many steps of 1/60 second in place of pictures, to find jumps. A fight takes another course after any change to what people see or do, so compare several pictures and not one pair. `mix1` to `mix6` mix all kinds of weapons with every element, one for each of the four (`&others=` in the address says what the friends hold), and `--leave` sends the friends away for two pictures. In `falls` the enemies are strong enough that friends fall and wake up again. `verbs`, `large` and `strong` are six people with the elements' newer effects, which only the lab has, against a camp, a Grumpeak and a Champion cub. With `-tank`, `-shadow` or `-light` behind the name, the same group is seen from that friend's screen.

**How a group's fight looks over a real connection:** `npm run wifi -- --sim` lets four people with the game's own client code fight on a clock of its own, each over a line of `--lines` (`none`, `normal`, `hiccups`, `bad`, `drops`), in a few seconds and the same way each time. It lists for each screen how far behind friends and enemies are shown and how often one leaps. Without `--sim`, after `npm run build`, it does it in four real browsers that draw nothing, which also shows bosses (`--meet snufferer`). Those are slow in a cloud session, so their waits are longer than at home. Nobody should leap on `normal`. With `--sim` it also says how often the server put people elsewhere than their own steps had, which should only be knocks, a boss that walks into them, and getting up again. With `--sim`, `--meet walk`, `dash` or `ride` has them go around side by side without enemies, on foot or on the Spirit Mount.
