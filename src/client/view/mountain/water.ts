// The moving water of the mountain's areas, painted over the still one in their pictures: hot springs that step down over pale stone, and the lake. Also the mist that drifts over both.
import * as THREE from 'three';
import { fromMountain } from '../../../rules/mountain';
import { custom } from '../ink';
import { type MountainArea, RISE } from './areas';
import { BATHERS_GLSL } from './baths';
import { COS, SIN } from './picture';

const n = (value: number) => value.toFixed(3);
/** Its colors from the shore to the deepest water. */
const COLORS: Record<string, readonly [string, string, string, string, string]> = {
  springs: ['vec3(.945, .745, .475)', 'vec3(.725, .895, .725)', 'vec3(.485, .835, .800)', 'vec3(.350, .745, .785)', 'vec3(.285, .660, .740)'],
  lake: ['vec3(.800, .930, .940)', 'vec3(.600, .835, .880)', 'vec3(.445, .735, .815)', 'vec3(.325, .635, .745)', 'vec3(.275, .575, .705)'],
};
/** `vec3 flowing(vec3 painted, vec4 mask, vec2 at)`. mask: red is how far from the shore, or down a fall. Green is 1 on water that lies flat, and a half on falls. Blue is how much sun there is. */
export function waterGlsl({ name, water }: MountainArea) {
  const [shore, shallow, mid, deep, deepest] = COLORS[name.replace('climb-', '')]!, hot = name.endsWith('springs'), falls = water!.falls;
  return /* glsl */`uniform vec4 uWind; uniform sampler2D uWater;${hot ? ' uniform vec4 uBathers[6];' : ''}
/** Soft light that wanders over the water. */
float shine(vec2 q, float t) { vec2 w = vec2(ns(q*.8 + vec2(t*.11, 4.)), ns(q*.8 + vec2(9., -t*.09)))*1.7; float a = ns(q*vec2(.9, 1.25) + w + vec2(t*.10, t*.05)), b = ns(q*vec2(1.5, 2.1) - w*.8 + vec2(-t*.08, t*.11) + 30.);
  return (1. - smoothstep(.0, .13, abs(a - .5)))*.62 + (1. - smoothstep(.0, .11, abs(b - .5)))*.38; }
vec3 flowing(vec3 painted, vec4 mask, vec2 at) {
  float t = uWind.x, z = mask.r*2.55, flat_ = smoothstep(.72, .98, mask.g), fall = 1. - smoothstep(.0, .2, abs(mask.g - .5)); vec3 shade = mix(vec3(.68, .78, .93), vec3(1.), mask.b);
  if (flat_ > 0.) {
    float d = z + (ns(at*.9 + vec2(t*.06, 0.)) - .5)*.34*smoothstep(.1, .5, z) + ${hot ? '0.' : '.03*sin(t*.9 + at.x*1.3)*smoothstep(.5, .0, z)'};
    vec3 c = mix(${shore}, ${shallow}, smoothstep(${hot ? '.05, .24' : '.04, .34'}, d)); c = mix(c, ${mid}, smoothstep(${hot ? '.18, .46' : '.25, .85'}, d)); c = mix(c, ${deep}, smoothstep(${hot ? '.45, 1.0' : '.7, 1.5'}, d)); c = mix(c, ${deepest}, smoothstep(${hot ? '.95, 1.7' : '1.3, 2.3'}, d));
    float k = shine(at, t); c = mix(c, ${hot ? 'vec3(.80, .965, .925)' : 'vec3(.86, .955, .97)'}, k*${hot ? '.30' : '.26'}*smoothstep(.12, .5, z)*mix(.55, 1., mask.b));
    // Small glints that come and go.
    vec2 g = at*vec2(1.7, 4.6) + vec2(t*.12, 0.), i = floor(g), f = fract(g) - .5; float h = hash(i + 3.), on = smoothstep(.86, 1., sin(t*(.6 + h*.7) + h*40.)); c = mix(c, vec3(1.), .62*on*step(.62, hash(i))*(1. - smoothstep(.0, .5, length(f*vec2(1.2, 3.4))))*mask.b*smoothstep(.3, .6, z));
    ${hot ? '' : `// It laps at its shore.
    float lap = .10 + .05*sin(t*.8 + at.x*.9 + ns(at*1.4)*4.); c = mix(c, vec3(.955, .985, .985), (1. - smoothstep(lap*.4, lap + .06, z))*.85);`}
    ${falls.map(([u, v, y, wide, tu, tv, ou, ov]) => `{ vec2 r = at - vec2(${n(u!)}, ${n(v! - y! * RISE)}); float a = dot(r, vec2(${n(tu!)}, ${n(tv!)})), b = dot(r, vec2(${n(ou!)}, ${n(ov!)})), e = length(vec2(max(0., abs(a) - ${n(wide! * 0.4)}), b)); if (e < 2.2) { float wave = sin(e*11. - t*4.2 + ns(at*2.)*2.); c = mix(c, vec3(.90, .99, .965), smoothstep(.1, 1., wave)*exp(-e*2.1)*.62); c = mix(c, vec3(1.), (1. - smoothstep(.05, .34, e + (ns(at*7. + vec2(0., t*1.6)) - .5)*.3))*.8); } }`).join('\n    ')}
    ${hot ? BATHERS_GLSL : ''}
    // The orange light of the evening would turn blue water gray, so it is a deeper blue then. Foam and the pale shallows hardly change, or they would glow.
    c *= mix(vec3(1.), ${hot ? 'vec3(.86, .97, 1.1)' : 'vec3(.62, .91, 1.1)'}, smoothstep(.1, .36, uTint.r - uTint.b)*(1. - .75*smoothstep(.45, .9, c.r)));
    painted = mix(painted, c*shade, flat_);
  }
  if (fall > 0. && z > .0) { float s = ns(vec2(at.x*9., z*1.5 - t*2.5))*.55 + ns(vec2(at.x*21. + 7., z*2.2 - t*3.3))*.45; vec3 c = mix(vec3(.46, .80, .815), vec3(.70, .915, .895), smoothstep(.2, .55, s)); c = mix(c, vec3(.93, 1., .985), smoothstep(.55, .85, s)*.75*smoothstep(.1, .6, z)); c = mix(vec3(.485, .835, .800), c, smoothstep(.12, .5, z)); painted = mix(painted, c*shade, fall*smoothstep(.06, .1, z)*.94); }
  return painted; }`;
}

