// Draws the canoes: those that lie there, and those with someone in them, who sits, paddles and leans into the bends. A white wave runs along at the bow, and foam drifts off behind.
import * as THREE from 'three';
import type { RideNews } from '../../../rules/features/canoe';
import { laneOf, lasts, ridingAt, type Ride } from '../../../rules/ride';
import type { Game } from '../../game';
import { canoe as hull, paddle } from '../canoe';
import { Batch } from '../ink';
import type { FeatureView, Scene } from './scene';

const { sin, cos, max, min, PI } = Math;
/** Seconds for one stroke, and strokes on one side before the paddle changes over. */
const STROKE = 1.15, STROKES = 3;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Two arms of white water that open behind the bow, with a wake after them. They lie on the water, and `uFast` says how much of it there is. */
function wake() {
  const shape = new THREE.PlaneGeometry(4.4, 8.4, 1, 1).rotateX(-PI / 2).translate(0, 0, -2.2), uFast = { value: 0 }, uTime = { value: 0 }, uLight = { value: 1 };
  const paint = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uFast, uTime, uLight },
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: `varying vec2 vAt; uniform float uFast, uTime, uLight;
      float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
      void main() { float back = 1.5 - vAt.y, x = abs(vAt.x); if (back < 0.) discard;
        // Close to the hull, and then off to both sides.
        float arm = .1 + .42*(1. - exp(-back*1.5)) + max(0., back - 1.2)*.2, wide = .07 + back*.035, torn = n(vec2(vAt.x*4., vAt.y*2.2 + uTime*9.))*.65 + n(vec2(vAt.x*9., vAt.y*5. + uTime*14.))*.35;
        float line = (1. - smoothstep(wide*.4, wide, abs(x - arm)))*(1. - smoothstep(1.4, 5.6, back)), after = (1. - smoothstep(.1, .34 + back*.05, x))*smoothstep(2.9, 3.4, back)*(1. - smoothstep(4., 7.4, back))*.5;
        float a = smoothstep(.42, .6, max(line, after)*(.55 + torn*.75))*uFast; if (a < .02) discard;
        gl_FragColor = vec4(vec3(.93, .985, .97)*uLight, a*.88); }`,
  });
  const mesh = new THREE.Mesh(shape, paint); mesh.renderOrder = 1.5; mesh.frustumCulled = false;
  return { mesh, uFast, uTime };
}

function live(game: Game): Scene {
  const group = new THREE.Group(), boats = new Batch(hull()), paddles = new Batch(paddle()), wakes = [wake()];
  group.add(boats.group, paddles.group, wakes[0]!.mesh); wakes[0]!.mesh.visible = false;
  let rides: { who: number; ride: Ride; began: number }[] = [];
  return {
    group, grounded: true, early: true,
    welcome() { rides = []; },
    news(news) {
      const now = performance.now(), before = rides;
      rides = (news as { rides: readonly RideNews[] }).rides.map(([who, , from, off, x, z, ago]) => before.find(r => r.who === who) ?? { who, ride: { from, off, x, z }, began: now - ago });
      // The others see their friends a moment late, but a ride looks the same to everyone.
      for (const { who } of before) if (!rides.some(r => r.who === who)) { const person = game.people.get(who); if (person) person.pose = null; }
    },
    frame(now) {
      const river = game.land.map.wild?.river, lane = river && laneOf(river), places: THREE.Matrix4[] = [], held: THREE.Matrix4[] = [];
      let used = 0;
      if (lane) for (const { who, ride, began } of rides) {
        const person = game.people.get(who);
        if (!person) continue;
        const t = min((now - began) / 1000, lasts(lane, ride)), at = ridingAt(lane, ride, t), { canoe, sits, speed, turns } = at, fast = speed / 11, body = { x: at.x, z: at.z, facing: at.facing };
        if (who === game.you) game.carry(body); else { person.shown = body; person.walking = false; }
        // It rocks a little, and leans into the bends.
        const rocks = 0.035 * sin(t * 2.1) + 0.02 * sin(t * 3.7 + 1), leans = max(-0.2, min(0.2, -turns * 0.13)) + rocks * (0.4 + 0.6 * fast), bobs = 0.018 * sin(t * 4.3) * fast + 0.012 * sin(t * 1.9);
        const boat = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.035 * fast + 0.025 * sin(t * 3.1) * fast, canoe.way, leans, 'YXZ')).setPosition(canoe.x, bobs, canoe.z);
        places.push(boat);
        // Strokes on one side and then on the other. Each goes in at the front, back through the water, and forward through the air.
        const round = STROKE * STROKES * 2, k = (t % round) / round, side = k < 0.5 ? 1 : -1, near = min(1, abs1(k) * 9), beat = (t % STROKE) / STROKE * 2 * PI, swing = cos(beat), up = max(0, -sin(beat));
        person.pose = {
          afloat: true, lift: at.y + bobs * sits, drop: 8.5 * sits, turn: at.facing, twist: sits * side * near * 0.28 * swing, lean: sits * (0.1 + 0.09 * swing) + 0.12 * fast * sits, bend: 0,
          arms: [{ up: 0.72 * sits + (1 - sits) * 0.25, out: sits * (side < 0 ? 0.3 : 0.05) * near + 0.12 * swing * sits }, { up: 0.72 * sits + (1 - sits) * 0.25, out: sits * (side > 0 ? 0.3 : 0.05) * near + 0.12 * swing * sits }],
        };
        person.drawn = 0; person.empty = true;
        if (sits > 0.5) held.push(boat.clone().multiply(new THREE.Matrix4().compose(V(-side * (0.08 + 0.3 * near), 0.46 + 0.14 * up * near + (1 - near) * 0.12, 0.34 + 0.1 * swing), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.62 * swing * near, 0, -side * (0.52 + 0.55 * (1 - near)) - side * 0.18 * up, 'YXZ')), V(1, 1, 1))));
        const w = wakes[used] ?? (wakes[used] = wake()); used++;
        if (!w.mesh.parent) group.add(w.mesh);
        w.mesh.visible = fast > 0.05; w.mesh.position.set(canoe.x, 0.02, canoe.z); w.mesh.rotation.y = canoe.way; w.uFast.value = min(1, fast * 1.4); w.uTime.value = t;
      }
      for (let i = used; i < wakes.length; i++) wakes[i]!.mesh.visible = false;
      boats.place(places); paddles.place(held);
    },
  };
}
/** How far a share of the round is from the moments at which the paddle changes sides. */
const abs1 = (k: number) => { const half = (k * 2) % 1; return min(half, 1 - half); };

export const canoe = {
  shapes: { canoe: { look: s => (s.ridden ? null : 'canoe'), draw: () => ({ solid: hull() }) } },
  live,
} satisfies FeatureView;
