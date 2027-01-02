// A critical hit on the page with the Black Cat, where one sets off patches (rules/tank-trial.ts): a golden star flashes over the enemy and sparks fly off it, so that you see what began the chain.
import * as THREE from 'three';
import type { KeenNews } from '../../../rules/features/keen';
import { TANK } from '../../../rules/tank-trial';
import { Bits } from './bits';
import { heightAt } from '../mountain/ground';
import type { FeatureView } from './scene';

const GOLD = [0xfff3b8, 0xffd84d, 0xf5a93a];
/** In milliseconds and tiles. */
const STAR = { stays: 480, grows: 70, size: 3, high: 1.05 };
/** A star with four long points and four short ones, with a dark rim so that it shows on a white flash and on grass. */
function picture(): THREE.Texture {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!; canvas.width = canvas.height = 128;
  c.translate(64, 64); c.beginPath();
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? 13 : i % 4 ? 34 : 58; c.lineTo(Math.sin(a) * r, Math.cos(a) * r); }
  c.closePath(); c.lineJoin = 'round'; c.lineWidth = 7; c.strokeStyle = '#7a3d12'; c.stroke(); c.fillStyle = '#ffd23f'; c.fill();
  c.scale(0.5, 0.5); c.fillStyle = '#fffbe0'; c.fill();
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; return texture;
}

export const keen = {
  live() {
    const group = new THREE.Group();
    if (!TANK.cat) return { group };
    const bits = new Bits(), star = new THREE.Sprite(new THREE.SpriteMaterial({ map: picture(), depthTest: false, transparent: true })); let before = 0, at = -Infinity;
    star.renderOrder = 20; star.visible = false; group.add(bits.mesh, star);
    return {
      group, grounded: true,
      news(news) { const { crit: [x, z] } = news as unknown as KeenNews; const y = heightAt(x, z); bits.throw('spore', 18, x, z, 0, Math.PI, 5.5, GOLD, y + 0.8, 0.2); star.position.set(x, y + STAR.high, z); star.material.rotation = Math.random() * 0.8 - 0.4; at = performance.now(); },
      frame(now) { bits.frame(Math.min(100, now - before) / 1000); before = now; const t = now - at; star.visible = t < STAR.stays; star.scale.setScalar(STAR.size * Math.min(1, 0.4 + t / STAR.grows) * (1 - Math.max(0, t - STAR.grows) / (STAR.stays - STAR.grows) * 0.45)); star.material.opacity = Math.min(1, (STAR.stays - t) / 160); },
    };
  },
} satisfies FeatureView;
