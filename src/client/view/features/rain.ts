// A rainy day: the rain itself, the marks where drops land, and people who splash about in the puddles. When it rains is in rules/rain.ts, how the light changes in sky.ts, and where puddles stand in puddles.ts.
import * as THREE from 'three';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { floorAt } from '../../../rules/spots';
import { inCave } from '../../old-puzzles';
import { SEEN_GLSL } from '../coast/line';
import { Batch, custom, ON_GROUND } from '../ink';
import { heightAt, HEIGHTS_GLSL, onSnow, snowfall, snowyAround } from '../mountain/ground';
import { pools, Puddles, type Puddle } from '../puddles';
import { bare, part } from '../shapes';
import { DRY_GLSL, isDry, SHELTER, shelter } from '../shelter';
import { PICTURE, SKY } from '../sky';
import type { FeatureView, Scene } from './scene';

/** How many streaks and marks there are for each tile of the picture's height, at most `most` of each. */
const STREAKS = { each: 26, most: 520 }, MARKS = { each: 22, most: 440 };
/** A puddle has rings of its own all the time, and pale drops. */
const WATER = 0xa6d6dc, PALE = 0xe2f6f8, SOFT = 0x7fbcc0;
/** Tiles walked between two splashes, and from which speed on feet throw more, in tiles a second. */
const STEP = { ground: 0.5, puddle: 0.42 }, FAST = 7;
/** One hop into a puddle: how long it takes in milliseconds, how high in the figure's units, and when feet leave the ground and land again. */
const HOP = { takes: 620, high: 8.5, up: 0.24, down: 0.72 };
/** How long the rain takes to go as you walk into a cave, in seconds. */
const FADES = 0.35;
/** Where about half of the ground around you is white, rain comes down as snow. from, to: how much of it has to be. turns: how long it takes to change as you walk there, in seconds. */
const SNOWS = { from: 0.4, to: 0.6, turns: 2.5 };
/** Someone hops into a puddle once, and again only after so long out of any, in milliseconds. So walking along its edge is no row of hops. */
const DRY_FOR = 900;
/** A step on wet ground: how far ahead of the middle and to the side the foot comes down, in tiles, how wide its ring gets, how much bigger its drops are than others, and how much of the walking speed they take along. */
const FOOT = { ahead: 0.3, side: 0.12, ring: 0.13, drops: 1.9, along: 0.55 };

const clamp = (v: number) => Math.max(0, Math.min(1, v)), smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
interface Drop { x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number; floor: number }
interface Ring { x: number; y: number; z: number; age: number; lasts: number; wide: number; small: boolean }
interface Feet { x: number; z: number; walked: number; out: number; hop: number; landed: boolean; left: boolean }

