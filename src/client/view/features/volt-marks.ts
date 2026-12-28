// Where lightning is about to hit, drawn on the ground. All strips and spots of one volley are one shape with one jagged edge, so where they meet they don't lie
// on top of each other. Bolts run through them that grow until it hits. The rules use the same strips and spots, and the edge only ever flickers inward.
import * as THREE from 'three';
import type { Mark } from '../../../rules/features/bosses/marks';
import { ON_GROUND } from '../ink';

/** The most strips and spots in one volley. */
const MOST = 8;
const FRAGMENT = /* glsl */`varying vec2 vP; uniform vec4 uWay[${MOST}]; uniform float uWide[${MOST}], uTime, uGrow, uFill, uShow, uFrom, uBare; uniform int uMany;
float h1(float n) { return fract(sin(n*127.1)*43758.5); }
// A line that jumps to one side and the other, 0 where it begins. It takes another shape at every beat.
float jag(float s, float step, float seed) { float i = floor(s/step), f = fract(s/step); return mix(h1(i + seed), h1(i + 1. + seed), f)*2. - 1.; }
void main() {
  float beat = floor(uTime*9.), d = 1e3, bolt = 0., halo = 0., full = 0., px = fwidth(vP.x) + fwidth(vP.y);
  for (int i = 0; i < ${MOST}; i++) {
    if (i >= uMany) break;
    vec4 w = uWay[i]; float seed = float(i)*17. + mod(beat, 3.)*31., s, a, r = uWide[i];
    if (w.w > 0.) {
      vec2 dir = w.xy; s = dot(vP, dir); a = dot(vP, vec2(dir.y, -dir.x));
      float e = length(vec2(a, s - clamp(s, 0., w.w))) - r + .07*abs(jag(s + sign(a)*40., .34, seed));
      d = min(d, e);
      float on = (1. - uBare)*step(s, uGrow*w.w)*step(uFrom, s), off = abs(a - .55*r*jag(s, .42, seed)*smoothstep(uFrom, uFrom + .4, s)), thin = mix(1., .25, s/w.w);
      bolt = max(bolt, on*(1. - smoothstep(.075*thin, .075*thin + px, off))); halo = max(halo, on*(1. - smoothstep(.15*thin + .02, .15*thin + .02 + px, off)));
      full = max(full, step(s, uFill*(w.w + r))*step(e, 0.));
    } else {
      vec2 p = vP - w.xy; float l = length(p), t = atan(p.x, p.y);
      d = min(d, l - r + .1*r*abs(jag(t*4., .55, seed)));
      // Cracks run in from the edge to the middle, where it will strike. Its jump and the lines that run out after it have real bolts instead (ground-lightning.ts).
      float n = 5., k = floor(t/6.2832*n + .5), q = t - k/n*6.2832; s = l*cos(q); a = l*sin(q);
      float on = (1. - uBare)*step(r*(1. - uGrow), l)*step(l, r*.9), off = abs(a - .16*r*jag(s, .3, seed + k*7.));
      bolt = max(bolt, on*(1. - smoothstep(.06, .06 + px, off))); halo = max(halo, on*(1. - smoothstep(.13, .13 + px, off)));
      full = max(full, step(l, uFill*r)*step(l, r));
    }
  }
  float inside = 1. - smoothstep(-px, 0., d), edge = inside*smoothstep(-.09 - px, -.09, d);
  // Blue all over, never a warm color: a dark line around it so that it shows on light ground too, a bright one inside that, and a glow that fades to the middle.
  float ink = inside*smoothstep(-.045 - px, -.045, d), glow = inside*exp(d*5.);
  vec3 c = mix(vec3(.1, .2, 1.), vec3(.5, .84, 1.), edge); c = mix(c, vec3(.06, .2, .9), max(ink, halo)); c = mix(c, vec3(.93, .99, 1.), bolt);
  gl_FragColor = vec4(c, uShow*inside*max(max(edge, max(bolt, halo)), mix(.3, .42, full) + .25*glow));
  #include <colorspace_fragment>
}`;
/** Strips that it runs along, strike after strike. The second volley is a shape of its own. */
export const isZaps = (look: string) => look === 'zaps' || look === 'zaps2';
export const isVolt = (look: string) => look === 'volt' || isZaps(look) || look === 'stomp' || look === 'storm';

