// What leads to rings of glow caps (rules/features/glow-trail.ts): the cap of a large one that has let go of its stem and swims through the air like a jellyfish, with long soft threads below it. It is larger after each ring.
import * as THREE from 'three';
import { TRAIL, type TrailNews } from '../../../rules/features/glow-trail';
import type { Game } from '../../game';
import { loneCap } from '../gathered';
import { Batch } from '../ink';
import { heightAt } from '../mountain/ground';
import { LOOK_FROM } from '../ruin/picture';
import { LAMPLIGHT, SKY, type Lamp } from '../sky';
import type { FeatureView, Scene } from './scene';
import { card, FACING, LIGHT, PAINT, rgb } from './wim';

/** How long it takes to come up and to go out, in milliseconds, how high it swims, and how much higher over the last ring, so that the fight below stays clear. */
const FADE = 500, HIGH = 1.35, OVER = 1.1;
/** Threads around its rim, points in each, and how far apart those are, in tiles for a cap of size 1. */
const THREADS = 8, POINTS = 10, APART = 0.15;
/** It closes so often in a second while it waits, and while it flies. */
const BEATS = { waits: 0.55, flies: 1.5 };
/** It is so much larger, and shines so much more, until somebody follows it: Tobias walked past it. */
const CALLS = 1.3, BRIGHT = 1.7;
const smooth = (k: number) => k * k * (3 - 2 * k);

