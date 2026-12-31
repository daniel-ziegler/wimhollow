// The hiding places out in the wild: a huge bud between the giant flowers, a hollow log in the woods and a toppled cap in the Hollow. The logs are in hollow-log.ts and all others in hideaway-shapes.ts. Each looks different once somebody has looked inside. See rules/features/finds.ts.
import { hideawayShape, wantHideaway } from '../crop-maker';
import { DRAWN } from './hideaway-draw';
import { logAt, logPaint } from './hollow-log';
import type { FeatureView } from './scene';

export const finds = {
  shapes: {
    hideaway: {
      look: ({ look, open }, at) => (look === 'log' ? `log${logAt(at)}${open ? ' open' : ''}` : Object.hasOwn(DRAWN, String(look)) ? `${String(look)}${open ? ' open' : ''}` : null),
      // An open one takes the place of the closed one in the very next picture, so it is asked for together with that.
      later: (word, close, hurried) => { const open = word.endsWith(' open'), there = close && (hurried || open) || wantHideaway(word); if (there === true && !open) wantHideaway(`${word} open`); return there; },
      draw: word => ({ solid: hideawayShape(word), ...(word.startsWith('log') && { paint: logPaint }) }),
    },
  },
} satisfies FeatureView;
