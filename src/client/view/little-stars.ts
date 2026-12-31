// Little shooting stars, made of light: a small hot star that twinkles, and the streak that it draws behind it. The Shooting Star Pie has them circle whoever ate it and shoot at enemies (features/stars.ts).
// Each is one card along its own way, so a star behind somebody is hidden by them and its tail comes out on the other side.
import * as THREE from 'three';
import { custom } from './ink';
import { RIGHT, UP } from './ruin/picture';

const MOST = 96, BROAD = 0.42;
const paint = () => custom(/* glsl */`in vec4 aSpot; in vec4 aTail; in vec4 aOwn; uniform vec3 uR, uU; out vec2 vAt; flat out float vLong, vBend, vShown, vTurn, vSeed, vLands;
void main() {
  vec2 back = vec2(dot(aTail.xyz, uR), dot(aTail.xyz, uU)); float size = aSpot.w; vLong = length(back)/size; vec2 way = vLong > .001 ? normalize(back) : vec2(0., -1.);
  float broad = ${BROAD}*(1. + aOwn.w*1.6), along = mix(-broad, vLong + broad, position.x + .5); vAt = vec2(along, position.y*2.*broad); vBend = aTail.w/size; vShown = aOwn.x; vTurn = aOwn.y - atan(way.y, way.x); vSeed = aOwn.z; vLands = aOwn.w;
  // Its far end lies where the star came from, also in depth.
  vec3 at = aSpot.xyz + aTail.xyz*clamp(along/max(vLong, .001), 0., 1.); vec2 rest = way*(along - clamp(along, 0., vLong)) + vec2(-way.y, way.x)*vAt.y;
  gl_Position = projectionMatrix*viewMatrix*vec4(at + (uR*rest.x + uU*rest.y)*size, 1.); }`,
/* glsl */`in vec2 vAt; flat in float vLong, vBend, vShown, vTurn, vSeed, vLands; uniform float uTime;
const vec3 AMBER = vec3(.90, .42, .10), GOLDEN = vec3(1., .74, .22), PALE = vec3(1., .94, .66), WHITE = vec3(1., 1., .95);
float cut(vec2 p) { p = fract(p*vec2(.1031, .1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y)*p.x*7.); }
float puffs(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(cut(i), cut(i + vec2(1,0)), f.x), mix(cut(i + vec2(0,1)), cut(i + vec2(1,1)), f.x), f.y); }
float edge(float d) { float px = max(fwidth(d), .0005); return smoothstep(px, -px, d); }
// How far a point is from a star with five rounded points.
float starry(vec2 p, float r) { const vec2 a = vec2(.809017, -.587785), b = vec2(-.809017, -.587785); p.x = abs(p.x); p -= 2.*max(dot(a, p), 0.)*a; p -= 2.*max(dot(b, p), 0.)*b; p.x = abs(p.x); p.y -= r; vec2 c = .44*vec2(.587785, .809017) - vec2(0., 1.); float h = clamp(dot(p, c)/dot(c, c), 0., r); return length(p - c*h)*sign(p.y*c.x - p.x*c.y) - .018; }
void over(inout vec4 c, vec3 tone, float a) { c = vec4(mix(c.rgb, tone, a), c.a + a*(1. - c.a)); }
void main() {
  vec4 c = vec4(GOLDEN, 0.); float s = vAt.x/max(vLong, .001), d = length(vAt), co = cos(vTurn), si = sin(vTurn); vec2 p = mat2(co, -si, si, co)*vAt;
  if (vLands > .001) {
    // It lands: a white flash that sinks in at once, and five thin rays of light that shoot out of its points and tear off.
    float k = vLands, gone = (1. - k)*(1. - k), out_ = 1. - gone, a = atan(p.x, p.y)/1.2566371, own = cut(vec2(floor(a + .5)*3. + 9., vSeed*50.)), off = abs(sin((a - floor(a + .5))*1.2566371))*d;
    float far = (.42 + .30*own)*out_ + .08, near = far*smoothstep(.15, 1., k)*.92, q = clamp((d - near)/max(.01, far - near), 0., 1.), ray = off - .050*gone*sin(3.1416*pow(q, .6)) - .001, inside = step(near, d)*step(d, far);
    float air = max(0., 1. - d/(.58 + .20*out_)); over(c, GOLDEN, air*(1. - k));
    over(c, AMBER, .7*edge(ray - .012)*inside*(1. - k)); over(c, GOLDEN, edge(ray)*inside*(1. - k*k)); over(c, WHITE, edge(ray + .016*gone)*inside*(1. - k*k));
    over(c, PALE, edge(starry(p, .30*gone))*(1. - k)); over(c, WHITE, edge(starry(p, .22*gone))*(1. - k));
  } else {
    // The streak: a dark gold edge, a golden middle and a pale heart, torn a little toward its end, and it streams away from the star.
    if (s > 0. && s < 1.) {
      float middle = vBend*4.*s*(1. - s), y = abs(vAt.y - middle), torn = puffs(vec2(vAt.x*7. - uTime*9. + vSeed*31., vAt.y*16. + vSeed*9.)), wide = .098*pow(1. - s, .75)*(1. - .55*s*torn), fades = 1. - smoothstep(.55, 1., s);
      over(c, AMBER, .75*edge(y - wide)*fades); over(c, GOLDEN, edge(y - wide*.74)*fades); over(c, PALE, edge(y - wide*.40*(1. - s*.6))*(1. - smoothstep(.45, .85, s)));
    }
    // The star, and the air that shines around it.
    float twinkles = .5 + .5*sin(uTime*5.3 + vSeed*40.), r = .150 + .012*twinkles, f = starry(p, r), air = max(0., 1. - max(f, 0.)/.20);
    c = vec4(mix(mix(GOLDEN, PALE, .4), c.rgb, c.a), max(c.a, air*air*(.60 + .20*twinkles)));
    over(c, AMBER, .6*edge(f - .010)); over(c, GOLDEN, edge(f)); over(c, PALE, edge(f + .024)); over(c, WHITE, edge(starry(p - vec2(-.008, .010), r*.52)));
    // Now and then it glints.
    float glint = pow(max(0., sin(uTime*1.7 + vSeed*50.)), 24.), cross_ = min(abs(vAt.x)*(1. + 9.*abs(vAt.y)/.3), abs(vAt.y)*(1. + 9.*abs(vAt.x)/.3)); over(c, WHITE, glint*edge(cross_ - .014)*step(d, .34*glint));
  }
  c.a *= vShown; if (c.a < .004) discard; o = vec4(screen(c.rgb*c.rgb), c.a); }`,
{ uR: { value: RIGHT }, uU: { value: UP }, uTime: { value: 0 } }, { transparent: true, depthWrite: false });

