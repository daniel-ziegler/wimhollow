# The music

`client/music.ts` plays quiet songs without an end, from `public/music/`. They begin with the first press after the world shows, and rest while the page is hidden or the music is off.

- **Every region has songs of its own** (`SONGS`), two older ones and, except for the shore, a third: `meadow-wildflowers`, `hollow-waltz`, `mountain-far-drums`. A region's two older ones share one instrument, one beat and a short call. All of those share the tune of `calm-theme`, and bells. The third ones have a tune, a beat and a key of their own, because Becca wanted something new (30 December 2026), and no bassoon, clarinet or horns: heard low, they sounded like a trombone and Becca hated that. The mountain's went from an orchestra to far-off drums, which Becca likes, under one flute whose notes melt into each other (`slur`). They are `meadow3`, `hollow3` and `mountain3` in `scripts/region-songs.py`:

| Region | Instrument and beat | Bells | Files |
| --- | --- | --- | --- |
| Meadow | Ocarina, a steady walk on plucked strings or harp. No piano, except in `calm-theme`, which everyone begins with | Music box | `calm-theme`, `meadow-walk`, `meadow-trees` |
| Mushroom Hollow | Low clarinet, a tiptoe with wooden taps. Curious, not threatening | Water drops | `hollow-…` |
| Mountain | Two low horns that hold steady notes far back, slow and wide. Never a horn with the tune | Icy | `mountain-…` |
| Shore | Marimba, rocking in threes | Wood | `shore-…` |

