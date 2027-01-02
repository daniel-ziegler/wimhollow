# Recording a playtest

The game can write down what players do while people around them are recorded on audio. Afterwards both are lined up, so that "what is this thing?" leads to the spot where the player stood and what their screen showed.

## On the day

1. Open `/playtest` at the address that people will play at, enter the family code and press **Start recording**. A phone on the table is good for this.
2. Players open the game as usual. Whoever has used the family code in that browser is recorded by themselves, in the shared world and with `/?alone`. For someone who plays alone without the code, copy the link from the page. Each player sees "Recording: player 1" under the map, and the page lists them. Someone who isn't on the list isn't recorded.
3. Start the audio, hold the phone near the microphone and press **Play the sound**. Do the same right before the audio stops. With several audio recorders, do it near each one, or press the "Recording" sign in the game on a device beside it. If the sound can't be heard, such as in a call that filters it out, say the time at the top of the page aloud, with the seconds.
4. Press **Stop recording**, wait half a minute, and press **Download**. Hand that file and the audio to Claude.

A recording that nobody stops ends after 8 hours. **Delete** removes one from the server for good.

## Reading it

`npm run playtest -- recording.txt --audio talk.m4a --words words.json` needs `ffmpeg` for the audio and writes these files to `test-output/playtest/`:

- `comments.md`: everything that was said, each with where every player was, what was around them, what their screen showed, what E would have done and what happened just before and after.
- `intro.md`: when the group did each step of the first trail and how long it took, what each player got for the first time, and every stretch of 90 seconds or more in which they got nothing new, with where they walked, what they pressed and what Wim said. It can't tell being stuck from looking around, so compare it with what was said.
- `timeline.txt`: everything that happened, with the second of the audio, the time and the place.

`--words` takes a transcript with times: `.srt`, `.vtt`, or JSON with `segments` or `words`. `--at 12.5=15:04:10` says that second 12.5 of the audio was that time, in place of looking for the sound. `--zone America/New_York` gives the times in that time zone, which `--at` needs too. `/?alone&at=x,z` opens the game at any place in the timeline. Never commit recordings, audio or transcripts: this repository is public.

## How it works

- `client/playtest/recorder.ts` listens to what passes between the browser and the rules, and looks at the screen and the player's place. It changes nothing, and any error in it only loses a line. It knows new features by itself: their messages, and whatever they show in `#hud`. Messages that come all the time are thinned out to 2 a second. Each player's name in the game is in it, and so is the name they give their Spirit Mount. So tell everyone before you start, and leave it off if somebody doesn't want it. Other typing isn't written down, and neither are sound, pictures, or anything about the device but its window's size and whether it has touch. If the talks with the moth and the heron (`FOLK`) are ever on again, what people write to them would be in it too.
- Every 10 seconds it sends what it has, packed. While the server can't be reached it keeps that and tries again.
- All times are the server's (`clock.ts`), so several devices agree.
- `PlaytestHost` keeps recordings in a Durable Object of their own (`server/playtest-save.ts`), away from every world. Resetting a world doesn't touch them, and each address has its own. Recording takes the family code or the playtest's own key, which is in the link for players and only lets a page add to that recording. Reading, starting and stopping take the family code.
- One player makes roughly 2 MB an hour. A whole recording can hold 300 MB.
