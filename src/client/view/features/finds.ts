// The hiding places out in the wild: a huge bud between the giant flowers, a hollow log in the woods and a toppled cap in the Hollow. The logs are in hollow-log.ts and all others in hideaway-shapes.ts. Each looks different once somebody has looked inside. See rules/features/finds.ts.
import type * as THREE from 'three';
import type { HideawayLook } from '../../../rules/hideaways';
import { join, put, trimmed } from '../shapes';
import { hollowLog, logAt, logPaint } from './hollow-log';
import { OWN_LOOKS, settled } from './hideaway-shapes';
import type { FeatureView } from './scene';

type Shape = THREE.BufferGeometry;
/** Toward the camera. */
const FRONT = 0.733, BIG = 1.35;

const DRAWN = Object.fromEntries(OWN_LOOKS.map(look => [look, (open: boolean) => settled(look, open).map(s => put(s, [0, 0, 0], [0, FRONT, 0]))])) as Record<Exclude<HideawayLook, 'log'>, (open: boolean) => Shape[]>;
export const finds = {
  shapes: {
    hideaway: {
      look: ({ look, open }, at) => (look === 'log' ? `log${logAt(at)}${open ? ' open' : ''}` : Object.hasOwn(DRAWN, String(look)) ? `${String(look)}${open ? ' open' : ''}` : null),
      draw: word => {
        const [kind, state] = word.split(' '), open = state === 'open';
        return kind!.startsWith('log') ? { solid: hollowLog(Number(kind!.slice(3)), open), paint: logPaint } : { solid: trimmed(join(DRAWN[kind as keyof typeof DRAWN](open))).scale(BIG, BIG, BIG) };
      },
    },
  },
} satisfies FeatureView;
