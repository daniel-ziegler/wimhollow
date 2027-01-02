# What makes a good effect

Read this before you make or change any effect: a hit, a buff, a warning, something that a button does. These are the principles. `looks.md` has the art style, `makings.md` how effects of a fight are put together from parts, and `tuning.md` how to give one sliders.

**First say in one sentence what happens, and draw that.** "Energy runs out of the pendant into your body and makes you stronger" is an effect. "A circle and some sparks" is a sign that something happened. If you could swap the effect with that of another ability and nobody would notice, begin again.

## Where it is

- **On whoever it is about.** What makes a person stronger shows on their body, and what hurts an enemy shows on that enemy. A ring on the ground says "this area", so use one only when the area matters: a warning, a reach, a place to stand in.
- **It has a source and goes somewhere.** From the pendant over the body into the weapon. From the shield over the head into the person.
- **It works on the material** and doesn't lie over it: metal glows, thistle burns, cloth catches the light at its edge.
- **No words where a picture will do.** Numbers are for amounts.

## When it is

- **Three parts:** it gathers (60 to 120 ms), it happens (80 to 200 ms, the brightest moment), it settles (200 to 500 ms). The body moves along with it. What the player pressed starts in the first picture, also while it gathers.
- **What lasts is much quieter than how it began**, about half as strong or less, and it ends by fading for 300 to 500 ms. The question for it is "can I see it when I look?", not "do I notice it all the time?".
- **Once is enough.** Something that is there already and is given again goes on. It doesn't begin again.

## How much

In a fight, people look for these, in this order: attacks they must avoid, themselves, their own hits, then everything else. An effect may not be louder than what stands before it.

- **Your own hits are the loudest.** Those of others are about two thirds as large (`OTHERS` in `hit-looks.ts`).
- **What people read stands still.** Health bars, names and signs don't bounce or shake. A bar lights up for a moment when it loses something, and that is all.
- **Large bodies move less.** A small imp is thrown about, and a giant only flinches (`softFor` in `view/features/reacts.ts`). Weight is what makes them feel large.
- **Many hits are not many times the movement.** Quick blows after each other don't start the flinch or the white flash over.
- **Several effects on one body share it** (`SHARES` in `pack/worn.ts`). Four elements may not be four times as busy.
- **An effect that stays on a body leaves most of it bare**, and the face always, so that people see who it is and what it is about to do. A thin edge and something small now and then are enough. Sparks all over a body were too much.
- **Whoever it falls on stays in sight.** A pillar of light or a column of air goes behind the enemy, or gets thin where it passes in front (`called` in `view/features/elements.ts`, `view/wind/twister.ts`). A white pillar over an imp hid it and its next attack.
- **A few clear shapes** in place of many small ones. Take pieces away until it no longer says what it should, and put the last one back.

## What is thrown or shot comes out of the movement

Tobias has said this many times, and it holds for everything that leaves a hand, a weapon or an enemy: the swing throws it. It is never a swing, and then a separate thing.

- **It is there before it leaves.** It gathers or lies in the hand, on the tip or in the wind of the blade, and leaves from exactly there.
- **It leaves at the fastest moment**, in the middle of the swing and not at its end. No gap, no second start, nothing that appears in front of the body. Draw it from the swing in this browser, and don't wait for the server's answer, which comes some 50 ms later.
- **It goes with the grain.** Its curve, its streaks and its spin run the way the arm went. A sweep from right to left throws something that bends and streams from right to left, and the next swing, from the other side, the mirror image. A stab throws something long and straight.
- **As fast as the tip at first**, and it doesn't jump in size as it lets go.
- **The body follows through** in the same direction.
- **One hit is one thing.** What flies shows how often it hits: a blow that hits once sends one body with one front, as wide as what it hits, square to the way it goes. Streaks, light and leaves stay inside it or lie behind it on the ground. Loose strands that fly after it look like more shots (eight gusts for one hit, on the Silver Wand once).
- **Air shoots out fast and slows down.** A gust that keeps its speed looks like a thing that somebody pushes. It leaves at its fastest, loses most of that in the first half of its time, and gets wider and thinner until it is gone. What is heavy, such as a ball, a knife or an arrow, keeps its speed. The hit goes along with the front, so the server and the drawing ask the same function (`lightAt` in `rules/features/healing.ts`, `brakes` of a `Flight`).

