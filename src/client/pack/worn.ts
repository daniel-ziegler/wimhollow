// The elements that somebody's hits put on an enemy (rules/features/stacks.ts) show on its body, and nowhere else: the more stacks, the more of the body they take. There are no signs around it to count.
// One paint does all six, so that any mix of them is one more call to the graphics chip for each enemy. Each has a manner of its own that tells it apart without its color:
// Fire chars it and glows in the cracks, Lightning edges it in a zigzag and snaps now and then, Life grows up on it, Wind runs around it in bands, Shadow climbs up from the feet, and Radiance shines out at its edge.
import * as THREE from 'three';
import { ELEMENT_IDS, type Element } from '../../rules/patchwork';
import { cover, type Fused } from '../view/fused';
import { PARTS } from '../view/ink';
import { linear, NOISE } from './field';
import { tonesOf } from './heat';

/** What an enemy wears: how far it is taken by each element, in the order of ELEMENT_IDS, from 0 to 1 and a little more with more than five stacks. */
export interface Wears { has: number[]; /** How much of all this shows, from 0 to 1: less if only others hit it (others.ts). */ much?: number; /** How much wind stokes its fire. */ stoked: number; /** Its fire climbs up it as one calm flame (rules/element-tricks.ts), and with 1 all of it burns. */ calm?: boolean; /** Which color a hot fire has (heat.ts), 0 for the usual one. */ hue?: number; /** The one element that shows on it (on-foes.ts). */ only?: Element | undefined; /** Where it stands and how tall it is, in tiles. */ x: number; y: number; z: number; tall: number; /** 0 for the size of an imp, up to 1 for a giant. */ big: number }
/** How much less each element takes for every other one that is there too. */
const SHARES = 0.3;
/** How much of the body each one takes, for the sliders of ?test=feel. */
export const SHOWS: Record<Element, number> = { fire: 1, lightning: 1, life: 1, wind: 1, shadow: 1, radiance: 1 };

