// The light that leads to rings of glow caps (rules/features/glow-trail.ts): one soft light with a short tail of its own body, larger after each ring.
import * as THREE from 'three';
import type { TrailNews } from '../../../rules/features/glow-trail';
import type { Game } from '../../game';
import { heightAt } from '../mountain/ground';
import { LAMPLIGHT, type Lamp } from '../sky';
import type { FeatureView, Scene } from './scene';
import { Lights } from './goals';

/** How many round lights lie in each other to make its tail, and how far behind the last one is, in milliseconds. */
const TAIL = 9, BEHIND_MS = 150;
/** How long it takes to come up and to go out. */
const FADE = 500;
const smooth = (k: number) => k * k * (3 - 2 * k);

function live(_game: Game): Scene {
  const group = new THREE.Group(), lights = new Lights(), lamps: Lamp[] = [], { uniforms } = lights.mesh.material;
  for (const [name, color] of [['uPale', 0xf2fff6], ['uBlue', 0x5fe0bf], ['uGlow', 0x4fc9b0]] as const) uniforms[name] = { value: new THREE.Color().setHex(color, THREE.LinearSRGBColorSpace) };
  group.add(lights.mesh);
  let light: TrailNews['light'] = null, since = 0, shown = 0, last: NonNullable<TrailNews['light']> | null = null;
  const at = (ago: number) => { const { x, z, from, ms } = last!, k = ms ? smooth(Math.min(1, Math.max(0, (since - ago) / ms))) : 1; return { x: from[0] + (x - from[0]) * k, z: from[1] + (z - from[1]) * k, up: Math.sin(k * Math.PI) * (ms ? 0.7 : 0) }; };
  return {
    group, grounded: true, early: true, lamps,
    welcome() { light = last = null; shown = 0; },
    news(news) { light = (news as TrailNews).light; if (light) { last = light; since = 0; } },
    frame(now, elapsed) {
      since += elapsed; shown = Math.min(1, Math.max(0, shown + (light ? 1 : -1) * elapsed / FADE)); lamps.length = 0;
      if (!last || !shown) { lights.done(0); return; }
      const size = (0.85 + 0.17 * last.size) * (0.6 + 0.4 * shown), bob = Math.sin(now / 620) * 0.1;
      for (let i = TAIL - 1; i >= 0; i--) {
        const k = i / (TAIL - 1), { x, z, up } = at(k * BEHIND_MS * 2);
        lights.put(TAIL - 1 - i, x, heightAt(x, z) + 1.15 + up + bob, z, size * (1 - 0.75 * k), shown * (i ? 0.35 * (1 - k) : 1));
      }
      lights.done(TAIL);
      const { x, z } = at(0);
      lamps.push({ x, y: 1.1, z, wide: (2.6 + last.size * 0.5) * shown, color: LAMPLIGHT.mint });
    },
  };
}

export const glowTrail = {
  live,
  // The light is drawn above, because it moves. This is only for its button.
  shapes: { glow_light: { look: () => null, draw: () => ({}) } },
} satisfies FeatureView;
