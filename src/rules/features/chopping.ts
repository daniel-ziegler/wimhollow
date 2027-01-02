// Every tree of the land but the giants can be cut with an axe, in worlds with gear. All of it is timing: strike when the light is on the gold part. The numbers are in rules/chopping.ts.
// Each blow can shake something rare loose, for whoever made it. Whoever helped gets everything that the tree gives.
import { ON_PATHS } from '../on-paths';
import type { Adventure } from '../adventure';
import { AXES, bestAxe, cuts, isCut, isRare, needsFor, RARE_SHARES, RARITIES, treeBy, DONE, findOf, givesOf, gradeOf, HELD, isGiant, isHeld, isPace, oddsOf, reachOf, roll, soonest, STUMP, treesOf, WELL, WOODS, workOf, type AxeId, type Grade, type RareWood, type Rarity, type Tree, type Wood } from '../chopping';
import { LUCKY } from '../mining';
import type { ItemId, Items } from '../items';
import { hasDone } from './did';
import { helpedFrom } from './mining';
import { countsFrom } from '../late';
import { far } from '../numbers';
import { KNACK, TREE_TEACHES, WELL_TEACHES } from '../professions';
import { solidRadius } from '../things';
import type { Player } from '../world';
import { isDown } from './combat';
import type { Feature } from './feature';
import { underMoon } from './fed';
import { armsOf, eyeOf, found, haulOf, isBetter, luckOf, manyOfFind, struck, wideOf } from './found';
import { wornBy } from './gear';
import { gainXp, XP } from './levels';
import { FLEETING, heldBack, lastsFor } from '../fleeting';
import { nextSpot, rareTreeSpots } from './rare-trees';
import { shock, WAVES } from './shockwave';
import { comesDue, hadLuck } from './sure';
import { beforeMender, insideOf, puzzleGround, wouldBlock } from './views';

/** work: how far along the tree is, from 0 to 1. long: the speed of the light. streak: how many perfect blows in a row. find: what fell out. */
export interface BlowNews { blow: number; by: number; axe: AxeId; grade: Grade; long: number; streak: number; work: number; /** How rare a find is, and what it is. */ find: Rarity | null; item: ItemId | null; /** How many of it, if it is more than one. */ many?: number; /** A Safety net made it perfect. */ saved?: boolean }
/** A Shockwave hit a tree. */
export type ShakenNews = { shaken: number } & Pick<BlowNews, 'by' | 'work' | 'find' | 'item' | 'many'>;
/** A tree fell. helped: who gets something, whether they cut it well, and what they get. */
export interface FellNews { fell: number; by: number; helped: [player: number, well: boolean, items: Items][] }
/** How far along trees are, for someone who arrives, and 0 for one that nobody went on with. */
export interface WorkNews { work: [tree: number, work: number][] }
/** A rare tree fades, and is gone after `lasts` milliseconds, of which so many are over. It comes again with every perfect blow, which holds it back. */
export interface FadesNews { fades: number; lasts: number; over: number }
/** It got away. Nobody is told where it is now, because Tobias wants no hint of that. */
export interface FledNews { fled: number }
/** A blow on a stump. left: how many it still takes, and at 0 it is gone for good. */
export interface StumpNews { stump: number; by: number; axe: AxeId; left: number }
/** The trees whose stump is gone too, for someone who arrives. */
export interface BareNews { bare: number[] }
export type ChoppingNews = BlowNews | ShakenNews | FellNews | WorkNews | FadesNews | FledNews | StumpNews | BareNews;

/** Pages made for trying can ask for something rare with the next blows. */
export const wish: { find: Rarity | null } = { find: null };

/** Nobody gets anything for less than this share of the work. A tree that nobody strikes for this long is whole again. */
const HEALS = 4 * 60_000;
/** A Shockwave hits a tree like a quick blow, whose light took this long. */
const WAVE_LONG = 570;
/** Some more reach for a message that comes late. */
const SLACK = 0.45;
/** Nothing grows back onto people, this far from the trunk, or where they built. */
const CLEAR = 0.7;
/** The trees that are down and when each comes back. Only these are saved. Whatever else is felled, such as by a base, stays away. */
const DOWN = 'chopping:down';
/** The trees whose stump people took away. Saved too. They stay in the land's list of felled ones, and never in DOWN. */
export const BARE = 'chopping:bare';

