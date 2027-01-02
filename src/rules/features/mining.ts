// Rocks that people mine with a pickaxe, in worlds with gear. All of it is timing: hold, and let go at the right moment. The numbers are in rules/mining.ts.
// Whoever helped gets everything that a rock gives, and has their own chance of a rare find.
import type { Adventure } from '../adventure';
import type { Items } from '../items';
import { bestPick, BLOW, breaks, PICKS, DONE, FINDS, givesOf, isGood, isOre, rowAfter, judge, LUCKY, oddsOf, ORES, ROCK_REACH, roll, WHOLE, workOf, type Ore, type PickId, type Quality, type Rarity } from '../mining';
import { countsFrom } from '../late';
import { far } from '../numbers';
import { KNACK, ROCK_TEACHES, WELL_TEACHES } from '../professions';
import { solidRadius, type Thing } from '../things';
import type { Player } from '../world';
import { isDown } from './combat';
import type { Feature } from './feature';
import { underMoon } from './fed';
import { armsOf, eyeOf, found, haulOf, isBetter, luckOf, manyOfFind, struck, wideOf } from './found';
import { closedWithGear, hides } from './gathering';
import { wornBy } from './gear';
import { hasDone } from './did';
import { gainXp, XP } from './levels';
import { besideRoots, inRoots, rockSpots } from './mining-spots';
import { builtOn, HOME } from './rare-trees';
import { shock, WAVES } from './shockwave';
import { comesDue, hadLuck } from './sure';

/** work: how far along the rock is, from 0 to 1. streak: how many good blows in a row they have made with this one. */
export interface BlowNews { blow: number; by: number; pick: PickId; quality: Quality; streak: number; work: number; /** A Safety net made it perfect. */ saved?: boolean }
/** A Shockwave hit a rock. */
export interface ShakenNews { shaken: number; by: number; work: number }
/** A rock broke. helped: who gets something, whether theirs is whole, and what they get. finds: who found something rare in it. */
export interface BrokeNews { broke: number; by: number; helped: [player: number, whole: boolean, items: Items][]; finds: [player: number, rarity: Rarity][] }
/** How far along rocks are, for someone who arrives, and 0 for one that nobody went on with. */
export interface WorkNews { work: [rock: number, work: number][] }
export type MiningNews = BlowNews | ShakenNews | BrokeNews | WorkNews;

/** Pages made for trying can ask for a rare find in the next rocks. */
export const wish: { find: Rarity | null } = { find: null };

/** Nobody gets anything for less than this share of the work. A rock that nobody strikes for this long is whole again. */
const HELPED = 0.12, HEALS = 4 * 60_000;
/** The same for so many people at one rock or tree: from five on it is half of an even part, or a big group that shares the work would leave nearly all of them with nothing. */
export const helpedFrom = (people: number): number => Math.min(HELPED, 0.5 / Math.max(1, people));
/** Some more reach for a message that comes late. */
const SLACK = 0.45;
/** Saved with a world, as the note `mining:rocks`: which round of the rocks' places it has. */
const LAID = 7;
/** How much rarer a find is in one of the small boulders that lie everywhere (boulders.ts), so that they are mostly for stone. */
const LOOSE_HIDES = 1 / 3;
/** In a group, rocks with amber, silver, rose quartz or nightglass are back sooner, because Becca wants more of those for more people: with each further person who plays, this much more of them comes back in the same time. Up to `most` people count. Plain rocks take as long as ever, because she found too many stones in a group. */
export const GROUP = { more: 0.5, most: 4 } as const;
/** When a broken rock is there again. It goes by who plays now, so it changes as people come and leave, also for rocks that were broken before. */
export function rockBack({ players }: Pick<Adventure, 'players'>, { ore, until }: Thing['state']): number {
  const back = isOre(ore) && ore !== 'stone' ? ORES[ore].back : 0, faster = 1 + GROUP.more * (Math.min(GROUP.most, Math.max(1, players.size)) - 1);
  return Number(until) - back * (1 - 1 / faster);
}
/** Nothing grows back onto people or what they built. */
const CLEAR = 1.25;

interface Part { blows: number; goods: number; perfects: number; work: number }
interface Rock { work: number; at: number; parts: Map<string, Part> }
interface State { rocks: Map<number, Rock>; people: Map<number, { streak: number; at: number; /** See countsFrom. */ from: number }>; looked: number }
const states = new WeakMap<Adventure, State>();
const stateOf = (adventure: Adventure) => { let s = states.get(adventure); if (!s) states.set(adventure, s = { rocks: new Map(), people: new Map(), looked: 0 }); return s; };
const tell = (adventure: Adventure, news: MiningNews, player?: Player) => adventure.news('mining', news as never, player);

