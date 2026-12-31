// How far you are with the old spirit on its stump and what it does right now, for its screen, its picture, the goals and the mouse. The rules are in rules/features/stump-spirit.ts.
import type { Object3D } from 'three';
import type { SpiritStage } from '../rules/features/stump-spirit-stage';
import { SPIRIT_NAME } from '../rules/stump-spirit';
import type { Game } from './game';

/** startles: it is woken. angry: it grumbles. looks: it has noticed what you carry. drinks: your soup. calls: the Spirit Mount. awake: anything else while you talk. */
export type Mood = 'asleep' | 'startles' | 'angry' | 'looks' | 'drinks' | 'calls' | 'awake';
const stages = new WeakMap<Game, SpiritStage | null>(), figures = new WeakMap<Game, Object3D>(), moods = new WeakMap<Game, { mood: Mood; since: number }>();
const tolds = new WeakMap<Game, boolean>();
export const hearSpirit = (game: Game, stage: SpiritStage | null, told = false) => { stages.set(game, stage); tolds.set(game, told); };
/** Whether it has said that its waystone brings you back. */
export const isStoneTold = (game: Game) => tolds.get(game) === true;
export const spiritStageOf = (game: Game): SpiritStage | null => stages.get(game) ?? null;
/** What people call it: its name once the cook has told them. */
export const stageName = (game: Game) => (spiritStageOf(game) === null ? 'Old spirit' : SPIRIT_NAME);
export const showSpirit = (game: Game, figure: Object3D) => { figures.set(game, figure); };
export const setMood = (game: Game, mood: Mood) => { if (moodOf(game).mood !== mood) moods.set(game, { mood, since: performance.now() }); };
export const moodOf = (game: Game): { mood: Mood; since: number } => moods.get(game) ?? { mood: 'asleep', since: 0 };
/** For steed.ts: someone just paid for the mount, so the old spirit hands over the whistle and asks for a name. renames: only that. Set by ui/features/stump-spirit.ts. */
export const handOver = { begin() {}, renames() {} };
/** null on land without it. */
export function spiritIn(game: Game): { x: number; z: number; figure: Object3D | null } | null {
  for (const { x, z } of game.land.ofKind('stump_spirit')) return { x, z, figure: figures.get(game) ?? null };
  return null;
}
