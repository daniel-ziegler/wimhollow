// Draws the canoes: those that lie there, and those with someone in them, who sits on top and is just along for the ride. A white wave runs along at the bow, and foam drifts off behind.
import * as THREE from 'three';
import type { RideNews } from '../../../rules/features/canoe';
import { laneOf, lasts, ridingAt, type Ride } from '../../../rules/ride';
import type { Game } from '../../game';
import { canoeMark } from '../../goals';
import { placing } from '../../placing';
import { canoe as hull, SEAT } from '../canoe';
import { Batch } from '../ink';
import type { FeatureView, Scene } from './scene';
import { BLUE, PALE } from './wim';

const { sin, max, min, PI } = Math;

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

/** The canoe of light where a goal sends you with yours: how far away it still shows, in tiles, how clear it is and how much that comes and goes, and how close your own preview of it may be before it makes room. */
const MARK = { seen: 40, clear: 0.78, breathes: 0.14, room: 2.6 } as const;
/** In Wim's blue, like everything that shows where to go. */
function mark() {
  const shape = hull(), group = new THREE.Group(), colors = shape.getAttribute('color'), deep = new THREE.Color(BLUE), pale = new THREE.Color(PALE), at = new THREE.Color();
  // Its wood becomes light: deeper blue where it is dark, and pale where it is bright.
  for (let i = 0; i < colors.count; i++) { at.fromBufferAttribute(colors, i); at.lerpColors(deep, pale, min(1, (at.r + at.g + at.b) / 1.6)); colors.setXYZ(i, at.r, at.g, at.b); }
  const paint = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthFunc: THREE.LessEqualDepth });
  // First only how near it is, so that you don't see its own back through its front.
  const near = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ colorWrite: false })), light = new THREE.Mesh(shape, paint);
  near.renderOrder = 3; light.renderOrder = 3.1; group.add(near, light); group.visible = false;
  return { group, paint };
}

function live(game: Game): Scene {
  const group = new THREE.Group(), boats = new Batch(hull()), wakes = [wake()], sign = mark();
  group.add(sign.group, boats.group, wakes[0]!.mesh); wakes[0]!.mesh.visible = false;
  let rides: { who: number; ride: Ride; began: number }[] = [];
  return {
    group, grounded: true, early: true,
    welcome() { rides = []; },
    news(news) {
      const now = performance.now(), before = rides;
      rides = (news as { rides: readonly RideNews[] }).rides.map(([who, , from, off, x, z, ago, berth, fast]) => before.find(r => r.who === who) ?? { who, ride: { from, off, x, z, berth, fast }, began: now - ago });
      // The others see their friends a moment late, but a ride looks the same to everyone.
      for (const { who } of before) if (!rides.some(r => r.who === who)) { const person = game.people.get(who); if (person) person.pose = null; }
    },
    frame(now) {
      const to = canoeMark(game), { ghost } = placing, { x, z } = game.position;
      sign.group.visible = to !== null && Math.hypot(to.x - x, to.z - z) < MARK.seen && !(ghost?.item === 'canoe' && ghost.allowed && Math.hypot(ghost.x - to.x, ghost.z - to.z) < MARK.room);
      if (to && sign.group.visible) { sign.group.position.set(to.x, 0.02 + 0.02 * sin(now / 900), to.z); sign.group.rotation.y = to.way; sign.paint.opacity = MARK.clear + MARK.breathes * sin(now / 700); }
      const river = game.land.map.wild?.river, places: THREE.Matrix4[] = [];
      let used = 0;
      if (river) for (const { who, ride, began } of rides) {
        const person = game.people.get(who), lane = laneOf(river, ride.berth);
        if (!person || !lane) continue;
        const t = min((now - began) / 1000, lasts(lane, ride)), at = ridingAt(lane, ride, t), { canoe, sits, speed, turns } = at, fast = speed / 14, body = { x: at.x, z: at.z, facing: at.facing };
        if (who === game.you) game.carry(body); else { person.shown = body; person.walking = false; }
        // It rocks a little, and leans into the bends.
        const rocks = 0.035 * sin(t * 2.1) + 0.02 * sin(t * 3.7 + 1), leans = max(-0.2, min(0.2, -turns * 0.13)) + rocks * (0.4 + 0.6 * fast), bobs = 0.018 * sin(t * 4.3) * fast + 0.012 * sin(t * 1.9);
        const boat = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.035 * fast + 0.025 * sin(t * 3.1) * fast, canoe.way, leans, 'YXZ')).setPosition(canoe.x, bobs, canoe.z);
        places.push(boat);
        // They sit on the middle seat with a hand on each side, sway with the boat and look around now and then.
        const looks = 0.32 * sin(t * 0.55) * sin(t * 0.21 + 1);
        person.pose = {
          afloat: true, lift: at.y + (bobs + SEAT) * sits, drop: 2.5 * sits, turn: at.facing, twist: sits * looks, lean: sits * (0.03 * sin(t * 1.3) - 0.05 * fast), bend: 0,
          arms: [{ up: 0.3 * sits, out: 0.34 * sits }, { up: 0.3 * sits, out: 0.34 * sits }],
        };
        person.drawn = 0; person.empty = true;
        const w = wakes[used] ?? (wakes[used] = wake()); used++;
        if (!w.mesh.parent) group.add(w.mesh);
        w.mesh.visible = fast > 0.05; w.mesh.position.set(canoe.x, 0.02, canoe.z); w.mesh.rotation.y = canoe.way; w.uFast.value = min(1, fast * 1.4); w.uTime.value = t;
      }
      for (let i = used; i < wakes.length; i++) wakes[i]!.mesh.visible = false;
      boats.place(places);
    },
  };
}
export const canoe = {
  shapes: { canoe: { look: s => (s.ridden ? null : 'canoe'), draw: () => ({ solid: hull() }) } },
  live,
} satisfies FeatureView;