/** When and from where the next rare trees come, for each that is gone: the wood, the time and the old place. Saved too. A world that has no such note yet gets its first rare trees. */
const DUE = 'chopping:rare';
type Due = [wood: RareWood, at: number, x: number, z: number];

interface Part { blows: number; perfects: number; work: number }
interface Cut { work: number; at: number; /** Since when it fades and for how long. Only for rare ones. */ began: number; lasts: number; parts: Map<string, Part> }
interface State { trees: Map<number, Cut>; /** The same as is saved. */ down: Map<number, number>; /** The same as is saved. */ bare: Set<number>; stumps: Map<number, { blows: number; at: number }>; people: Map<number, { streak: number; at: number; /** See countsFrom. */ from: number }>; looked: number }
const states = new WeakMap<Adventure, State>();
const stateOf = (adventure: Adventure) => { let s = states.get(adventure); if (!s) states.set(adventure, s = { trees: new Map(), down: new Map((adventure.recall(DOWN) as [number, number][] | undefined) ?? []), bare: new Set((adventure.recall(BARE) as number[] | undefined) ?? []), stumps: new Map(), people: new Map(), looked: 0 }); return s; };
const tell = (adventure: Adventure, news: ChoppingNews, player?: Player) => adventure.news('chopping', news as never, player);
const short = (work: number) => Math.min(1, Math.round(work * 1000) / 1000);

