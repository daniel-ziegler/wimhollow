# The league: whether builds and camps are balanced

`npm run balance:league` sends groups of four that the computer plays (`client/allies/`) through the camps of `/?test=camps` and the strongholds, with builds drawn at random. `npm run balance:read` then says which builds stand out and how hard each camp is. Everything runs without the browser, by the real rules.

| Step | Command | What it does |
| --- | --- | --- |
| 1. Boards | `WHAT=try npm run balance:roster`, then `npm run balance:pick -- tries.jsonl` | Looks for good boards for each idea in `scripts/balance/roster.ts`: three for each role at each stage of the game. `MORE=` goes on from earlier ones |
| 2. Variations | `WHAT=vary npm run balance:roster` | Swaps one or two patches, now and then the weapon, and keeps what still does something with every patch and isn't clearly worse |
| 3. Fights | `MINUTES=10 PART=0/4 npm run balance:league > fights0.jsonl`, and the same for 1, 2 and 3 at once | One line for each fight. `MUCH=1` has the harder enemies of `kinds/harder.ts`, `STAGE` and `CAMPS` look at some |
| 4. Reading | `OUT=result.json npm run balance:read -- fights*.jsonl` | The table, and the same as a file for a page |

**When something changes:** new enemies or camps need steps 3 and 4 only. When patches or weapons come at another time, change `STAGES` in `roster.ts` and do all four.

**How it is measured:**
- Half of the fights are against the camp as it is. The other half are against one with more or less health and harm (`strength` in `trial.ts`), so that about every second one is lost. Where everybody wins or everybody loses, no build can show that it is better.
- One model for each stage finds the camp, the players, the group and each build all at once (`league-read.ts`). A build that was drawn with good partners isn't good because of that.
- A build's number is strength: +20% means that a group with it does as well against a camp that is 20% stronger.
- A camp is lost once all four are down at once, once they fell eight times together within a minute and a half, or sixteen times in all. Running out of time and finding no way are counted apart. For two or three people it is two falls each in the same way.
- Whoever falls wakes at the camp's way in, as in the lab, and walks back. `WALK=stone` has them come from the waystone as in the game today, which makes camps much harder. Before that they were back beside their friends at once, and every camp looked far too easy: look at this first when numbers seem too good.
- `AIMED=1` sends each camp the people that it is meant for: their level and how many they are. `STAGE=late` or `SIZE=4` with it tries others, and `ROLES='tank,damage,damage,damage'` a group without a healer. `PULL=all` wakes everyone in a camp at once, but most of them turn back on the way in large camps. `PULL=hold` doesn't let them. `ARMOR=35,60` tries other armor for the two shields.

- Beside the standard builds go checks whose answer is known: `bare` has the same gear without a patch and must come out weak, `twin` is a copy and must come out equal. `SHUFFLE=1` with step 4 mixes up who played what, and then nothing may stand out. If one of these fails, don't trust the rest.
- `RANKS=1` in step 3 makes everyone in a camp one rank higher, `RANKS=-1` one lower. `BEGIN=result.json` lets it begin where fights are about even.
- From Veteran to Elite is a cliff: with `HARDER.much = 1` and the scarier Elites an imp goes from 220 health to 2,817, and from there to a Master only 1.3 times as much. How hard a camp is depends on how many Elites it has.

**Smaller groups and usual homes:** `npm run balance:small` sends one to four people against the homes of the divided land, filled as the game fills them, and `balance:small-read` says who hurts them. **A question about a few builds:** `npm run balance:duel` lets them play the same fights one after the other, which needs far fewer fights than the league. `silver.damage.bow*1.2` in `SWAP` is the same build with 20% more damage, so it also says which number would be right.

**What it can't say:**
- The computer doesn't play like people. It can't kite well, plan a fight or agree on anything. So a camp that it wins half the time is easier than that for good friends, and builds that need timing look weaker than they are.
- Each result therefore comes with three checks: the same with worse players, in other camps and with other partners. A build only counts as too strong or too weak when all of them agree.
- Compare builds of one role with each other. Between roles the numbers mean nothing.
