// The example lamp.
import { lantern } from '../items';
import type { FeatureView } from './scene';

export const testing = {
  shapes: {
    test_lamp: { look: s => (s.lit ? 'lit' : 'out'), draw: look => lantern(look === 'lit', 1.4) },
  },
} satisfies FeatureView;