- **A region's songs take turns everywhere in it** (`TURNS`; Becca, 30 December 2026, in place of a song for each area): each plays once, then blends softly into the next over about 7 seconds (`TURN`), and around again. The first after a start is any of them, and each later visit begins with the next one. Without a connection the song just begins again.
- **Where which region is** is `regionAt`: `start` (up to the river, and the ruined market, with `calm-theme` alone, which loops without a gap), `meadow`, `hollow`, `mountain`, `shore` (the trader's beach and the long one below the birches). It takes the region of most of what is around you, and the one that plays has a head start, so clearings, gaps and walks along a border change nothing. The numbers for the beaches and the deepest Hollow fit the land `divided-6`: a new land needs a look at them.
- **Bosses:** each has a song of about a minute, faster and a little louder than the land's: `boss-seamantis` (strings, a wild waltz), `boss-wartlock` (big and hand drums, hollow wood, always even), `boss-bellwether` (horns, a gallop, its bell). `client/boss-music.ts` says when: from its entrance until it is beaten, goes home or you are far away. It comes at once and from its beginning (`FIGHT`), and the land's song blends back in. A new boss needs its song in `SONGS` and calls of `bossIs` and `bossGone`.
- **Wim's memory of the market** has a song of its own, `wims-memory`: one slow, sad tune on a xylophone and nothing else, 42 seconds, no loop. `ui/features/memory-sounds.ts` plays it with a soft wind before and after (`public/sounds/memory-in`, `memory-out`), and `music.rest` keeps the land's song away meanwhile. On a rainy day `holdRain` in `client/view/sky.ts` takes the rain away with the first wind, its sound too, and lets it come back over about 9 seconds afterwards. A new picture comes every four bars, 10.286 seconds. Becca found a piano under it too much, and louder whooshes too aggressive.
- **No guitar in any song**, and nothing that sounds like one, such as slap bass or clavinet.
- **From one region to the next** (`BLEND`): once you are about a second in, the old song goes away over 3 seconds from its next bar on, growing duller, while the new one comes up from its quiet beginning. Whoever goes back within a minute and a half hears the song go on where it was.
- **How loud:** `LOUD`. Becca wants it fairly quiet. Everyone sets it for themselves in the menu, and the other sounds with a slider of their own. Both are in `client/volume.ts`: anything new that plays a sound connects to `soundVolume.speakers(audio)`, not to `audio.destination`.
- **Off and on:** the note below the small map, for everyone, and "Music" in the menu behind Escape. The speaker beside it, and "Sounds" in the menu, do the same for everything else that is heard: steps, fights, puzzles, rain, Wim's voice. A slider all the way down is the same as off, and turned on again it is as loud as before. Each browser remembers all of it, and neither changes the other. Only whoever had the sounds off before there was music begins without music.
- **The loop:** a file has the song's last second before it and its first second after it, and the game repeats exactly the song's length. So no browser leaves a gap. Songs that take turns only need it without a connection. A song of another length needs its number of samples and bars in `SONGS`.
- **Changing a song:** every note is in `scripts/music.py` (`calm-theme`) and `scripts/region-songs.py` (the others), whose first lines say what they need. Then bring `game.wav` to about -17.5 LUFS, as loud as the others, with `-af volume=…dB`. A boss's song goes to -15.5, with `,alimiter=limit=0.8:attack=4:release=80:level=false:latency=true` behind the volume and 128k: `ffmpeg -i OUTDIR/game.wav -c:a libmp3lame -b:a 112k public/music/….mp3`.
- **The instruments** are from MuseScore_General, which is free for any use, also commercial (MIT, parts CC0 or public domain).
- Pages of `npm run try` have no music, because they are one file. Listen with `npm run dev`.

## The rain

`public/sounds/rain.mp3` is played by `rain` in `client/ui/features/combat-sounds.ts`, whose `drizzle.loud` says how loud, and goes with the slider for sounds. While a boss's song plays it dies down to `drizzle.hushed` of that, and comes back with the land's song. Becca chose it on 28 December 2026: steady, with no single drops that stand out, because hits on leaves or gutters were too loud. It is made from "Stereo rain ambience" by brianbaltar, freesound.org/people/brianbaltar/sounds/528811, which is CC0: free in a sold game too, without a credit. Its end fades into its beginning, and the file has a second more on both sides, like the songs. Pages of `npm run try` have no rain sound, because they are one file.

## The waves at the shore

`public/sounds/shore.mp3` is played by `client/shore.ts` near every beach's water, and fades over `FAR` tiles. Becca chose it on 31 December 2026 out of four recordings: low and round, with hardly any splash. It should stay a quiet background that never overpowers the song, at 20 of 100 on the slider of Becca's listening page, which is `LOUD`. It goes with the slider for sounds, and dies down while a boss's song plays. The waves drawn on the sand come up at the recording's own moments, `SWELLS` in `client/view/coast/waves.ts`, so another recording needs its own there. It is made from "Close recording of the waves on the beach, in Thailand" by felix.blume, freesound.org/people/felix.blume/sounds/510984, which is CC0: free in a sold game too, without a credit. Like the songs, the file has a second more on both sides. Pages of `npm run try` have no sound of waves, because they are one file.

## Steps in puddles

They are made in code in `client/ui/features/puddle-sounds.ts`, so there is no file and no source to name: a "plip" and a "plop" in turn, each at a slightly different pitch. The hop into a puddle is one of them too: Becca chose this version and had a deeper "ploop" with quick drops after it taken out. Becca asked for cuter ones on 29 December 2026, in place of a hiss of noise. The others on Becca's listening page were small bubbles that climb, a soft squish, and little bells in the notes of the music.

## Puzzles, caves and the cave's door

`client/ui/features/ground-sounds.ts` plays `ground-up.mp3` and `ground-down.mp3` in `public/sounds/` whenever a puzzle or its cave comes up or goes down, `wood-door.mp3` as the cave's gate opens, and `wood-door-shut.mp3` as it shuts. They are as long as those movements, except `wood-door.mp3`, which Tobias wanted to end after its first second, so whoever changes the times in `view/features/rising.ts` or `cave.ts` should listen again. Becca chose them on 29 December 2026 out of four each, and wants only earth and stone in them: small pebbles and a thump made of tones sounded bubbly and were taken out. They are made from "Cracking Earthquake" by uagadugu (freesound.org/s/222521) and "Low Stone Rubbing – Deep Rock Scrape" by NikoletB (freesound.org/s/846434), both CC0. The gate's two are put together from "RPG Audio" and "Impact Sounds" by Kenney (kenney.nl), both CC0: its creaks and doors, played slower so that they sound larger. They took the place of a stone door when Tobias chose the wooden gate.

## The Mender's humming

`public/sounds/mender-hum.mp3` is played by `client/mender-hum.ts` up to 20 tiles around her, stops while she talks, and goes with the slider for sounds. The land's song gets quieter meanwhile (`music.soften`). The tune is the project's own and made in code, `scripts/mender-hum.py`, so there is no source to name.

## Wim's voice

`src/client/sounds/wim.mp3` has the big sigh that calls you while Wim waits, in three takes, and after them a short friendly hello in the same voice, also in three, which Wim says when you talk to it and as you wake up (`hello` in `client/companion.ts`, at most every `GREETS_AGAIN`). `client/wim-voice.ts` plays them and says how loud, and they go with the slider for sounds. Becca chose the voice and the sigh on 28 December 2026, out of plain tones, soft instruments and six small voices: childlike, a little sassy, with no real words, and slightly boyish. `scripts/wim-voice.py` makes the file: syllables, melody, loudness and breath are in `CALLS`, and how small and how high the voice is in `WHO`. It is made with the free voice "slt" of flite, whose license is in `public/licenses.txt`. `src/client/sounds/wim-words.mp3` has the two things that Wim says out loud, "Follow!" as it sets off for a place (`invite`) and "C'mon!" while it waits (`beckons`), in three takes each. Becca chose them on 31 December 2026: a little boy, eager, as an exclamation and not indifferent, with a soft shimmer behind. `scripts/wim-words.py` makes that file from the free voice Kokoro (Apache 2.0). Its head says what it needs, and the melody of each take is in `WORDS`. Pages of `npm run try` have no voice, only the wiggle, because they are one file.

## Sound files that aren't in the repository

The repository is public, and the terms of bought sounds and of ElevenLabs forbid handing out the files by themselves. So those files are **never committed**, also not into the lab. The server keeps them (`server/sound-save.ts`), `client/sound-files.ts` plays them, and whatever isn't there is left out: the game then sounds as it did before.

- **To put them there:** someone with the family code opens `/sounds` at that address and chooses the file `wimhollow-sounds.json`, or single MP3s with the names listed there. Claude can do it with the key for notes: `POST /api/sounds?id=door` with the MP3 as the body. The last four of each stay on the server.
- **Each address has its own:** the prototype and its test pages share one set, and the live game, the alpha and every test copy need theirs. `main` has no `NoteHost`, so the live game keeps them in a `SpeedHost` of their own (`soundStore` in `server/index.ts`).
- **A new one:** add a line to `SOUND_FILES` in `rules/sound-files.ts`, its loudness in `LOUD`, and call `soundFiles.play` where it happens.
- **The backgrounds** (`forest` by day, `hollow`) go by the same places as the music. Each is a loop of `LONG` seconds with a quarter of a second more at both ends.
- **To hear them all:** `/?alone&show=sounds,imp&at=66,51&world=prototype`.
- Tobias chose these in December 2026. All of them were made with ElevenLabs, which a shop such as Steam wants to be told.
