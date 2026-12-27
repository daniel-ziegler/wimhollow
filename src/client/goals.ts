// The goals as they stand for you, and the big places in the world that each one is about.
// The list at the top right shows them (ui/features/goals.ts), and the places sparkle (view/features/goals.ts).
import type { GoalsNews } from '../rules/features/goals';
import type { BossKind } from '../rules/features/bosses/boss';
import { itemInfo, listItems, RECIPES, type ItemId } from '../rules/items';
import { CAIRNS } from '../rules/features/cairns';
import { FENCINGS } from './fencing';
import { fightOf } from './fight';
import type { Game } from './game';
import { GARDENS } from '../rules/features/puzzle-board';
import { gatesOf } from '../rules/features/grove';
import { GUIDE_STEPS, type GuideStep } from '../rules/features/guide-steps';
import { wimIn } from '../rules/features/wim';
import { canSew, hasSewn } from './sewing';

/** Somewhere that sparkles: its middle, how far the sparkles reach across and down the screen and up, in tiles, and how many show at once. */
export interface Place { x: number; z: number; wide: number; deep: number; tall: number; count: number; /** How far they stay in front of its middle, so that nothing round hides them. */ front?: number }
export interface Goal {
  text: string; done: boolean; count?: string; /** On the first trail, where a goal moves up the list once it is done. */ step?: GuideStep; /** Tells it apart from the others where its words change or it comes and goes. */ id?: string;
  /** The big things to go to for it now. Never small ones, such as a single item to pick up. */
  places(): Place[];
}

const STARS = { deep: 1, tall: 1.1, count: 5 };
/** On the first trail: only what comes next, and before it the one that was just done. */
function onTrail(game: Game, now: GuideStep): Goal[] {
  const things = [...game.land.things.values()], { bag, land: { map } } = game, at = GUIDE_STEPS.indexOf(now);
  const thing = (kind: string, wide: number): Place[] => { const t = things.find(t => t.kind === kind); return t ? [{ x: t.x, z: t.z, wide, ...STARS }] : []; };
  const gate = (name: string): Place[] => { const g = gatesOf(map).find(g => g.gate === name); return g ? [{ ...g.at, wide: 2.6, deep: 1.4, tall: 1.6, count: 9, front: 0.8 }] : []; };
  const clearing = (stage: number): Place[] => { const c = map.places?.hedge.clearings.find(c => c.stage === stage); return c ? [{ x: c.x, z: c.z, wide: c.reach * 1.4, deep: c.reach, tall: 0.8, count: 12 }] : []; };
  const needs = listItems(RECIPES.thorn_sword.needs), missing = needs.filter(([item, of]) => (bag[item] ?? 0) < of);
  const all: { readonly [S in GuideStep]?: () => Goal } = {
    lantern: () => ({ text: 'Find Wim’s lantern among the old ruins', done: at > 0, places: () => thing('wim_lantern', 1.2) }),
    puzzle: () => {
      const row = GARDENS.map(g => things.find(t => t.kind === 'garden' && t.state.board === g.id)), solved = row.filter(t => t?.state.solved === true).length, next = GARDENS.find((_, i) => row[i]?.state.solved !== true);
      return { text: 'Solve the three fence puzzles', done: at > 1, count: `${solved}/${GARDENS.length}`, places: () => (next ? [...(solved ? [] : gate('bench')), { x: next.x, z: next.z, wide: next.wide, deep: next.deep, tall: 1.2, count: Math.round(next.wide * 2.5) }] : []) };
    },
    bench: () => benchGoal(game, at > 2),
    seed: () => ({ text: bag.gem_seed || at > 3 ? 'Plant a gem seed in the grass' : 'Find a gem seed near the third puzzle', done: at > 3, places: () => (bag.gem_seed ? [] : clearing(3)) }),
    tuft: () => ({ text: 'Beat an imp for its thistle tuft', done: at > 4, places: () => { const imps = map.places?.firstImps; return imps ? [{ x: imps[0], z: imps[1], wide: 6, deep: 4, tall: 0.8, count: 12 }] : []; } }),
    sword: () => ({
      text: at > 5 ? 'Craft a Short Sword' : missing.length ? `For a sword, find ${listed(missing.map(([item, of]) => named(item, of - (bag[item] ?? 0))))}` : 'Craft a Short Sword at your workbench', done: at > 5,
      // Around the last puzzle, unless only branches are missing.
      places: () => (!missing.length ? thing('workbench', 1.8) : missing.some(([item]) => item === 'glow_gem') ? clearing(3) : []),
    }),
  };
  return [GUIDE_STEPS[at - 1], now].flatMap(step => { const goal = step && all[step]?.(); return goal ? [{ ...goal, step }] : []; });
}
const NAMES: { readonly [I in ItemId]?: readonly [one: string, more: string] } = { glow_gem: ['gem fruit', 'gem fruit'], branch: ['branch', 'branches'], thistle_tuft: ['thistle tuft', 'thistle tufts'] };
const named = (item: ItemId, count: number) => `${count} ${NAMES[item]?.[count > 1 ? 1 : 0] ?? itemInfo(item).name}`;
const listed = (words: readonly string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);

/** The first thing to make in the world with gear, in the bag itself. The others may have put one down already. */
function benchGoal(game: Game, done: boolean): Goal {
  const needs = listItems(RECIPES.workbench.needs), all = needs.reduce((sum, [, of]) => sum + of, 0), have = needs.reduce((sum, [item, of]) => sum + Math.min(of, game.bag[item] ?? 0), 0);
  const text = done ? 'Make a workbench' : game.bag.workbench ? 'Put your workbench down' : have === all ? 'Craft a workbench: open your bag, then Recipes' : `Gather ${needs.map(([item, of]) => `${of} ${item === 'branch' ? 'branches' : 'stones'}`).join(' and ')} for a workbench`;
  return { text, done, id: 'bench', ...(done || game.bag.workbench || have === all ? {} : { count: `${have}/${all}` }), places: () => [] };
}

/** Everyone solves the puzzles together. The weapon and the Wartlock are your own. */
export function goalsOf(game: Game, told: GoalsNews): Goal[] {
  if (told.guide) return onTrail(game, told.guide);
  const things = [...game.land.things.values()], puzzles = things.filter(t => t.kind === 'garden' || t.kind === 'cairns'), solved = puzzles.filter(t => t.state.solved === true).length;
  /** A boss of the world with gear, from when you have what wakes it, until you have what it drops or the pendant made of it. */
  const boss = (name: BossKind, text: string, key: ItemId, part: ItemId, pendant: ItemId): Goal[] => {
    const done = Boolean(game.bag[part] || game.bag[pendant]);
    if (!game.gear || !(game.bag[key] || done)) return [];
    return [{ text, done, places() { const { boss } = fightOf(game); return boss?.resting && boss.name === name ? [{ x: boss.x, z: boss.z, wide: 3.6, deep: 2.4, tall: 2.3, count: 7, front: 2 }] : []; } }];
  };
  return [
    ...(told.wim ? [{ text: 'Talk to Wim', done: false, places: () => { const at = wimIn(things); return at ? [{ ...at, wide: 1.2, ...STARS }] : []; } }] : []),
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
