// Draws the canoes: those that lie there, and those with someone in them, who sits on top and is just along for the ride. A white wave runs along at the bow, and foam drifts off behind.
import * as THREE from 'three';
import type { RideNews } from '../../../rules/features/canoe';
import { RIDE, laneOf, lasts, ridingAt, type Ride } from '../../../rules/ride';
import type { Game } from '../../game';
import { canoeMark } from '../../goals';
import { placing } from '../../placing';
import { canoe as hull, SEAT } from '../canoe';
import { Batch } from '../ink';
import type { FeatureView, Scene } from './scene';
import { BLUE, PALE } from './wim';

const { sin, max, min, PI } = Math;

/** Two arms of white water that open behind the bow, with a wake after them. They lie on the water, and `uFast` says how much of it there is, and `uWay` how far the boat has come. */
function wake() {
  const shape = new THREE.PlaneGeometry(4.4, 8.4, 1, 1).rotateX(-PI / 2).translate(0, 0, -2.2), uFast = { value: 0 }, uWay = { value: 0 }, uLight = { value: 1 };
  const paint = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uFast, uWay, uLight },
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: `varying vec2 vAt; uniform float uFast, uWay, uLight;
      float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
      // One lip of foam, lying at w from the middle: thin at the bow, fuller behind it, and then torn into shorter and shorter pieces until nothing is left. The pieces stay where they are in the water while the boat goes on.
      float lip(float x, float back, float s, float w, float much, float end, float seed) {
        float worn = smoothstep(.9, end, back), lies = w + (n(vec2(s*1.15, seed)) - .5)*.34*smoothstep(.5, 2.2, back);
        float wide = much*(.35 + .65*smoothstep(.1, 1.3, back))*(1. - .55*worn)*(.65 + .7*n(vec2(s*2.3, seed + 7.)));
        float left = smoothstep(worn*1.05 - .1, worn*1.05 + .06, n(vec2(s*1.7 + x*1.6, seed + 3.))*.7 + n(vec2(s*4.1, seed + 5.))*.3);
        return (1. - smoothstep(wide*.72, wide, abs(x - lies)))*left*step(back, end); }
      void main() { float back = 1.5 - vAt.y, x = abs(vAt.x), side = vAt.x < 0. ? 11. : 29., s = vAt.y + uWay; if (back < 0.) discard;
        // Close to the hull, and then off to both sides, farther the faster it goes.
        float arm = .1 + .42*(1. - exp(-back*1.5)) + max(0., back - 1.2)*.2, end = 1.6 + 4.6*uFast;
        float foam = lip(x, back, s, arm, .085, end, side), inner = lip(x, back - 1.1, s, arm*.62, .05, end - 1.4, side + 40.)*step(3., back);
        float a = max(foam*.9, inner*.6)*smoothstep(.0, .25, uFast); if (a < .02) discard;
        gl_FragColor = vec4(mix(vec3(.72, .93, .92), vec3(.95, .99, .98), step(.7, foam))*uLight, a); }`,
  });
  const mesh = new THREE.Mesh(shape, paint); mesh.renderOrder = 1.5; mesh.frustumCulled = false;
  return { mesh, uFast, uWay };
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

