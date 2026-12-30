// Every tree of the land but the giants can be cut with an axe, in worlds with gear. All of it is timing: strike when the light is on the gold part. The numbers are in rules/chopping.ts.
// Each blow can shake something rare loose, for whoever made it. Whoever helped gets everything that the tree gives.
import type { Adventure } from '../adventure';
import { AXES, bestAxe, cuts, isCut, isRare, RARE_SHARES, treeBy, DONE, findOf, givesOf, gradeOf, HELD, isGiant, isHeld, isPace, oddsOf, reachOf, roll, soonest, STUMP, treesOf, WELL, WOODS, workOf, type AxeId, type Grade, type Rarity, type Tree, type Wood } from '../chopping';
import { LUCKY } from '../mining';
import type { ItemId } from '../items';
import { countsFrom } from '../late';
import { far } from '../numbers';
import { solidRadius } from '../things';
import type { Player } from '../world';
import { isDown } from './combat';
import type { Feature } from './feature';
import { KNACK, smallOf, streakLuck, TREE_TEACHES, WELL_TEACHES } from '../professions';
import { hasKnack, learnedOf, teach, tellLearned, type SkillNews } from './skills';
import { fedOf, underMoon } from './fed';
import { wornBy } from './gear';
import { gainXp, XP } from './levels';
import { rareTreeSpots } from './rare-trees';
import { insideOf, puzzleGround, wouldBlock } from './views';

/** work: how far along the tree is, from 0 to 1. long: the speed of the light. streak: how many perfect blows in a row. find: what fell out. */
export interface BlowNews { blow: number; by: number; axe: AxeId; grade: Grade; long: number; streak: number; work: number; /** How rare a find is, and what it is. */ find: Rarity | null; item: ItemId | null }
/** A tree fell. helped: who gets something, and whether they cut it well. */
export interface FellNews { fell: number; by: number; helped: [player: number, well: boolean][] }
/** How far along trees are, for someone who arrives, and 0 for one that nobody went on with. */
export interface WorkNews { work: [tree: number, work: number][] }
/** A blow on a stump. left: how many it still takes, and at 0 it is gone for good. */
export interface StumpNews { stump: number; by: number; axe: AxeId; left: number }
/** The trees whose stump is gone too, for someone who arrives. */
export interface BareNews { bare: number[] }
export type ChoppingNews = SkillNews | BlowNews | FellNews | WorkNews | StumpNews | BareNews;

/** Pages made for trying can ask for something rare with the next blows. */
export const wish: { find: Rarity | null } = { find: null };

/** Nobody gets anything for less than this share of the work. A tree that nobody strikes for this long is whole again. */
const HELPED = 0.12, HEALS = 90_000;
/** Some more reach for a message that comes late. */
const SLACK = 0.45;
/** Nothing grows back onto people, this far from the trunk, or where they built. */
const CLEAR = 0.7;
/** The trees that are down and when each comes back. Only these are saved. Whatever else is felled, such as by a base, stays away. */
const DOWN = 'chopping:down';
/** The trees whose stump people took away. Saved too. They stay in the land's list of felled ones, and never in DOWN. */
const BARE = 'chopping:bare';

/** Whether a world has its rare trees. Saved too. */
const RARE = 'chopping:rare';

interface Part { blows: number; perfects: number; work: number }
interface Cut { work: number; at: number; parts: Map<string, Part> }
interface State { trees: Map<number, Cut>; /** The same as is saved. */ down: Map<number, number>; /** The same as is saved. */ bare: Set<number>; stumps: Map<number, { blows: number; at: number }>; people: Map<number, { streak: number; at: number; /** See countsFrom. */ from: number }>; looked: number }
const states = new WeakMap<Adventure, State>();
const stateOf = (adventure: Adventure) => { let s = states.get(adventure); if (!s) states.set(adventure, s = { trees: new Map(), down: new Map((adventure.recall(DOWN) as [number, number][] | undefined) ?? []), bare: new Set((adventure.recall(BARE) as number[] | undefined) ?? []), stumps: new Map(), people: new Map(), looked: 0 }); return s; };
const tell = (adventure: Adventure, news: ChoppingNews, player?: Player) => adventure.news('chopping', news as never, player);
const short = (work: number) => Math.min(1, Math.round(work * 1000) / 1000);

/** Told of everyone who helped with a tree as it falls. */
export const FELLED: ((adventure: Adventure, player: Player, wood: Wood) => void)[] = [];