/** Its threads: flat ribbons that hang from the rim and follow it, thin and see-through at the end. */
class Threads {
  readonly shown = { value: 0 };
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly at = new Float32Array(THREADS * POINTS * 6);
  private readonly points = Array.from({ length: THREADS * POINTS }, () => new THREE.Vector3());
  private fresh = true;
  constructor() {
    const shape = new THREE.BufferGeometry(), own: number[] = [], index: number[] = [];
    for (let i = 0; i < THREADS; i++) for (let k = 0; k < POINTS; k++) {
      own.push(k / (POINTS - 1), -1, k / (POINTS - 1), 1);
      if (k) { const a = (i * POINTS + k) * 2; index.push(a - 2, a - 1, a, a, a - 1, a + 1); }
    }
    shape.setAttribute('position', new THREE.BufferAttribute(this.at, 3)).setAttribute('aOwn', new THREE.Float32BufferAttribute(own, 2)).setIndex(index);
    this.mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
      ...PAINT, side: THREE.DoubleSide, uniforms: { uShown: this.shown, uPale: rgb(0xe9fffb), uMain: rgb(0x72bdea), uDeep: rgb(0x4a78c4) },
      vertexShader: 'in vec2 aOwn; out vec2 vOwn; void main() { vOwn = aOwn; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }',
      fragmentShader: /* glsl */`in vec2 vOwn; uniform float uShown; uniform vec3 uPale, uMain, uDeep; out vec4 o;
        void main() { float side = abs(vOwn.y), px = fwidth(vOwn.y), t = vOwn.x;
          vec3 c = mix(mix(uPale, uMain, smoothstep(.05, .7, t)), uDeep, smoothstep(.45, .8, side)*.55);
          float a = smoothstep(1., 1. - px*1.5, side)*(1. - smoothstep(.45, 1., t))*.92*uShown; o = vec4(c*a, a); }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 2.9; this.mesh.visible = false;
  }
  forget() { this.fresh = true; }
  /** head: where the cap is and how it is turned. wide: its rim. */
  move(head: THREE.Matrix4, size: number, wide: number, now: number, elapsed: number) {
    const { points, at } = this, loose = 1 - Math.exp(-elapsed / 55);
    for (let i = 0; i < THREADS; i++) {
      // Longer and shorter ones in turn, some from further in.
      const a = (i + 0.5) / THREADS * Math.PI * 2, out = wide * (i % 2 ? 0.55 : 0.86), long = APART * size * (i % 2 ? 1.25 : 0.8 + 0.25 * Math.sin(i * 2.7));
      const root = points[i * POINTS]!.set(Math.sin(a) * out, -0.1, Math.cos(a) * out).applyMatrix4(head);
      for (let k = 1; k < POINTS; k++) {
        const p = points[i * POINTS + k]!, above = points[i * POINTS + k - 1]!, wave = now / 520 - k * 0.62 + i * 1.3;
        WANTS.set(above.x + Math.sin(wave) * 0.03 * size, above.y - long, above.z + Math.cos(wave * 0.8) * 0.03 * size);
        if (this.fresh) p.copy(WANTS); else p.lerp(WANTS, loose * (1 - 0.05 * k));
        WAY.copy(p).sub(above); p.copy(above).addScaledVector(WAY, long / (WAY.length() || 1));
      }
      for (let k = 0; k < POINTS; k++) {
        const p = points[i * POINTS + k]!, t = k / (POINTS - 1), n = (i * POINTS + k) * 6;
        WAY.copy(points[i * POINTS + Math.min(POINTS - 1, k + 1)]!).sub(k ? points[i * POINTS + k - 1]! : root);
        ACROSS.crossVectors(LOOK_FROM, WAY).normalize().multiplyScalar(size * (i % 2 ? 0.052 : 0.036) * (1 - 0.7 * t));
        at[n] = p.x - ACROSS.x; at[n + 1] = p.y - ACROSS.y; at[n + 2] = p.z - ACROSS.z; at[n + 3] = p.x + ACROSS.x; at[n + 4] = p.y + ACROSS.y; at[n + 5] = p.z + ACROSS.z;
      }
    }
    this.fresh = false; this.mesh.geometry.getAttribute('position').needsUpdate = true;
  }
}
const WANTS = new THREE.Vector3(), WAY = new THREE.Vector3(), ACROSS = new THREE.Vector3(), PLACE = new THREE.Vector3(), TURN = new THREE.Quaternion(), LEAN = new THREE.Quaternion(), AXIS = new THREE.Vector3(), SCALE = new THREE.Vector3(), UPRIGHT = new THREE.Vector3(0, 1, 0);

function live(_game: Game): Scene {
  const group = new THREE.Group(), cap = new Batch(loneCap(), true), threads = new Threads(), lamps: Lamp[] = [], head = new THREE.Matrix4(), none: THREE.Matrix4[] = [], one = [head];
  const shine = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...PAINT, uniforms: { ...FACING, uShape: { value: new THREE.Vector2(1, 1) }, uC: rgb(0x8fe6f0), uK: { value: 0 }, uDark: SKY.uDark }, vertexShader: card('-.5'), fragmentShader: LIGHT }));
  shine.frustumCulled = false; shine.renderOrder = 2.8; shine.visible = false;
  group.add(shine, threads.mesh, cap.group);
  let light: TrailNews['light'] = null, since = 0, shown = 0, beat = 0, size = 1, over = 0, last: NonNullable<TrailNews['light']> | null = null;
  const lean = { x: 0, z: 0 }, was = { x: 0, z: 0 };
  return {
    group, grounded: true, early: true, lamps,
    welcome() { light = last = null; shown = 0; threads.forget(); },
    news(news) {
      light = (news as TrailNews).light;
      if (!light) return;
      if (!shown) { threads.forget(); was.x = light.from[0]; was.z = light.from[1]; lean.x = lean.z = 0; size = 1; }
      last = light; since = 0;
    },
    frame(now, elapsed) {
      since += elapsed; shown = Math.min(1, Math.max(0, shown + (light ? 1 : -1) * elapsed / FADE)); lamps.length = 0;
      const there = last !== null && shown > 0;
      threads.mesh.visible = shine.visible = there; cap.place(there ? one : none);
      if (!last || !there) return;
      const { x: toX, z: toZ, from, ms } = last, k = ms ? smooth(Math.min(1, since / ms)) : 1, x = from[0] + (toX - from[0]) * k, z = from[1] + (toZ - from[1]) * k, s = Math.max(1, elapsed) / 1000;
      const fast = Math.min(1, Math.hypot(x - was.x, z - was.z) / s / 6), soft = 1 - Math.exp(-elapsed / 160);
      lean.x += (Math.max(-7, Math.min(7, (x - was.x) / s)) / 7 - lean.x) * soft; lean.z += (Math.max(-7, Math.min(7, (z - was.z) / s)) / 7 - lean.z) * soft; was.x = x; was.z = z;
      size += ((last.is === 'first' ? CALLS : 1) + 0.17 * last.size - size) * (1 - Math.exp(-elapsed / 300));
      over += ((last.size >= TRAIL.rings.length ? OVER : 0) - over) * (1 - Math.exp(-elapsed / 500));
      beat += s * (BEATS.waits + (BEATS.flies - BEATS.waits) * fast);
      // It closes quickly, which pushes it up, and opens slowly.
      const t = beat % 1, closed = t < 0.3 ? smooth(t / 0.3) : 1 - smooth((t - 0.3) / 0.7), now1 = size * (0.3 + 0.7 * smooth(shown)), wide = now1 * (1.06 - 0.2 * closed), tall = now1 * (0.92 + 0.24 * closed);
      const y = heightAt(x, z) + HIGH + over + 0.12 * Math.sin((t - 0.2) * Math.PI * 2) + 0.35 * fast, tilt = Math.min(0.75, Math.hypot(lean.x, lean.z) * 0.85);
      AXIS.set(lean.z, 0, -lean.x); if (AXIS.lengthSq() < 1e-8) AXIS.set(1, 0, 0);
      LEAN.setFromAxisAngle(AXIS.normalize(), tilt).multiply(TURN.setFromAxisAngle(UPRIGHT, 0.733 + 0.12 * Math.sin(now / 1700)));
      head.compose(PLACE.set(x, y, z), LEAN, SCALE.set(wide, tall, wide));
      threads.shown.value = smooth(shown); threads.move(head, now1, 0.36, now, Math.min(elapsed, 100));
      shine.position.copy(PLACE); shine.scale.setScalar(1.5 * now1); shine.material.uniforms.uK!.value = 0.5 * (last.is === 'first' ? BRIGHT : 1) * shown * (0.85 + 0.3 * closed);
      lamps.push({ x, y: HIGH, z, wide: (2.4 + size) * shown, color: LAMPLIGHT.blue });
    },
  };
}

export const glowTrail = {
  live,
  // It is drawn above, because it moves. This is only for its button.
  shapes: { glow_light: { look: () => null, draw: () => ({}) } },
} satisfies FeatureView;
