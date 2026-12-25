// Items lying in the world. They use the item shapes in view/items.ts.
import { isItemId } from '../../../rules/items';
import { ITEM_SHAPES } from '../items';
import type { FeatureView } from './scene';

export const gathering = {
  shapes: {
    pickup: {
      look: s => (s.gone || !isItemId(s.item) ? null : s.item),
      draw: item => (isItemId(item) ? ITEM_SHAPES[item]() : {}),
    },
  },
} satisfies FeatureView;