function strike(adventure: Adventure, player: Player, thing: Thing, late: number) {
  const { ore } = thing.state, pick = bestPick(adventure.bag(player)), { now } = adventure, { people } = stateOf(adventure);
  if (!isOre(ore) || !pick || !breaks(pick, ore) || isDown(adventure, player) || far(player, thing) > ROCK_REACH + SLACK || !adventure.land.reaches(player, thing)) return;
  const last = people.get(player.id);
  if (last && now - last.from < BLOW.apart) return;
  const before = last && now - last.at < BLOW.rests ? last.streak : 0, off = Math.max(-1000, Math.min(1000, late)), { blow: quality, saved, wave } = struck(adventure, player, judge(off, ore, pick, wideOf(adventure, player))), streak = rowAfter(before, isGood(quality));
  people.set(player.id, { streak, at: now, from: last ? countsFrom(last.from, BLOW.apart, now) : now });
  chip(adventure, player, thing, ore, pick, quality, workOf(off, before, ore, pick, quality) * armsOf(adventure, player), { streak, ...(saved && { saved }) });
  if (wave) shock(adventure, player, thing);
}
/** What a blow or a Shockwave does to a rock, with all that comes out of it. how: the rest that everyone hears of a blow, or null for a Shockwave. */
function chip(adventure: Adventure, player: Player, thing: Thing, ore: Ore, pick: PickId, quality: Quality, work: number, how: Pick<BlowNews, 'streak' | 'saved'> | null) {
  const { now } = adventure, { rocks } = stateOf(adventure);
  const rock = rocks.get(thing.id) ?? { work: 0, at: now, parts: new Map<string, Part>() }, key = adventure.key(player), part = rock.parts.get(key) ?? { blows: 0, goods: 0, perfects: 0, work: 0 };
  rocks.set(thing.id, rock); rock.parts.set(key, part);
  part.blows++; if (isGood(quality)) part.goods++; part.work += work; if (quality === 'perfect') part.perfects++;
  rock.work += work; rock.at = now;
  const along = Math.min(1, Math.round(rock.work * 1000) / 1000);
  tell(adventure, how ? { blow: thing.id, by: player.id, pick, quality, ...how, work: along } : { shaken: thing.id, by: player.id, work: along });
  if (rock.work < DONE) return;
  rocks.delete(thing.id);
  const helped = [...adventure.players.values()].flatMap(who => { const did = rock.parts.get(adventure.key(who)); return did && (who === player || did.work >= helpedFrom(rock.parts.size)) ? [{ who, did }] : []; });
  const share = thing.state.loose ? LOOSE_HIDES : 1;
  const got = helped.map(({ who, did }) => {
    const with_ = bestPick(adventure.bag(who)) ?? pick, perfect = did.perfects / did.blows, odds = oddsOf(ore, with_, wornBy(adventure, who).boots === LUCKY, perfect, luckOf(adventure, who) * share), fell = wish.find ?? roll({ ...odds, epic: odds.epic * eyeOf(adventure, who, perfect) }, adventure.random());
    const lucky: Rarity | null = fell && isBetter(adventure, who) ? 'epic' : fell; if (lucky) hadLuck(adventure, who, FINDS[ore][lucky]);
    const find: Rarity | null = lucky ?? (comesDue(adventure, who, ore, true, share) ? 'rare' : null), whole = did.goods / did.blows >= WHOLE, items: Items = { ...underMoon(adventure, who, haulOf(adventure, who, givesOf(ore, whole), 'work', ore)) }; if (PICKS[with_].more) items[ore] = (items[ore] ?? 0) + PICKS[with_].more; if (find) items[FINDS[ore][find]] = manyOfFind(adventure, who);
    return { who, find, items, whole };
  });
  // The news comes first, so that screens know of a find before it is in the bag.
  tell(adventure, { broke: thing.id, by: player.id, helped: got.map(g => [g.who.id, g.whole, g.items] as [number, boolean, Items]), finds: got.flatMap(g => (g.find ? [[g.who.id, g.find] as [number, Rarity]] : [])) });
  for (const g of got) for (const heard of BROKE) heard(adventure, g.who, ore, g.items);
  adventure.change(thing, { gone: true, until: now + ORES[ore].back });
  for (const { who, items, whole } of got) { hasDone(adventure, who, 'mined'); if (items.amber) adventure.remember(amberNote(adventure, who), true); adventure.give(who, items); gainXp(adventure, who, XP.harvest, 'harvest'); found(adventure, who, ore, ROCK_TEACHES[ore] + (whole ? WELL_TEACHES : 0)); }
}
/** Hears whoever gets something from one that is gone, before they have it. */
export const BROKE: ((adventure: Adventure, player: Player, ore: Ore, items: Readonly<Items>) => void)[] = [];
WAVES.push((adventure, player, isIn) => {
  const pick = bestPick(adventure.bag(player));
  if (pick) for (const thing of [...adventure.thingsOf('ore_rock')]) { const { ore } = thing.state; if (!thing.state.gone && isOre(ore) && breaks(pick, ore) && isIn(thing)) chip(adventure, player, thing, ore, pick, 'perfect', workOf(0, 0, ore, pick) * KNACK.wave.hits * armsOf(adventure, player), null); }
});