Check it picture by picture around the moment it leaves, 15 ms apart, and to all four sides. If you could cut the film there and swap in another shot, it isn't thrown yet. For a sweep, `Flight` with `opens` in `view/wind/wind.ts` does it: the trail of the blade itself lets go, piece after piece, and opens into a front (`view/features/wand-waves.ts`).

**A shot or blast hits in the picture in which its drawn edge touches the drawn enemy,** near and far, with a slow connection too. Set times never fit every distance: each one felt right at one and wrong at another. So nothing is timed. The rules decide the hit a little early, so that the news is there in time, and put everything that it does between two marks (`meets` in `rules/features/meeting.ts`). What the step works out only afterwards, such as what an element does, goes into `afterMeeting`. The browser keeps all of it back, with the number, the sound and the health, until the edge it draws has come to the body it draws (`client/view/touch.ts`). For anything new that travels, wrap one hit in `meets` and tell `touchOf(game).flies` where its edge is, as `view/features/wand-waves.ts` does for the Silver Wand. The rules' front has to run ahead of the drawn one by about the time news takes (`EARLY` and `AHEAD` in `rules/features/cloud-staff.ts`), and must not reach further. Enemies are judged where the player sees them (`Away` in `rules/features/combat.ts`). Measure it with `&lag=100` in the address of a test page, which is a normal connection, and don't ask about timing with films in slow motion, which mislead.

**Flames go around things, never through them.** A fire in an opening stays inside it (`inMouth` in `client/view/world-fires.ts`), and one around a pot is as deep as the pot is round, so that poles stand before it (`underPot`).

What a patch throws leaves with the blow that sets it off (`flies` in `rules/features/chains.ts`: nothing on the way there takes time). It is aimed once, in front of the blow and a little ahead of whoever walks (`rules/features/flung.ts`), and flies straight on at full speed from its first picture (`client/flight.ts`). The drawing waits unseen until the drawn blow lands, and then lets it off the blade (`leaves` in `view/off-blade.ts`). Nothing may show and wait, creep, grow or turn: Tobias sent back a version that followed the swing, and one that went slowly until it was thrown, because both looked as if it appeared first and then went looking for an enemy. A new spell of a patch that flies needs a place in `FLIES` in `features/casts.ts`, `flungAt` for its way and `leaves` in its drawing. `tests/patch-throws.test.ts` tries all of them.

## The element itself, not a shape in its color

The most common mistake, and people have said so many times: a crescent, a ball or a star is drawn once, painted orange for fire and green for Life, and pushed across the land. It looks like something a child drew in a paint program and pasted on.

- **Ask what the real thing would do there, and draw that.** Fire burns, and its tongues stream back. Lightning finds its way over the ground in a jagged line. Life makes a meadow spring up. Wind takes leaves along. Shadow creeps in long arms. Radiance falls from above.
- **It happens where it is, and the front runs through it.** A plant grows out of its own spot and stays there while the next ones come up. Nothing finished slides over the ground.
- **Each element needs a movement of its own.** Paint them all gray in your head: if you can't tell them apart any more, it is still one shape in seven colors. But it stays the weapon's own attack: a wind blast is a wind blast with any element, which burns, runs or grows along its air.
- **The world answers.** Grass bends, the ground lights up, leaves fly.
- **It is never the same picture twice**, neither from one moment to the next nor from one shot to the next.

The slash of the Silver Sword and the blasts of the Silver Wand are the examples (`pack/flying-slash.ts`). The moon of the Harvest Moon Crêpes is the example for a buff (`view/harvest-moon.ts`): it was a yellow crescent beside the head, and is now a moon that rises behind the person, shines on the ground and wanes as the buff is used up, so the picture itself says how much is left. The Shooting Star Pie (`view/little-stars.ts`) and the smell of the Picnic Skillet (`view/smell.ts`) go the same way: a streak of light instead of a flat star, and steam instead of dots, and both leave the face clear. Start from what the game has already: `airOf(game).slashes` for living flames, `airOf(game).ribbon` for anything that flows, `Bolt` for lightning.

