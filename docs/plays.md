# How people play the alpha

Whoever ticks "I consent to my play session being recorded" where a new game starts sends how the game runs and what they do in it. Becca chose those words. **It starts without the tick, and the game is the same without it.** The screen doesn't say that it is optional, and the privacy text does.

**Reading it:** open `/plays` at the address where people play, with the family code. Each address has its own. It shows how far players get, where they stopped, how smoothly it runs on which computers, where they spend their time and what they do. For Claude, `GET /api/plays?days=7` also takes the key for notes, and gives one message on each line.

**What is sent, all of it** (`Play` in `rules/plays.ts`): a random number that the browser makes at the yes, another for each time the game is opened, the version and the land, the kind of browser ("Chrome on Windows"), the graphics chip, how long pictures took, squares of 16 tiles with the time in each, where they were last, their goal, and how often they beat, lost, solved, built or crafted what. The server adds when it came. Never a name, a save's title, typed words or a network address, which is only used for a moment to limit how much one network sends. **Whoever adds something changes the privacy text** (`client/ui/small-print.ts`) in the same pull request.

**The yes and the no** (`client/consent.ts`): without a yes there is no random number and nothing is sent. "Record my play" in the menu behind Escape changes it, and so does the tick at the next new game. After a no the only thing sent is the number itself, so that the server deletes everything under it. Without a connection that waits until the game opens again. It counts for the whole browser, not for one save.

**Where it runs:** in the alpha, and at `/?alpha` on the prototype, which keeps what comes there in its own place. `client/play-watch.ts` counts and sends every two minutes and when the page is hidden.

**Limits:** kept 90 days (`KEPT_DAYS`, deleted once a day by an alarm), the newest 40,000 messages, 10,000 a day. They are in a `NoteHost` named `plays` (`server/play-save.ts`), so the alpha's server needs no new setting.
