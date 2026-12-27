// The goals as they stand for you, and the big places in the world that each one is about.
// The list at the top right shows them (ui/features/goals.ts), and the places sparkle (view/features/goals.ts).
import type { GoalsNews } from '../rules/features/goals';
import type { BossKind } from '../rules/features/bosses/boss';
import { itemInfo, listItems, RECIPES, type ItemId, type RecipeId } from '../rules/items';
import { FROM_MANTIS } from '../rules/teaches';
import { CAIRNS } from '../rules/features/cairns';
import { FENCINGS } from './fencing';
import { fightOf } from './fight';
import type { Game } from './game';
import { LESSON } from '../rules/features/puzzle-places';
import { GUIDE_STEPS, INTRO_STEPS, type GuideStep } from '../rules/features/guide-steps';
import { TUFTS } from '../rules/features/guide';
import { AT_TABLET, fromRuin, ruinOf } from '../rules/features/ruin';
import { INTRO_SPOTS } from '../rules/intro-land';
import { canSew, hasSewn } from './sewing';

/** Somewhere that sparkles: its middle, how far the sparkles reach across and down the screen and up, in tiles, and how many show at once. */
export interface Place { x: number; z: number; wide: number; deep: number; tall: number; count: number; /** How far they stay in front of its middle, so that nothing round hides them. */ front?: number }
export interface Goal {
  text: string; done: boolean; count?: string; /** On the first trail, where a goal moves up the list once it is done. */ step?: GuideStep; /** Tells it apart from the others where its words change or it comes and goes. */ id?: string;
  /** The big things to go to for it now. Never small ones, such as a single item to pick up. */
  places(): Place[];
  /** Where Wim waits for you, if that is somewhere else than the first of `places`. */
  stop?: { x: number; z: number };
}

const STARS = { deep: 1, tall: 1.1, count: 5 };
/** On the first trail: only what comes next, and before it the one that was just done. */
function onTrail(game: Game, now: GuideStep): Goal[] {
  const things = [...game.land.things.values()], { bag, land: { map } } = game, at = (GUIDE_STEPS as readonly GuideStep[]).indexOf(now);
  const thing = (kind: string, wide: number): Place[] => { const t = things.find(t => t.kind === kind); return t ? [{ x: t.x, z: t.z, wide, ...STARS }] : []; };
  const clearing = (stage: number): Place[] => { const c = map.places?.hedge.clearings.find(c => c.stage === stage); return c ? [{ x: c.x, z: c.z, wide: c.reach * 1.4, deep: c.reach, tall: 0.8, count: 12 }] : []; };
  const needs = listItems(RECIPES.thorn_sword.needs), missing = needs.filter(([item, of]) => (bag[item] ?? 0) < of);
  const all: { readonly [S in GuideStep]?: () => Goal } = {
    puzzle: () => {
      const garden = FENCINGS.find(f => f.garden.id === LESSON)!.garden;
      return { text: 'Solve the fence puzzle', done: at > 0, places: () => [{ x: garden.x, z: garden.z, wide: garden.wide, deep: garden.deep, tall: 1.2, count: Math.round(garden.wide * 2.5) }] };
    },
    bench: () => benchGoal(game, at > 1),
    seed: () => ({ text: bag.gem_seed || at > 2 ? 'Plant a gem seed in a planter' : 'Find a gem seed at the end of the dirt path', done: at > 2, places: () => (bag.gem_seed ? [] : clearing(1)) }),
    tuft: () => ({ text: 'Beat an imp for its thistle tuft', done: at > 3, places: () => { const imps = map.places?.firstImps; return imps ? [{ x: imps[0], z: imps[1], wide: 6, deep: 4, tall: 0.8, count: 12 }] : []; } }),
    sword: () => ({
      text: at > 4 ? 'Craft a Thistle Sword' : missing.length ? `For a sword, find ${listed(missing.map(([item, of]) => named(item, of - (bag[item] ?? 0))))}` : 'Craft a Thistle Sword at your workbench', done: at > 4,
      // At the end of the dirt path, unless only branches are missing.
      places: () => (!missing.length ? thing('workbench', 1.8) : missing.some(([item]) => item === 'glow_gem') ? clearing(1) : []),
    }),
  };
  return [GUIDE_STEPS[at - 1], now].flatMap(step => { const goal = step && all[step]?.(); return goal ? [{ ...goal, step }] : []; });
}
const NAMES: { readonly [I in ItemId]?: readonly [one: string, more: string] } = { glow_gem: ['gem fruit', 'gem fruit'], branch: ['branch', 'branches'], thistle_tuft: ['thistle tuft', 'thistle tufts'], stone: ['stone', 'stones'], reed: ['reed', 'reeds'] };
const named = (item: ItemId, count: number) => `${count} ${NAMES[item]?.[count > 1 ? 1 : 0] ?? itemInfo(item).name}`;
const listed = (words: readonly string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);

