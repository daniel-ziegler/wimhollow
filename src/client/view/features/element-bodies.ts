// What an element does to the enemy that has it, in place of a count: a fire behind it that grows with each step and burns faster in the wind, light that swells in it until it flashes, and dark that closes in on it over the ground.
// Only one element shows on each, and only what something of yours put there (on-foes.ts). The body itself is painted by pack/worn.ts, and the small signs over the heads are ui/features/stack-marks.ts.
// All enemies together are two calls to the graphics chip: one for what stands behind them, so that it never covers a face, and one for the ground.
import * as THREE from 'three';
import { FLASH } from '../../../rules/element-verbs';
import type { Element } from '../../../rules/patchwork';
import { NOISE } from '../flames';

/** On trial in the lab (/?test=element-bodies). Without it an element only shows on a body once it is full. */
/** stays: for so long after your last hit, in milliseconds. */
export const BODIES = { on: false, stays: 6000 };
const KINDS: Partial<Record<Element, number>> = { fire: 0, radiance: 1, shadow: 2 };
export const hasBody = (element: Element) => KINDS[element] !== undefined;
const MOST = 32;
/** How fast each grows and goes, in milliseconds, and how much it jumps when another step comes. */
const PACE = { grows: 170, goes: 260, jumps: 0.2, settles: 300 };

interface Has { readonly element: Element; readonly many: number; readonly most: number; readonly until: number; readonly level: number; readonly came: number; readonly hot?: number | undefined; /** Glow that has no most (rules/element-tricks.ts): how much of it there is, from 0 to 1. It shows without the trial of this file. */ readonly glow?: number | undefined }
interface Stands { readonly x: number; readonly y: number; readonly z: number; /** In tiles. */ readonly tall: number; readonly wide: number; /** How clear, from 0 to 1. */ readonly much: number }
interface One { of: number; part: number; there: number; wind: number; /** How many times as large, for a fire that gets hotter. */ size: number; beat: number; came: number; seen: boolean; at: Stands; /** When its light last went off, and how strongly. */ flared: number; strong: number }

/** How far along it is, from 0 to 1. Glow goes on beyond its full stacks, to where it flashes. */
const partOf = (h: Has) => { if (h.glow !== undefined) return h.glow; const full = Math.min(1, h.many / h.most); return h.element === 'radiance' && FLASH.on ? 0.5 * full + 0.5 * Math.min(1, Math.max(0, h.level - 1) / (FLASH.every - 1)) : h.element === 'shadow' ? full ** 0.6 : full; };
/** How large and quick a fire is that gets hotter by itself (rules/base-elements.ts), from its first moment to its hottest. */
const HEATS = { from: 0.5, to: 1.7, quick: 0.8 };

