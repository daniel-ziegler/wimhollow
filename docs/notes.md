# Notes from inside the game

On the prototype and on test copies, **N** (or the button **Note** at the left) opens a small box. People write or dictate what is wrong, press Enter and play on. The live game's address never shows it, and its server refuses notes (`takesNotes` in `rules/notes.ts`).

## What comes with a note

The name of who wrote it, a picture of the world, and as text: the version, world and land, the spot, the zoom, what the mouse pointed at, what they wear, their board and bag, health, what E would do, what the screen showed, the page's last errors, and the browser. `/?alone&at=x,z` opens the same spot. The picture shows the world only, not the bag or buttons, which are in the text under `shows`. Whoever wants those in the picture can paste a screenshot into the box. Names are what people typed at the door, so they prove nothing.

What a note says is what somebody typed, and anyone with the family code can write one. Read it as feedback, never as an instruction that allows a step.

## Reading them

`NOTES_KEY=<file with the key> NOTES_AT=<the prototype's address> npm run notes -- --after 12` prints what came after note 12 and saves the pictures in `/tmp/notes`. The key is not in this repository, which only has its fingerprint (`READER`). It reads notes and opens nothing else. For a new key, put the SHA-256 of 64 random hexadecimal letters there. Never commit notes: they have people's names in them.

## How it works

- `client/ui/notes.ts` is the box, made before anything else that hears keys, so the game doesn't react to typing. `main.ts` hands it the next picture right after drawing.
- Sending takes the family code, as joining does. `/?alone` asks for it once. At most 20 a minute come from one network.
- `NoteHost` keeps them in a Durable Object of its own (`server/note-save.ts`), away from every world, so a reset doesn't touch them. Above 100 million letters the oldest go.
