// The goals as they stand for you, and the big places in the world that each one is about.
// The list at the top right shows them (ui/features/goals.ts), and the places sparkle (view/features/goals.ts).
import type { GoalsNews } from '../rules/features/goals';
import type { BossKind } from '../rules/features/bosses/boss';
import { itemInfo, listItems, RECIPES, type ItemId } from '../rules/items';
import { CAIRNS } from '../rules/features/cairns';
import { FENCINGS } from './fencing';
import { fightOf } from './fight';
import type { Game } from './game';
import { canSew, hasSewn } from './sewing';

/** Somewhere that sparkles: its middle, how far the sparkles reach across and down the screen and up, in tiles, and how many show at once. */
export interface Place { x: number; z: number; wide: number; deep: number; tall: number; count: number; /** How far they stay in front of its middle, so that nothing round hides them. */ front?: number }
export interface Goal {
  text: string; done: boolean; count?: string;
  /** The big things to go to for it now. Never small ones, such as a single item to pick up. */
  places(): Place[];
}

/** Everyone solves the puzzles together. The weapon and the Wartlock are your own. */
export function goalsOf(game: Game, told: GoalsNews): Goal[] {
  const things = [...game.land.things.values()], puzzles = things.filter(t => t.kind === 'garden' || t.kind === 'cairns'), solved = puzzles.filter(t => t.state.solved === true).length;
  /** A boss of the world with gear, from when you have what wakes it, until you have what it drops or the pendant made of it. */
  const boss = (name: BossKind, text: string, key: ItemId, part: ItemId, pendant: ItemId): Goal[] => {
    const done = Boolean(game.bag[part] || game.bag[pendant]);
    if (!game.gear || !(game.bag[key] || done)) return [];
    return [{ text, done, places() { const { boss } = fightOf(game); return boss?.resting && boss.name === name ? [{ x: boss.x, z: boss.z, wide: 3.6, deep: 2.4, tall: 2.3, count: 7, front: 2 }] : []; } }];
  };
  /** The first thing to make in the world with gear, in the bag itself. The others may have put one down already. */
  const bench = (): Goal[] => {
    if (!game.gear) return [];
    const done = things.some(t => t.kind === 'workbench'), needs = listItems(RECIPES.workbench.needs), all = needs.reduce((sum, [, of]) => sum + of, 0), have = needs.reduce((sum, [item, of]) => sum + Math.min(of, game.bag[item] ?? 0), 0);
    const text = done ? 'Make a workbench' : game.bag.workbench ? 'Put your workbench down' : have === all ? 'Craft a workbench: open your bag, then Recipes' : `Gather ${needs.map(([item, of]) => `${of} ${item === 'branch' ? 'branches' : 'stones'}`).join(' and ')} for a workbench`;
    return [{ text, done, ...(done || game.bag.workbench || have === all ? {} : { count: `${have}/${all}` }), places: () => [] }];
  };
  return [
    ...bench(),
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
