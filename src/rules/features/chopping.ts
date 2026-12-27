// Trees that people cut with an axe, in worlds with gear. All of it is timing: strike when the light is on the gold part. The numbers are in rules/chopping.ts.
// Each blow can shake something rare loose, for whoever made it. Whoever helped gets everything that the tree gives.
import type { Adventure } from '../adventure';
import { bestAxe, cuts, DONE, FINDS, givesOf, gradeOf, HELD, isPace, isWood, oddsOf, roll, soonest, TREE_REACH, WELL, WOODS, workOf, type AxeId, type Grade, type Rarity } from '../chopping';
import { LUCKY } from '../mining';
import { far } from '../numbers';
import { solidRadius, type Thing } from '../things';
import type { Player } from '../world';
import { treeSpots } from './chopping-spots';
import { isDown } from './combat';
import type { Feature } from './feature';
import { closedWithGear, hides } from './gathering';
import { wornBy } from './gear';
import { gainXp, XP } from './levels';

/** work: how far along the tree is, from 0 to 1. long: the speed of the light. streak: how many perfect blows in a row. find: what fell out. */
export interface BlowNews { blow: number; by: number; axe: AxeId; grade: Grade; long: number; streak: number; work: number; find: Rarity | null }
/** A tree fell. helped: who gets something, and whether they cut it well. */
export interface FellNews { fell: number; by: number; helped: [player: number, well: boolean][] }
/** How far along trees are, for someone who arrives, and 0 for one that nobody went on with. */
export interface WorkNews { work: [tree: number, work: number][] }
export type ChoppingNews = BlowNews | FellNews | WorkNews;

/** Pages made for trying can ask for something rare with the next blows. */
export const wish: { find: Rarity | null } = { find: null };

/** Nobody gets anything for less than this share of the work. A tree that nobody strikes for this long is whole again. */
const HELPED = 0.12, HEALS = 90_000;
/** Some more reach for a message that comes late. */
const SLACK = 0.45;
/** Nothing grows back onto people or what they built. */
const CLEAR = 1.2;

interface Part { blows: number; perfects: number; work: number }
interface Tree { work: number; at: number; parts: Map<string, Part> }
interface State { trees: Map<number, Tree>; people: Map<number, { streak: number; at: number }>; looked: number }
const states = new WeakMap<Adventure, State>();
const stateOf = (adventure: Adventure) => { let s = states.get(adventure); if (!s) states.set(adventure, s = { trees: new Map(), people: new Map(), looked: 0 }); return s; };
const tell = (adventure: Adventure, news: ChoppingNews, player?: Player) => adventure.news('chopping', news as never, player);
const short = (work: number) => Math.min(1, Math.round(work * 1000) / 1000);

function strike(adventure: Adventure, player: Player, thing: Thing, late: number, long: number) {
  const { wood } = thing.state, axe = bestAxe(adventure.bag(player)), { now } = adventure, { trees, people } = stateOf(adventure);
  if (!isWood(wood) || !axe || !cuts(axe, wood) || isDown(adventure, player) || far(player, thing) > TREE_REACH + SLACK) return;
  const last = people.get(player.id), since = last ? now - last.at : Infinity;
  const off = Math.max(-1000, Math.min(1000, late)), said = gradeOf(off, long, wood, axe), grade = since < soonest(long, said) ? 'early' : said;
  if (since < soonest(long, 'early')) return;
  const before = last && since < HELD.rests ? last.streak : 0, streak = grade === 'perfect' ? before + 1 : grade === 'good' ? before : 0, work = workOf(grade, long, before, wood, axe);
  people.set(player.id, { streak, at: now });
  const tree = trees.get(thing.id) ?? { work: 0, at: now, parts: new Map<string, Part>() }, key = adventure.key(player), part = tree.parts.get(key) ?? { blows: 0, perfects: 0, work: 0 };
  trees.set(thing.id, tree); tree.parts.set(key, part);
  part.blows++; part.work += work; if (grade === 'perfect') part.perfects++;
  tree.work += work; tree.at = now;
  const find = wish.find ?? roll(oddsOf(work, grade, wood, axe, wornBy(adventure, player).boots === LUCKY), adventure.random());
  // The news comes first, so that screens know of a find before it is in the bag.
  tell(adventure, { blow: thing.id, by: player.id, axe, grade, long, streak, work: short(tree.work), find });
  if (find) adventure.give(player, { [FINDS[wood][find]]: 1 });
  if (tree.work < DONE) return;
  trees.delete(thing.id);
  const helped = [...adventure.players.values()].flatMap(who => { const did = tree.parts.get(adventure.key(who)); return did && (who === player || did.work >= HELPED) ? [{ who, well: did.perfects / did.blows >= WELL }] : []; });
  tell(adventure, { fell: thing.id, by: player.id, helped: helped.map(h => [h.who.id, h.well] as [number, boolean]) });
  adventure.change(thing, { gone: true, until: now + WOODS[wood].back });
  for (const { who, well } of helped) { adventure.give(who, givesOf(wood, well)); gainXp(adventure, who, XP.harvest, 'harvest'); }
}

/** Whether a tree has room to come back. */
function isClear(adventure: Adventure, tree: Thing) {
  for (const p of adventure.players.values()) if (far(p, tree) < CLEAR) return false;
  const x = Math.floor(tree.x), z = Math.floor(tree.z);
  for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) for (const t of adventure.land.thingsOn(x + dx, z + dz)) if (t !== tree && (solidRadius(t) > 0 || t.kind === 'door' || t.kind === 'gem_plant' || t.kind === 'floor') && far(t, tree) < CLEAR) return false;
  return true;
}

export const chopping: Feature = {
  gear: true,
  open(adventure) {
    if (adventure.recall('chopping:trees')) return;
    for (const [wood, spots] of Object.entries(treeSpots(adventure.land, closedWithGear(adventure), hides))) for (const { x, z } of spots) {
      for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) adventure.clearGround(x + dx, z + dz);
      adventure.add('wood_tree', x, z, { wood });
    }
    adventure.remember('chopping:trees', 1);
  },
  joined(adventure, player) { tell(adventure, { work: [...stateOf(adventure).trees].map(([id, t]) => [id, short(t.work)]) }, player); },
  left(adventure, player) { stateOf(adventure).people.delete(player.id); },
  step(adventure) {
    const state = stateOf(adventure), { now } = adventure;
    if (now - state.looked < 1000) return;
    state.looked = now;
    for (const thing of adventure.thingsOf('wood_tree')) if (thing.state.gone && now >= Number(thing.state.until) && isClear(adventure, thing)) adventure.change(thing, { gone: false, until: 0 });
    for (const [id, tree] of state.trees) if (now - tree.at > HEALS) { state.trees.delete(id); tell(adventure, { work: [[id, 0]] }); }
  },
  ask(adventure, player, { tree, off, long }) {
    const thing = typeof tree === 'number' ? adventure.things.get(tree) : undefined;
    if (thing?.kind === 'wood_tree' && !thing.state.gone && typeof off === 'number' && Number.isFinite(off) && isPace(long)) strike(adventure, player, thing, off, long);
  },
};
