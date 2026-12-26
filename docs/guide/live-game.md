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
3. If `WORLDS` gives the world `prototype` another land than on `main`, `mayFollow` in `server/move-land.ts` must allow the step from the land on `main` to the new one. Otherwise the save stays on its old land, and only the server's log says so. Leave that change to `WORLDS` out of the big merge and bring it by itself right after, so that the code you would go back to can still open the save.
4. Ids of items, recipes, things, worlds and lands that `main` has are all still there.
5. `npm run check -- --saves` passes. Also start a world with the code of `main` (`npm run dev`), play and build a little, stop it, switch to `prototype` with the same `.wrangler` folder, and see that everything is still there.
6. Tell the person you work for what will change in the live world, and pick a moment when nobody plays.

Use a merge commit, not a squash, so that the next time only shows what is new. Its message must not contain `[skip ci]`, or the live game stays on the old code. The save of the prototype's address stays there: only code moves.

## Alpha 1.0 at the plain address

Daniel decided that Alpha 1.0 begins in a new world, so the save of the playthrough doesn't move. The switch is one word, `HOME` in `rules/lands.ts`: from `'prototype'` to `'gear'`. The plain address then opens the world `gear`, which nobody has played on the live game, so it begins new there. On the prototype's address it has the save of `/?world=gear`. The old playthrough stays as it was at `/?world=prototype`, and changing the word back brings it back to the plain address.

Do it only when the person you work for asks for it, in a pull request by itself after the big merge. `npx vitest run tests/server.test.ts` tries the real server with whatever `HOME` says.