const vertex = (place: string) => /* glsl */`${place}
out vec3 vAt, vN, vSeen; void main() { mat4 place = PLACE; vec4 w = place*vec4(position, 1.); vAt = w.xyz; vN = mat3(place)*normal; vSeen = mat3(viewMatrix)*vN; gl_Position = projectionMatrix*viewMatrix*w; }`;
const FRAGMENT = /* glsl */`precision highp float; in vec3 vAt, vN, vSeen; out vec4 o; ${NOISE}
uniform float uHas[6], uTime, uSeed, uStoked, uSolid, uHeld, uBig, uCalm, uWarns; uniform vec4 uBody; uniform vec2 uTurn; uniform vec3 uTones[18];
float n3(vec3 p) { float z = floor(p.z), f = p.z - z; f = f*f*(3. - 2.*f); return mix(ns(p.xy + z*vec2(17.3, 9.1)), ns(p.xy + (z + 1.)*vec2(17.3, 9.1)), f); }
vec4 all = vec4(0.);
void lay(vec3 c, float a) { all = vec4(mix(all.rgb, c, a/max(.001, a + all.a*(1. - a))), a + all.a*(1. - a)); }
void main() {
  // Everything stays in its place on the body, whichever way the enemy turns. How big it is drawn doesn't depend on how big the enemy is, only how high it climbs.
  vec2 d = vAt.xz - uBody.xy; vec3 p = vec3(d.x*uTurn.x - d.y*uTurn.y, vAt.y - uBody.w, d.x*uTurn.y + d.y*uTurn.x) + uSeed;
  float up = (vAt.y - uBody.w)/uBody.z, around = atan(d.x, d.y)/6.2832; vec3 n = normalize(vN); float lit = dot(n, normalize(vec3(-.45, .8, .4))), edge = 1. - normalize(vSeen).z, s;
  bool day = lit > .3;
  // Shadow: ink that climbs up from the feet in tongues, with a bright rim.
  s = uHas[4]; if (s > .01 && uCalm > .5) {
    // On trial: it climbs as Fire does, but in sharp claws that hardly move, and what it has is dark with a bright rim.
    float turn = around*6.2832, claw = 1. - abs(sin(turn*2.5 + .35*sin(uTime*.9))), small = 1. - abs(sin(turn*4.5 - uTime*.25 + 1.)), over = .06 + 1.22*s - up + .26*claw*claw + .035*small;
    if (over > 0.) { lay(over < .055 ? uTones[14] : over < .13 ? uTones[13] : day ? mix(uTones[12], uTones[13], .42) : uTones[12], over < .13 ? 1. : .9); }
  } else if (s > .01) {
    float over = .14 + s - up - .5*(n3(vec3(p.x*4.5, p.y*1.6 - uTime*.35, p.z*4.5)) - .35);
    if (over > 0.) { if (edge > .78) over = min(over, .06); float veins = abs(n3(p*4. + vec3(0., -uTime*.3, 0.)) - .5); lay(over < .07 ? uTones[14] : veins < .035 ? uTones[13] : uTones[12], over < .07 ? 1. : .93); }
  }
  // Life: moss in patches, stems that climb, and blossoms once there is much of it. Most of the body stays clear, the more so the larger it is.
  s = uHas[2]; if (s > .01) {
    float moss = n3(p*5.2 + 31.) + .22*lit - .2*uHas[4], stem = abs(n3(p*vec3(3.4, 1.7, 3.4)*mix(1., .7, uBig) + 11.) - .5), high = s*1.15 - up, much = mix(.41, .26, uBig)*s;
    if (moss > 1.02 - much) lay(moss > 1.12 - much ? (day ? uTones[7] : uTones[6]) : uTones[6]*.55, 1.);
    if (high > 0. && stem < .018 + .012*s) lay(stem < .008 + .007*s ? uTones[8] : uTones[6]*.7, 1.);
    if (s > .5) { vec3 c = cell(vec2(around*12., p.y*5.5)); vec2 q = vec2(around*12., p.y*5.5) - c.xy; float r = length(q), leaf = .3 + .09*cos(atan(q.x, q.y)*5.); if (c.z < (s - .45)*.8 && r < leaf) lay(r < .12 ? vec3(1., .82, .3) : vec3(1., .66, .8), 1.); }
  }
  // Fire: flames lick up over it from below and at its edges, over a warm glow, with a few charred spots that glow around their rims. Its own colors and its face stay visible even at the most. The larger it is, the less of it burns, or it would be a lump of lava.
  s = uHas[0]; if (s > .01 && uCalm > .5) {
    // On trial: one flame that climbs from the feet, as high as it is full. Its edge moves slowly in round tongues, and what is under it stays visible.
    float turn = around*6.2832, over = .24 + 1.28*s - up + .09*sin(turn*3. + uTime*1.9)*(.5 + .5*sin(turn*2. - uTime*1.3)) + .03*sin(turn*5. - uTime*2.7);
    // While it is about to hit, only the edge stays, darker, so that its red warning isn't taken for fire.
    if (over > 0.) lay(over < .08 ? mix(uTones[2], uTones[1], max(uWarns, smoothstep(.45, .15, s))) : over < .26 ? uTones[1] : mix(uTones[1], uTones[0], .6), (over < .08 ? 1. : over < .26 ? .9 : .55 + .25*edge)*(1. - uWarns*(over < .05 ? .3 : 1.)));
  } else if (s > .01) {
    float hot = clamp(uStoked, 0., 1.), less = 1. - .45*uBig, wide = mix(4.4, 2.9, uBig), rim = smoothstep(.3, 1., edge);
    lay(uTones[1], (.1 + .5*rim)*min(1., s)*(.8 + .2*less));
    // Soot, only a little, and never as dark as a hole.
    float burnt = n3(p*wide*.8 + 5.) - (.17 + .12*s*less);
    if (burnt < 0.) lay(burnt > -.03 ? uTones[0] : vec3(.2, .05, .03), burnt > -.03 ? .9 : .55);
    float lick = n3(vec3(p.x*wide, p.y*wide*.4 - uTime*(1.2 + 1.2*hot), p.z*wide)) + .3*rim + .1*(1. - up) - (1.02 - (.3 + .1*hot)*s*(1. - .3*uBig));
    if (lick > 0.) lay(lick > .14 ? uTones[2] : lick > .05 ? uTones[1] : uTones[0], .93);
  }
  // Radiance: light from inside, that shows where its body curves away from you, and spreads inward.
  s = uHas[5]; if (s > .01 && uCalm > .5) {
    // On trial: light from inside. It begins in the middle of the body, and with every hit it shines through more of it, until all of it is light. It has no edge, and its face and what it is stay visible through it. Just before a hit most of it steps back.
    mat3 eye = mat3(viewMatrix); vec2 q = (eye*vec3(d.x, vAt.y - uBody.w - .42*uBody.z, d.y)).xy/uBody.z; float turn = atan(q.x, q.y);
    float r = length(q)*(1. + .22*sin(turn*3. + uTime*.7 + uSeed) + .12*sin(turn*7. - uTime*1.1)), far = .17 + .72*s + .015*sin(uTime*2.6), deep = clamp(1. - r/far, 0., 1.), stays = 1. - .8*uWarns;
    float clear = smoothstep(0., .55, deep)*(.5 + .42*min(1., deep*1.6)), rim = smoothstep(.55, .9, edge)*smoothstep(.1, .7, s);
    lay(mix(uTones[15], uTones[16], smoothstep(0., .4, deep)), clear*stays); lay(uTones[17], max(smoothstep(.45, .85, deep)*(day ? .9 : .6), rim*.8)*stays);
  } else if (s > .01) {
    float beat = .04*sin(uTime*2.6 + p.y*3.), in1 = edge - (.92 - .6*s + beat);
    if (in1 > -.12) lay(in1 > .16 ? uTones[17] : in1 > 0. ? uTones[16] : uTones[15], in1 > 0. ? .96 : .7);
    if (day) lay(uTones[17], .15*s);
  }
  // Wind: bands of air that run around it, and get wider and longer. They close around it while they hold back its attack. Around a fire they carry its flames along.
  s = uHas[3]; if (s > .01) {
    float lane = up*3.2 + around + .1*sin(around*12.566 + uTime*2.), row = floor(lane), f = abs(fract(lane) - .5), run = fract(around*1. + row*.37 - uTime*(.55 + .1*mod(row, 3.))), far = min(.97, .22 + .55*s + .4*uHeld), wide = (.06 + .15*s)*(1. + .7*uHeld)*smoothstep(0., .5, run/far)*smoothstep(1., .8, run/far);
    if (run < far && f < wide) { float k = clamp(uStoked*3., 0., 1.); lay(f < wide*.5 ? mix(uTones[11], uTones[2], k) : f < wide*.8 ? mix(uTones[10], uTones[1], k) : mix(uTones[9], uTones[0], k), .95); }
  }
  // Lightning: a thin zigzag at its edge that stays, and one short spark that snaps somewhere now and then, more often the more there is of it. Never a net over all of the body.
  s = uHas[1]; if (s > .01) {
    float zig = abs(fract(p.y*3.6 + around*5.) - .5), rim = edge - (1.02 - .36*min(1.1, s) + .26*zig);
    if (rim > 0.) lay(rim > .13 ? uTones[5] : uTones[4], .95);
    float pace = 1. + 1.1*min(1.2, s), beat = floor(uTime*pace), on = fract(uTime*pace)/pace;
    if (on < .13) { float where = n3(p*1.9 + beat*3.1), l = abs(n3(p*3.1 + beat*vec3(3.7, 5.3, 1.9)) - .5); if (where < .36 && l < .05) lay(l < .022 ? uTones[5] : uTones[4], 1.); }
  }
  if (all.a < .01) discard;
  o = vec4(screen(all.rgb), all.a*uSolid);
}`;
/** Three colors for each, from dark to light. They are flat and don't get darker at night, because everybody has to see them then too. */
const TONES: Record<Element, readonly [string, string, string]> = {
  fire: ['#d8401c', '#ff8a2a', '#ffe07a'], lightning: ['#24407e', '#7fd4ff', '#f4ffff'], life: ['#3f8f43', '#84cf55', '#d3f58c'], wind: ['#5cbdb2', '#bdf0e4', '#f7fffc'], shadow: ['#1a0a2c', '#5b2a8c', '#c46bff'], radiance: ['#f0a02c', '#ffd34f', '#fff8d2'],
};
const paint = (parts: boolean) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex(parts ? PARTS.place : '#define PLACE modelMatrix'), fragmentShader: FRAGMENT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3, defines: parts ? { ...PARTS.define } : {}, uniforms: {
  ...(parts && PARTS.uniform()), uHas: { value: ELEMENT_IDS.map(() => 0) }, uTime: { value: 0 }, uSeed: { value: 0 }, uStoked: { value: 0 }, uSolid: { value: 1 }, uHeld: { value: 0 }, uCalm: { value: 0 }, uWarns: { value: 0 }, uBig: { value: 0 }, uBody: { value: new THREE.Vector4() }, uTurn: { value: new THREE.Vector2(1, 0) }, uTones: { value: ELEMENT_IDS.flatMap(e => TONES[e].map(linear)) } } });
