// Small fireflies in Wim's blue that hover around the big things your goals are about, until you reach the goal. Which things: client/goals.ts.
import * as THREE from 'three';
import { NOTHING_TOLD, type GoalsNews } from '../../../rules/features/goals';
import type { Game } from '../../game';
import { goalsOf, type Place } from '../../goals';
import { hunt } from '../../skills';
import { heightAt } from '../mountain/ground';
import { BEHIND } from '../ink';
import { LOOK_FROM, RIGHT, UP } from '../ruin/picture';
import type { FeatureView, Scene } from './scene';
import { BLUE, GLOW, PAINT, PALE, rgb } from './wim';

/** At most this many fireflies, only for places up to `SEEN` tiles away, and how often to look which places those are, in milliseconds. */
const MOST = 120, SEEN = 26, EVERY = 400;
/** Seconds that one lives, at least and at most, how far its glow reaches in tiles, and how many there are for each one that a place asks for. */
const LIFE = [2.6, 4.2] as const, SIZE = [0.15, 0.25] as const, MORE = 1.8;
/** How far one strolls to the side, and up and down, in tiles. */
const STROLL = 0.09, BOB = 0.12;
/** Right and down on the screen, along the ground. */
const ACROSS = { x: 0.7431, z: -0.6691 }, DOWN = { x: 0.6691, z: 0.7431 };

interface Firefly { x: number; y: number; z: number; age: number; life: number; size: number; own: number }
const between = ([low, high]: readonly [number, number]) => low + Math.random() * (high - low);

/** Round lights on cards that face the camera: a pale heart, a rim of deeper blue that keeps it clear by day, when light alone washes out, and a soft glow. */
export class Lights {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly spots = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  private readonly shown = new THREE.InstancedBufferAttribute(new Float32Array(MOST), 1);

  /** hidden: only what something hides shows, on top of that. */
  constructor(hidden = false) {
    const flat = new THREE.PlaneGeometry(2, 2), shape = new THREE.InstancedBufferGeometry();
    shape.index = flat.index; shape.setAttribute('position', flat.getAttribute('position')); shape.setAttribute('aSpot', this.spots); shape.setAttribute('aShown', this.shown); shape.instanceCount = 0;
    this.mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
      ...PAINT, uniforms: { uR: { value: RIGHT }, uU: { value: UP }, uPale: rgb(PALE), uBlue: rgb(BLUE), uGlow: rgb(GLOW) },
      vertexShader: /* glsl */`in vec4 aSpot; in float aShown; uniform vec3 uR, uU; out vec2 vAt; flat out float vShown;
        void main() { vAt = position.xy; vShown = aShown; gl_Position = projectionMatrix*viewMatrix*vec4(aSpot.xyz + (uR*vAt.x + uU*vAt.y)*aSpot.w, 1.); }`,
      fragmentShader: /* glsl */`in vec2 vAt; flat in float vShown; uniform vec3 uPale, uBlue, uGlow; out vec4 o;
        void main() { float d = length(vAt), px = fwidth(d); if (d > 1.) discard;
          float heart = smoothstep(.3 + px, .3 - px, d), rim = smoothstep(.46, .28, d)*.85, far = 1. - max(d - .3, 0.)/.7, glow = far*far*.9;
          vec4 c = vec4(mix(mix(uPale, vec3(1.), .5), uBlue, smoothstep(.12, .32, d)), 1.)*heart;
          c += vec4(uBlue*uBlue, 1.)*rim*(1. - c.a); c += vec4(uGlow, .7)*glow*(1. - c.a); o = c*vShown; }`,
      ...(hidden && BEHIND),
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.visible = false;
  }
  put(i: number, x: number, y: number, z: number, size: number, shown: number) { this.spots.setXYZW(i, x, y, z, size); this.shown.setX(i, shown); }
  done(count: number) { this.mesh.geometry.instanceCount = count; this.mesh.visible = count > 0; if (count) this.spots.needsUpdate = this.shown.needsUpdate = true; }
}

function live(game: Game): Scene {
  const group = new THREE.Group(), lights = new Lights();
  group.add(lights.mesh);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let told: GoalsNews = NOTHING_TOLD, places: Place[] = [], lookedAt = -Infinity;
  const shining = new Map<string, Firefly[]>();

  function look() {
    const { x, z } = game.position;
    const goals = told.read || told.guide ? goalsOf(game, told).flatMap(goal => (goal.done ? [] : goal.places())) : [], { mark } = hunt;
    // The tree, rock or plant that is marked for a gatherer, who has to tell it from the others.
    places = [...goals, ...(mark ? [{ x: mark.x, z: mark.z, count: 8, front: 0.6, ...(mark.of === 'tree' ? { wide: 2.4, deep: 2.4, tall: 2.6 } : { wide: 1.5, deep: 1.5, tall: 1.1 }) }] : [])].filter(p => Math.hypot(p.x - x, p.z - z) < SEEN);
  }
  /** Mostly around the edge, so that the thing itself stays clear. */
  function born({ x, z, wide, deep, tall, front = 0.3 }: Place): Firefly {
    const a = Math.random() * Math.PI * 2, far = 0.72 + Math.random() * 0.36, across = Math.sin(a) * far * wide / 2, down = Math.cos(a) * far * deep / 2;
    return {
      x: x + across * ACROSS.x + down * DOWN.x + LOOK_FROM.x * front, y: heightAt(x, z) + 0.25 + Math.random() * tall + LOOK_FROM.y * front, z: z + across * ACROSS.z + down * DOWN.z + LOOK_FROM.z * front,
      age: 0, life: between(LIFE), size: between(SIZE), own: Math.random() * 2 * Math.PI,
    };
  }

  return {
    group, grounded: true, early: true,
    welcome() { told = NOTHING_TOLD; places = []; shining.clear(); lookedAt = -Infinity; },
    news(news) { told = news as GoalsNews; lookedAt = -Infinity; },
    frame(now, elapsed) {
      if (now - lookedAt > EVERY) { lookedAt = now; look(); }
      // While you are at a puzzle no new ones come, because you have found it and need to see it well.
      const quiet = document.body.classList.contains('at-garden'), seconds = Math.min(elapsed, 100) / 1000;
      const open = new Map(quiet ? [] : places.map(p => [`${Math.round(p.x)} ${Math.round(p.z)}`, p]));
      let n = 0;
      for (const [key, place] of open) {
        const list = shining.get(key) ?? [];
        shining.set(key, list);
        // They come one by one, so that they never all come and go together.
        if (list.length < place.count * MORE && Math.random() < seconds * place.count * MORE / LIFE[0]) list.push(born(place));
      }
      for (const [key, list] of shining) {
        for (let i = list.length - 1; i >= 0; i--) {
          const one = list[i]!, t = (one.age += seconds) / one.life;
          if (t >= 1) { list.splice(i, 1); continue; }
          if (n >= MOST) continue;
          const side = calm.matches ? 0 : Math.sin(one.age * 1.3 + one.own) * STROLL, up = calm.matches ? 0 : Math.sin(one.age * 0.9 + one.own * 2) * BOB;
          lights.put(n++, one.x + side * ACROSS.x, one.y + up, one.z + side * ACROSS.z, one.size * (0.6 + 0.4 * Math.min(1, t * 4)), Math.min(1, t * 5, (1 - t) * 4) * (0.88 + 0.12 * Math.sin(one.age * 3 + one.own)));
        }
        if (!list.length && !open.has(key)) shining.delete(key);
      }
      lights.done(n);
    },
  };
}

export const goals = { live } satisfies FeatureView;
