# Working on Wimhollow

Several people change this game at once, each with their own Claude. Keep changes small, and open a pull request for each. Merging to `main` updates the live game, so never push to `main`.

Run `npm run check` before you open a pull request. `npm run dev` runs the game at http://localhost:8787 (family code `local-test-code`). Add `?stats` to the address for frame rate, position and corrections.

## Where things are

| Folder | What it does | May use |
| --- | --- | --- |
| `src/rules/` | The game itself: map, walking, objects, messages, `World` | Nothing else. No browser, Three.js, Cloudflare, clock or `Math.random` |
| `src/server/` | Who gets in (`door.ts`), one running world (`room.ts`), saves (`save.ts`) | `rules` |
| `src/server/host-cloudflare.ts`, `index.ts` | The only server files that know about Cloudflare | |
| `src/client/` | Connection, input, and `game.ts`, which holds what this browser believes | `rules` |
| `src/client/view/` | Drawing with Three.js. Reads the game and never changes it | `rules`, `game.ts` |
| `src/client/ui/` | The first screen, buttons and messages | |

## How a change to the world travels

1. The browser sends a `ClientMessage` (`rules/protocol.ts`).
2. `parseClientMessage` checks its shape. A browser can send anything, so never trust a field that isn't checked there.
3. `Room` asks `World`, which decides by the rules whether it is allowed.
4. `Room` saves it, then tells everyone with a `ServerMessage`.

Walking is different, so that it feels instant: the browser moves you at once with `Land.walk`, and the server runs the same steps and has the last word. If they disagree, `Game.correct` moves you to the server's answer. So `walk` must give the same result on both sides: anything it depends on must be known to both.

Fast combat would build on this: send actions with a step number, as walking does, and let the server decide hits. Other people are drawn about 0.13 seconds behind, so judging a hit fairly also needs a short history of where everyone was.

## Common changes

- **New thing to place:** add it to `rules/objects.ts` and give it a model in `client/view/objects.ts`. The button appears by itself.
- **New look:** colors are in `client/view/palette.ts`, shapes in the other `view/` files.
- **Forest test world:** open `/?world=forest`. It is a separate world with its own save. Add `&alone` to run it in the page with no server and nothing saved. Every color, outline and amount is in `client/view/forest/style.ts`.
- **Changing how the forest grows:** saves hold only the land's name and what was felled or cleared, so changing `forest()` in `rules/forest.ts` moves trees under old changes. Add a new name to `rules/lands.ts` that grows the new way, and keep the old one working.
- **New land:** replace `valley()` in `rules/map.ts` with anything that returns a `WorldMap`. Things already placed keep their tiles, so changing the map of a lived-in world can leave them in odd places.
- **New kind of saved data:** add an entry to the end of `UPGRADES` in `server/save.ts`. Never edit a merged one, because the live world has already run it.
- **New message:** add it to `protocol.ts` and the type checker shows where it needs handling.

## Limits to keep in mind

- Incoming messages are the scarce thing on the free plan. Send only when something happens, and pack steps together. Outgoing messages are free.
- The repository is public. No secrets, real names or addresses in it.
- Test on a phone-sized screen too. Lights and shadows cost the most on phones.