/** For the loading screen, so that the first hit is no surprise for the graphics chip. */
export const samples = () => [true, false].map(parts => new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.01), paint(parts)));

/** Sets a paint to what somebody wears. Returns whether anything shows. */
function dress(own: THREE.ShaderMaterial, wears: Wears | undefined, facing: number, seed: number, now: number): boolean {
  if (!wears?.has.some(n => n > 0.01)) return false;
  // Several at once share the body, so that an enemy with four of them isn't four times as busy.
  const u = own.uniforms, share = 1 / (1 + SHARES * Math.max(0, wears.has.filter(n => n > 0.05).length - 1));
  ELEMENT_IDS.forEach((e, i) => { (u.uHas!.value as number[])[i] = wears.has[i]! * SHOWS[e] * share; });
  const hot = tonesOf(wears.hue ?? 0) ?? TONES.fire;
  (u.uTones!.value as THREE.Vector3[]).slice(0, 3).forEach((tone, i) => tone.copy(linear(hot[i]!)));
  u.uSolid!.value = wears.much ?? 1; u.uTime!.value = now / 1000 % 600; u.uSeed!.value = seed; u.uStoked!.value = wears.stoked; u.uCalm!.value = wears.calm ? 1 : 0; u.uBig!.value = wears.big; u.uBody!.value.set(wears.x, wears.z, wears.tall, wears.y); u.uTurn!.value.set(Math.cos(facing), Math.sin(facing));
  return true;
}