/** Pale mist in soft pieces that rise off the water, drift along and are gone. */
export class Vapor {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  constructor(area: MountainArea, wind: { value: THREE.Vector4 }, land: string) {
    const card = new THREE.PlaneGeometry(1, 1), shape = new THREE.InstancedBufferGeometry(), root: number[] = [], size: number[] = [];
    let seed = 11;
    const chance = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const puff = (u: number, v: number, y: number, wide: number, high: number, thick: number) => { const { x, z } = fromMountain(u, v); root.push(x, y, z, chance()); size.push(wide, high, thick, 8 + chance() * 6); };
    for (const [u, v, r, q, y] of area.water!.pools) for (let i = 0; i < Math.round(r! * q! * 0.42) + 1; i++) { const a = chance() * 6.3, k = Math.sqrt(chance()) * 0.75; puff(u! + Math.cos(a) * r! * k, v! + Math.sin(a) * q! * k, y!, 1.5 + chance() * 1.6, 0.9 + chance() * 0.7, 0.42); }
    // Over the lake it is thin, and lies lower.
    if (area.name.endsWith('lake')) for (let i = 0; i < 12; i++) puff(area.u - 9 + chance() * 20, area.v - 6 + chance() * 12, area.y ?? 0, 3.4 + chance() * 2.6, 0.9 + chance() * 0.5, 0.26);
    shape.index = card.index; shape.setAttribute('position', card.getAttribute('position')); shape.instanceCount = root.length / 4;
    shape.setAttribute('aRoot', new THREE.InstancedBufferAttribute(new Float32Array(root), 4)); shape.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(size), 4));
    this.mesh = new THREE.Mesh(shape, custom(/* glsl */`in vec4 aRoot, aSize; uniform vec4 uWind; out vec2 vAt; out vec3 vWorld; out float vThick, vOwn;
const vec3 RIGHT = vec3(.7431, 0., -.6691), UPS = vec3(${n(-0.6691 * SIN)}, ${n(COS)}, ${n(-0.7431 * SIN)});
void main() { float t = fract(uWind.x/aSize.w + aRoot.w), grown = .75 + .5*t; vAt = position.xy*2.; vOwn = aRoot.w*50.; vThick = aSize.z*pow(sin(t*3.14159), 1.4);
  vec3 foot = aRoot.xyz + RIGHT*(t - .5)*1.3; vWorld = foot + RIGHT*position.x*aSize.x*grown + UPS*((position.y + .42)*aSize.y*grown + t*.75); gl_Position = projectionMatrix*viewMatrix*vec4(vWorld, 1.); gl_Position.z = (projectionMatrix*viewMatrix*vec4(foot + vec3(0., .6, 0.), 1.)).z; }`,
    /* glsl */`in vec2 vAt; in vec3 vWorld; in float vThick, vOwn; uniform vec4 uWind; ${land}
void main() { float t = uWind.x*.13, r = length(vAt); vec2 p = vAt*vec2(1.5, 1.) + vOwn; float w = ns(p*1.3 + vec2(t, -t*.7))*.6 + ns(p*2.7 + vec2(-t*.8, -t*1.4))*.4, a = smoothstep(1., .1, r + (w - .5)*.7)*vThick; if (a < .008) discard; o = vec4(lit(vec3(.965, .985, .985), vWorld), a); }`, { uWind: wind }, { transparent: true, depthWrite: false }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 3;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
