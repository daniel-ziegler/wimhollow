# The furniture for people's homes

Five packs of eleven pieces, drawn in code. The game doesn't draw them itself: `npm run furniture` makes them ahead, in about ten seconds.

- `set-*.ts` has the first drawing of each pack, and `second.ts` the pieces that were drawn again after feedback, which win. `kit.ts` and `fields.ts` have what they share.
- `bake.ts` leaves out corners that nobody sees and writes `src/client/view/home-furniture/<pack>.bin` (one file for each pack, fetched when someone needs it) and `src/rules/furniture-room.json` (how much room each piece takes, its top, its lamp).

What a piece is made of, what a pack costs and where a piece fits is in `src/rules/furniture.ts`. The small pictures for the list are in `src/client/ui/furniture/`, 240 pixels wide. `<pack>-pack.webp` has three pieces together, for the pack itself. They are not made by this script: a piece that changes its look needs a new one, and so does its pack if it is the bed, the seat or the light.

Never rename a pack or a piece: worlds save them by name (`stone_bed`).

`set-plain.ts` has the plain furniture that needs no pack: the same twenty-one pieces for each entry in `SETS`, which says its colors and how its legs, headboards, backs and drawers are made.