/** What the longer first trail is about, and what stays afterwards: the light that each of the three bosses holds. */
function lightsGoal(game: Game, told: GoalsNews): Goal {
  const { bag } = game, lit = [bag.living_thread || bag.life_pendant, told.won, bag.storm_pearl || bag.lightning_pendant].filter(Boolean).length;
  return { text: 'Wake the three old lights', done: lit === 3, count: `${lit}/3`, id: 'lights', places: () => [] };
}
/** After it: a first piece for one of the two other roles. */
function rolesGoal(game: Game): Goal[] {
  const { recipes, bag } = FROM_MANTIS.recipes.every(r => game.recipes.has(r)) ? { recipes: FROM_MANTIS.recipes, bag: game.bag } : { recipes: [], bag: game.bag };
  return recipes.length ? [{ text: `Craft an ${itemInfo(recipes[0]!).name} to protect, or a ${itemInfo(recipes[1]!).name} to heal`, done: recipes.some(r => bag[r]), id: 'roles', places: () => [] }] : [];
}
/** And then the next of the lights: the Wartlock's, in the Mushroom Hollow, where the puzzle of stacked stones gives what wakes it. */
function nextLight(game: Game, told: GoalsNews): Goal[] {
  const { land: { map: { wild, boss } }, bag } = game, at = bag.waking_coal ? boss : wild?.hollowAt;
  if (told.won || !at) return [];
  return [{ text: bag.waking_coal ? 'Wake the crusty one with your Waking Coal, and beat it' : 'Look for the next light in the Mushroom Hollow', done: false, id: 'hollow', places: () => (bag.waking_coal && fightOf(game).boss?.resting === false ? [] : [{ x: at.x, z: at.z, wide: 3.6, deep: 2.4, tall: 2.3, count: 7, front: 2 }]) }];
}
/** What each game was told last, for the map. */
const TOLD = new WeakMap<Game, GoalsNews>();
export const hearGoals = (game: Game, told: GoalsNews) => { TOLD.set(game, told); };
/** On the longer first trail and after it: where to go now, for the map, or null while that is wherever you like. */
export function whereNext(game: Game): { x: number; z: number } | null {
  const told = TOLD.get(game);
  if (!game.intro || !told) return null;
  const far = (p: Place) => Math.hypot(p.x - game.position.x, p.z - game.position.z);
  return goalsOf(game, told).filter(goal => !goal.done).flatMap(goal => goal.places()).sort((a, b) => far(a) - far(b))[0] ?? null;
}

/** Where Wim would wait for you now: beside the closest place of a goal, and on the longer first trail only of what comes next. */
export function stopOf(game: Game): { x: number; z: number; /** How far from its middle Wim floats. */ aside: number } | null {
  const told = TOLD.get(game);
  if (!told) return null;
  const goals = game.intro && told.guide ? onIntro(game, told.guide).slice(-1) : goalsOf(game, told), far = (p: Place) => Math.hypot(p.x - game.position.x, p.z - game.position.z), { stop } = goals.at(-1) ?? {};
  if (stop) return { ...stop, aside: 0 };
  const place = goals.filter(goal => !goal.done).flatMap(goal => goal.places()).sort((a, b) => far(a) - far(b))[0];
  return place ? { x: place.x, z: place.z, aside: place.wide / 2 + 0.5 } : null;
}
/** Whether the rules have something for Wim to say that you haven't heard. */
export const hasWimNews = (game: Game) => TOLD.get(game)?.wim === true;