- **Every round, glowing thing is the same living ball** (`pack/orb.ts`): bolts in flight, one that grows at a staff or in a hand, a small sun. Say `orbs.show(of, at, way, r, now, facing, { tail, solid, light, flares })` anew in each picture and `orbs.tidy()` once after all. `silver` has no element. The Silver Staff (`features/magic-bolts.ts`) is the example: it grows with each step of the charge, swells as its owner lets go, flies with a tail and opens up where it hits. What flies gets its place from the time alone (`flight` there). Waiting for the server on the staff, or taking an offset away while it flies, looks choppy. Turns bend from wherever it is drawn onto the new way.
- **What looked like paint, and what it lacked:** one flat color with an even edge, perfect circles and ovals, pieces all alike and evenly spaced, nothing that moves inside. What the good ones have: an edge that is torn unevenly and never the same twice, a darker, more colorful rim under two brighter steps, streaks that run through them, a tail that grows out of the body, and light that falls on what is around.
- **That is for light, fire and shadow.** What has no element, and Life, is made of real things that fly: leaves, petals and grass from where it hit (`PIECES` in `makings/matter.ts`), as when a sword cuts through plants. A puff of colored flame in their place was turned down.
- **Every fire that burns in the world is the same fire** (`view/world-fires.ts`): under pots, in camps, in lamps, lanterns and ovens. It has the colors of the burning sword, and it always moves. Each is one connected flame with a clean outline and three flat tones, one inside the other, because many small tongues and lines inside looked restless. Its shape fits its place: `open` for a campfire, `low` and wide under a pan or pot, `drop` in a lamp. Under a pot it plays with what hangs there: `underPot` takes the pot's middle and half its width, and the fire stands all around it, centered under it. One flame in front starts narrow at the logs, licks up both sides as high as the rim and up the front of its belly, and lights it from below. A second one behind it shows only its tips beside and over the far rim. No lick bends over the soup. The edge is torn and dark red only toward the tips, as on the sword. Give a new thing its flame in `firesOf` there, with a shape, a size, a height and, only where the color says something, a color. Never build flames out of cones or other solid shapes, and never leave a fire standing still. All of them are one thing to draw, so there can be many. Try them at `/?test=world-fires`.

## How it is drawn

- **Flat colors in two or three clean steps**, from a dark edge to a light middle. No soft glow on the thing itself, no blur, no gradients. Light that falls off around something that shines is fine. Thin ink lines on what is solid, such as a sign over the head.
- **No trails of stars or loose glitter** behind or around anything.
- **Nothing is cut off** at the edge of its shape (`npm run cut-off`).
- **Colors mean something:** green helps and protects, yellow is a Rush, blue is a Surge, red on the ground is danger. Each element has its own in `pack/look.ts`. Light green over a red coat turns to mud, so put the color at the edge and only something pale on the inside.
- **It has to be told apart without its color too**, by its shape or by how it moves.

## Light on a person's body

`view/body-light.ts` does that for everything that makes a person stronger. Call `lightUp(who)` and set how much there is of it in each picture. Its paint is `inkBody` in `view/ink.ts`, which stays inside the shape of the body and leaves the face clear. `power` is energy from the pendant (Shift, `features/release.ts`) and `guard` is protection (`features/healing.ts`), which also has a light around the whole figure (`view/aura.ts`). That light is worked out from how far each point of the picture is from the body, so it is smooth, as wide from every side, and can rise like power. It has two looks (`glowOf` in `view/body-light.ts`), which Tobias wants told apart at a glance: the soft one that rises is for a stronger hit that waits, and Protected is a shell, a thin coat with a clear edge close to the body where nothing rises. A light tinge on the clothes goes with it, because an outline alone looks stuck on. Don't build an edge like this from copies of the body that are pushed out a little more each time: the steps between them look like pixels. The ink line turns into light too, because beside a bright edge it breaks into dots. A rim worked out from which way the cloth faces breaks up in the same way as they turn. Something new of this kind goes there and not around the person.

**What an element leaves on an enemy** (`pack/worn.ts`) must be clear at full stacks and still leave the enemy itself visible: its colors, its shape and its face. Fire once covered whole enemies in lava, and a large one was then only a lump. So the larger somebody is (`big`), the smaller the share of them that it covers. Look at a small one, a large one, the mushroom stack and a boss beside each other.

