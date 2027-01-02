# Texts of tooltips

**A tooltip is logic, not writing.** Nobody types a sentence for an item. An effect is data, the data comes from the rules, and one generator turns it into lines. A changed number changes its tooltip by itself, and a new patch has one as soon as it has rules.

| File | What it has |
| --- | --- |
| `client/ui/effect.ts` | The generator. One fixed sentence for each kind of effect (`Does`), and the only lists of words: triggers (`WHENS`), targets (`WHOS`), numbers (`STATS`), places, sources, uses |
| `client/ui/effect.ts`, `Why` and `LACKS` | Why a patch does nothing where it lies. `whyOf` in `board-text.ts` finds the reason as data, `whyText` has the only sentences for it. What a number is called before its value is in `NAMES` in `board-text.ts`, made from `STATS` |
| `client/ui/effects.ts` | What states, patches, chains, Shift and Tags do, read from the rules |
| `client/ui/item-effects.ts` | The same for weapons, right clicks, boots, food, tools and where materials come from |
| `client/ui/item-class.ts` | The line below the name: "Bug · 1 pocket" |
| `client/ui/words.ts` | The defined words. Every tooltip underlines them, and pointing at one explains it. Holding Ctrl explains those that say what this item does, and no others |
| `client/ui/brief.ts` | The short version, which every long tooltip opens with. `SHORT` in `effect.ts` has its few words for each kind of effect |
| `client/ui/stats.ts`, `numbers.ts` | The table of numbers and the strip with the hits of a combo, with everything attached |

## Short first, everything while Control is held

Tobias asked for this: a tooltip opens in a version that is "way, way, way shorter" and still says how the thing works. Holding Control shows the whole one, and letting go the short one again. C only opens Crafting. On a phone a tap on the line at the bottom does it, and that is remembered. Control also explains all words of a tooltip that has only one version. Browsers close the tab with Ctrl+W, so `words.ts` has them ask first while a tooltip shows, and in full screen Chrome and Edge leave W to the game.

| Kind | What the short version has |
| --- | --- |
| Weapon | The hits of its combo as dots, damage, healing, health and Toughness with their arrows, and the right click in a few words |
| Boots, pendant | Their main numbers, and what Shift does |
| Patch | What it costs, its first effect and its first drawback. Where that effect only says how it is set off, what comes of it stands there too. An element says what a stack does |
| Patch on the board | Why it doesn't work, or its first two lines right there |
| Food | Its first two effects and how long they last |
| Tool, material, seed | What comes of it, or else the first places it comes from |

Something new gets one by itself, from the same data. What is short already has only one version (`briefOf`). A new kind of effect needs a line in `SHORT` only if its usual sentence is too long for a right click.

## In which order a tooltip is read

Tobias asked for this: the most useful thing first, and every fact once, where it matters. Every kind of item has the same order, and leaves out what it doesn't have.

1. **Name and kind.** A dish begins with how well it came out (`titleOf`). The arrows of the numbers say beside the kind what they compare with (`thanOf`).
2. **What it always gives:** health, Toughness, how many patches it can have, or how long food works.
3. **Each button in a part of its own** (`buttonPart`): its name with whom it is for, its price, its numbers, then what it does. `weaponText` in `tip.ts` puts a weapon together, the one in the hand too.
4. **Conditions, then drawbacks** in one red block.
5. **Where it comes from and what it makes.**
6. **What is true right now** (`NOW`): how long the same dish still works, and the spices on this one.

`effectLines` keeps these, so that data needs no care for it:

- **What lines share stands above them:** "With Life:", "For 12 min:" (`groupsOf`).
- **A line for each kind of gear** where a patch does something else for each (`each`).
- **Tapped or held** says once what happens, and then only the numbers of each (`levels`).
- **What happens to those just hit** joins that sentence: "… and pushes them away" (`rides`).
- **A number that stands above isn't repeated.** Give the effect `told: true`, and its line only says what happens.
- **A tool names what it newly can do** and the tool before it, not the whole list (`newly`).

**Cards that are no tooltips follow the same order**, and take their lines from the same place:
- What a pick of a profession does stands in `KNACKS` (`rules/professions.ts`) as "what it needs: what happens then", with every number from `KNACK`. What the levels bring is a list of names and values there (`gainedAt`), which `client/ui/level-lines.ts` shows as now and next.
- Every card about a dish uses `foodLines` (`client/ui/item-effects.ts`), so that no card forgets how long it lasts.
- What a recipe makes comes before what it needs, and both scroll together. Nothing asks how many while there isn't enough for one.
- The card about an enemy that people point at stays without numbers: how it fights is for them to find out.

## How a line is built

**Trigger: effect, amount, target, duration, limit.** Always in this order, one effect in each line.

> **On Hit:** applies 1 Burn
> **Finisher:** Stuns all enemies within 4.2 tiles for 0.5 s
> **Ability:** deals 10 damage to all enemies within 2.6 tiles