function strike(adventure: Adventure, player: Player, it: Tree, late: number, long: number) {
  const { wood, id } = it, axe = bestAxe(adventure.bag(player)), { now } = adventure, { trees, people, down } = stateOf(adventure);
  if (!axe || !cuts(axe, wood) || isDown(adventure, player) || far(player, it) > reachOf(it) + SLACK || !adventure.land.reaches(player, it) || isHeld(adventure.land, it)) return;
  const last = people.get(player.id), since = last ? now - last.from : Infinity;
  const off = Math.max(-1000, Math.min(1000, late)), said = gradeOf(off, long, wood, axe), grade = since < soonest(long, said) ? 'early' : said;
  if (since < soonest(long, 'early')) return;
  const before = last && now - last.at < HELD.rests ? last.streak : 0, streak = grade === 'perfect' ? before + 1 : grade === 'good' ? before : 0;
  // A master with that knack fells a green tree with one perfect blow, which then shakes loose as much as all the blows would have.
  const work = grade === 'perfect' && wood === 'birch' && hasKnack(adventure, player, 'clean_cut') ? DONE + 0.005 : workOf(grade, long, before, wood, axe, hasKnack(adventure, player, 'ghost_axe') ? KNACK.ghost : 0);
  people.set(player.id, { streak, at: now, from: last ? countsFrom(last.from, soonest(long, grade), now) : now });
  const tree = trees.get(id) ?? { work: 0, at: now, parts: new Map<string, Part>() }, key = adventure.key(player), part = tree.parts.get(key) ?? { blows: 0, perfects: 0, work: 0 };
  trees.set(id, tree); tree.parts.set(key, part);
  part.blows++; part.work += work; if (grade === 'perfect') part.perfects++;
  tree.work += work; tree.at = now;
  const find = wish.find ?? roll(oddsOf(work, grade, wood, axe, wornBy(adventure, player).boots === LUCKY, (1 + (fedOf(player).luck ?? 0)) * (grade === 'perfect' && hasKnack(adventure, player, 'shaken_loose') ? streakLuck(streak) : 1)), adventure.random());
  const item = find && findOf(wood, find, adventure.random());
  // The news comes first, so that screens know of a find before it is in the bag.
  tell(adventure, { blow: id, by: player.id, axe, grade, long, streak, work: short(tree.work), find, item });
  if (item) adventure.give(player, { [item]: 1 });
  if (grade === 'perfect' && streak % KNACK.row === 0 && hasKnack(adventure, player, 'in_rhythm')) adventure.give(player, { [WOODS[wood].wood]: 1 });
  if (tree.work < DONE) return;
  trees.delete(id);
  // Everyone who stands close shares a rare tree, whether they helped or not.
  const helped = [...adventure.players.values()].flatMap(who => { const did = tree.parts.get(adventure.key(who)), near = isRare(wood) && !isDown(adventure, who) && far(who, it) < RARE_SHARES; return near || did && (who === player || did.work >= HELPED) ? [{ who, well: did !== undefined && did.blows > 0 && did.perfects / did.blows >= WELL }] : []; });
  tell(adventure, { fell: id, by: player.id, helped: helped.map(h => [h.who.id, h.well] as [number, boolean]) });
  const rare = id < 0 ? adventure.things.get(-id) : undefined;
  if (rare) adventure.change(rare, { gone: true, until: now + WOODS[wood].back }); else { down.set(id, now + WOODS[wood].back); adventure.remember(DOWN, [...down]); adventure.fell(id); }
  if (hasKnack(adventure, player, 'domino')) knockOver(adventure, player, it, axe);
  for (const { who, well } of helped) {
    const knows = learnedOf(adventure, who, 'woodcutting'), chance = smallOf('woodcutting', knows), more = chance && adventure.random() < chance ? 1 : 0;
    for (const heard of FELLED) heard(adventure, who, wood);
    adventure.give(who, underMoon(adventure, who, givesOf(wood, well)));
    const own = bestAxe(adventure.bag(who)), extra = more + (own ? AXES[own].more : 0);
    if (extra) adventure.give(who, { [WOODS[wood].wood]: extra });
    teach(adventure, who, 'woodcutting', wood, TREE_TEACHES[wood] + (well ? WELL_TEACHES : 0));
    gainXp(adventure, who, XP.harvest, 'harvest');
  }
}