/** The longer first trail: only what comes next, and before it the one that was just done. The words are loose on purpose, because Becca wants people to find their own way. What a recipe takes stands with the recipe, and Wim says it to whoever asks twice. */
function onIntro(game: Game, now: GuideStep): Goal[] {
  const things = [...game.land.things.values()], { bag, position, land: { map } } = game, steps: readonly GuideStep[] = INTRO_STEPS, at = steps.indexOf(now);
  const far = (t: { x: number; z: number }) => Math.hypot(t.x - position.x, t.z - position.z);
  const near = (kind: string, wide: number, is: (state: Record<string, unknown>) => boolean = () => true): Place[] => { const t = things.filter(t => t.kind === kind && is(t.state)).sort((a, b) => far(a) - far(b))[0]; return t ? [{ x: t.x, z: t.z, wide, ...STARS }] : []; };
  const imps = (): Place[] => { const i = map.places?.firstImps; return i ? [{ x: i[0], z: i[1], wide: 6, deep: 4, tall: 0.8, count: 12 }] : []; };
  const garden = (board: string): Place[] => { const g = FENCINGS.find(f => f.garden.id === board)?.garden; return g ? [{ x: g.x, z: g.z, wide: g.wide, deep: g.deep, tall: 1.2, count: Math.round(g.wide * 2.5) }] : []; };
  /** Something to make: the workbench once everything for it is there, and before that only where thistles or gem fruit come from. */
  const craft = (text: string, recipe: RecipeId): Omit<Goal, 'done'> => {
    const missing = listItems(RECIPES[recipe].needs).filter(([item, of]) => (bag[item] ?? 0) < of).map(([item]) => item);
    return { text, places: () => (!missing.length ? near('workbench', 1.8) : missing.includes('thistle_tuft') ? imps() : missing.includes('glow_gem') ? near('planter', 1.2) : []) };
  };
  const all: { readonly [S in GuideStep]?: () => Omit<Goal, 'done'> } = {
    puzzle: () => ({ text: 'Something odd down the path', places: () => garden(LESSON) }),
    // Wim knows a good place for it, but any other is as good.
    bench: () => ({ text: 'A nice spot for a workbench', places: () => [], stop: { x: INTRO_SPOTS.camp[0], z: INTRO_SPOTS.camp[1] } }),
    axe: () => craft('An axe would be handy', 'axe_stone'),
    // Any tree will do.
    wood: () => ({ text: 'Trees, and an axe', places: () => [] }),
    tablet: () => { const ruin = ruinOf(things), at = ruin && fromRuin(ruin, AT_TABLET.x, AT_TABLET.z + 1.2); return { text: 'Old words in the ruins', places: () => (at ? [{ ...at, wide: 1.6, ...STARS }] : []) }; },
    pick: () => craft('A pickaxe, maybe', 'pick_stone'),
    rock: () => ({ text: 'That big gray rock', places: () => near('ore_rock', 1.8, s => s.ore === 'stone' && !s.gone) }),
    garden2: () => ({ text: 'Up the forest path', places: () => garden('pen') }),
    planter: () => (bag.planter ? { text: 'A nice spot for a planter', places: () => near('workbench', 1.8) } : craft('A little box for growing things', 'planter')),
    seed: () => ({ text: 'A restless seed', places: () => near('planter', 1.2, s => !s.crop) }),
    wand: () => craft('A wand that builds', 'builders_wand'),
    build: () => ({ text: 'A wall or two', places: () => near('planter', 1.2) }),
    chest: () => (bag.storage_chest ? { text: 'A nice spot for a chest', places: () => near('workbench', 1.8) } : craft('Somewhere to keep things', 'storage_chest')),
    garden3: () => ({ text: 'Farther along the path', places: () => garden('glen') }),
    sword: () => craft('Something sharp', 'thorn_sword'),
    imps: () => ({ text: 'Something jumpy by the stone path', count: `${Math.min(TUFTS, bag.thistle_tuft ?? 0)}/${TUFTS}`, places: imps }),
    boots: () => craft('Boots, for quick feet', 'leather_boots'),
    mantis: () => { const at = map.mantis; return { text: 'The glow up in the silk', places: () => (at && fightOf(game).boss?.resting !== false ? [{ x: at.x, z: at.z, wide: 3.6, deep: 2.4, tall: 2.3, count: 7, front: 2 }] : []) }; },
    sew: () => ({ text: 'A patch, looking for a pocket', places: () => [] }),
  };
  return [steps[at - 1], now].flatMap(step => { const goal = step && all[step]?.(); return goal ? [{ ...goal, done: step !== now, step }] : []; });
}

