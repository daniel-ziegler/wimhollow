# Purla, the Mender

`npm run mender` builds her parts and writes `src/client/view/mender.bin`, `mender-statue.bin` and `mender-yarn.bin`, which the game fetches when someone comes near.

- `art.ts` has all the shapes: her body, the shell wound of yarn, the shawl, the needle and cloth, her broken statue in the market, the yarn to find, and the ball of light. Its tools are those of `concept/stump-spirit/kit.ts`.
- How she moves is in `src/client/view/mender.ts`, and how the light rolls behind people in `src/client/view/features/mender-light.ts`.
- What she says is in `src/client/ui/features/mender.ts`. `/?stage=mender` and `/?stage=statue` begin beside her and beside the statue.