/** Flat cards, one for each copy, that a shader puts in their places. */
function cards(most: number) {
  const card = new THREE.PlaneGeometry(1, 1), shape = new THREE.InstancedBufferGeometry(), own = new Float32Array(most * 4);
  for (let i = 0; i < own.length; i++) own[i] = Math.random();
  shape.index = card.index; shape.setAttribute('position', card.getAttribute('position')); shape.setAttribute('aOwn', new THREE.InstancedBufferAttribute(own, 4)); shape.instanceCount = 0;
  return shape;
}
/** uAt: the middle of the picture. uWide: how many tiles it shows across and up. */
const SHARED = /* glsl */`in vec4 aOwn; uniform float uRain, uSeconds; uniform vec3 uAt, uAcross, uUpward; uniform vec2 uWide;
/** The place nearest to the middle that a point has which comes again after each picture's width. So it stays where it is in the world while people walk. */
vec2 around(vec2 own, vec2 middle, vec2 wide) { return middle + (fract(own - middle/wide + .5) - .5)*wide; }`;

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), puddles = new Puddles(() => game.land), feet = new Map<number, Feet>();
  const uniforms = { ...PICTURE, ...SHELTER, uRain: { value: 0 }, uSeconds: { value: 0 }, uPale: { value: new THREE.Color(PALE) } };
  // Thin lines across the whole picture, all slanted one way. Two sorts: long ones close by, and short faint ones further off.
  const streaks = new THREE.Mesh(cards(STREAKS.most), custom(/* glsl */`${SHARED} out vec2 vAt; out vec3 vPlace; flat out float vStrong;
void main() { float close = step(.62, aOwn.z), fast = mix(15., 21., close)*(.92 + .16*aOwn.w); vec2 wide = uWide + 3., middle = vec2(dot(uAt, uAcross), dot(uAt, uUpward));
  float fell = uSeconds*fast; vec2 p = around(vec2(aOwn.x - fell*.17/wide.x, aOwn.y - fell/wide.y), middle, wide), size = mix(vec2(.02, .5), vec2(.03, .95), close)*(uWide.y/16.*.5 + .5); size.y *= .75 + .5*aOwn.w;
  vStrong = mix(.3, .5, close)*smoothstep(aOwn.w*.8, aOwn.w*.8 + .2, uRain); vAt = position.xy; vec2 way = normalize(vec2(.17, 1.)), d = position.x*size.x*vec2(way.y, -way.x) + position.y*size.y*way;
  vec3 w = uAcross*(p.x + d.x) + uUpward*(p.y + d.y) + (uAt - uAcross*middle.x - uUpward*middle.y); vPlace = w; gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.); }`,
  /* glsl */`in vec2 vAt; in vec3 vPlace; flat in float vStrong; uniform vec3 uPale, uAcross, uUpward; ${DRY_GLSL}
/** Whether the camera sees the inside of a dry room there, at any height from its floor to its roof. */
bool inside() { if (uDryHigh <= 0.) return false; vec3 v = cross(uAcross, uUpward); vec2 low = vPlace.xz - v.xz*(vPlace.y - uDryBox.w)/v.y, rise = v.xz*uDryHigh/v.y; for (int i = 0; i < 9; i++) if (isDry(low + rise*float(i)/8.)) return true; return false; }
void main() { float a = vStrong*smoothstep(-.5, .1, -vAt.y)*step(abs(vAt.x), .5); if (a < .01 || inside()) discard; o = vec4(screen(uPale*mix(vec3(1.), uTint*1.25, .55)), a); }`,
  uniforms, { transparent: true, depthWrite: false, depthTest: false }));
  // Where drops land: a ring that grows on water, and three small drops that jump up from the ground.
  // What the camera sees there decides which: the sea lies lower than the ground, and the rocks of the shore get drops as the ground does. The rings on the sea are a second mesh, which the rocks in front of it hide.
  const splashes = cards(MARKS.most), marked = (sea: boolean) => new THREE.Mesh(splashes, custom(/* glsl */`${HEIGHTS_GLSL}${SHARED}${SEEN_GLSL}${DRY_GLSL} uniform vec4 uPuddles[${SKY.uPuddles.value.length}]; uniform float uWet; out vec2 vAt; flat out float vAge, vWater, vShow, vOwn;
void main() { float beat = uSeconds/.62 + aOwn.z*7., turn = floor(beat), wide = max(uWide.x, uWide.y*1.6) + 4.; vAge = fract(beat); vOwn = aOwn.w; vec2 own = fract(aOwn.xy + turn*vec2(.7548, .5698)), across = normalize(uAcross.xz), down = vec2(-across.y, across.x);
  // Every other one near the middle of a puddle, if this turn has one there, so that puddles are never still.
  vec2 box = vec2(uWide.x + 3., uWide.y*1.6 + 3.), middle = vec2(dot(uAt.xz, across), dot(uAt.xz, down)), q = around(own, middle, box), p = across*q.x + down*q.y;
  int k = int(fract(aOwn.w*13. + turn*.618)*52.); vec4 u = k < ${SKY.uPuddles.value.length} ? uPuddles[k] : vec4(0.); if (u.z > 0. && uWet > .5) { float a = own.x*6.283, b = a + u.w*6.283; p = u.xy + vec2(cos(a), sin(a))*sqrt(own.y)*max(.04, u.z*smoothstep(0., .8, uWet)*(1. + .16*sin(b*2.) + .1*sin(b*3. + u.w*17.) + .05*sin(b*5. + u.w*31.)) - .26); }
  float shore = texture(uMap, (p - uMapBox.xy)*uMapBox.zw).a*8. - 4.; bool pool = u.z > 0. && uWet > .5; vec4 there = pool ? vec4(0.) : seen(p); bool atSea = there.x > 1.5, ground = there.x < .5;
  // A ring needs water all around it, so none lie across a bank.
  vWater = (ground && shore < -.1) || pool || atSea ? 1. : 0.; vShow = smoothstep(aOwn.z*.85, aOwn.z*.85 + .15, uRain)*(isDry(p) || there.x > 2.5 || (ground && !pool && shore > -.34 && shore < .15) ? 0. : 1.)*(atSea == ${sea} ? 1. : 0.); vAt = position.xy*2.;
  vec3 w = atSea ? there.yzw + vec3(0., .03, 0.) : vec3(p.x, standsOn(p) + .02, p.y); float r = pool ? .2 : .26; if (vWater > .5) w.xz += (across*vAt.x + down*vAt.y)*r; else w += (uAcross*vAt.x + uUpward*(vAt.y + .67))*.14; gl_Position = vShow < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix*viewMatrix*vec4(w, 1.); }`,
  /* glsl */`in vec2 vAt; flat in float vAge, vWater, vShow, vOwn; uniform vec3 uPale; void main() { if (vShow < .01) discard; float a;
  if (vWater > .5) { float l = length(vAt); a = smoothstep(.11, .05, abs(l - (.15 + .75*vAge)))*(1. - vAge)*.8; }
  else { float t = vAge*1.7; if (t > 1.) discard; a = 0.; for (int i = -1; i < 2; i++) { vec2 at = vec2(float(i)*(.25 + .5*t), -.72 + (i == 0 ? 4.9 : 4.)*t*(1. - t)*(.8 + .4*vOwn)); a = max(a, smoothstep(.17, .11, length((vAt - at)*vec2(1.15, .85)))); } a *= .62*(1. - t*t); }
  a *= vShow; if (a < .02) discard; o = vec4(screen(uPale*mix(vec3(1.), uTint*1.25, .5)), a); }`,
  uniforms, { ...ON_GROUND, depthTest: sea, transparent: true, side: THREE.DoubleSide })), marks = marked(false), onSea = marked(true);
  for (const mesh of [streaks, marks, onSea]) { mesh.frustumCulled = false; mesh.visible = false; }
  marks.renderOrder = onSea.renderOrder = 2; streaks.renderOrder = 40;
  const ball = () => new THREE.SphereGeometry(1, 9, 7), drops = new Batch(bare(part(ball(), WATER)), true), hoop = (thick: number, color: number) => new Batch(bare(part(new THREE.TorusGeometry(1, thick, 5, 40).rotateX(Math.PI / 2).scale(1, 0.3, 1), color)), true), rings = hoop(0.04, WATER), small = hoop(0.1, SOFT);
  group.add(streaks, marks, onSea, drops.group, rings.group, small.group);
  let flying: Drop[] = [], growing: Ring[] = [], open = 1, was: { x: number; z: number } | null = null;
  const place = (x: number, y: number, z: number, size: number, tall = size) => new THREE.Matrix4().makeScale(size, tall, size).setPosition(x, y, z);

  /** Water jumps up around someone's feet. way: where they go, or null for all around. big: from 0 to 1. */
  function splash(x: number, z: number, way: number | null, big: number, wide = 1, along = { x: 0, z: 0 }) {
    const y = heightAt(x, z), many = Math.round(3 + 19 * big);
    for (let i = 0; i < many; i++) {
      const a = way === null ? i / many * 6.283 + Math.random() * 0.4 : way + (Math.random() - 0.5) * 3.6, out = (0.55 + 1.35 * big) * (0.55 + 0.6 * Math.random()), from = 0.06 + 0.16 * big;
      flying.push({ x: x + Math.sin(a) * from, y: y + 0.04, z: z + Math.cos(a) * from, vx: Math.sin(a) * out + along.x, vy: 1.1 + 2.5 * big * (0.55 + 0.55 * Math.random()), vz: Math.cos(a) * out + along.z, size: wide * (0.016 + 0.026 * big * (0.4 + Math.random() * 0.8)), floor: y });
    }
  }
  /** How wide a ring gets, so that it ends about where the water does. */
  const reach = (pool: Puddle, x: number, z: number) => Math.max(0.12, pool.r * 0.92 - Math.hypot(x - pool.x, z - pool.z));
  const ring = (x: number, z: number, wide: number, lasts = 0.75, small = false) => growing.push({ small, x, y: heightAt(x, z) + 0.03, z, age: 0, lasts, wide });

  // The land that is drawn last sets it, as with `under` in bits.ts.
  pools.strike = (x, z, big) => { const pool = SKY.uWet.value > 0.35 && !inCave(game) ? puddles.at(x, z) : null; if (!pool) return false; splash(x, z, null, big); ring(x, z, reach(pool, x, z), 0.85); ring(x, z, reach(pool, x, z) * 0.6, 0.65); return true; };

  return {
    group, early: true, grounded: true,
    welcome() { puddles.forget(); feet.clear(); flying = []; growing = []; },
    onLand() { puddles.forget(); },
    frame(now, elapsed) {
      const s = Math.min(elapsed, 100) / 1000, me = game.me?.shown, within = inCave(game);
      // No rain and no puddles under the ground. It fades as the dark around the room does.
      open = clamp(open + (within ? -1 : 1) * s / FADES);
      if (me && SKY.uRain.value > 0) {
        const white = smooth(SNOWS.from, SNOWS.to, snowyAround(me.x, me.z)), step = was && Math.hypot(was.x - me.x, was.z - me.z) < 8 ? s / SNOWS.turns : 1;
        snowfall.much += Math.max(-step, Math.min(step, white - snowfall.much)); was = { x: me.x, z: me.z };
      } else { snowfall.much = 0; was = null; }
      const rain = SKY.uRain.value * open * (1 - snowfall.much), wet = within ? 0 : SKY.uWet.value;
      uniforms.uRain.value = rain;
      if (me) shelter(game.land, me);
      streaks.visible = marks.visible = onSea.visible = rain > 0.01;
      const { uAt: { value: at }, uWide: { value: { x: wide, y: tall } } } = PICTURE, room = Math.sqrt(Math.min(2.2, wide / tall) / 1.6);
      streaks.geometry.instanceCount = Math.min(STREAKS.most, Math.round(STREAKS.each * 16 * room)); splashes.instanceCount = Math.min(MARKS.most, Math.round(MARKS.each * tall * room));
      if (me && wet > 0) puddles.frame(at.x, at.z, Math.hypot(wide, tall * 1.6) / 2, now);
      uniforms.uSeconds.value = (now / 1000) % 3600;
      if (wet > 0.35) for (const person of game.people.values()) {
        const { x, z } = person.shown, pool = puddles.at(x, z), before = feet.get(person.id);
        const own: Feet = before && Math.hypot(before.x - x, before.z - z) < 2 ? before : { x, z, walked: 0, out: pool ? 0 : DRY_FOR, hop: -Infinity, landed: true, left: false };
        feet.set(person.id, own);
        const dx = x - own.x, dz = z - own.z, went = Math.hypot(dx, dz), speed = went / Math.max(s, 0.001), way = went > 0.001 ? Math.atan2(dx, dz) : null, dry = game.land.map.wild ? game.land.map.wild.shore(x, z) > 0.1 && !onSnow(x, z) : true, inHouse = isDry(x, z) || floorAt(game.land.on(person.shown.story ?? 0), person.shown) !== undefined, free = !fight.busy(person.id, now) && !person.pose?.afloat && !person.pose?.lie && !fight.isDown;
        own.walked += went; own.x = x; own.z = z;
        const begin = () => { own.hop = now; own.landed = false; };
        // Someone who comes to a puddle jumps right in, once. The push off is heard too, because whoever walks straight through a small one lands behind it.
        if (pool && free && speed < FAST && own.out >= DRY_FOR) { begin(); splash(x, z, null, 0.3); fight.note({ t: 'splash', who: person.id, big: 0.3 }); }
        // Counted in pictures drawn, so that a picture that takes long doesn't make them hop again.
        own.out = pool ? 0 : own.out + s * 1000;
        const t = (now - own.hop) / HOP.takes;
        if (t < 1 && free) {
          const pose = person.pose, air = clamp((t - HOP.up) / (HOP.down - HOP.up)), up = t > HOP.up && t < HOP.down ? 4 * air * (1 - air) : 0, squat = Math.max(smooth(0, HOP.up * 0.7, t) * (1 - smooth(HOP.up * 0.7, HOP.up + 0.05, t)), smooth(HOP.down - 0.03, HOP.down + 0.05, t) * (1 - smooth(HOP.down + 0.07, 1, t))), wave = smooth(HOP.up * 0.6, HOP.up + 0.12, t) * (1 - smooth(HOP.down, 1, t));
          person.pose = { ...pose, hop: (pose?.hop ?? 0) + HOP.high * up, drop: (pose?.drop ?? 0) + 3.2 * squat, lean: (pose?.lean ?? 0) + 0.14 * squat, arms: [{ up: Math.max(pose?.arms?.[0].up ?? 0, 0.95 * wave), out: Math.max(pose?.arms?.[0].out ?? 0, 0.8 * wave) }, { up: Math.max(pose?.arms?.[1].up ?? 0, 0.95 * wave), out: Math.max(pose?.arms?.[1].out ?? 0, 0.8 * wave) }] };
        }
        if (!own.landed && t >= HOP.down) {
          own.landed = true; own.walked = 0;
          if (pool) { splash(x, z, null, 1); ring(x, z, reach(pool, x, z), 0.85); ring(x, z, reach(pool, x, z) * 0.6, 0.65); fight.note({ t: 'splash', who: person.id, big: 1 }); }
        }
        else if (dry && !inHouse && own.landed && way !== null && own.walked > (pool ? STEP.puddle : STEP.ground)) {
          own.walked = 0;
          const fast = speed > FAST;
          if (pool) {
            const big = fast ? 0.9 : 0.42;
            splash(x, z, fast ? way : null, big); ring(x, z, reach(pool, x, z) * (fast ? 1 : 0.7)); fight.note({ t: 'splash', who: person.id, big: fast ? 0.8 : 0.3 });
          } else {
            // The foot that comes down now, left and right in turn, throws up a little water from the wet grass.
            own.left = !own.left;
            const side = own.left ? FOOT.side : -FOOT.side, fx = x + Math.sin(way) * FOOT.ahead + Math.cos(way) * side, fz = z + Math.cos(way) * FOOT.ahead - Math.sin(way) * side;
            const along = Math.min(speed, FAST) * FOOT.along;
            splash(fx, fz, null, fast ? 0.42 : 0.24, FOOT.drops, { x: Math.sin(way) * along, z: Math.cos(way) * along }); ring(fx, fz, FOOT.ring * (fast ? 1.4 : 1), 0.3, true);
          }
        }
      }
      for (const d of flying) { d.vy -= 11 * s; d.x += d.vx * s; d.y += d.vy * s; d.z += d.vz * s; }
      flying = flying.filter(d => d.y > d.floor).slice(-240);
      for (const r of growing) r.age += s;
      growing = growing.filter(r => r.age < r.lasts);
      drops.place(flying.map(d => place(d.x, d.y, d.z, d.size, d.size * 1.3)));
      const grown = (r: Ring) => { const t = r.age / r.lasts, w = 0.06 + r.wide * (1 - (1 - t) ** 2); return new THREE.Matrix4().makeScale(w, 1 - t, w).setPosition(r.x, r.y, r.z); };
      rings.place(growing.filter(r => !r.small).map(grown)); small.place(growing.filter(r => r.small).map(grown));
      for (const id of feet.keys()) if (!game.people.has(id)) feet.delete(id);
    },
  };
}

export const rain = { live } satisfies FeatureView;
