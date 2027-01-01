// The slab of the moon door, which sinks into the ground once the moon piece is in it. It is painted ahead like all of the market (market.ts), and the hollow for the piece is drawn over it.
import * as THREE from 'three';
import { DOOR, fromMarket } from '../../market-place';
import { custom } from '../ink';
import { LOOK_FROM } from '../ruin/picture';
import color from './pictures/slab-color.webp';
import depth from './pictures/slab-depth.webp';

const SIN = LOOK_FROM.y, COS = Math.sqrt(1 - SIN * SIN), n = (v: number) => v.toFixed(4);
/** What the pictures cover: from left to right in the market's tiles, and from low to high on the screen. */
const FRAME = { left: DOOR.r - 2, right: DOOR.r + 2, low: -48.6, high: -44.6 } as const;
/** The front of the slab, and how high the middle of its moon is. */
const FRONT = DOOR.u + 0.565, MOON = 1.72;
/** How far it sinks, in tiles. */
export const SINKS = 3.6;

export class Slab {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly sunk = { value: 0 };
  private readonly glow = { value: 0 };
  private readonly pictures: THREE.Texture[] = [];

  constructor() {
    const { left, right, low, high } = FRAME, shape = new THREE.BufferGeometry(), picture = (url: string, fine: boolean) => {
      const t = new THREE.TextureLoader().load(url); this.pictures.push(t);
      Object.assign(t, { flipY: false, colorSpace: THREE.NoColorSpace, generateMipmaps: fine, minFilter: fine ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter, magFilter: fine ? THREE.LinearFilter : THREE.NearestFilter });
      return { value: t };
    }, corners = [[left, high], [left, low], [right, low], [right, high]] as const;
    shape.setAttribute('position', new THREE.Float32BufferAttribute(corners.flatMap(([r, s]) => { const at = fromMarket(r, -s / SIN); return [at.x, 0, at.z]; }), 3));
    shape.setAttribute('aAt', new THREE.Float32BufferAttribute(corners.flat(), 2));
    shape.setIndex([0, 1, 2, 0, 2, 3]);
    const paint = custom(/* glsl */`in vec2 aAt; out vec2 vAt, vDepth; out vec3 vWorld;
void main() { vAt = aAt; vWorld = position; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); vDepth = vec2(gl_Position.z, projectionMatrix[2][2]); }`,
    /* glsl */`in vec2 vAt, vDepth; in vec3 vWorld; uniform sampler2D uColor, uDepth; uniform vec3 uFrom; uniform float uSunk, uGlow;
/** How far a spot on the slab is from the edge of the moon's hollow. Below 0 is inside. */
float moon(vec2 p) { return max(length(p + vec2(.04, 0.)) - .82, .55 - length(p - vec2(.34, 0.))); }
void main() {
  vec2 at = vec2(vAt.x, vAt.y + uSunk*${n(COS)}), uv = vec2((at.x - ${n(left)})/${n(right - left)}, (${n(high)} - at.y)/${n(high - low)});
  if (uv.y < 0.) discard;
  vec4 c = texture(uColor, uv); vec2 d = floor(texture(uDepth, uv).rg*255. + .5); float near = (d.x*256. + d.y - 2000.)/100.;
  if (c.a < .5 || near > 20. || near*${n(SIN)} < uSunk) discard;
  near -= uSunk/${n(SIN)};
  vec3 paint = c.rgb*(.97 + .03*c.a); vec2 p = vec2(at.x - ${n(DOOR.r)}, (at.y + ${n(FRONT * SIN)})/${n(COS)} - ${n(MOON)}); float m = moon(p), soft = fwidth(m);
  vec3 l = mix(paint/12.92, pow((paint + .055)/1.055, vec3(2.4)), step(.0405, paint));
  // The hollow is dark, darkest under its upper edge, with a light rim below.
  float inside = smoothstep(soft, -soft, m), lip = smoothstep(.0, .12, moon(p + vec2(-.03, .09)) + .05);
  l = mix(l, mix(vec3(.052, .046, .085), vec3(.022, .02, .042), lip), inside*.94);
  l = mix(l, l*1.5, smoothstep(.05, .015, m)*(1. - inside)*smoothstep(.1, -.3, p.y)*.6);
  l = inLight(l, lightOnLand(vWorld + uFrom*near));
  l = mix(l, vec3(1., .80, .40)*(.95 + .3*smoothstep(0., -.14, m)), inside*uGlow);
  l += vec3(1., .62, .22)*uGlow*(1. - inside)*.55*exp(-max(m, 0.)*4.2);
  o = vec4(screen(l), 1.); gl_FragDepth = clamp((vDepth.x + near*vDepth.y)*.5 + .5, 0., 1.); }`, { uColor: picture(color, true), uDepth: picture(depth, false), uFrom: { value: LOOK_FROM }, uSunk: this.sunk, uGlow: this.glow }, { stencilWrite: false });
    this.mesh = new THREE.Mesh(shape, paint); this.mesh.frustumCulled = false; this.mesh.renderOrder = -2;
  }
  /** sunk: how far it is in the ground, in tiles. glow: how much the moon in it shines. */
  set(sunk: number, glow: number) { this.sunk.value = sunk; this.glow.value = glow; this.mesh.visible = sunk < SINKS; }
}
