# The music

`client/music.ts` plays one calm song without an end, `public/music/calm-theme.mp3`. It begins with the first press after the world shows, and rests while the page is hidden or the music is off.

- **How loud:** `LOUD` in `client/music.ts`. Becca wants it fairly quiet.
- **Off and on:** the note below the small map, for everyone, and "Music" in the menu behind Escape. Each browser remembers it. The other sounds have their own switch, but whoever had those off before there was music begins without music.
- **The loop:** the file has the song's last second before it and its first second after it, and the game repeats exactly the song's length (`SONG`). So no browser leaves a gap. A song of another length needs its number of samples there.
- **Changing the song:** every note is in `scripts/music.py`, whose first lines say what it needs. Then `ffmpeg -i OUTDIR/game.wav -c:a libmp3lame -b:a 112k public/music/calm-theme.mp3`.
- **The instruments** are from MuseScore_General, which is free for any use, also commercial (MIT, parts CC0 or public domain).
- Pages of `npm run try` have no music, because they are one file. Listen with `npm run dev`.