// Each one says where it stands, and then: which kind, how far along, how clear, and a number of its own; and its own clock, how much wind, and how large.
const HEAD = /* glsl */`attribute vec4 aHow; attribute vec4 aAlso; varying vec4 vHow, vAlso; varying vec2 vAt;`;
const PASS = 'vHow = aHow; vAlso = aAlso;';
/** What stands behind: a flame, or light. */
const BEHIND = /* glsl */`precision highp float; varying vec4 vHow, vAlso; varying vec2 vAt; ${NOISE}
void main() {
  float part = vHow.y, seed = vHow.w*7.3, t = vAlso.x, wind = vAlso.y, x = vAt.x, y = vAt.y; vec4 c = vec4(0.);
  if (vHow.x < .5) {
    // One flame that ends in a tall tip with smaller ones at its sides, which lick up one after the other. It sways as a whole.
    x += .2*y*sin(y*5.2 - t*2.6 + seed) + (ns(vec2(y*1.6 - t*1.1, seed)) - .5)*.5*y + wind*.25*y*y*sin(t*1.7 + seed);
    float torn = fb(vec2(x*2.4 + seed, y*1.9 - t*1.6)) - .5, in1 = -1.;
    for (int i = 0; i < 3; i++) {
      float n = float(i), at = n < .5 ? .06*sin(t*.9 + seed) : (n < 1.5 ? -.42 : .4) + .07*sin(t*1.2 + n*2.4 + seed), high = (n < .5 ? .84 : .56) + .1*sin(t*(1.5 + .3*n) + n*2.1 + seed), up = y/high, wide = (n < .5 ? .56 : .36)*pow(max(0., 1. - up), 1.35)*(.8 + 1.5*up);
      in1 = max(in1, wide - abs(x - at*(1. - .25*up) + (n < .5 ? 0. : .09*sin(y*6. - t*3.1 + n*2.)*up)));
    }
    in1 += torn*(.14 + .2*y)*smoothstep(1., .75, y) - smoothstep(.86, 1., y)*.3;
    if (in1 > 0.) {
      float deep = in1*1.15 - .12*y + .16*(ns(vec2(x*4. + seed, y*3. - t*2.4)) - .5) + .05*wind;
      vec3 body = deep > .25 ? vec3(1., .97, .78) : deep > .12 ? vec3(1., .86, .38) : deep > .04 ? vec3(1., .6, .16) : vec3(.9, .3, .1);
      c = vec4(body, 1.)*smoothstep(0., .02, in1)*smoothstep(0., .16, y);
    }
    // Its light in the air around it, softly.
    float shine = .26*(.5 + .5*part)*exp(-2.6*dot(vec2(x, (y - .35)*1.3), vec2(x, (y - .35)*1.3)))*smoothstep(1., .55, length(vec2(x, y*.9 - .3)))*smoothstep(0., .2, y); c += vec4(vec3(1., .55, .18)*shine, shine*.7)*(1. - c.a);
  } else {
    // Light that comes out from behind it in uneven beams, wider and longer the more there is.
    vec2 q = vec2(x, y - .3); float r = length(q), a = atan(q.x, q.y), swell = .5 + .5*sin(t), reach = (.42 + .26*part)*(1. + .12*part*swell);
    float beams = ns(vec2(a*2.6 + seed, t*.13 + seed))*.6 + ns(vec2(a*6.1 - seed, t*.21))*.4; beams = smoothstep(.34, .74, beams);
    float soft = pow(max(0., 1. - r/reach), 1.7), ray = beams*pow(max(0., 1. - r/(reach*1.08)), .9)*(.25 + .75*part), o = (soft*(.4 + .6*part) + (.62 + .4*part*part)*ray)*smoothstep(0., .22, y)*(.8 + .2*swell);
    o = min(.92, o); c = vec4(mix(vec3(1., .78, .3), vec3(1., .96, .8), smoothstep(.35, .95, o))*o, o*.85);
  }
  c *= vHow.z; if (c.a + c.r < .008) discard; gl_FragColor = c;
}`;
/** What lies on the ground: the light of both, and the dark. */
const GROUND = /* glsl */`precision highp float; varying vec4 vHow, vAlso; varying vec2 vAt; ${NOISE}
void main() {
  float part = vHow.y, seed = vHow.w*7.3, t = vAlso.x, r = length(vAt); vec2 way = vAt/max(r, .001); vec4 c = vec4(0.);
  if (vHow.x < 1.5) {
    float flick = vHow.x < .5 ? .85 + .3*(ns(vec2(t*1.3, seed)) - .5) : .8 + .2*sin(t), edge = .62 + .5*ns(way*1.7 + seed + t*.08), o = pow(max(0., 1. - r/edge), 1.4)*flick*(.14 + .3*part);
    c = vHow.x < .5 ? vec4(vec3(1., .5, .14)*o, o*.7) : vec4(vec3(1., .86, .45)*o, o*.75);
  } else {
    // Fingers of dark reach in from outside, thin out there and wide where they have come from, until they meet under its feet.
    float a = atan(way.x, way.y), turn = a + .9*(r - .3) + .35*(ns(vec2(r*3., seed + t*.25)) - .5), slot = turn/6.28318*7., k = abs(fract(slot) - .5)*2., own = ns(vec2(floor(slot)*3.1 + seed, 4.));
    float inner = mix(.8, .02, part) + .16*(own - .5)*(1. - part), from = (r - inner)/max(.05, .95 - inner), wide = mix(.12, 1.25, clamp(from*(1. + part), 0., 1.))*(.55 + .6*part), n = fb(vAt*3.2 + vec2(seed, -t*.3));
    float in1 = min((wide - k)*.5, from*.5) + .28*(n - .5), fade = smoothstep(1., .6, r + .22*(n - .5));
    if (in1 > 0.) c = vec4(in1 > .09 ? vec3(.07, .03, .15) : in1 > .045 ? vec3(.36, .13, .6) : vec3(.74, .42, .95), 1.)*fade*smoothstep(.15, .9, part)*.88*smoothstep(0., .02, in1);
  }
  c *= vHow.z; if (c.a + c.r < .008) discard; gl_FragColor = c;
}`;
const LAYS = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;

