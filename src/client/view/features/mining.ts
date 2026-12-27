// Rocks to mine, and everyone who mines them. client/mining/ draws them, because your own swing has to show before the server knows of it.
import { miningOf } from '../../mining/mining';
import type { FeatureView } from './scene';

// Drawn there instead, because they shake and come apart.
export const mining = { shapes: { ore_rock: { look: () => null, draw: () => ({}) } }, live: miningOf } satisfies FeatureView;