/** How far a falling tree reaches, in tiles, and how far a neighbor can get without a blow of its own. */
const FALLS = 7, LEANS = 0.9;
/** The closest tree that this axe cuts gets a share of its work done. */
function knockOver(adventure: Adventure, player: Player, from: Tree, axe: AxeId) {
  const { land, now } = adventure, { trees } = stateOf(adventure);
  let next: Tree | null = null, best = FALLS;
  for (const tree of treesOf(land).values()) { const d = far(tree, from); if (d < best && tree.id !== from.id && !land.felled.has(tree.id) && cuts(axe, tree.wood) && !isHeld(land, tree)) { next = tree; best = d; } }
  if (!next) return;
  const cut = trees.get(next.id) ?? { work: 0, at: now, parts: new Map<string, Part>() }, key = adventure.key(player), part = cut.parts.get(key) ?? { blows: 0, perfects: 0, work: 0 }, work = Math.max(cut.work, Math.min(LEANS, cut.work + KNACK.domino));
  part.work += work - cut.work; cut.work = work; cut.at = now; cut.parts.set(key, part); trees.set(next.id, cut);
  tell(adventure, { work: [[next.id, short(work)]] });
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
  if (hasKnack(adventure, player, 'under_stump') && adventure.random() < KNACK.stump) adventure.give(player, { [findOf(wood, adventure.random() < 0.7 ? 'uncommon' : 'rare', adventure.random())]: 1 });
}

/** Nothing is left of what grew in a puzzle, not even a stump, and it never comes back. Worlds that people play in lose theirs the next time they start. */
function clearPuzzles(adventure: Adventure) {
  const { down, bare } = stateOf(adventure), all = puzzleGround(adventure).flatMap(puzzle => insideOf(adventure, puzzle)).filter(s => s.kind !== 'grand' && !bare.has(s.id));
  if (!all.length) return;
  for (const { id } of all) { adventure.fell(id); bare.add(id); down.delete(id); }
  adventure.remember(BARE, [...bare]); adventure.remember(DOWN, [...down]);
}

/** Whether a tree can come back: 'wait' while someone stands there, and 'never' once people have built there, or where it would be in the way of a puzzle. */
function roomFor(adventure: Adventure, tree: Tree): 'yes' | 'wait' | 'never' {
  const x = Math.floor(tree.x), z = Math.floor(tree.z), reach = tree.wide + CLEAR, tiles = Math.ceil(reach);
  for (let dz = -tiles; dz <= tiles; dz++) for (let dx = -tiles; dx <= tiles; dx++) for (const t of adventure.land.thingsOn(x + dx, z + dz)) if ((solidRadius(t) > 0 || t.kind === 'door' || t.kind === 'stone_gate' || t.kind === 'gem_plant' || t.kind === 'floor') && far(t, tree) < reach) return 'never';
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
export function hastenTrees(adventure: Adventure, ms: number) { const { down } = stateOf(adventure); for (const [id, until] of down) down.set(id, until - ms); }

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
    if (!adventure.recall(RARE)) {
      for (const [wood, spots] of Object.entries(rareTreeSpots(adventure))) for (const { x, z } of spots) {
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) adventure.clearGround(x + dx, z + dz);
        adventure.add('rare_tree', x, z, { wood });
      }
      adventure.remember(RARE, true);
    }
  },
  joined(adventure, player) { tellLearned(adventure, player, 'woodcutting'); tell(adventure, { work: [...stateOf(adventure).trees].map(([id, t]) => [id, short(t.work)]) }, player); tell(adventure, { bare: [...stateOf(adventure).bare] }, player); },
  left(adventure, player) { stateOf(adventure).people.delete(player.id); },
  step(adventure) {
    const state = stateOf(adventure), { now } = adventure;
    if (now - state.looked < 1000) return;
    state.looked = now;
    regrow(adventure);
    for (const thing of adventure.thingsOf('rare_tree')) if (thing.state.gone && now >= Number(thing.state.until) && ![...adventure.players.values()].some(p => far(p, thing) < 1.6)) adventure.change(thing, { gone: false, until: 0 });
    for (const [id, tree] of state.trees) if (now - tree.at > HEALS) { state.trees.delete(id); tell(adventure, { work: [[id, 0]] }); }
  },
  ask(adventure, player, { tree: id, stump, off, long }) {
    const { land } = adventure, cut = typeof stump === 'number' && land.felled.has(stump) ? treesOf(land).get(stump) : undefined, tree = typeof id === 'number' ? treeBy(land, id) : undefined;
    if (tree && !isCut(land, tree.id) && typeof off === 'number' && Number.isFinite(off) && isPace(long)) strike(adventure, player, tree, off, long); else if (cut) clear(adventure, player, cut);
  },
};