/** The first thing to make in the world with gear, in the bag itself. The others may have put one down already. */
function benchGoal(game: Game, done: boolean): Goal {
  const needs = listItems(RECIPES.workbench.needs), all = needs.reduce((sum, [, of]) => sum + of, 0), have = needs.reduce((sum, [item, of]) => sum + Math.min(of, game.bag[item] ?? 0), 0);
  const text = done ? 'Make a workbench' : game.bag.workbench ? 'Put your workbench down' : have === all ? 'Craft a workbench: open your bag, then Recipes' : `Gather ${needs.map(([item, of]) => `${of} ${item === 'branch' ? 'branches' : 'stones'}`).join(' and ')} for a workbench`;
  return { text, done, id: 'bench', ...(done || game.bag.workbench || have === all ? {} : { count: `${have}/${all}` }), places: () => [] };
}

/** Everyone solves the puzzles together. The weapon and the Wartlock are your own. */
export function goalsOf(game: Game, told: GoalsNews): Goal[] {
  if (told.guide) return game.intro ? [lightsGoal(game, told), ...onIntro(game, told.guide)] : onTrail(game, told.guide);
  const things = [...game.land.things.values()], puzzles = things.filter(t => t.kind === 'garden' || t.kind === 'cairns'), solved = puzzles.filter(t => t.state.solved === true).length;
  /** A boss of the world with gear, from when you have what wakes it, until you have what it drops or the pendant made of it. */
  const boss = (name: BossKind, text: string, key: ItemId, part: ItemId, pendant: ItemId): Goal[] => {
    const done = Boolean(game.bag[part] || game.bag[pendant]);
    if (!game.gear || !(game.bag[key] || done)) return [];
    return [{ text, done, places() { const { boss } = fightOf(game); return boss?.resting && boss.name === name ? [{ x: boss.x, z: boss.z, wide: 3.6, deep: 2.4, tall: 2.3, count: 7, front: 2 }] : []; } }];
  };
  // The longer first trail ends with a patch, so whoever has been through it needs nothing of that again, only the light that comes next.
  if (game.intro) return [lightsGoal(game, told), ...rolesGoal(game), ...nextLight(game, told)];
  return [
    {
      text: 'Solve the puzzles', done: puzzles.length > 0 && solved === puzzles.length, count: `${solved}/${puzzles.length}`,
      places: () => puzzles.flatMap(({ kind, x, z, state }): Place[] => {
        if (state.solved === true) return [];
        if (kind === 'cairns') return [{ x, z, wide: CAIRNS.apart * 4, deep: 3, tall: 1.6, count: 10 }];
        // The gardens in the forest stay a surprise until the way there opens.
        const garden = FENCINGS.find(f => f.open && f.garden.id === state.board)?.garden;
        return garden ? [{ x: garden.x, z: garden.z, wide: garden.wide, deep: garden.deep, tall: 1.2, count: Math.round(garden.wide * 2) }] : [];
      }),
    },
    ...(game.gear ? [benchGoal(game, told.bench || things.some(t => t.kind === 'workbench'))] : []),
    {
      text: 'Forge the weapon', done: listItems(game.bag).some(([item]) => itemInfo(item).wear === 'weapon'),
      // Only once it can be made there, and only the closest one, because everyone has their own.
      places() {
        if (!game.recipes.has('thorn_sword')) return [];
        const far = (t: { x: number; z: number }) => Math.hypot(t.x - game.position.x, t.z - game.position.z);
        const bench = things.filter(t => t.kind === 'workbench').sort((a, b) => far(a) - far(b))[0];
        return bench ? [{ x: bench.x, z: bench.z, wide: 1.8, deep: 1, tall: 1.1, count: 4, front: 0.8 }] : [];
      },
    },
    ...boss('seamantis', 'Defeat the silky one', 'golden_thimble', 'living_thread', 'life_pendant'),
    ...(game.gear && canSew(game) ? [{ text: 'Sew a patch into your patchwork', done: hasSewn(game), places: () => [] }] : []),
    {
      text: 'Defeat the crusty one', done: told.won,
      // Not in a fight, where people have to see what it does.
      places() { const { boss } = fightOf(game); return boss?.resting && boss.name === 'wartlock' ? [{ x: boss.x, z: boss.z, wide: 3.6, deep: 2.4, tall: 2.3, count: 7, front: 2 }] : []; },
    },
    ...boss('bellwether', 'Defeat the woolly one', 'sky_bell', 'storm_pearl', 'lightning_pendant'),
  ];
}
