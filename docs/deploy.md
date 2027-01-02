# Putting Wimhollow online

Checked against Cloudflare's documentation in December 2026. Their screens may have changed since.

## First time

1. In the [Cloudflare dashboard](https://dash.cloudflare.com), open **Workers & Pages** and choose **Create application**, then **GitHub**. Allow access to the `wimhollow` repository only, and pick it.
2. Fill in:
   - Name: `wimhollow` (it must match `name` in `wrangler.jsonc`)
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy`
   - Preview command, if shown: `npx wrangler preview`
3. Choose **Save and Deploy**. The page works after this, but says the world isn't open yet.
4. In the Worker, open **Settings**, then **Variables and Secrets**, and choose **Add**. Type: **Secret**. Name: `FAMILY_CODE`. Value: at least 12 characters. Four random words are easy to say aloud and hard to guess. Choose **Deploy**.
5. Open the `workers.dev` address that Cloudflare shows, and enter the code.

**Join link.** Add `/?code=` and the family code to the address, like `https://wimhollow.example.workers.dev/?code=four-random-words-here`. Whoever opens it only needs to enter a name. The page takes the code out of the address bar at once, but the link itself lets anyone in, so share it as carefully as the code.

From then on, merging to `main` updates the live game. Everyone reconnects by themselves within a few seconds. During a playthrough nothing is merged there: work goes to the branch `prototype` (below), and [the page about the live game](guide/live-game.md) says how it gets to `main`.

**Who opens it first matters a little.** Cloudflare keeps the world near the first person who joins, and doesn't move it later.

**Test copies.** Every other branch gets its own address and its own world, so testing can't harm the real one. They stay closed until you set a code for them: same place as step 4, but choose **Previews Base** first. Use a different code from the real one, because test copies run code nobody has reviewed yet. Copies that already exist don't pick it up. To give one its own code, run this in a terminal, in this folder, and type the code when it asks: `npx wrangler preview secret put FAMILY_CODE --name <branch>`.

**The prototype.** The branch `prototype` is such a test copy that stays: the live address with `prototype-` in front, like `https://prototype-wimhollow.example.workers.dev`, always shows its newest version, and `/?alone` there needs no code. Joining its shared world takes the same code as the live game: it was set with the command above, and updates keep it. Setting a new code means running that command again as well as changing the live one. According to Cloudflare's documentation, its worlds are kept from one update to the next and are deleted with the preview. Never delete that preview. On the free plan, Cloudflare deletes the copy that was updated longest ago once there are more than 100. Under **Settings**, **Build**, **Branch control**, the production branch must stay `main`, whatever the default branch on GitHub is.

**One world.** The plain address opens the one world that everyone shares (`HOME` in `rules/lands.ts`). On the live game it is called `prototype` in the code and in Cloudflare, because it began as the prototype's test world, and `/?world=prototype` leads to it too. That name has nothing to do with the branch `prototype`, whose plain address opens the world `wide` and which has a world `prototype` of its own. `/?alone` needs no code: it runs only in that browser and saves nothing.

**Other saves.** `/?world=main` opens the first valley, which was the family's world until 25 December 2026. Its save is kept and nobody lands there by default. `/?world=forest` is for tuning how the forest looks. Both use the same code, and their running time and requests come out of the same daily allowance. To make another world the one at the plain address, change `HOME` in `src/rules/lands.ts`. No save is changed by that.

**Characters who answer live.** In the world with gear, characters can answer with Claude. That needs an API key from the [Claude Console](https://platform.claude.com) and costs money for each message (up to three questions to Claude), so it is off until the key's owner sets it, and until then they say written words. For the prototype, run `npx wrangler preview secret put ANTHROPIC_API_KEY --name prototype` in this folder and paste the key when it asks. Set a spending limit in the Console too. Deleting the secret turns live answers off again. The limits on how many messages are answered in a day are in `TALK` in `src/rules/talks.ts`, and the model is in `src/server/claude.ts`: only Sonnet, with no other to fall back to. What someone types to a character is sent to Anthropic.

## The alpha

The free alpha for strangers is a Worker of its own, `wimhollow-play` (`wrangler.alpha.jsonc`), built from the branch `alpha`. It shares no world, save or code with the live game or the prototype. Its server runs the worlds that people open for their friends (docs/guide/friends.md), takes reports (`/reports`) and how those play who agreed to it (`/plays`, docs/plays.md), and shows the last two to the team. Everything else is files, which cost nothing however many people come, and the worlds of people who play alone stay in their own browsers.

**Friends' worlds need the paid plan before strangers come.** All worlds together have about 28 hours a day on the free one ("What it costs" below), so three groups on one evening can use it up, and then nobody gets into any.

**Its address must never change.** A browser keeps worlds, and the secret that opens its characters in friends' worlds, for one address, so on another one every player would begin again.

**The test copy of the branch `alpha` is not the alpha.** The live game's Worker makes one, at the live address with `alpha-` in front, and it is good for a last look. But Cloudflare deletes the copy that was updated longest ago once there are more than 100 (free plan), and this project makes many each day.

**Setting it up, once.** It runs in the Cloudflare account that has the game's domain, which is another one than the live game's.

1. Whoever has that account makes an API token there from the template **Edit Cloudflare Workers**, for this account and this domain only, with an end date. A Claude session gets it as the environment variable `CLOUDFLARE_API_TOKEN`, and needs the host `api.cloudflare.com`. A network secret doesn't fit: it goes into the `Authorization` header of every request there, and Wrangler uploads the files with a short-lived pass of its own in that header.
2. `ALPHA=1 npm run build`, then `CLOUDFLARE_ACCOUNT_ID=… npx wrangler deploy -c wrangler.alpha.jsonc`. It is then at a `workers.dev` address, for the last check.
3. In the Worker: **Settings**, **Variables and Secrets**, **Add**, type **Secret**, name `FAMILY_CODE`, typed in by a person. Until then no report arrives, but friends' worlds work. Take another code than the live game's. The team types it at `/reports`.
4. Only when it is released: put the domain into `wrangler.alpha.jsonc` as a route with `custom_domain`, turn `workers_dev` off there, and deploy again. Then there is one address only, and nobody has a world at another.

**Its recorded sounds:** open `/sounds` there with the alpha's family code and choose the sounds file (`docs/guide/music.md`). Without it the alpha has only the sounds made in code.

**Before strangers get the address:** open it on a computer and a phone, start a world, reload and continue it, open a world for friends on one and join it on the other, send a report and see it at `/reports`. Then see that the live game and the prototype still run.

**A new version:** merge `prototype` into `alpha` through a pull request. Then build and deploy as in step 2. Players get it at their next visit. Their worlds must still open, so the rules for saves in `CLAUDE.md` count there too.

To try the same on this computer: `ALPHA=1 npm run build`, then `npx wrangler dev -c wrangler.alpha.jsonc`.

## What keeps strangers out

- Anyone can open the page, but joining needs the family code. The server checks it, and without a code set, nobody gets in.
- A browser that has entered the code gets a signed pass for 180 days, which scripts can't read. **Changing `FAMILY_CODE` cancels every pass.** Do that if the code leaks. Someone already playing can stay for up to about 5 minutes, until Cloudflare restarts the world with the new code.
- Guesses are limited to about 20 a minute from one network, and other websites can't use someone's pass.
- The server decides everything that happens. A changed browser can't walk faster, reach further or send broken data into the save.

What it does **not** do:

- There are no accounts. Anyone with the code can use any name, including someone else's, and can remove anything.
- A stranger could still flood the address with requests until the day's free allowance is used up. The world would be safe but closed until midnight UTC (Coordinated Universal Time).

For stronger protection, Cloudflare Access can ask for an emailed sign-in code before the page even opens.

## What it costs

From the [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/). The free plan's daily allowance, and what this version uses:

| | Free each day | What uses it |
| --- | --- | --- |
| Running time | 13,000 GB-s (gigabyte-seconds) | 450 an hour while anyone is connected, so about 28 hours. All worlds share it, test copies too |
| Requests | 100,000 | 20 incoming messages count as one. A walking person sends 10 a second, so nine people walking without a pause last about 6 hours. Standing still uses almost nothing |
| Rows written to the save | 100,000 | About 9,000 for each new world, 750 more in its first two minutes, and then up to about 4,000 an hour while four people explore new land. So about 10 new worlds a day, whatever else happens |

The rows and messages were measured in January 2027 with four simulated people who walk all the time, on Cloudflare's own engine on a cloud computer. The rest is worked out from the prices. So the free plan carries about five new groups of four a day who play two hours each. When an allowance runs out, the game stops until midnight UTC. The [paid plan](https://developers.cloudflare.com/workers/platform/pricing/) starts at $5 a month, which includes about 890 hours with somebody in a world, 50 million rows (about 5,000 new worlds) and a million requests (about 140 hours of four people who never stop walking). Beyond that, an hour of four people costs about one cent at most. Loading the page itself is free.

Cloudflare may run several worlds in one process, which has 128 MB for all of them. One world takes about 65 MB, mostly the land, which they share, and each further one about 2 MB. Eight that open at the same moment reach about 110 MB, because they fetch the land one after the other (`inTurn` in `server/host-cloudflare.ts`).

The world stops running when nobody is connected. People who do nothing for 15 minutes are disconnected so that it can.

## Saves and backups

The world is saved in the Durable Object's own SQLite database. Things are saved the moment they're placed, and where people stand every 20 seconds and when they leave. An update restarts the world without a last save, so for 30 seconds after a start the server believes a browser that reconnects about where its player stood, once, if they could have walked there since.

- Undoing a code change on GitHub never undoes the world.
- Never delete the Worker, or remove or rename `WorldHost` in `wrangler.jsonc`, unless you mean to lose the world. A rename needs Cloudflare's [`renamed` setting](https://developers.cloudflare.com/durable-objects/reference/durable-objects-migrations/).
- Cloudflare can restore this kind of database to any moment in the last 30 days, but the game has no button for it yet.

## Moving to another host

Only `src/server/index.ts` and `src/server/host-cloudflare.ts` know about Cloudflare. A Node.js server (on Fly.io, for example) would replace those two with its own WebSocket, timer and SQLite code. `tests/room.test.ts` already runs the rest that way.
