# Worlds that one browser keeps

Read this before you change `src/client/solo/`, or what a world saves. `/?solo` opens the world of one's own that was played last in this browser, or makes the first, and `/?solo=its-id` a certain one. It is a real world, not one for trying: it begins with Wim's call and everything in it is saved. `/?alone`, `/?test`, `/?stage` and pages made with `npm run try` still save nothing.

**It is the server's own `Room`, running in the page** (`solo.ts`), with one person in it whose name in the save is always `You`. So the rules need nothing extra to be saved there: whatever goes through `Adventure`, as `change`, `give` or `remember`, is kept.

| File | What it does |
| --- | --- |
| `keep.ts` | What `src/server/save.ts`, `wild-save.ts` and `adventure-save.ts` do with a database, as rows of text in memory. **Whoever adds a method there adds it here too**, and the type checker says so |
| `worlds.ts` | Puts the rows into the browser's IndexedDB, all that changed together or none of it. The list, making and deleting for the front screen |
| `solo.ts` | Opens, runs, saves about 0.3 seconds after a change, and stops a world |
| `words.ts` | What people see when it can't be saved or opened |

**A new world** begins with what the build worked out for the server (`server/new-world.ts`), because working out where everything lies takes seconds on a slow computer. Without that file, or if it doesn't fit, the rules do it in the page.

**Updates.** Nobody can repair a player's world from here, so:

- A new field in a thing's `state` or in a note reaches old saves, as on the server. Never rename saved ids.
- Another shape of the rows needs an entry at the end of `UPGRADES` in `keep.ts`. The one in `server/save.ts` is only for the server's tables. Never edit one that was merged.
- New land goes the same way as on the server (`server/move-land.ts`), so a land that players have been on may never change under its name. A world whose land has no way to the new one stays where it is.
- Before an update changes a world, a copy of it is kept, one for each world. `bringBackCopy` swaps them. If anything goes wrong while it opens, nothing was written yet.
- A page that is older than the save refuses to open it, and says so.

**Out to the main menu:** `leave` in `solo.ts`, behind the button in the menu. It saves, and only then the page goes. If that fails the world goes on, and the menu says why. Whoever goes while they are down is saved where they would have woken up (`left` in `combat.ts`).

**Two tabs:** the newer one gets the world. The older one saves, stops and says so, and its writes are refused from then on (`holder`). The same happens to one whose world was deleted.

`tests/solo-save.test.ts` has what must not break. The storage itself only runs in a browser. It needs no server, so any that hands out the files of `dist` will do after a build.
