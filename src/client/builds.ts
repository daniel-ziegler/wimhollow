// The builds that people can go after, on trial (rules/features/builds.ts): what this browser knows about them, which one you follow, and the goal that following it brings.
import { sewnAnywhere } from '../rules/features/crafting';
import { canSew } from './sewing';
import { AREAS } from '../rules/areas-map';
import { isAway, isRare, RARE_WOODS, rareTreesOf, treesOf, WOODS, type Wood } from '../rules/chopping';
import { isOre, type Ore } from '../rules/mining';
import { BUILD_CAMPS, BUILDS, isSure, SURE, type Build, type BuildsNews, type IdeaId, type Piece } from '../rules/builds';
import { DROPS } from '../rules/features/drops';
import { ITEMS, listItems, RECIPES, type ItemId } from '../rules/items';
import type { Game } from './game';
import type { Goal, Place } from './goals';

/** on: whether this world has them. dark: the enemies that wear shadow. follows: the builds that you go after, as many as you like. */
export const buildsNow = { on: false, dark: new Set<number>(), follows: new Set<string>(), /** Ondalo has patches too, and only a few things out at a time (ui/features/stall.ts). */ stall: false, /** After how many more trees or rocks a find is certain. */ left: {} as { readonly [I in ItemId]?: number }, /** People pick what to work toward instead (next-patch.ts): that, and how far each is. */ choice: false, work: null as IdeaId | null, made: {} as { readonly [I in IdeaId]?: number } };
export function hearBuilds(news: BuildsNews) { if ('left' in news) { buildsNow.left = news.left; return; } if ('work' in news) { buildsNow.choice = true; buildsNow.work = news.work; buildsNow.made = news.made; return; } buildsNow.on = news.on; buildsNow.dark = new Set(news.dark); buildsNow.stall = news.stall; }
export const ownsPiece = (game: Game, { patch }: Piece) => Boolean(game.bag[patch]);
export const knowsPiece = (game: Game, piece: Piece) => game.recipes.has(piece.patch) || ownsPiece(game, piece);
/** What someone sees of a build: all that they know, and the hint of what comes next. That there is more after it, but not what. */
export interface Seen { readonly piece: Piece; readonly as: 'yours' | 'known' | 'hint' }
export function seenOf(game: Game, build: Build): Seen[] {
  let hinted = false;
  return build.pieces.flatMap((piece): Seen[] => {
    if (ownsPiece(game, piece)) return [{ piece, as: 'yours' }];
    if (knowsPiece(game, piece)) return [{ piece, as: 'known' }];
    if (hinted) return [];
    hinted = true;
    return [{ piece, as: 'hint' }];
  });
}
export const needsOf = (piece: Piece) => listItems(RECIPES[piece.patch].needs);

export const wide = { wide: 5, deep: 3.4, tall: 0.9, count: 8 };
export const areaOf = (id: string): Place[] => { const spot = AREAS.find(a => a.id === id)?.spots[id === 'puffs' ? 2 : id === 'shelves' ? 1 : 0]; return spot ? [{ x: spot[0], z: spot[1], ...wide }] : []; };
/** The nearest place with this: one that lies or grows there, a camp whose chest has it, or an area with enemies that drop it. */
export function placesFor(game: Game, item: ItemId): Place[] {
  const { x, z } = game.position, near = [...game.land.things.values()].filter(t => (t.kind === item || t.kind === 'pickup' && t.state.item === item) && t.state.gone !== true || t.kind === 'camp_chest' && !t.state.open && BUILD_CAMPS.some(c => c.id === t.state.region && item in c.gives))
    .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
  if (near) return [{ x: near.x, z: near.z, ...wide }];
  const sure = isSure(item) ? SURE[item].of : null, felled = game.land.felled;
  const of: Ore | Wood | null | undefined = isOre(item) && item !== 'stone' ? item : item === 'birch_wood' ? 'birch' : RARE_WOODS.find(w => WOODS[w].wood === item) ?? sure;
  if (of) {
    const from = isOre(of) ? [...game.land.things.values()].filter(t => t.kind === 'ore_rock' && t.state.ore === of && !t.state.gone) : isRare(of) ? rareTreesOf(game.land).filter(t => t.wood === of && !isAway(game.land, t.id)) : [...treesOf(game.land).values()].filter(t => t.wood === of && !felled.has(t.id));
    const best = from.reduce<{ x: number; z: number } | null>((a, b) => (!a || Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a), null);
    return best ? [{ x: best.x, z: best.z, ...wide }] : [];
  }
  if (item === 'glow_gem') return placesFor(game, 'gem_seed');
  if (item === 'beeswax') return areaOf('flowers');
  if (item === 'bell_petal') return areaOf('glow');
  return item === 'moon_moss' ? areaOf('shelves') : item in DROPS || item === 'whirl_feather' ? areaOf('puffs') : [];
}
/** One goal for each build that you follow: its next piece. Gone at once when you stop. */
export function buildGoals(game: Game): Goal[] {
  if (!buildsNow.on || buildsNow.stall || buildsNow.choice) return [];
  return (BUILDS as readonly Build[]).filter(b => buildsNow.follows.has(b.id)).flatMap((build): Goal[] => {
    const next = seenOf(game, build).find(s => s.as !== 'yours');
    if (!next) return [];
    const { piece, as } = next, id = `build-${piece.patch}`, reached = () => ownsPiece(game, piece);
    if (as === 'hint') return [{ text: piece.goal, done: false, id: `${id}-hint`, chosen: true, reached: () => knowsPiece(game, piece), places: () => areaOf(piece.area) }];
    const needs = needsOf(piece), missing = needs.filter(([item, of]) => (game.bag[item] ?? 0) < of), first = missing[0];
    const text = first ? `${ITEMS[piece.patch].name}: find ${ITEMS[first[0]].name}` : `Craft your ${ITEMS[piece.patch].name}`;
    const bench = () => [...game.land.things.values()].filter(t => t.kind === 'workbench').map(t => ({ x: t.x, z: t.z, ...wide }));
    return [{ text, done: false, id, chosen: true, crafts: [piece.patch], ...(first && { names: { [ITEMS[first[0]].name]: first[0] }, count: `${game.bag[first[0]] ?? 0}/${first[1]}` }), reached, places: () => (first ? placesFor(game, first[0]) : sewnAnywhere(game.gear, piece.patch, canSew(game)) ? [] : bench()) }];
  });
}
