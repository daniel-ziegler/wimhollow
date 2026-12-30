// Rocks that people mine with a pickaxe, in worlds with gear. All of it is timing: hold, and let go at the right moment. The numbers are in rules/mining.ts.
// Whoever helped gets everything that a rock gives, and has their own chance of a rare find.
import type { Adventure } from '../adventure';
import type { Items } from '../items';
import { bestPick, BLOW, breaks, PICKS, DONE, FINDS, givesOf, isGood, isOre, judge, LUCKY, oddsOf, ORES, ROCK_REACH, roll, WHOLE, workOf, type PickId, type Quality, type Rarity, type Ore } from '../mining';
import { countsFrom } from '../late';
import { far } from '../numbers';
import { solidRadius, type Thing } from '../things';
import type { Player } from '../world';
import { isDown } from './combat';
import type { Feature } from './feature';
import { KNACK, ROCK_TEACHES, smallOf, streakLuck, WELL_TEACHES } from '../professions';
import { hasKnack, learnedOf, teach, tellLearned, type SkillNews } from './skills';
import { fedOf, underMoon } from './fed';
import { isNight } from '../food';
import { closedWithGear, hides } from './gathering';
import { wornBy } from './gear';
import { hasMined } from './guide';
import { gainXp, XP } from './levels';
import { rockSpots } from './mining-spots';

/** work: how far along the rock is, from 0 to 1. streak: how many good blows in a row they have made with this one. */
export interface BlowNews { blow: number; by: number; pick: PickId; quality: Quality; streak: number; work: number }
/** A rock broke. helped: who gets something, and whether theirs is whole. finds: who found something rare in it. */
export interface BrokeNews { broke: number; by: number; helped: [player: number, whole: boolean][]; finds: [player: number, rarity: Rarity][] }
/** How far along rocks are, for someone who arrives, and 0 for one that nobody went on with. */
export interface WorkNews { work: [rock: number, work: number][] }
export type MiningNews = SkillNews | BlowNews | BrokeNews | WorkNews;

/** Pages made for trying can ask for a rare find in the next rocks. */
export const wish: { find: Rarity | null } = { find: null };

/** Nobody gets anything for less than this share of the work. A rock that nobody strikes for this long is whole again. */
const HELPED = 0.12, HEALS = 90_000;
/** Some more reach for a message that comes late. */
const SLACK = 0.45;
/** Saved with a world, as the note `mining:rocks`: which round of the rocks' places it has. */
const LAID = 3;
/** Nothing grows back onto people or what they built. */
const CLEAR = 1.25;

interface Part { blows: number; goods: number; perfects: number; work: number }
interface Rock { work: number; at: number; parts: Map<string, Part> }
interface State { rocks: Map<number, Rock>; people: Map<number, { streak: number; at: number; /** See countsFrom. */ from: number }>; looked: number }
const states = new WeakMap<Adventure, State>();
const stateOf = (adventure: Adventure) => { let s = states.get(adventure); if (!s) states.set(adventure, s = { rocks: new Map(), people: new Map(), looked: 0 }); return s; };
const tell = (adventure: Adventure, news: MiningNews, player?: Player) => adventure.news('mining', news as never, player);

function strike(adventure: Adventure, player: Player, thing: Thing, late: number) {
  const { ore } = thing.state, pick = bestPick(adventure.bag(player)), { now } = adventure, { rocks, people } = stateOf(adventure);
  if (!isOre(ore) || !pick || !breaks(pick, ore) || isDown(adventure, player) || far(player, thing) > ROCK_REACH + SLACK || !adventure.land.reaches(player, thing)) return;
  const last = people.get(player.id);
  if (last && now - last.from < BLOW.apart) return;
  const before = last && now - last.at < BLOW.rests ? last.streak : 0, off = Math.max(-1000, Math.min(1000, late)), quality = judge(off, ore, pick), streak = isGood(quality) ? before + 1 : 0;
  // A master with that knack breaks plain and amber rocks with one perfect blow.
  const work = quality === 'perfect' && (ore === 'stone' || ore === 'amber') && hasKnack(adventure, player, 'clean_break') ? 1 : workOf(off, before, ore, pick, hasKnack(adventure, player, 'ghost_pick') ? KNACK.pick : 0);
  people.set(player.id, { streak, at: now, from: last ? countsFrom(last.from, BLOW.apart, now) : now });
  const rock = rocks.get(thing.id) ?? { work: 0, at: now, parts: new Map<string, Part>() }, key = adventure.key(player), part = rock.parts.get(key) ?? { blows: 0, goods: 0, perfects: 0, work: 0 };
  rocks.set(thing.id, rock); rock.parts.set(key, part);
  part.blows++; if (isGood(quality)) part.goods++; part.work += work; if (quality === 'perfect') part.perfects++;
  rock.work += work; rock.at = now;
  tell(adventure, { blow: thing.id, by: player.id, pick, quality, streak, work: Math.min(1, Math.round(rock.work * 1000) / 1000) });
  if (streak && streak % KNACK.row === 0 && hasKnack(adventure, player, 'ringing_stone')) adventure.give(player, { [ore]: 1 });
  if (rock.work < DONE) return;
  rocks.delete(thing.id);
  const helped = [...adventure.players.values()].flatMap(who => { const did = rock.parts.get(adventure.key(who)); return did && (who === player || did.work >= HELPED) ? [{ who, did }] : []; });
  const got = helped.map(({ who, did }) => {
    const knows = learnedOf(adventure, who, 'mining'), chance = smallOf('mining', knows), more = chance && adventure.random() < chance ? 1 : 0;
    const with_ = bestPick(adventure.bag(who)) ?? pick, find = wish.find ?? roll(oddsOf(ore, with_, wornBy(adventure, who).boots === LUCKY, did.perfects / did.blows, (1 + (fedOf(who).luck ?? 0)) * (hasKnack(adventure, who, 'bright_seam') ? streakLuck(people.get(who.id)?.streak ?? 0) : 1)), adventure.random());
    const whole = did.goods / did.blows >= WHOLE, items: Items = { ...underMoon(adventure, who, givesOf(ore, whole)) }; const extra = more + PICKS[with_].more; if (extra) items[ore] = (items[ore] ?? 0) + extra; if (find) items[FINDS[ore][find]] = 1;
    return { who, find, items, whole };
  });
  // The news comes first, so that screens know of a find before it is in the bag.
  tell(adventure, { broke: thing.id, by: player.id, helped: got.map(g => [g.who.id, g.whole] as [number, boolean]), finds: got.flatMap(g => (g.find ? [[g.who.id, g.find] as [number, Rarity]] : [])) });
  adventure.change(thing, { gone: true, until: now + (isNight(adventure.moment) && hasKnack(adventure, player, 'moonlit_rocks') ? KNACK.moonlit : ORES[ore].back) });
  for (const { who, items, whole } of got) { for (const heard of BROKE) heard(adventure, who, ore, items); hasMined(adventure, who); if (items.amber) adventure.remember(amberNote(adventure, who), true); adventure.give(who, items); const heart = ({ stone: 'amber', amber: 'dawnsilver', dawnsilver: null, rose_quartz: null, nightglass: null } as const)[ore]; if (heart && hasKnack(adventure, who, 'hidden_heart')) adventure.give(who, { [heart]: 1 }); gainXp(adventure, who, XP.harvest, 'harvest'); teach(adventure, who, 'mining', ore, ROCK_TEACHES[ore] + (whole ? WELL_TEACHES : 0)); }
}

