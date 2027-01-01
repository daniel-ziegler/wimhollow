// The page where several people fight the camps together (/?test=together): what everyone there knows. Only on the test copy of this branch.
import type { IsleId } from './isles-land';

/** The builds to choose from. What each wears at each level is in client/allies/builds.ts. */
export const BUILD_IDS = ['tank', 'healer', 'damage', 'archer', 'chain', 'shadow', 'lightning'] as const;
export type BuildId = (typeof BUILD_IDS)[number];
export const isBuild = (value: unknown): value is BuildId => (BUILD_IDS as readonly unknown[]).includes(value);
/** The one room of this page, in the server's own names. */
export const TOGETHER = 'camps-together';
/** Of the key that is in the link, behind its #. The key itself is never in here, because the repository is public. */
export const KEY_PRINT = '37fef7d1d15940a4d994eeff083bf210d3096245f78f55a65891728df865bbec';
/** How the browser says that a key follows, as a protocol of the connection, so that it isn't in an address. */
export const KNOCKS = 'camps';
/** Says whether anybody is in that room. */
export const BUSY_PATH = '/api/together/busy';
export const FIRST_ISLE: IsleId = 'supper';
/** next: the build that they change to when the camp starts over. */
export interface Someone { id: number; name: string; build: BuildId; next: BuildId | null }
export interface TogetherNews { t: 'together'; isle: IsleId; ranks: number; fills: boolean; people: Someone[]; allies: string[]; /** Which roles those have. */ roles: ('tank' | 'healer' | 'damage')[]; /** How long the camp has been going, in milliseconds. */ since: number }
