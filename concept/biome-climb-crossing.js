// The long bridge between the Hot Springs and the Crystal Ravine in the divided land.
import { seed } from './engine.js';
import { massif } from './massif.js';
export function make() { seed(7); const g = massif('crossing', { seed: 1, raw: () => -9, rough: 0, tufts: 1 }); g.cross([7.5, 26, 0], [-7.4, -27.4, 0], { seed: 3 }); return g.finish(); }