function strike(adventure: Adventure, player: Player, it: Tree, late: number, long: number) {
  const { wood } = it, axe = bestAxe(adventure.bag(player)), { now } = adventure, { people } = stateOf(adventure);
  if (!axe || !cuts(axe, wood) || isDown(adventure, player) || far(player, it) > reachOf(it) + SLACK || !adventure.land.reaches(player, it) || isHeld(adventure.land, it)) return;
  const last = people.get(player.id), since = last ? now - last.from : Infinity;
  const off = Math.max(-1000, Math.min(1000, late)), said = gradeOf(off, long, wood, axe, wideOf(adventure, player)), timed = since < soonest(long, said) ? 'early' : said;
  if (since < soonest(long, 'early')) return;
  // timed is what they did, and grade what it counts as with a Safety net.
  const { blow: grade, saved, wave } = struck(adventure, player, timed), before = last && now - last.at < HELD.rests ? last.streak : 0, streak = grade === 'perfect' ? before + 1 : grade === 'good' ? before : 0;
  people.set(player.id, { streak, at: now, from: last ? countsFrom(last.from, soonest(long, timed), now) : now });
  cut(adventure, player, it, axe, grade, workOf(grade, long, before, wood, axe) * armsOf(adventure, player), { long, streak, ...(saved && { saved }) });
  if (wave) shock(adventure, player, it);
}
/** One rarity up, for One better. */
const above = (find: Rarity): Rarity => RARITIES[Math.min(RARITIES.length - 1, RARITIES.indexOf(find) + 1)]!;
/** What a blow or a Shockwave does to a tree, with all that comes out of it. how: the rest that everyone hears of a blow, or null for a Shockwave. */
function cut(adventure: Adventure, player: Player, it: Tree, axe: AxeId, grade: Grade, work: number, how: Pick<BlowNews, 'long' | 'streak' | 'saved'> | null) {
  const { wood, id } = it, { now } = adventure, { trees, down } = stateOf(adventure);
  const tree = trees.get(id) ?? { work: 0, at: now, began: now, lasts: isRare(wood) ? lastsFor(needsFor(wood)) : Infinity, parts: new Map<string, Part>() }, key = adventure.key(player), part = tree.parts.get(key) ?? { blows: 0, perfects: 0, work: 0 };
  // Only a perfect blow holds a rare tree back.
  if (id < 0 && grade === 'perfect') tree.began = heldBack(tree.began, now);
  if (id < 0 && (grade === 'perfect' || !trees.has(id))) tell(adventure, { fades: id, lasts: tree.lasts, over: now - tree.began });
  trees.set(id, tree); tree.parts.set(key, part);
  part.blows++; part.work += work; if (grade === 'perfect') part.perfects++;
  tree.work += work; tree.at = now;
  const odds = oddsOf(work, grade, wood, axe, wornBy(adventure, player).boots === LUCKY, luckOf(adventure, player)), fell = wish.find ?? roll({ ...odds, epic: odds.epic * eyeOf(adventure, player, Number(grade === 'perfect')) }, adventure.random());
  const find = fell && isBetter(adventure, player) ? above(fell) : fell, item = find && findOf(wood, find, adventure.random()), many = item ? manyOfFind(adventure, player) : 0;
  // The news comes first, so that screens know of a find before it is in the bag.
  const brings = { by: player.id, work: short(tree.work), find, item, ...(many > 1 && { many }) };
  tell(adventure, how ? { blow: id, axe, grade, ...how, ...brings } : { shaken: id, ...brings });
  if (item) { hadLuck(adventure, player, item); adventure.give(player, { [item]: many }); }
  if (tree.work < DONE) return;
  trees.delete(id);
  // Everyone who stands close shares a rare tree, whether they helped or not.
  const helped = [...adventure.players.values()].flatMap(who => {
    const did = tree.parts.get(adventure.key(who)), near = isRare(wood) && !isDown(adventure, who) && far(who, it) < RARE_SHARES;
    if (!near && !(did && (who === player || did.work >= helpedFrom(tree.parts.size)))) return [];
    const well = did !== undefined && did.blows > 0 && did.perfects / did.blows >= WELL, own = bestAxe(adventure.bag(who)), main = WOODS[wood].wood, all = givesOf(wood, well);
    // What a rare tree always hides stays whole, and only its wood goes by the level.
    const { [main]: logs, ...others } = all, items: Items = underMoon(adventure, who, isRare(wood) ? { ...others, ...haulOf(adventure, who, { [main]: logs! }, 'work', wood) } : haulOf(adventure, who, all, 'work', wood));
    if (own && AXES[own].more) items[main] = (items[main] ?? 0) + AXES[own].more;
    const due = comesDue(adventure, who, wood); if (due) items[due] = (items[due] ?? 0) + 1;
    return [{ who, well, items }];
  });
  tell(adventure, { fell: id, by: player.id, helped: helped.map(h => [h.who.id, h.well, h.items] as [number, boolean, Items]) });
  for (const h of helped) for (const heard of FELLED) heard(adventure, h.who, wood);
  const thing = id < 0 ? adventure.things.get(-id) : undefined;
  if (thing && isRare(wood)) { adventure.remove(thing); expect(adventure, wood, thing, now + WOODS[wood].back); } else { down.set(id, now + WOODS[wood].back); adventure.remember(DOWN, [...down]); adventure.fell(id); }
  for (const { who, well, items } of helped) { hasDone(adventure, who, 'felled'); adventure.give(who, items); gainXp(adventure, who, XP.harvest, 'harvest'); found(adventure, who, wood, TREE_TEACHES[wood] + (well ? WELL_TEACHES : 0)); }
}
/** Hears whoever gets something from one that is gone, before they have it. */
export const FELLED: ((adventure: Adventure, player: Player, wood: Wood) => void)[] = [];
WAVES.push((adventure, player, isIn) => {
  const axe = bestAxe(adventure.bag(player)), { land } = adventure, { trees } = stateOf(adventure); if (!axe) return;
  const rares = [...trees.keys()].flatMap(id => (id < 0 ? treeBy(land, id) ?? [] : []));
  // It never begins a rare tree, which would fade then. It goes on with one.
  for (const it of [...treesOf(land).values(), ...rares]) if (isIn(it) && cuts(axe, it.wood) && !isCut(land, it.id) && !isHeld(land, it)) cut(adventure, player, it, axe, 'perfect', workOf('perfect', WAVE_LONG, 0, it.wood, axe) * KNACK.wave.hits * armsOf(adventure, player), null);
});