/** One star now. tail: from it to where its streak ends. bend: how far the middle of the streak lies to the side of a straight line. lands: from 0 to 1 while it bursts. */
export interface LittleStar { at: THREE.Vector3; tail: THREE.Vector3; bend: number; size: number; shown: number; turn: number; seed: number; lands?: number }
export class LittleStars {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly parts = ['aSpot', 'aTail', 'aOwn'].map(name => [name, new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4)] as const);
  constructor() {
    const card = new THREE.PlaneGeometry(1, 1, 8, 1), shape = new THREE.InstancedBufferGeometry(); shape.index = card.index; shape.setAttribute('position', card.getAttribute('position')); for (const [name, part] of this.parts) shape.setAttribute(name, part); shape.instanceCount = 0;
    this.mesh = new THREE.Mesh(shape, paint()); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.visible = false;
  }
  show(stars: readonly LittleStar[], now: number) {
    const [spot, tail, own] = this.parts.map(([, part]) => part) as [THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute], many = Math.min(MOST, stars.length);
    for (let i = 0; i < many; i++) { const s = stars[i]!; spot.setXYZW(i, s.at.x, s.at.y, s.at.z, s.size); tail.setXYZW(i, s.tail.x, s.tail.y, s.tail.z, s.bend); own.setXYZW(i, s.shown, s.turn, s.seed, s.lands ?? 0); }
    this.mesh.visible = many > 0; this.mesh.geometry.instanceCount = many; this.mesh.material.uniforms.uTime!.value = now / 1000 % 1000; if (many) for (const [, part] of this.parts) part.needsUpdate = true;
  }
}
