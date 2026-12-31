# How the ruined market was painted

`src/client/view/market/` shows pictures that this folder made. `village/ruins.ts` builds the old village as it looks now (`town.ts` as it looked before), `market.ts` puts the cliffs, the way and the moon door around it, and `bake.ts` draws all of it with the game's own paints, from the game's camera.

It needs the game as it was at commit `09a2879e`, with `drawing.patch` on it, because it reaches into the drawing of that day:

1. `git worktree add /tmp/bake 09a2879e`, apply `drawing.patch` there, copy `village/` into it, and link `node_modules`.
2. `npx vite --config village/vite.config.ts` in it. `/still.html` is for looking at it, and `/` is for painting.
3. `node village/bake.cjs one a "$(cat squares.json)"` paints the 71 squares into `/tmp/market`, about 15 seconds each with three at a time (`one b` and `one c` for the others). `node village/bake.cjs walks a` saves where people can walk and where the cliffs are. `land.bin` is `coastOf(720, RIVER_WEST).land` as 32-bit numbers, 540 by 640 of them, for every quarter of a tile from `fromMarket(-67, -62)` on. Put it into `/tmp/market` and into `village/public/` before you start: the raised land around the way fills the sea up to the island's edge by it.
4. The slab of the door is the difference between `node village/bake.cjs one door '[["slab",24,-46,8,7,336]]'` and the same with `b` and `noslab`.
5. From the game's folder: `python3 concept/market/rooms.py` writes where people can walk (`src/rules/market-room.json`) and how high the ground is, `pack.py` the squares, and `slab.py` the door. Changing where people can walk needs a new land in `rules/lands.ts` if worlds already stand on this one.

**The way from the door** (`WAY` in `village/market.ts`) runs through one raised piece of land, `FILLS` tiles to each side or up to the island's edge, because Becca wants everything around the path lifted, without narrow ridges or sea behind them. It keeps as far from the island as it can, so that the low forest isn't in view. The rocks nearer to the viewer are lower (`part_`) and have no trees or tall plants at their rim, so they don't hide whoever walks there. `rooms.py` lets the zone grow only over the sea, so the land of the saved worlds stays the same (`tests/lands-ahead.test.ts`).

## The larger plateau of the divided land

The world `divided` has the same ruins, way and door on a larger, uneven plateau, with open ground and trees between the ruins and the cliffs. Its shape is in `village/plateau.ts`, from the picture that Becca approved, and its pictures are in `pictures-divided/`. The steps are the same, with these differences:

- Set `BIGGER=1` for every call of `bake.cjs`, and add `divided` to `rooms.py` and `pack.py`. Its squares are in `squares-divided.json`.
- `land.bin` is `coastOf(760, dividedOutline(RIVER_WEST)).land`, 800 by 760 of them, from `fromMarket(-112, -96)` on.
- The shadows are drawn around each square (`shadesAt`), because the plateau is too large for one picture of them.
- **Its ruins are those of the city that lived with spirit machines**, `village/spirit-ruins.ts` instead of `ruins.ts`. The machines are gone, only their empty sockets, channels and stands are left. `village/loaf.ts` carves the sign of Alodine's followers, a loaf in two halves, and `marks.js` has its outline.
- **What opens around people** is drawn inside `S.large(...)` there: houses, towers and the temple. `bake.cjs` paints each square that has some of it three times when the last number of the list is `true`: as it is, without what is up to 1.9 tiles behind the first wall (`inside`), and without anything large (`behind`). `rooms.py` writes where someone is hidden (`hides-divided.json`). Small columns only show people as a shape, which Becca asked for.
- **Doorways** stay open for people even where a stone of the arch would stop them (`DOORS`).
- Only the squares over the ruins have to be painted again if the cliffs stay as they are. `pack.py` leaves the others alone.
- The zone in `market-room-divided.json` stays as it was, because worlds stand on this land.
- The door's slab is the one of the smaller plateau.
- **The foot of the cliff beside the door** stands in front of the zone, on the forest's own ground. `pack.py` keeps it down to the grass (squares 169 to 171), and `FEET` in `src/rules/market.ts` makes it solid. Paint and `FEET` have to fit each other.
- **Paint all squares of `squares-divided.json` at once.** Trees come out a little elsewhere each time the code around them changes, so a few newer squares among older ones cut trees in two at their edges. `t9` is the row above the first one, for the tips of the trees on the far cliff.
- **Half of the city stands again** after the ending. `village/mend.ts` and `tech.ts` say what comes back. Set `MENDED=1` too for `bake.cjs`, which then paints into `/tmp/mended` (`land.bin` has to be there as well), and paint only the squares in `squares-mended.json`. Each picture is painted a second time with everything black that shines by itself, and `pack.py mended` puts the difference into the blue of the depth picture, so that it shines at night. `rooms.py mended` writes where people walk then. `bake.cjs scenes a '[0,2,64,16]'` gives the stones that fly, the lights that stay (`mend-scene.json` has 900 of the stones) and the picture of the rest of the city as a ghost of light (`ghost.webp`).
- The map in the game shows its trees from `src/client/view/market/trees-divided.json`: what `dress` in `village/market.ts` hands to `tree` (along the screen, down it, size). Write them down again when the plateau is painted again.
