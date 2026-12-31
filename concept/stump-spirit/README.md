# The old spirit on its stump

`npm run stump-spirit` builds its parts and writes `src/client/view/stump-spirit.bin`, which the game fetches when someone comes near.

- `art.ts` has all the shapes: the stump, the shelves and what stands on them, the spirit, its three pairs of eyes, its two pairs of arms, the bowl with its soup, the mouth that shows while it drinks, and what hangs from its antlers.
- `kit.ts` has the tools they are made with. `bake.ts` packs them (`concept/furniture/pack.ts`).
- How it moves is in `src/client/view/stump-spirit.ts` (`DRINK` has the moments of the drinking, and `/?stage=burlwick-soup` begins right before it), and what it says in `src/client/ui/features/stump-spirit.ts`.
