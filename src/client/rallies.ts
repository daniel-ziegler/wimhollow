// Who calls people to which camp right now, as ui/features/rally.ts heard it. The map asks here.
import type { GameIsle } from '../rules/isles-land';

const now = new Map<GameIsle, { by: string; until: number }>();
export const RALLIES = {
  /** Who calls to this camp, or null. */
  of: (camp: GameIsle): string | null => { const call = now.get(camp); return call && performance.now() < call.until ? call.by : null; },
  hear: (camp: GameIsle, by: string, ms: number) => { now.set(camp, { by, until: performance.now() + ms }); },
  forget: () => { now.clear(); },
};