interface Volley { look: string; mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; ids: Set<number>; at: { x: number; z: number }; reach: number; age: number; lands: number; off: number }
const FADES = 0.2, /** Marks that come this soon after each other, from the same place, belong together. */ TOGETHER = 0.05;

export class VoltMarks {
  readonly group = new THREE.Group();
  private all: Volley[] = [];

  /** sweeps: how many seconds before `lands` the hits begin to run along it. 0 when it hits everywhere at once. */
  add(id: number, mark: Mark, lands: number, look: string) {
    if (mark.shape !== 'lane' && mark.shape !== 'spot') return;
    const { x, z } = mark, lane = mark.shape === 'lane', wide = lane ? mark.wide : mark.radius;
    let v = lane ? this.all.find(o => o.look === look && o.age < TOGETHER && o.off < 0 && o.ids.size < MOST && o.lands === lands && Math.abs(o.at.x - x) + Math.abs(o.at.z - z) < 0.02) : undefined;
    if (!v) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
        transparent: true, ...ON_GROUND, side: THREE.DoubleSide, fragmentShader: FRAGMENT,
        vertexShader: 'varying vec2 vP; void main() { vP = (modelMatrix*vec4(position, 0.)).xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
        uniforms: { uWay: { value: Array.from({ length: MOST }, () => new THREE.Vector4()) }, uWide: { value: new Array<number>(MOST).fill(0) }, uMany: { value: 0 }, uTime: { value: 0 }, uGrow: { value: 0 }, uFill: { value: 0 }, uShow: { value: 0 }, uBare: { value: Number(look === 'stomp' || isZaps(look)) }, uFrom: { value: isZaps(look) ? 0.2 : 1 } },
      }));
      mesh.renderOrder = -4; mesh.frustumCulled = false; mesh.position.set(x, 0.05, z); this.group.add(mesh);
      this.all.push(v = { look, mesh, ids: new Set(), at: { x, z }, reach: 0, age: 0, lands, off: -1 });
    }
    const u = v.mesh.material.uniforms, n = v.ids.size;
    if (lane) (u.uWay!.value as THREE.Vector4[])[n]!.set(Math.sin(mark.way), Math.cos(mark.way), 0, mark.long); else (u.uWay!.value as THREE.Vector4[])[n]!.set(0, 0, 0, 0);
    (u.uWide!.value as number[])[n] = wide; u.uMany!.value = n + 1; v.ids.add(id);
    v.reach = Math.max(v.reach, (lane ? mark.long : 0) + wide + 0.1); v.mesh.scale.set(v.reach, 1, v.reach);
  }
  off(ids: readonly number[]) { for (const v of this.all) if (v.off < 0 && ids.some(id => v.ids.has(id))) v.off = 0; }
  clear() { for (const v of this.all) this.drop(v); this.all = []; }
  private drop(v: Volley) { this.group.remove(v.mesh); v.mesh.geometry.dispose(); v.mesh.material.dispose(); }
  /** sweep: for how long the hits run along strips of the look 'zaps', at the end. */
  frame(seconds: number, sweep: number) {
    this.all = this.all.filter(v => {
      v.age += seconds; if (v.off >= 0) v.off += seconds; else if (v.age >= v.lands) v.off = 0;
      if (v.off > FADES) { this.drop(v); return false; }
      const u = v.mesh.material.uniforms, before = isZaps(v.look) ? v.lands - sweep : v.lands, share = Math.min(1, v.age / before);
      u.uTime!.value = v.age; u.uGrow!.value = Math.min(1, share * 1.05); u.uFill!.value = isZaps(v.look) ? Math.max(0, (v.age - before) / sweep) : share;
      u.uShow!.value = Math.min(1, v.age / 0.1) * (v.off < 0 ? 1 : 1 - v.off / FADES);
      return true;
    });
  }
}
