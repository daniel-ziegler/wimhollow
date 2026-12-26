// Every kind of enemy that imps.ts runs. Add new ones at the end, because the browser gets the place in this list.
import { BELLSTILT_KIND } from './bellstilt';
import { CUB } from './cub';
import { FLEECER } from './fleecer';
import { HIVE } from './hive';
import { IMP } from './imp';
import type { Kind } from './kind';
import { MOLETAIN } from './moletain';
import { OOMPAW } from './oompaw';
import { TOTTER } from './totter';
import { WHIRLIGILL } from './whirl';

export type { Kind, KindStep } from './kind';
export { fullHealth, strengthOf } from './strength';
export const IMP_KINDS = { imp: IMP, cub: CUB, hive: HIVE, totter: TOTTER, whirl: WHIRLIGILL, bellstilt: BELLSTILT_KIND, fleecer: FLEECER, oompaw: OOMPAW, moletain: MOLETAIN } as const satisfies Record<string, Kind>;
export type ImpKind = keyof typeof IMP_KINDS;
export const IMP_KIND_IDS = Object.keys(IMP_KINDS) as ImpKind[];
export const kindOf = (imp: { readonly kind: ImpKind }): Kind => IMP_KINDS[imp.kind];