/** Those that people were too slow for are somewhere else now. */
function flee(adventure: Adventure) {
  const { trees } = stateOf(adventure), { now } = adventure;
  for (const [id, tree] of trees) {
    if (id >= 0 || now < tree.began + tree.lasts + FLEETING.grace) continue;
    trees.delete(id);
    const thing = adventure.things.get(-id); if (!thing) continue;
    tell(adventure, { fled: id });
    adventure.remove(thing); if (!grows(adventure, thing.state.wood as RareWood, thing, true)) expect(adventure, thing.state.wood as RareWood, thing, now + 60_000);
  }
}
/** The next one of its kind comes at that time, and never where this one stood. */
const expect = (adventure: Adventure, wood: RareWood, { x, z }: { x: number; z: number }, at: number) => adventure.remember(DUE, [...dueOf(adventure), [wood, at, x, z]]);
const dueOf = (adventure: Adventure) => (adventure.recall(DUE) as Due[] | undefined) ?? [];
/** away: it got away from people, so nothing may show them where it is. */
function grows(adventure: Adventure, wood: RareWood, from: { x: number; z: number }, away: boolean): boolean { const spot = nextSpot(adventure, wood, from); if (spot) putRare(adventure, wood, spot, away ? 1 : 0); return spot !== null; }
function growRares(adventure: Adventure) {
  const all = dueOf(adventure), { now } = adventure; if (!all.some(([, at]) => now >= at)) return;
  adventure.remember(DUE, all.flatMap(([wood, at, x, z]): Due[] => (now < at ? [[wood, at, x, z]] : grows(adventure, wood, { x, z }, false) ? [] : [[wood, now + 60_000, x, z]])));
}
function putRare(adventure: Adventure, wood: string, { x, z }: { x: number; z: number }, fled = 0) {
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) adventure.clearGround(x + dx, z + dz);
  return adventure.add('rare_tree', x, z, { wood, fled });
}

/** A blow on what a tree left. The last one takes it away, and the tree with it. */
function clear(adventure: Adventure, player: Player, it: Tree) {
  const { wood, id } = it, axe = bestAxe(adventure.bag(player)), { now } = adventure, { down, bare, stumps, people } = stateOf(adventure), until = down.get(id), last = people.get(player.id);
  if (bare.has(id) || !axe || !cuts(axe, wood) || isDown(adventure, player) || far(player, it) > reachOf(it) + SLACK || !adventure.land.reaches(player, it) || last && now - last.at < STUMP.apart || until !== undefined && now < until - WOODS[wood].back + STUMP.rests) return;
  people.set(player.id, { streak: 0, at: now, from: now });
  const before = stumps.get(id), blows = (before && now - before.at < HEALS ? before.blows : 0) + 1, left = STUMP.blows - blows;
  tell(adventure, { stump: id, by: player.id, axe, left });
  if (left > 0) { stumps.set(id, { blows, at: now }); return; }
  stumps.delete(id); bare.add(id); adventure.remember(BARE, [...bare]);
  if (down.delete(id)) adventure.remember(DOWN, [...down]);
  adventure.give(player, { [WOODS[wood].wood]: STUMP.gives });
}

/** Nothing is left of what grew in a puzzle, on a path or in front of the Mender, not even a stump, and it never comes back. Worlds that people play in lose theirs the next time they start. */
function clearPuzzles(adventure: Adventure) {
  const { down, bare } = stateOf(adventure), onPaths = adventure.land.map.divided ? adventure.land.map.scenery.filter(s => ON_PATHS.includes(s.id)) : [], all = [...puzzleGround(adventure).flatMap(puzzle => insideOf(adventure, puzzle)), ...beforeMender(adventure), ...onPaths].filter(s => s.kind !== 'grand' && !bare.has(s.id));
  if (!all.length) return;
  for (const { id } of all) { adventure.fell(id); bare.add(id); down.delete(id); }
  adventure.remember(BARE, [...bare]); adventure.remember(DOWN, [...down]);
}

