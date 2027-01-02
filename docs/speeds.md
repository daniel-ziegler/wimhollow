# How smoothly the game runs for everyone

While someone plays in a shared world, their browser measures how smoothly the game runs and tells the server about once a minute, and once more when they leave. It asks for nothing and shows nothing. Use it to see what an optimization did on people's own devices, and where in the world it is still slow.

## Reading it

- **In words, to copy:** open `/api/speed` at the address people play at, in a browser that has entered the family code. With `?dev`, **Everyone's frame rates** in the test tools shows the same with a button to copy it.
- **Every report:** `/api/speed?all` downloads them, one JSON object on each line. What is in one is at `SpeedReport` in `rules/speeds.ts`.

- **For Claude, with a key:** see below. No browser and no family code needed.
- **Only some of it:** `?after=2026-12-28T06:11Z` and `?before=…` pick reports by when they came, with or without `all`.

For each person and device it says: the graphics chip, browser and screen, how many points are drawn, the average frame rate, the rate for each version of the game, the slowest places, and the slowest pictures with where they happened and what was going on. If `code` is close to a slow picture's whole time, the game's own code held it up. If it is small, look at the rest of the line:

- **page busy** close to the whole time: something other than drawing held the page up, such as a message from the server, unpacking a picture, or the browser clearing its memory. Only Chrome and Edge tell this, and only pieces of 50 ms or more count.
- **page busy** 0 ms: the page itself was free, so the graphics chip, its driver, the browser or another program was slow.
- **first drawn** with it: the driver was probably building a shader for something that nobody had seen yet. `client/view/shaders.ts` draws everything once behind the loading screen to prevent that, so find out what was missing there and add it to the `first` of its feature. What is drawn into a picture of its own needs other shaders than on the page: the backdrop (`behindFirst` in `forest.ts`), and the portraits and lines of `client/hover/` (`warm`). Anything new of that kind asks `Shaders.missing` before it draws, and waits.
- **waiting**: things that were left out of that picture because their shader wasn't built yet.
- **longest**: the parts of the game's code that took longest for it (`client/laps.ts`), such as `drawing`, `backdrop` or a feature's name, and messages that came in before the next one. `drawing` or `sending pictures` can also mean that the browser waited for the graphics chip.
- **timer stood still**: the longest that the page's own timer didn't run after the code was done. If that is close to the whole picture and the page wasn't busy, the whole browser or computer stood still. If it is short, only the graphics did.
- **another window in front**: the person was looking at something else, for which browsers and computers may slow a game down.
- **running**, only for freezes of over a second: which functions ran and for how long, with the file and the place in it where each begins, and how long styles, layout and painting took (`client/freezes.ts`, from Chrome and Edge). “The page itself was free” means that something outside the page stood still. The last 8 freezes are also kept in the browser itself, in every world, and end the report of F2, with the memory in use before and after. The alpha doesn't send this.

Reports from before these were added have none of them.

`land` was long mostly when the server sent the world anew after an update, or a tree fell. Chunks that have to grow again now take turns (`again` in `forest.ts`), so never grow many of them in one picture.

Pictures larger than about 1000 points across hold up the game when they are sent to the graphics chip whole. Load one with `decoded` and wait for `onChip` before anything shows it (`client/view/decoded.ts`).

The report of F2 also says how long each part of opening the page took on that device, as in "Waking the creatures 1.8 s" (`openedIn` in `client/ui/loading.ts`). A cloud session has no graphics chip, so only a real device can say which part is slow.

**The team's own pages send theirs too**, also those that play in the browser alone (`/?test=…`, `/?stage=…`, `/?alone`), where `team` stands in place of a name and the page in place of the world. `dev` has no family code, so its server takes reports from its own pages only, and only a key reads them: `SPEEDS_AT` is then the address of `dev`. Test pages at the prototype's address send theirs to the prototype. A browser that a script drives sends nothing, and neither do the alpha and the live game's test pages.

The first report of each page has `opened`: how long each part of opening it took there.

Each address has its own: the prototype's say nothing about the live game. Never commit them, because this repository is public, and they have people's names in them.

## Fetching them with a key

`SPEEDS_KEY=<file with the key> SPEEDS_AT=<the prototype's address> npm run speeds -- --after 2026-12-28T06:11Z` saves every report since then in `/tmp/speeds` and prints how many came and from when to when. `--before` ends the time. `--words` prints the summary of that time instead. Without a time it takes everything.

The key for notes (`docs/notes.md`) works here too. Whoever doesn't have that one makes a key of their own, which reads frame rates and nothing else, so nobody has to hand a key to anyone:

