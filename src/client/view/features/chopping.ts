// Trees to cut, and everyone who cuts them. client/chopping/ draws them, because your own swing has to show before the server knows of it.
import { choppingOf } from '../../chopping/chopping';
import type { FeatureView } from './scene';

// Drawn there instead, because they sway, open and fall.
export const chopping = { shapes: { wood_tree: { look: () => null, draw: () => ({}) }, rare_tree: { look: () => null, draw: () => ({}) } }, live: choppingOf } satisfies FeatureView;
