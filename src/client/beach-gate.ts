// The gate between Ondalo's beach and the forest, for the goals and Wim. The rules are in rules/features/beach-gate.ts.
import { isMiddle } from '../rules/features/beach-gate';
import { inWest } from '../rules/moved';
import type { Thing } from '../rules/things';
import { INSIDE_GATE, onTraderBeach } from '../rules/trader-beach';
import type { Game } from './game';

/** The middle of the gate, on land that has one. */
export function beachGateOf(game: Game): Thing | null { for (const post of game.land.ofKind('beach_gate')) if (isMiddle(post, game.land.map)) return post; return null; }
export const isBeachShut = (game: Game) => { const gate = beachGateOf(game); return gate !== null && gate.state.open !== true; };
/** Where to go first from the beach while its gate is shut, or null. */
export const wayOffBeach = (game: Game): { x: number; z: number } | null => (isBeachShut(game) && onTraderBeach(game.position.x, game.position.z, game.land.map) ? inWest(game.land.map, INSIDE_GATE) : null);
