# Worlds for friends

Read this before you change how people open or join a world with an invite code, or who may do what there. On the prototype, `/?alpha` has it under "Play with friends". `/?alpha&skip` does too, and leaves out Wim's call and the choice of a look.

**What it is.** A real world on the server, like the one everyone shares on the prototype, but any number of them, each with its own save. Up to `MOST_FRIENDS` play in one at once (`rules/friends.ts`, which has every such number). It has no test tools, no reset, nothing written down about puzzles, and nobody in it who answers through Claude.

| File | What it does |
| --- | --- |
| `rules/friends.ts` | Codes, secrets, the limits, and what the page may ask |
| `server/friends-save.ts` | The two tables that only such a world has: its title and code, and its people |
| `server/code-save.ts` | Which code opens which world, in the `NoteHost` named `friends`, and how many each network opened today |
| `server/host-cloudflare.ts` | `knock`: who comes in. `askFriends`: everything else. `alarm`: deletes a world that nobody visited for `UNUSED_DAYS` |
| `server/index.ts` | `friends`: limits guesses and finds the world for a code |
| `client/friends.ts` | This browser's list of worlds, and its secret |
| `client/ui/front.ts`, `client/ui/friends-menu.ts` | The screens before and inside the world |

**Who is who.** A browser makes one secret and keeps it. The server keeps a fingerprint of it beside the name, another one in each world. Whoever comes in is who their secret says, never who they say they are, so typing someone's name gives nothing. `knock` checks that before the world even starts.

- The **code** is only for whoever has no character there yet. People who have one come back without it, also after the host made a new one.
- **Remove** sends someone out and makes a new code. Their character stays, and the new code lets them back to it.
- **New device** is for someone whose browser lost the secret: the next one who joins with the code and that name gets the character.
- The **host** is whoever opened the world. Their **host link** (`#host=…`, in the menu and right after opening the world) makes another browser the host, and the one before no longer is. The server keeps only the fingerprint of its key. Without the link, a host whose browser lost its data can't come back as the host, and the world goes on without one.

**Never** put a secret or a code into an address that reaches a server: addresses end up in logs. That is why invite links have the code behind a `#`, and the secret goes into the first message.

**On the prototype and test copies** only a browser with the family code opens such worlds, and anyone with an invite code joins. The card of a new world asks for the family code itself when the browser isn't logged in (`askForCode` in `client/ui/front.ts`). The alpha lets everyone open them.

**Out to the main menu.** The browser sends `leave`. The room saves them and lets them out, like anyone who closes the page, and answers `safe`. Only then the page goes (`leave` in `client/connection.ts`). Without that answer the menu says so and lets them choose. Everyone else plays on.

**So that nobody waits long at the door:**
- The code of a new world shows at once, and its land is fetched after that. Cloudflare puts a world without anybody to sleep after about 10 seconds, and getting up takes one or two. So the front screen asks for its `state` as Continue begins to work, or as the mouse comes near its button (`friends.wake`), and the world gets up meanwhile (`opensSoon` in `host-cloudflare.ts`).
- The front screen makes the ground ready behind itself, as the world is going to tell of it: for whoever comes back around the place where they left (`client/left-at.ts`, kept by their browser), otherwise where new worlds begin. What a feature clears or fells in the first steps of a new world has to be foretold there too (`clearedFirst`), or the same ground grows twice while somebody waits.
- Only ground that shows is waited for. Plants out of sight make room later.

**Saves.** The world itself is saved as every other, with `UPGRADES` and new land. The two tables have no versions: add a column with `ALTER TABLE` where `FriendsSave` opens, and never rename one. The world is `HOME` at the time it was made (`world` in its table).

`tests/friends.test.ts` and "opens a world for friends" in `tests/server.test.ts` have what must not break: who gets in, and as whom.
