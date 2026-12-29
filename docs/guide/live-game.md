# The live game on `main`

Read this before anything goes to `main`. Anyone in the project can ask for what is on this page, and nobody else has to agree.

## A fix for the playthrough

Only for something that breaks the playthrough, and only when someone in the project asks for it. Branch from `main`, change as little as possible, and open the pull request against `main`. It interrupts everyone for a moment and starts fights over, so ask whoever is playing for a good moment. Then merge `main` into `prototype` through a pull request, so that the fix isn't lost.

Never add an entry to `UPGRADES` or a land on `main` alone. A save only remembers how many entries it has run, so if the two branches have different ones in the same place, the live world would skip one of them.

A change to words alone, such as this file, can reach `main` without an update: put `[skip ci]` in the title of the merge commit. Cloudflare then builds nothing.

## From `prototype` to `main`

Only when the person you work for asks for it, all of it in one go. Saves and lands that changed on the way meet the playthrough's world for the first time then, and that can't be undone. Before the merge:

1. Merge `main` into `prototype`, so that every fix is in it, and see that it still runs.
2. `git diff origin/main origin/prototype -- src/server src/rules/lands.ts` shows what happens to the live save. In `UPGRADES`, everything that `main` has must still be there, unchanged and in the same order, with new entries only after it. Never undo, change or reorder an entry that either branch has already run.
3. If `WORLDS` gives the world `prototype` another land than on `main`, `mayFollow` in `server/move-land.ts` must allow the step from the land on `main` to the new one. Otherwise the save stays on its old land, and only the server's log says so. Leave that change to `WORLDS` out of the big merge and bring it by itself right after, so that the code you would go back to can still open the save. Since 29 December 2026 the server also copies a world to `old_worlds` right before it moves (`keepCopy` in `server/start-over.ts`). Older code that doesn't know the new land can't open a world that has moved, so nobody gets in. To take a move back: (1) bring a version online that is the new one except that `WORLDS` names the old land again and `MOVING_FROM` has the new one, (2) press **Bring back the last world** (`?dev`), (3) only then undo the rest. Tried like this with a world made by the live code. What people did since the move is set aside in the same way.
4. Ids of items, recipes, things, worlds and lands that `main` has are all still there.
5. `npm run check -- --saves` passes. Also start a world with the code of `main` (`npm run dev`), play and build a little, stop it, switch to `prototype` with the same `.wrangler` folder, and see that everything is still there.
6. `HOME` in `rules/lands.ts` is what it is on `main`: `'wide'` there, but `'divided'` on `prototype` since 28 December 2026, so put `'wide'` back in the merge unless the person asks for the new map too. Changing it puts everyone in another world.
7. Tell the person you work for what will change in the live world, and pick a moment when nobody plays.

Use a merge commit, not a squash, so that the next time only shows what is new. Its message must not contain `[skip ci]`, or the live game stays on the old code. The save of the prototype's address stays there: only code moves.

## Alpha 1.0 at the plain address

Since 27 December 2026 the live game's plain address opens `wide`, the bigger land with the guided start and all of Alpha 1.0 (pull requests 396 and 397). It began new there. The old playthrough stays as it was at `/?world=prototype`. To go back, change `HOME` on `main` to `'prototype'`, in a pull request by itself. What people did in `wide` is kept too.

**`WORLDS.prototype` differs between the branches, on purpose:** `forest-12` on `main`, `forest-16` on `prototype`. Tried with a world made by the old live code: as long as the save stays on `forest-12`, that code can open it again, with everything in it. Once someone has opened it on newer land, it can't ("can't make the land"). So put `forest-12` back in every merge to `main`, until the person you work for says that nobody wants to go back to the old code.

`npx vitest run tests/server.test.ts` tries the real server with whatever `HOME` says.