/** On a small enemy. Its face stays clear, so that everybody sees what it is about to do. */
export class Worn {
  private readonly paint = paint(true); private readonly coats: readonly Fused[]; private held = 0; private warned = 0; private last = 0;
  constructor(figure: THREE.Object3D, bare: readonly THREE.Object3D[] = []) {
    const clear = new Set<THREE.Object3D>(); for (const face of bare) face.traverse(o => clear.add(o));
    this.coats = cover(figure, this.paint, part => !clear.has(part));
    for (const c of this.coats) c.renderOrder = 1.9;
  }
  /** held: how much wind holds back what it is about to do, from 0 to 1. warns: whether it is about to hit. */
  frame(wears: Wears | undefined, facing: number, id: number, now: number, held = 0, warns = false) { this.warned += ((warns ? 1 : 0) - this.warned) * Math.min(1, (now - this.last) / (warns ? 60 : 160)); this.paint.uniforms.uWarns!.value = this.warned; this.held += (held - this.held) * Math.min(1, (now - this.last) / 120); this.last = now; this.paint.uniforms.uHeld!.value = this.held; const on = dress(this.paint, wears, facing, id % 7 * 3.1, now); for (const c of this.coats) c.on = on; }
  dispose() { this.paint.dispose(); }
}
/** On a boss, whose parts are drawn one by one. */
export class BossWorn {
  private readonly paint = paint(false); private readonly coats: THREE.Mesh[] = [];
  add(to: THREE.Object3D, shape: THREE.BufferGeometry) { const m = new THREE.Mesh(shape, this.paint); m.renderOrder = 2.5; m.frustumCulled = false; m.visible = false; to.add(m); this.coats.push(m); }
  frame(wears: Wears | undefined, facing: number, now: number) { const on = dress(this.paint, wears, facing, 0, now); if (on || this.coats[0]?.visible) for (const c of this.coats) c.visible = on; }
}
