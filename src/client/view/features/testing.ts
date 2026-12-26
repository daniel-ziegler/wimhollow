// The example lamp.
import { handLantern } from '../furniture';
import type { FeatureView } from './scene';

export const testing = {
  shapes: {
    test_lamp: { look: s => (s.lit ? 'lit' : 'out'), draw: look => handLantern(look === 'lit') },
  },
} satisfies FeatureView;
