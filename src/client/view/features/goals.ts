// Small gold stars that twinkle around the big things your goals are about, until you reach the goal. Which things: client/goals.ts.
import * as THREE from 'three';
import type { GoalsNews } from '../../../rules/features/goals';
import type { Game } from '../../game';
import { goalsOf, type Place } from '../../goals';
import { heightAt } from '../mountain/ground';
import { COLORS } from '../palette';
import { GLOW, Glows, GLOWS, type Glow } from './goal-glow';
import type { FeatureView, Scene } from './scene';

/** At most this many stars, only for places up to `SEEN` tiles away, and how often to look which places those are, in milliseconds. */
const MOST = 44, SEEN = 26, EVERY = 400;
/** Seconds that a star lives, at least and at most, its size in tiles from middle to tip, and how far it rises. */
const LIFE = [1.1, 2] as const, SIZE = [0.18, 0.34] as const, RISES = 0.3;
/** Right and down on the screen, along the ground. */
const RIGHT = { x: 0.7431, z: -0.6691 }, DOWN = { x: 0.6691, z: 0.7431 };

interface Star { x: number; y: number; z: number; age: number; life: number; size: number; turn: number; own: number }
const between = ([low, high]: readonly [number, number]) => low + Math.random() * (high - low);

/** A star with four thin points, pale in the middle of gold with a darker edge, so that it shows on light ground as well as on grass. */
function starShape(): THREE.BufferGeometry {
  const at: number[] = [], paint: number[] = [];
  for (const [size, waist, up, color] of [[1, 0.27, 0, COLORS.golds[0]], [0.86, 0.2, 0.01, COLORS.golds[1]], [0.66, 0.13, 0.02, COLORS.golds[3]]] as const) {
    const { r, g, b } = new THREE.Color(color), tip = (i: number) => { const a = i * Math.PI / 4, far = i % 2 ? waist : size; return [Math.sin(a) * far, Math.cos(a) * far, up]; };
    for (let i = 0; i < 8; i++) { at.push(0, 0, up, ...tip(i + 1), ...tip(i)); paint.push(r, g, b, r, g, b, r, g, b); }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(paint, 3));
  return shape;
}

function live(game: Game): Scene {
  const group = new THREE.Group(), stars = new THREE.InstancedMesh(starShape(), new THREE.MeshBasicMaterial({ vertexColors: true }), MOST);
  stars.count = 0; stars.frustumCulled = false; group.add(stars);
  // Only while Becca chooses: the look that the page asks for.
  const asked = () => { const name = (window as { marks?: string }).marks; return GLOWS.find(g => g === name); };
  const glows = Object.fromEntries(GLOWS.map(g => { const made = new Glows(g, MOST * 2); group.add(made.mesh); return [g, made]; })) as Record<Glow, Glows>;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  // They face the camera, which never turns.
  const facing = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ')), ahead = new THREE.Vector3(0, 0, 1).applyQuaternion(facing), axis = new THREE.Vector3(0, 0, 1);
  const spot = new THREE.Vector3(), turned = new THREE.Quaternion(), wide = new THREE.Vector3(), matrix = new THREE.Matrix4();
  let told: GoalsNews = { read: false, won: false }, places: Place[] = [], lookedAt = -Infinity;
  const shining = new Map<string, Star[]>();

  function look() {
    const { x, z } = game.position;
    places = told.read || told.guide ? goalsOf(game, told).flatMap(goal => (goal.done ? [] : goal.places())).filter(p => Math.hypot(p.x - x, p.z - z) < SEEN) : [];
  }
  /** Mostly around the edge, so that the thing itself stays clear. */
  function born({ x, z, wide, deep, tall, front = 0.3 }: Place, glow?: Glow): Star {
    const a = Math.random() * Math.PI * 2, far = 0.72 + Math.random() * 0.36, across = Math.sin(a) * far * wide / 2, down = Math.cos(a) * far * deep / 2;
    return {
      x: x + across * RIGHT.x + down * DOWN.x + ahead.x * front, y: heightAt(x, z) + 0.25 + Math.random() * tall + ahead.y * front, z: z + across * RIGHT.z + down * DOWN.z + ahead.z * front,
      age: 0, life: between(glow ? GLOW[glow].life : LIFE), size: between(glow ? GLOW[glow].size : SIZE), turn: (Math.random() - 0.5) * 0.5, own: Math.random(),
    };
  }

  return {
    group, grounded: true, early: true,
    welcome() { told = { read: false, won: false }; places = []; shining.clear(); lookedAt = -Infinity; },
    news(news) { told = news as GoalsNews; lookedAt = -Infinity; },
    frame(now, elapsed) {
      if (now - lookedAt > EVERY) { lookedAt = now; look(); }
      // While you are at a puzzle no new ones come, because you have found it and need to see it well.
      const quiet = document.body.classList.contains('at-garden'), seconds = Math.min(elapsed, 100) / 1000;
      const open = new Map(quiet ? [] : places.map(p => [`${Math.round(p.x)} ${Math.round(p.z)}`, p]));
      const glow = asked(), more = glow ? GLOW[glow].more : 1, life = glow ? GLOW[glow].life[0] : LIFE[0], most = glow ? MOST * 2 : MOST;
      let n = 0;
      for (const [key, place] of open) {
        const list = shining.get(key) ?? [];
        shining.set(key, list);
        // They come one by one, so that they never twinkle together.
        if (list.length < place.count * more && Math.random() < seconds * place.count * more / life) list.push(born(place, glow));
      }
      for (const [key, list] of shining) {
        for (let i = list.length - 1; i >= 0; i--) {
          const star = list[i]!, t = (star.age += seconds) / star.life;
          if (t >= 1) { list.splice(i, 1); continue; }
          if (n >= most) continue;
          const still = calm.matches;
          if (glow) {
            const s = star.own * 6.283, sway = still ? 0 : Math.sin(star.age * 1.3 + s) * (glow === 'petals' ? 0.16 : 0.09), rise = still ? 0 : glow === 'wisps' ? t * 0.5 : glow === 'petals' ? 0.35 - t * 0.55 : Math.sin(star.age * 0.9 + s * 2) * 0.12;
            const clear = Math.min(1, t * 5, (1 - t) * 4) * (glow === 'fireflies' ? 0.82 + 0.18 * Math.sin(star.age * 3 + s) : 1);
            glows[glow].put(n++, star.x + sway * RIGHT.x, star.y + rise, star.z + sway * RIGHT.z, star.size * (0.6 + 0.4 * Math.min(1, t * 4)), t, star.own, s + star.age * (star.own > 0.5 ? 0.9 : -0.9), clear);
            continue;
          }
          spot.set(star.x, star.y + (still ? 0 : t * RISES), star.z);
          turned.setFromAxisAngle(axis, star.turn * (still ? 1 : 1 + t * 1.5)).premultiply(facing);
          stars.setMatrixAt(n++, matrix.compose(spot, turned, wide.setScalar(Math.max(0.001, star.size * Math.sin(t * Math.PI)))));
        }
        if (!list.length && !open.has(key)) shining.delete(key);
      }
      for (const g of GLOWS) glows[g].done(g === glow ? n : 0);
      stars.count = glow ? 0 : n; stars.visible = stars.count > 0;
      if (stars.count) stars.instanceMatrix.needsUpdate = true;
    },
  };
}

export const goals = { live } satisfies FeatureView;
