// The old lantern tower in the ruined market: how far you are with it, and when you saw it light up. The rules are in rules/features/tower.ts.
import type { TowerStage } from '../rules/features/tower';
import type { Thing } from '../rules/things';
import type { Game } from './game';

const stages = new WeakMap<Game, TowerStage | null>();
export const hearTower = (game: Game, stage: TowerStage | null) => { stages.set(game, stage); };
export const towerStageOf = (game: Game): TowerStage | null => stages.get(game) ?? null;
/** The tower, on land that has one. */
export function towerOf(game: Game): Thing | null { for (const thing of game.land.things.values()) if (thing.kind === 'lantern_tower') return thing; return null; }
/** Milliseconds after it is lit: when the light spreads and how long that takes, when the first of the old people appears, how long after each other they come, and how long each takes. */
export const SHINES = { from: 250, takes: 3600, spirits: 2700, apart: 650, fades: 1500 } as const;