const amberNote = (adventure: Adventure, player: Player) => `mined:amber:${adventure.key(player)}`;
/** Whether someone has helped to break a rock with amber in it. */
export const hasMinedAmber = (adventure: Adventure, player: Player): boolean => adventure.recall(amberNote(adventure, player)) === true;

/** Whether a rock has room to come back. */
function isClear(adventure: Adventure, rock: Thing) {
  for (const p of adventure.players.values()) if (far(p, rock) < CLEAR) return false;
  const x = Math.floor(rock.x), z = Math.floor(rock.z);
  for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) for (const t of adventure.land.thingsOn(x + dx, z + dz)) if (t !== rock && t.kind !== 'ore_rock' && (solidRadius(t) > 0 || t.kind === 'door' || t.kind === 'stone_gate' || t.kind === 'gem_plant' || t.kind === 'floor') && far(t, rock) - (t.kind === 'floor' && t.state.form ? 0.3 : 0) < CLEAR) return false;
  return true;
}

export const mining: Feature = {
  gear: true,
  open(adventure) {
    const laid = adventure.recall('mining:rocks');
    if (laid === LAID) return;
    // Amber moved further out once. A world from before that keeps its other rocks where they are.
    if (laid && Number(laid) < 2) for (const rock of adventure.thingsOf('ore_rock')) if (rock.state.ore === 'amber') adventure.remove(rock);
    // Since then each region has its own ore. Only rocks close to what people built stay, and so do plain ones and those on the mountain. Older land than the divided one keeps its places.
    const anew = !laid || Number(laid) < 7 && !!adventure.land.map.wild?.start, homes = builtOn(adventure);
    if (laid && anew) for (const rock of [...adventure.thingsOf('ore_rock')]) if (rock.state.ore !== 'stone' && rock.x >= 0 && rock.z >= 0 && homes.every(t => far(t, rock) > HOME)) adventure.remove(rock);
    const kept = [...adventure.thingsOf('ore_rock').map(({ x, z }) => ({ x, z, radius: 6 })), ...homes.map(({ x, z }) => ({ x, z, radius: HOME }))];
    const { early, ...all } = rockSpots(adventure.land, [...closedWithGear(adventure), ...kept], hides);
    // A world from before the silver rocks on the way to the mountain gets those, and keeps the ones up there.
    if (laid) all.dawnsilver = early;
    for (const [ore, spots] of Object.entries(all)) if (!laid || (anew ? ore !== 'stone' : ore === 'dawnsilver' && Number(laid) < 5) || ore === 'amber' && Number(laid) < 2 || Number(laid) < 3 && (ore === 'rose_quartz' || ore === 'nightglass')) spots.forEach(({ x, z }, i) => {
      for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) adventure.clearGround(x + dx, z + dz);
      adventure.add('ore_rock', x, z, { ore, shape: i % 3 });
    });
    // The roots of giant trunks are drawn further than they stop people, so some rocks stood in them. Those go to the closest open ground.
    for (const rock of [...adventure.thingsOf('ore_rock')]) if (inRoots(adventure.land, rock)) {
      adventure.remove(rock);
      const built = builtOn(adventure).map(({ x, z }) => ({ x, z, radius: CLEAR })), spot = besideRoots(adventure.land, [...closedWithGear(adventure), ...built], hides, rock) ?? rock;
      for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) adventure.clearGround(spot.x + dx, spot.z + dz);
      adventure.add('ore_rock', spot.x, spot.z, { ...rock.state });
    }
    adventure.remember('mining:rocks', LAID);
  },
  joined(adventure, player) { tell(adventure, { work: [...stateOf(adventure).rocks].map(([id, r]) => [id, Math.round(r.work * 1000) / 1000]) }, player); },
  left(adventure, player) { stateOf(adventure).people.delete(player.id); },
  step(adventure) {
    const state = stateOf(adventure), { now } = adventure;
    if (now - state.looked < 1000) return;
    state.looked = now;
    for (const thing of adventure.thingsOf('ore_rock')) if (thing.state.gone && now >= rockBack(adventure, thing.state) && isClear(adventure, thing)) adventure.change(thing, { gone: false, until: 0 });
    for (const [id, rock] of state.rocks) if (now - rock.at > HEALS) { state.rocks.delete(id); tell(adventure, { work: [[id, 0]] }); }
  },
  ask(adventure, player, { rock, off }) {
    const thing = typeof rock === 'number' ? adventure.things.get(rock) : undefined;
    if (thing?.kind === 'ore_rock' && !thing.state.gone && typeof off === 'number' && Number.isFinite(off)) strike(adventure, player, thing, off);
  },
};
