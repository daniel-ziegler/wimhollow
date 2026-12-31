// Where the ruined market lies on the land that this page shows. Newer land has it further west, see rules/moved.ts. What draws it or leads there asks here, and rules/market.ts only knows where it was first.
import * as rules from '../rules/market';
import { BEFORE_GATE as BEFORE, GATE as CITY } from '../rules/features/mending';
import type { WorldMap } from '../rules/map';
import { westBy } from '../rules/moved';

export { ARRIVES, DOOR, TOWER } from '../rules/market';
let by = westBy(undefined);
/** game.ts says so whenever it has a land. Everything below then follows. */
export const standsOn = (map: WorldMap) => { by = westBy(map); };
export const onMarket = (x: number, z: number) => rules.onMarket(x, z, by), fromMarket = (r: number, u: number) => rules.fromMarket(r, u, by);
export const marketOf = (shape: rules.MarketShape) => rules.marketOf(shape, by);
export const doorSpot = () => rules.doorSpot(by), towerSpot = () => rules.towerSpot(by);
const follows = (at: { readonly x: number; readonly z: number }) => ({ get x() { return at.x + by.x; }, get z() { return at.z + by.z; } });
export const LIGHT_AT = follows(rules.LIGHT_AT), REMEMBERS_AT = follows(rules.REMEMBERS_AT), GATE = follows(CITY), BEFORE_GATE = follows(BEFORE);