/** Told of everyone who helped with a rock as it breaks, and what they are about to get. */
export const BROKE: ((adventure: Adventure, player: Player, ore: Ore, items: Readonly<Items>) => void)[] = [];
const amberNote = (adventure: Adventure, player: Player) => `mined:amber:${adventure.key(player)}`;
/** Whether someone has helped to break a rock with amber in it. */
export const hasMinedAmber = (adventure: Adventure, player: Player): boolean => adventure.recall(amberNote(adventure, player)) === true;

/** Whether a rock has room to come back. */
function isClear(adventure: Adventure, rock: Thing) {
  for (const p of adventure.players.values()) if (far(p, rock) < CLEAR) return false;
  const x = Math.floor(rock.x), z = Math.floor(rock.z);
  for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) for (const t of adventure.land.thingsOn(x + dx, z + dz)) if (t !== rock && t.kind !== 'ore_rock' && (solidRadius(t) > 0 || t.kind === 'door' || t.kind === 'stone_gate' || t.kind === 'gem_plant' || t.kind === 'floor') && far(t, rock) < CLEAR) return false;
  return true;
}

export const mining: Feature = {
  gear: true,
  open(adventure) {
    const laid = adventure.recall('mining:rocks');
    if (laid === LAID) return;
    // Amber moved further out once. A world from before that keeps its other rocks where they are.
    if (laid && Number(laid) < 2) for (const rock of adventure.thingsOf('ore_rock')) if (rock.state.ore === 'amber') adventure.remove(rock);
    const kept = adventure.thingsOf('ore_rock').map(({ x, z }) => ({ x, z, radius: 6 }));
    for (const [ore, spots] of Object.entries(rockSpots(adventure.land, [...closedWithGear(adventure), ...kept], hides))) if (!laid || ore === 'amber' && Number(laid) < 2 || ore === 'rose_quartz' || ore === 'nightglass') spots.forEach(({ x, z }, i) => {
      for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) adventure.clearGround(x + dx, z + dz);
      adventure.add('ore_rock', x, z, { ore, shape: i % 3 });
    });
    adventure.remember('mining:rocks', LAID);
  },
  joined(adventure, player) { tellLearned(adventure, player, 'mining'); tell(adventure, { work: [...stateOf(adventure).rocks].map(([id, r]) => [id, Math.round(r.work * 1000) / 1000]) }, player); },
  left(adventure, player) { stateOf(adventure).people.delete(player.id); },
  step(adventure) {
    const state = stateOf(adventure), { now } = adventure;
    if (now - state.looked < 1000) return;
    state.looked = now;
    for (const thing of adventure.thingsOf('ore_rock')) if (thing.state.gone && now >= Number(thing.state.until) && isClear(adventure, thing)) adventure.change(thing, { gone: false, until: 0 });
    for (const [id, rock] of state.rocks) if (now - rock.at > HEALS) { state.rocks.delete(id); tell(adventure, { work: [[id, 0]] }); }
  },
  ask(adventure, player, { rock, off }) {
    const thing = typeof rock === 'number' ? adventure.things.get(rock) : undefined;
    if (thing?.kind === 'ore_rock' && !thing.state.gone && typeof off === 'number' && Number.isFinite(off)) strike(adventure, player, thing, off);
  },
};