1. `npm run speeds -- --new-key <file>` writes a new key to that file and prints only its fingerprint. Keep the file where only your person's own sessions can read it, never in the repository, the project's shared files, a chat or the task board.
2. Add the fingerprint to `SPEED_READERS` in `rules/speeds.ts` and merge that. The fingerprint may be public, the key may not.

To end a key, take its fingerprint out again.

## One computer: `/?speedtest`

Send this link to anyone whose computer should be tried. It says WELL, PLAYABLE or TOO SLOW (`verdictOf` in `client/ui/speed-check.ts`), from the slowest place and from how many pictures a minute took over 100 ms. It plays as the game really runs there: the picture quality goes down by itself, and `picture 76% sharp` says how far. The seconds until it was ready include the download. The first picture at each place doesn't count, because it jumps there and all land grows at once. Nothing is sent: people copy the result and pass it on.

It ends with two fights, first alone and then with three friends, which is as many as the alpha has in one world. Everyone wears a full patchwork, each another one. `/?speedtest=friends` has only those two and takes less than a minute after loading. The friends are played by the rules in the same page, so it costs a little more there than with real friends, whose rules run on the server.

To find out *why* a place is slow, use the other test, `/?alone&dev&speed-test`. It leaves out one thing at a time.

## Friends on an uneven connection

`client/behind.ts` shows friends and enemies a little later where news comes unevenly, up to 0.25 and 0.12 seconds more than usual, and goes back by itself. In a simulated busy wifi friends stood still in 13% of all pictures before and in 1% with it, and in a slow one far away in 23% and 3%. To try it with other delays, change those in `tests/lag.test.ts`.

## Noticing what grows: `npm run grown`

GitHub runs it after each merge, also on `dev`. It counts what people download, what is drawn in a large house, at the mushroom cook and in the Pandragon's Pantry, how many functions the game calls for each picture in those three places, and how much each of eight people gets and sends. It times nothing, so a slow computer changes nothing, and it fails only when something is half as much again as it was. It then says what grew and by how much. If that is worth it, write the new number into `WAS` in `scripts/grown.mjs`. Here it needs `npm run build` first, and about three minutes.

Long stops: in a cloud browser, gaps between pictures and `longtask` entries both blame whatever runs in the background there. Time the page's own callbacks instead.

## Finding what holds a picture up: `npm run hitches`

It plays the game in a browser without a person (walking, fights, bosses, camps, windows), and for each of the slowest pictures names the code that took the time. A build with readable names comes first:

```
npx vite build --minify false --outDir /tmp/readable --emptyOutDir
npm run hitches -- --dir /tmp/readable forest windows
```

`PLAYS` in `scripts/hitches.mjs` has all names. `--slow 4` slows the processor down to a quarter, `--show 8` lists more pictures, `--more '&explore'` adds to the address, and `--gpu` draws for real, on a computer with a graphics card. A browser without a screen stops at 60 pictures a second. `--free` takes that limit away, and `--whole` lists what a usual picture costs, by function. `--lines` lists the single lines of code that took the most. `still` is an almost empty meadow, for what the computer reaches at most. Without it nothing is drawn, so the numbers say nothing about the chip. Run at most two at once on four processors, and compare only runs made in the same way.

## How it works

- `client/speed-watch.ts` counts pictures by how long they took, in all and for each square of 16 tiles, and keeps the 6 slowest of each minute. Counting takes far less than a tenth of a millisecond a picture. The graphics chip is timed for one second in fifteen, where the browser allows it. After any error it stops until the page is loaded again.
- Loading, a hidden page, an open bag, the screen for your look and breaks over 10 seconds don't count. Pages made with `npm run try` send nothing.
- A picture's time is only known when the next one begins, so its place, code time and everything else are remembered from the picture before.
- `SpeedHost` keeps the reports in a Durable Object of its own (`server/speed-save.ts`), away from every world, so a reset doesn't touch them. Above 8 million letters, well over a hundred hours of play, the oldest go.

## Which graphics chip the game gets

Every canvas in 3D asks for the strong chip (`STRONG` in `client/speed.ts`). Give it to any new one too. What browsers make of it, looked up on 2 January 2027:

- **Macs with two chips:** Chrome changes over by itself, and treats a canvas that doesn't ask as one for the weak chip. Changing over can take the picture away for a moment.
- **Windows:** Chrome, Edge and Firefox ignore it and take the chip that Windows gives the browser, which on a laptop is mostly the weak one. Only the person can change that, in Windows' graphics settings.

So `client/ui/chip-tip.ts` shows people on Windows a card once, when the game runs on a built-in chip and had to draw less sharply or lost its picture, and anyone whose browser draws without a chip. The menu keeps the guide. `/?alone&chip=built-in` and `&chip=software` show both. Firefox only names an old chip that is alike: "Radeon R9 200 Series" can be a built-in or a separate one, so nobody is told anything there.