- **The trigger stands first and is bold.** Without one, the effect is always there.
- **A stack has four lines:** what applies it, what each stack does, how many there can be and how long they last, and what refreshes them.
- **Numbers are colored,** and they are what this person really gets: "1.5 damage per second per stack (7% of your damage per second)".
- **Say a thing once.** Lines about the same moment or piece stand below each other, and only the first says which. A definition doesn't repeat the tooltip, so an element patch, which tells all about its stacks, doesn't explain them again on C.
- **What stacks do has one form:** what a stack does, how long and up to how many in one line, then what they come to together, then that new ones refresh the old ones.
- **A triggered patch says in one sentence what it does:** "**Ability:** a Fireball deals 14 damage to the nearest enemy", "**Ability:** deals 10 damage to all enemies within 2.6 tiles", and anything else in short lines below. Tobias asked for this, in place of "Special: triggers this patch" and a second line "On Trigger: …".
- **On the patchwork nothing says "Ability".** Tobias asked for this, because the word alone wasn't clear. Once a patch is connected, its first line names what really triggers it there, with the name of the gear: "**Your Woven Boots’ dash** triggers this", or "**The Domino** triggers this (on every 4th Weapon Hit)". Then comes what it does, with its numbers there, and then "**Then:** triggers the Seed Pod". Without a connection it says what it needs. All of it is made from `work()` in `client/ui/chain-text.ts` (`triggeredBy`, `chainHere`). Pointing at a patch lights up what triggers it in teal, and what it passes on to in gold (`patchesBefore`, `patchesAfter`).
- **A chain's first line says where it goes**, and the short version leaves out steps of more than 90 letters (`briefCard`).
- **A price or penalty is red.**
- **Arrows are shown, not said.** Tobias asked for this. A line about whatever lies at an arrow begins with a small arrow of the same color, so no text says "at yellow arrow". What people have in their hand is always a "Weapon", also a shield.
- **A Combo shows as a strip,** one box for each hit with its damage. The Finisher is last and gold. An effect that a patch adds to a weapon has the same marks in front, lit for the hits that it happens at.
- **The left click is an attack, and its blows are hits. Everything else is an Ability.** Tobias chose these words, and no text says "Special" for them. In the code it is still `special`.
- **Details of a word stay in the word.** A tooltip says "Stuns", and pointing at it says what a Stun is.

| Trigger | When |
| --- | --- |
| On Hit | Every attack (left click, the Finisher too) and the Ability of the weapon (right click), for each enemy they hit. A dash and Shift don't count, also when they deal damage |
| Weapon Hit | For what counts: every 4th Weapon Hit. A hit of the weapon on any enemy, and one swing counts once. A number that counts always says what it counts |
| Finisher | The last, big hit of a weapon, before it begins again |
| Ability | Everything but the left click: Right Click (weapon), Dash (boots) or Shift (pendant). It triggers a patch from behind, where its green arrow is. The Finisher does that too, although it is an attack. In the list one small line below the patch names all four (`abilityLine` in `brief.ts`). Something that is only about some of these names them instead |
| On Trigger | The gear behind the patch used its Ability or a Finisher, or another patch triggered it. The patch itself says "Ability" instead |
| Hit 1, 2 | Only these hits of the Combo |
| Held 0.9 s | The button was held that long |

## Good and bad

| Bad | Why | Good |
| --- | --- | --- |
| "Fire on an enemy in stacks. It takes damage all the time, more with each stack." | How much? How many stacks? What adds one? | **On Hit:** applies 1 Burn / Deals 2 damage per second for 6 s, up to 5 stacks / Max 10 damage per second / New stacks refresh old ones |
| "Without another hit, burn is gone after 6 seconds." | Says a rule backwards | For 6 s. New stacks refresh old ones |
| "Spins you around with the blade out." | A picture, not a rule | Spins while you can walk for 2 s / Deals 16 damage to all enemies within 2.4 tiles, 5 times |
| "Much more health, and hard to push" | No number | +50% health / −30% knockback taken |
| "The last hit", "third hit", "big hit" | Three names for one thing | **Finisher** |

## Adding something

1. **A new patch, food, crop, rock or weapon:** nothing to do. Look at its tooltip once.
2. **An effect that no patch had before:** a new kind in `Does` with its one sentence in `deed`, and a line in `changeEffects` or `comboEffects` that makes it from the rules. Read the number from the rules, never type it.
3. **A new trigger, target or number:** a word in the list it belongs to.
4. **If it fits no pattern,** the rule is probably unclear. Make the rule simpler, or ask.

`tests/effects.test.ts` fails if an item has no data, if an effect has a sentence in it, or if stacks, their time or the damage of a combo aren't what happens in a fight.

## Where the patterns come from

- **Hades 2** says each state as one sentence with target, effect and time: "Glow-afflicted foes take +15% damage for 5 seconds".
- **He is Coming** puts the trigger in bold in front and explains each trigger once: "On Hit: Triggers when your strike hits."
- **The Bazaar** begins with when: "At the start of each fight, Burn 12."
- **Slay the Spire** and **Path of Exile** keep the card short, and explain a keyword only when someone points at it.
- **Risk of Rain 2** shows the number and how it grows in one place: "(+x per stack)".