## Before you call it done

1. Take pictures of it at exact moments beside each other (`scripts/film.mjs`), next to how it was before. Each picture should show clearly which part of it this is.
2. Look at it in the middle of a fight with several people and several elements, and not only alone on the meadow.
3. Look at it by day, at night, and as small as on a phone.
4. Compare it with the pictures of the art style: does it look as if the same person drew it?
5. People who ask their device for less movement get the light without the movement of the body.

## What others do

What other people do shows at `others.strength` of what you do: 0.3 while you are in a fight, so that a fight of four stays readable, and 0.85 outside, so that people can show each other what they can do (`settle`, by `fight.inCombat`). Name no function in a shader like one that GLSL has: a shader that doesn't compile draws nothing, and only the browser's console says so. All of it is in `client/others.ts`: say whose doing something is with `actor(who)` in every loop over people, and `actor(null)` after it. `share()`, `small()` and `fewer()` say how much of it to draw, `fades(paint)` makes a new paint fainter, and `carry` and `hush` keep it for things that are drawn later. News are sorted by `ownerOf` before your `news` runs. Enemies, their warnings and help for you belong to nobody, and always show in full. The slider is under “Busy fights” in `/?test=busy-fight`, and beside the camps. `&others=1` in the address shows it as before. A small heart shows over a friend with less than about a third of their health (`hurtSign`). An enemy or boss moves only under your own blows (`moves(by)`): what others do to it lights it up faintly, and no jolt, lean or squeeze shows. Where it really is stays the same for everybody, so a push by somebody else is there too, and only sets off softly. A boss lights up white only a little from others (`whitens`), because each of their hits renews it and a dark boss would stay pale. Sounds of others are as quiet as their effects are faint, except what tells you something, such as healing (`loudness`, `TELLS`). A note without a doer that comes with somebody else's news counts as theirs (`owned`). For a boss's helpers, give `did` in `bosses/boss.ts` who hit them. A stun and an attack that was broken off show for everyone. What may show on an enemy at all is in “What shows on an enemy” below. `&jolts=all` shows the jolts of everyone. In a fight a ring shows at your own feet, honey is see-through (`client/legible.ts`), and enemies keep some room between each other (`rules/features/elbow-room.ts`). In the address: `&ring=off`, `&honey=full`, `&apart=0`, and `&fights=before` for how fights were before all of this.

**Which sounds of others you hear** (`isHeard` and `crowd` in `client/others.ts`): four friends make about thirty sounds a second, a cacophony however quiet each is. In a fight the game picks about one a second. Always: somebody goes down or gets up, and a heal on you. At most about one a second, on the whole and not for each friend: what is in `BIG`, a hard blow on a friend, and what the last swing of a combo hits. Of small hits one in about four seconds, and no swings or shots. Outside a fight nearly all play. A new sound of what people do that is worth hearing goes into `BIG`. `&crowd=all` plays every one.

**Shaking** (`client/shaking.ts`): friends' blows never shake the picture. What a boss does shakes it in full from 0.3 on and far less below, and a small shake never cuts off a bigger one. Your own blows shake it less when they come one after another, and a heavy one stands out again. `&shake=before` shows it as it was.

**Big bosses** (`BIG_BOSS` in `client/legible.ts`, `&big=before` for how it was): a boss fills so much of the screen that your own hits must not keep it white either, or nobody sees its next move. So the white flash of your hits is nearly as bright as before but gone after about half the time (`snap`). A paler flash of full length cost the punch: in a blind comparison the hits felt weaker. Single numbers can be compared with `&bigs=first.0.6,snap.1`. Your outline shows through it, and the pulses of a friend's healing beam cover you less than they would cover others. The Pandragon is so tall that it hides you all the time, so it opens softly around you while you are behind it, and the rest of it stays solid (`fading` in `view/fused.ts`, which also gets the paint of the flash, or the see-through body is drawn over it). All of it see-through looked like a ghost.

