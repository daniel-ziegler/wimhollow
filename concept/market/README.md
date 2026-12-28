# How the ruined market was painted

`src/client/view/market/` shows pictures that this folder made. `village/ruins.ts` builds the old village as it looks now (`town.ts` as it looked before), `market.ts` puts the cliffs, the way and the moon door around it, and `bake.ts` draws all of it with the game's own paints, from the game's camera.

It needs the game as it was at commit `09a2879e`, with `drawing.patch` on it, because it reaches into the drawing of that day:

1. `git worktree add /tmp/bake 09a2879e`, apply `drawing.patch` there, copy `village/` into it, and link `node_modules`.
2. `npx vite --config village/vite.config.ts` in it. `/still.html` is for looking at it, and `/` is for painting.
3. `node village/bake.cjs one a "$(cat squares.json)"` paints the 67 squares into `/tmp/market`, about 10 seconds each, and two at a time are fine (`one b` for the second). `node village/bake.cjs walks a` saves where people can walk. `outer.cjs` saves where the cliffs are. `land.bin` is `coastOf(720, RIVER_WEST).land` as 32-bit numbers, 540 by 640 of them, for every quarter of a tile from `fromMarket(-67, -62)` on.
4. The slab of the door is the difference between `node village/bake.cjs one door '[["slab",24,-46,8,7,336]]'` and the same with `b` and `noslab`.
5. From the game's folder: `python3 concept/market/rooms.py` writes where people can walk (`src/rules/market-room.json`) and how high the ground is, `pack.py` the squares, and `slab.py` the door. Changing where people can walk needs a new land in `rules/lands.ts` if worlds already stand on this one.