/** Whether a tree can come back: 'wait' while someone stands there, and 'never' once people have built there, or where it would be in the way of a puzzle. */
function roomFor(adventure: Adventure, tree: Tree): 'yes' | 'wait' | 'never' {
  const x = Math.floor(tree.x), z = Math.floor(tree.z), reach = tree.wide + CLEAR, tiles = Math.ceil(reach);
  for (let dz = -tiles; dz <= tiles; dz++) for (let dx = -tiles; dx <= tiles; dx++) for (const t of adventure.land.thingsOn(x + dx, z + dz)) if ((solidRadius(t) > 0 || t.kind === 'door' || t.kind === 'stone_gate' || t.kind === 'gem_plant' || t.kind === 'floor') && far(t, tree) - (t.kind === 'floor' && t.state.form ? 0.3 : 0) < reach) return 'never';
  for (const p of adventure.players.values()) if (far(p, tree) < reach) return 'wait';
  return wouldBlock(adventure, tree.item) ? 'never' : 'yes';
}
function regrow(adventure: Adventure) {
  const { down } = stateOf(adventure), { now } = adventure, back: number[] = [], due = [...down].filter(([, until]) => now >= until);
  for (const [id] of due) {
    const tree = treesOf(adventure.land).get(id), room = tree ? roomFor(adventure, tree) : 'never';
    if (room === 'wait') continue;
    down.delete(id); if (room === 'yes') back.push(id);
  }
  if (back.length) adventure.regrow(back);
  if (due.some(([id]) => !down.has(id))) adventure.remember(DOWN, [...down]);
}

/** Only for pages made for trying: trees that are down come back this much sooner, in milliseconds. */
export function hastenTrees(adventure: Adventure, ms: number) { const { down } = stateOf(adventure); for (const [id, until] of down) down.set(id, until - ms); const due = dueOf(adventure); if (due.length) adventure.remember(DUE, due.map(([wood, at, x, z]): Due => [wood, Math.max(0, at - ms), x, z])); }

export const chopping: Feature = {
  gear: true,
  open(adventure) {
    for (const old of adventure.thingsOf('wood_tree')) adventure.remove(old);
    // Older code would then plant them again, if it ever has to come back.
    if (adventure.recall('chopping:trees')) adventure.remember('chopping:trees', 0);
    // For a short time people could fell the giants. Those all stand again.
    const { land } = adventure, { down } = stateOf(adventure), giants = land.felled.size ? land.map.scenery.filter(s => isGiant(s) && land.felled.has(s.id)).map(s => s.id) : [];
    if (giants.length) { for (const id of giants) down.delete(id); adventure.regrow(giants); adventure.remember(DOWN, [...down]); }
    // On new land, some of these may stand again.
    const { bare } = stateOf(adventure), stands = [...bare].filter(id => !land.felled.has(id));
    if (stands.length) { for (const id of stands) bare.delete(id); adventure.remember(BARE, [...bare]); }
    clearPuzzles(adventure);
    // Once for each world, also for one that people play in already.
    if (!adventure.recall(DUE)) {
      for (const [wood, spots] of Object.entries(rareTreeSpots(adventure))) for (const spot of spots) putRare(adventure, wood, spot);
      adventure.remember(DUE, []);
    }
  },
  joined(adventure, player) { tell(adventure, { work: [...stateOf(adventure).trees].map(([id, t]) => [id, short(t.work)]) }, player); tell(adventure, { bare: [...stateOf(adventure).bare] }, player); for (const [id, t] of stateOf(adventure).trees) if (id < 0) tell(adventure, { fades: id, lasts: t.lasts, over: adventure.now - t.began }, player); },
  left(adventure, player) { stateOf(adventure).people.delete(player.id); },
  step(adventure) {
    const state = stateOf(adventure), { now } = adventure;
    flee(adventure);
    if (now - state.looked < 1000) return;
    state.looked = now;
    regrow(adventure);
    growRares(adventure);
    for (const [id, tree] of state.trees) if (now - tree.at > HEALS) { state.trees.delete(id); tell(adventure, { work: [[id, 0]] }); }
  },
  ask(adventure, player, { tree: id, stump, off, long }) {
    const { land } = adventure, left = typeof stump === 'number' && land.felled.has(stump) ? treesOf(land).get(stump) : undefined, tree = typeof id === 'number' ? treeBy(land, id) : undefined;
    if (tree && !isCut(land, tree.id) && typeof off === 'number' && Number.isFinite(off) && isPace(long)) strike(adventure, player, tree, off, long); else if (left) clear(adventure, player, left);
  },
};