**You in a heap** (`YOU` in `client/legible.ts`, `&you=before`): your outline and the ring at your feet show through every creature and person in front of you. `inkShape` marks your whole shape in the stencil (`SHAPE`), so the line stays off yourself. What heals you is light in the same place as you, so a friend's beam ends before your body and leaves little light around it, and so does the light of Life on your own weapon. Put nothing bright and wide on a person who is being healed in a fight. The harp's notes in front of you are faint in a fight for the same reason (`YOU.notes`), and those behind you are as bright as ever. While you fight behind a camp's gate, its beam and sign open (`GATE` in `view/through-walls.ts`), because they hung in front of the enemies there. The light around Brightbeard and on his skin is weaker while he fights (`aura` and `gleam` in `BIG_BOSS`), and on a narrow screen the list of goals is nearly see-through in a fight.
- **You behind Brightbeard:** his hair of light has no depth, so your usual line didn't show through it. `overs` in `client/view/people.ts` draws a dark one over him while you are behind him. Paint for joined figures is a copy, so whatever is set on the paint later has to be set on the copy too.
- **Flames on the ground you stand in:** the Wartlock's burning ground is as tall as you and hid you just when it hurt. `YOU.flames` is how high its flames still are right in front of you (`keeps` in `client/view/fire.ts`).
- **Healing that does nothing shows no number**, also when a friend heals you at full health.
- **Light around flames near a boss:** several people's flames added up to a white sheet over him. `BIG_BOSS.shine` in `client/legible.ts` is the most that light may add up to while a boss fights. The flames themselves stay as bright.

**Bars in a crowd** (`BARS`, `&bars=before`): from six health bars on, an enemy that nobody has hurt shows none, only the sign that it is after you, and the red glow around the others is fainter. The red “!” has a pale edge, because it stands among red bars.

## What shows on an enemy

Almost nothing. With four people and their elements, enemies were covered in effects that told nobody anything. So nothing is drawn on an enemy unless a player does something because of it, and making it fainter is no answer, because many faint effects are clutter too. `client/on-foes.ts` decides, and whatever is new on an enemy asks there first: `spares(by)` for what somebody else does, `onFoes.few` for the rest. “On enemies” under “Busy fights” in the lab, or `&onfoes=before`, shows all of it as it was.

| On an enemy | Now |
| --- | --- |
| The white flash, lean and squeeze of your own blow | Stays |
| Pieces that fly off | Only from your own blows, and half as many |
| Health, warnings of attacks, who it is after, your own mark, the healer's signs | Stay |
| A stun | One sign for all of them, the small stars. Lightning had its own before |
| Signs of elements over the head | One at most: the fullest element that anything of yours puts there (weapon, boots, a patch), for three seconds after your hit |
| Elements on the body | Only that same one, only once it is full, and half as much |
| The burst of full Lightning, the light of Radiance, a Finisher that uses stacks, the shadow's blow, and a clone's at a third of its size | Only your own, and smaller. Radiance lights up around one enemy of a crowd |
| Health that an element gives back | One strand, and from friends only if it comes to you |
| Flames, wind around it, the dark pool, sparks and shivers at each blow, bubbles of the Simmering Pot, the gust of patches | Gone |

**A stunned boss** shows it with its whole body, in `view/features/boss-stunned.ts`, the same for all of them. `slump(age, lasts)` says how far it sags, how it breathes and when it gets up, and each figure puts that into its own pose (`act === 'stunned'`). The only thing drawn on top is `DazedStars`, four little stars that go around over its head: Tobias didn't like particles coming off the boss. A new boss needs that pose and a `crown` in its figure, which says where its head is and how wide the circle goes. `/?test=boss-stunned` shows them all.

Plants still catch the light of a burning enemy beside them, because that happens in the world and not on the enemy.
- **With many healers** whoever they help must still be seen: what friends give within 0.45 seconds adds up in one green number, a friend's change of song shows its sign without the name, and from four friends on only those who are hurt have a health bar. `npm run crowds -- beams` films it.
- **A "!" that stays on says nothing.** A Whirligill has one until it is at full speed, and after that only while it is close to you (`SPINS` in `client/view/features/combat.ts`).
- **Only you have a bright ring at your feet in a fight.** The clones of the Midnight Seamantis had one too, and people took them for themselves at night. They have their red edge instead.
- **What several friends do at once is one message.** A short message replaces the last one, so of seven friends who follow a horn only one name was ever read (`coming` in `client/ui/features/rally.ts`).
