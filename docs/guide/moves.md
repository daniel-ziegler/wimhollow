# How people move

Read this before you change how a person moves, or when you want to see a movement picture by picture.

**On trial:** `/?test=moves` shows the sword's three swings in four ways side by side, at full speed or slower. Everyone in the game still moves as in "Today" until one way is chosen. `ways` in `client/view/moves/ways.ts` says who moves in which way, and only that page fills it in.

| Way | File | What it is |
| --- | --- | --- |
| Today | `CUTS` in `client/view/features/combat.ts` | Three poses for each swing, and one clock for the whole body |
| Springs | `moves/springs.ts` | Today's swing as the goal, which each part follows with a weight of its own |
| Key poses | `moves/poses.ts` | Five to eight poses for each swing, each with its moment in milliseconds. `AFTER` lets some parts come earlier or later |
| Animator's clips | `moves/clips.ts`, `clips-data.ts` | Read off KayKit Character Animations 1.1 by Kay Lousberg (CC0), squeezed so that the blow lands when the rules say |

All of them give a `Body` (`moves/body.ts`): the parts there are to move, now also the weight over the feet, each foot, the head and the free arm. When a blow lands is up to the rules, never to the drawing.

**To see it:** `npm run film` puts pictures from exact moments side by side, one row for each way, in `/tmp/film/`. It takes about 40 seconds.

- `--swing 2 --at 40,60,80,100` looks closer at one swing. The times are milliseconds after it began.
- `--who "Today,Key poses"` takes only those rows.
- `--do steps.mjs` films anything else: that file has `export default async ({ page, tick, strip, named, out }) => { ... }`. `await tick(100)` lets a tenth of a second pass, and `await strip(path, [{ title, box: { x, y, w, h } }], [0, 50, 100])` takes the pictures.