export class ElementBodies {
  readonly group = new THREE.Group();
  private readonly ones = new Map<number, One>();
  private readonly behind; private readonly ground;
  constructor() {
    const make = (shape: THREE.BufferGeometry, place: string, fragmentShader: string, order: number) => {
      const how = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4), also = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); shape.setAttribute('aHow', how); shape.setAttribute('aAlso', also);
      const mesh = new THREE.InstancedMesh(shape, new THREE.ShaderMaterial({ ...LAYS, vertexShader: `${HEAD} void main() { ${PASS} ${place} }`, fragmentShader }), MOST);
      mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; mesh.renderOrder = order; this.group.add(mesh); return { mesh, how, also };
    };
    // It stands upright and turns to the camera, a little further away than the enemy.
    this.behind = make(new THREE.PlaneGeometry(2, 1).translate(0, 0.5, 0), `vAt = position.xy; vec4 w = modelMatrix*instanceMatrix*vec4(0., 0., 0., 1.); vec3 side = vec3(viewMatrix[0][0], 0., viewMatrix[2][0]), off = -normalize(vec3(viewMatrix[0][2], 0., viewMatrix[2][2]));
      w.xyz += off*aAlso.w + normalize(side)*position.x*aAlso.z; w.y += position.y*length(instanceMatrix[1].xyz); gl_Position = projectionMatrix*viewMatrix*w;`, BEHIND, 2);
    this.ground = make(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), 'vAt = position.xz; gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position, 1.);', GROUND, 1);
  }
  clear() { this.ones.clear(); }
  /** The light of this one goes off: for a moment its beams reach much further, the more so the more Glow it has. */
  flare(id: number, now: number) { const one = this.ones.get(id); if (one?.of === 1) { one.flared = now; one.strong = one.part; } }
  /** Says in each picture what this enemy has, or nothing, and where it stands. */
  tell(id: number, has: Has | undefined, wind: number, at: Stands, elapsedMs: number) {
    const of = has && (BODIES.on || has.glow !== undefined) ? KINDS[has.element] : undefined; let one = this.ones.get(id);
    if (of === undefined) { if (one) { one.at = at; one.seen = true; this.moves(one, 0, one.part, 0, elapsedMs); } return; }
    if (!one || one.of !== of) this.ones.set(id, one = { of, part: 0, there: 0, wind: 0, size: has!.hot === undefined ? 1 : HEATS.from, beat: 0, came: 0, seen: true, at, flared: -1e9, strong: 0 });
    one.at = at; one.seen = true; one.came = has!.came; const { hot } = has!; one.size += ((hot === undefined ? 1 : HEATS.from + (HEATS.to - HEATS.from) * hot) - one.size) * (1 - Math.exp(-Math.min(100, elapsedMs) / PACE.settles)); this.moves(one, 1, partOf(has!), Math.max(wind, (hot ?? 0) * HEATS.quick), elapsedMs);
  }
  private moves(one: One, there: number, part: number, wind: number, elapsedMs: number) {
    const ms = Math.min(100, elapsedMs), to = (from: number, until: number, takes: number) => from + (until - from) * (1 - Math.exp(-ms / takes));
    one.there = to(one.there, there, there ? PACE.grows : PACE.goes); one.part = to(one.part, part, PACE.grows); one.wind = to(one.wind, wind, PACE.grows);
    // Everything runs on a clock of its own, so that it speeds up without a jump: fire in the wind, and light the closer it is to its flash.
    one.beat += ms / 1000 * (one.of === 0 ? 1.5 + 1.9 * one.wind : one.of === 1 ? 2.4 + 9 * one.part ** 3 : 1);
  }
  frame(now: number, elapsedMs: number) {
    let n = 0;
    for (const [id, one] of this.ones) {
      // Whoever is gone takes it along.
      if (!one.seen) this.moves(one, 0, one.part, 0, elapsedMs); one.seen = false;
      if (one.there < 0.02) { this.ones.delete(id); continue; }
      if (n >= MOST) continue;
      const { at, part, of } = one, jump = 1 + PACE.jumps * Math.max(0, 1 - (now - one.came) / PACE.settles), clear = one.there * at.much, burst = FLARES.most * one.strong * flareAt(now - one.flared), wide = at.wide, high = of === 0 ? at.tall * (0.85 + 0.75 * part) * (0.7 + 0.3 * one.there) * jump * one.size * (1 + 0.05 * one.wind) : at.tall * (1.3 + 0.6 * part) * (1 + burst) * jump;
      const set = (to: { mesh: THREE.InstancedMesh; how: THREE.InstancedBufferAttribute; also: THREE.InstancedBufferAttribute }, sx: number, sy: number, y: number) => { to.mesh.setMatrixAt(n, AT.makeScale(sx, sy, sx).setPosition(at.x, at.y + y, at.z)); to.how.setXYZW(n, of, part, clear, id % 13); };
      set(this.behind, 1, of === 2 ? 0 : high, 0); this.behind.also.setXYZW(n, one.beat, one.wind, of === 0 ? wide * (1.05 + 0.7 * part) * (0.4 + 0.6 * one.size) : wide * (1.9 + 1.1 * part) * (1 + burst) * jump, wide * (0.5 + 0.12 * Math.min(3, wide)));
      const reach = wide * (of === 2 ? 1.3 + 0.55 * part : 1.7 + 0.9 * part) * jump * (1 + 0.5 * burst); set(this.ground, reach, 1, 0.045); this.ground.also.setXYZW(n, one.beat, one.wind, 0, 0);
      n++;
    }
    for (const { mesh, how, also } of [this.behind, this.ground]) { mesh.count = n; mesh.visible = n > 0; if (n) mesh.instanceMatrix.needsUpdate = how.needsUpdate = also.needsUpdate = true; }
  }
}
const AT = new THREE.Matrix4();
/** How much further beams reach as they go off, and how fast they come and go, in milliseconds. */
const FLARES = { most: 0.9, opens: 70, goes: 320 };
const flareAt = (t: number) => (t < 0 || t > FLARES.opens + FLARES.goes ? 0 : t < FLARES.opens ? t / FLARES.opens : (1 - (t - FLARES.opens) / FLARES.goes) ** 2);
