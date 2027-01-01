# Painting what stands in the eight large areas

These draw the giant trunks, birches, flowers, mushrooms and ruins from their real shapes, on the game as it was at commit `36d05ca`. The game itself doesn't use them, only the pictures that come out.

```sh
git worktree add /tmp/paint 36d05ca && ln -s "$PWD/node_modules" /tmp/paint/node_modules
git -C /tmp/paint apply "$PWD/scripts/areas/paint/game.patch" && cp -r scripts/areas/paint /tmp/paint/gallery
npx vite --config /tmp/paint/gallery/vite.config.ts &
node /tmp/paint/gallery/bake.cjs /tmp/painted giants birches flowers brook caps glow shelves puffs blooms
python3 scripts/areas/pack.py /tmp/painted
```

The brook's bridges and stepping stones are a sheet of their own: `bake.cjs /tmp/painted crossings`, then `python3 scripts/areas/crossings.py /tmp/painted` after `pack.py`.

The three bridges over the deep river around the start are another: `bake.cjs /tmp/painted/1 gorges:gorge1`, the same for 2 and 3, then `python3 scripts/areas/gorges.py /tmp/painted`.

`python3 scripts/areas/leaves.py /tmp/painted` after `pack.py` makes what lets the birches lose their leaves one by one. It needs only `bake.cjs /tmp/painted birches`. The birches are in `birch.ts`. To change only them: that, then `pack.py /tmp/painted birches` and `leaves.py /tmp/painted`.

An area takes a few minutes without a graphics chip. `areas.ts` has the shapes, `options.ts` those of the wide flowers (`blooms`), `ruins.ts` and `with-ruins.ts` the ruins, `bake.ts` paints them. The circles of the ruins in `rules/area-feet.json` are part of the land, so leave that file as it was unless you make a new land.