/** A friend who gets in comes there from as far as `most` tiles away in so many milliseconds. */
const STEPS = { most: 4, ms: 350 };
/** How the boat gives way under somebody who steps in or pushes off: how far it sinks, in tiles, and tips to their side, in radians, and for how many seconds it swings after that. lands: when they touch it, as a share of the time they take to get in. */
const GIVES = { sinks: 0.07, tips: 0.17, swings: 10, lands: 0.8, in: 1.5, out: 0.6 } as const;
/** From 0 up to 1 and down again in smaller and smaller swings, `since` seconds after the step. */
const sways = (since: number, long: number) => (since <= 0 || since >= long ? 0 : sin(since * GIVES.swings) * (1 - since / long) ** 2);
const smooth = (k: number) => k * k * (3 - 2 * k);
function live(game: Game): Scene {
  const group = new THREE.Group(), boats = new Batch(hull()), wakes = [wake()], sign = mark();
  group.add(sign.group, boats.group, wakes[0]!.mesh); wakes[0]!.mesh.visible = false;
  /** aside: how far from where the ride begins someone was shown just then. ends: until when a friend whose ride is over is still shown where it ended, because the news of their place is shown later. */
  let rides: { who: number; ride: Ride; began: number; aside?: { x: number; z: number; at: number }; ends?: number; /** Which way they are drawn. They turn to the boat, in it and out of it, and never within one picture. */ turn?: number }[] = [];
  return {
    group, grounded: true, early: true,
    welcome() { rides = []; },
    news(news) {
      const now = performance.now(), before = rides;
      rides = (news as { rides: readonly RideNews[] }).rides.map(([who, , from, off, x, z, ago, berth, fast]) => before.find(r => r.who === who && r.ends === undefined) ?? { who, ride: { from, off, x, z, berth, fast }, began: now - ago });
      // The others see their friends a moment late, but a ride looks the same to everyone.
      for (const old of before) if (!rides.some(r => r.who === old.who)) { if (old.who === game.you) { const me = game.people.get(old.who); if (me) me.pose = null; } else rides.push({ ...old, ends: old.ends ?? now + game.showsLate }); }
    },
    frame(now, elapsed) {
      const to = canoeMark(game), { ghost } = placing, { x, z } = game.position;
      sign.group.visible = to !== null && Math.hypot(to.x - x, to.z - z) < MARK.seen && !(ghost?.item === 'canoe' && ghost.allowed && Math.hypot(ghost.x - to.x, ghost.z - to.z) < MARK.room);
      if (to && sign.group.visible) { sign.group.position.set(to.x, 0.02 + 0.02 * sin(now / 900), to.z); sign.group.rotation.y = to.way; sign.paint.opacity = MARK.clear + MARK.breathes * sin(now / 700); }
      const river = game.land.map.wild?.river, places: THREE.Matrix4[] = [];
      let used = 0;
      for (const { who, ends } of rides) if (ends !== undefined && now >= ends) { const person = game.people.get(who); if (person) person.pose = null; }
      rides = rides.filter(r => r.ends === undefined || now < r.ends);
      if (river) for (const one of rides) {
        const { who, ride, began, ends } = one, person = game.people.get(who), lane = laneOf(river, ride.berth);
        if (!person || !lane) continue;
        const t = min((now - began) / 1000, lasts(lane, ride)), at = ridingAt(lane, ride, t), { canoe, sits, speed, turns } = at, fast = speed / 14, body = { x: at.x, z: at.z, facing: at.facing };
        const was = one.turn ?? person.pose?.turn ?? person.shown.facing;
        one.turn = was + Math.atan2(sin(at.facing - was), Math.cos(at.facing - was)) * (1 - Math.exp(-elapsed / 60));
        if (who === game.you) game.carry(body); else {
          // They get in from where they are shown, and not with a leap.
          if (!one.aside) { const x = person.shown.x - at.x, z = person.shown.z - at.z; one.aside = { ...(Math.hypot(x, z) < STEPS.most ? { x, z } : { x: 0, z: 0 }), at: now }; }
          const left = 1 - smooth(min(1, (now - one.aside.at) / STEPS.ms)); body.x += one.aside.x * left; body.z += one.aside.z * left;
          person.shown = body; person.walking = false;
        }
        // Somebody's weight on one side tips it there.
        const entered = sways(t - RIDE.in * GIVES.lands, GIVES.in), left = sways(t - (lasts(lane, ride) - RIDE.out), GIVES.out), step = left ? at : ride;
        const side = Math.sign((step.x - canoe.x) * Math.cos(canoe.way) - (step.z - canoe.z) * sin(canoe.way)), gives = entered + left;
        // It rocks a little, and leans into the bends.
        const rocks = 0.035 * sin(t * 2.1) + 0.02 * sin(t * 3.7 + 1), leans = max(-0.2, min(0.2, -turns * 0.13)) + rocks * (0.4 + 0.6 * fast) - side * GIVES.tips * gives, bobs = -GIVES.sinks * gives + 0.018 * sin(t * 4.3) * fast + 0.012 * sin(t * 1.9);
        const boat = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.035 * fast + 0.025 * sin(t * 3.1) * fast, canoe.way, leans, 'YXZ')).setPosition(canoe.x, bobs, canoe.z);
        if (ends === undefined) places.push(boat);
        // They sit on the middle seat with a hand on each side, sway with the boat and look around now and then.
        const looks = 0.32 * sin(t * 0.55) * sin(t * 0.21 + 1);
        person.pose = {
          afloat: true, lift: at.y + (bobs + SEAT) * sits, drop: 2.5 * sits, turn: one.turn, twist: sits * looks, lean: sits * (0.03 * sin(t * 1.3) - 0.05 * fast), bend: 0,
          arms: [{ up: 0.3 * sits, out: 0.34 * sits }, { up: 0.3 * sits, out: 0.34 * sits }],
        };
        person.drawn = 0; person.empty = true;
        const w = wakes[used] ?? (wakes[used] = wake()); used++;
        if (!w.mesh.parent) group.add(w.mesh);
        w.mesh.visible = fast > 0.05; w.mesh.position.set(canoe.x, 0.02, canoe.z); w.mesh.rotation.y = canoe.way; w.uFast.value = min(1, fast * 1.4); w.uWay.value = (w.uWay.value + speed * elapsed / 1000) % 400;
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
