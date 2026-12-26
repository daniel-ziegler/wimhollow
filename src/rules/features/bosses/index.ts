// The bosses after the Wartlock. For now they only come when a page made for trying things calls one: no land has a home for them yet.
import type { Adventure } from '../../adventure';
import type { Feature } from '../feature';
import { Bellwether } from './bellwether';
import type { Boss, BossKind } from './boss';
import { wayTo, type Spot } from './marks';
import { Seamantis } from './seamantis';

export { BOSS, type BossKind, type BossNews } from './boss';
const KINDS = { bellwether: Bellwether, seamantis: Seamantis } as const satisfies Record<BossKind, new (adventure: Adventure, home: Spot, facing: number) => Boss>;
export const isBossKind = (value: unknown): value is BossKind => typeof value === 'string' && Object.hasOwn(KINDS, value);

const here = new WeakMap<Adventure, Boss>();
export const bossOf = (adventure: Adventure): Boss | null => { const boss = here.get(adventure); return boss && !boss.gone ? boss : null; };
/** Brings one to a place, instead of the one that was there. */
export function callBoss(adventure: Adventure, kind: BossKind, at: Spot, from: Spot) {
  bossOf(adventure)?.leave();
  const boss = new KINDS[kind](adventure, at, wayTo(at, from));
  here.set(adventure, boss);
  boss.arrive();
}

export const bosses: Feature = {
  joined(adventure, player) { bossOf(adventure)?.share(player); },
  step(adventure) { bossOf(adventure)?.tick(); },
};
