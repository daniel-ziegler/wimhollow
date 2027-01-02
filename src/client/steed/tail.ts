// The Spirit Mount's tail: three long feathers that hang from its back, lag behind it and swing. On its own page for trying only.
import * as THREE from 'three';
import { ease, mix } from './ride';

const { sin, max, min, exp } = Math, V3 = THREE.Vector3;
type P = readonly [number, number, number];
/** One feather: its way at rest, which way its face looks, how fast its root and its tip follow, and how much it sways. */
interface Strand { way: readonly P[]; face: P; firm: readonly [number, number]; sway: number }
interface Kind { wide(u: number): number; cup: number; strands: readonly Strand[] }
const bump = (u: number, at: number, before: number, after: number) => { const d = u < at ? (at - u) / before : (u - at) / after; return d >= 1 ? 0 : Math.sqrt(1 - d * d); };
const TAIL: Kind = {
  cup: 0.3, wide: u => 0.026 + 0.03 * (1 - ease((u - 0.1) / 0.25)) + 0.06 * ease((u - 0.04) / 0.3) * (1 - ease((u - 0.9) / 0.1)) + 0.2 * bump(u, 0.83, 0.26, 0.17) - 0.026 * ease((u - 0.9) / 0.1), strands: [-1, 1, 0].map(s => ({
    way: s ? [[s * 0.015, 1.22, -0.82], [s * 0.05, 1.37, -0.98], [s * 0.2, 1.51, -1.16], [s * 0.5, 1.53, -1.45], [s * 0.78, 1.3, -1.76], [s * 0.94, 1.06, -2.0]] : [[0, 1.24, -0.82], [0, 1.41, -0.98], [0, 1.59, -1.18], [0, 1.68, -1.56], [0, 1.52, -2.02], [0, 1.26, -2.4]], face: [s * 0.35, 1, -0.15], firm: [30, 6.5], sway: 0.1 })),
};
const ROWS = 30, ACROSS = 7;
const VERTEX = /* glsl */`in vec4 aHow; out vec4 vHow; out vec3 vNormalW, vEye; void main(){ vHow=aHow; vNormalW=normal; vEye=normalize(mat3(viewMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
/** vHow: how far along, how far to the side from -1 to 1, half its width there, and which feather. */
const LOOK = (noise: string) => /* glsl */`precision highp float; uniform float uT, uDark, uHere, uFront; uniform vec3 uToSun; in vec4 vHow; in vec3 vNormalW, vEye; out vec4 o; ${noise}
void main(){ float u=vHow.x,v=vHow.y,w=vHow.z,e=abs(v),n=ns(vec3(u*7.,v*1.3+vHow.w*5.,2.)),a=1.; vec3 N=normalize(vNormalW); if(vEye.z<0.) N=-N; float s=dot(N,uToSun);
  vec3 A=mix(vec3(.84,.95,1.),vec3(.93,.9,1.),u),B=mix(vec3(.36,.64,.94),vec3(.58,.52,.94),u); vec3 k=mix(B,A,.3+.4*smoothstep(-.3,.6,s)+(n-.5)*.22);
  float d=length(vec2((u-.81)/.125,v*w/.15));
  k=mix(k,vec3(.95,.97,1.),(1.-smoothstep(.92,1.02,d))*.8); k=mix(k,vec3(.4,.8,.88),1.-smoothstep(.7,.8,d)); k=mix(k,vec3(.3,.36,.74),1.-smoothstep(.4,.5,d));
  k=mix(k,A,(1.-smoothstep(.05,.2,e*w/.09))*.55*smoothstep(1.3,1.6,d)); k=mix(k,B*vec3(.72,.72,.88),smoothstep(.8,.97,e)*.45);
  // Its barbs come apart along the stem, softly.
  float loose=smoothstep(.66,.5,u)*smoothstep(.16,.34,u),c=.5+.5*sin(u*95.-e*4.5); a*=1.-loose*smoothstep(.3,.75,e)*smoothstep(.35,.7,c); a*=.95;
  a*=smoothstep(1.,.93,e)*smoothstep(0.,.05,u)*smoothstep(n*.55+u*.3,n*.55+u*.3+.25,/* At a run it comes last and goes first. */ mix(uHere,smoothstep(.3,1.,uHere),uFront)*1.15); k*=mix(vec3(1.),vec3(.74,.8,.98),uDark*.6); if(a<.02) discard; o=vec4(k*a,a); }`;
const SHADOW = /* glsl */`uniform vec3 uToSun; uniform float uLow; void main(){ vec3 w=position; w.xz-=uToSun.xz/uToSun.y*max(w.y-uLow,0.); w.y=uLow+.012; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); gl_Position.z+=projectionMatrix[2][2]*.45; }`;

type Uniforms = Record<string, THREE.IUniform>;
export class Tail {
  private readonly made; /** It is somewhere else than a moment ago. */ fresh = true;
  constructor(mesh: (geometry: THREE.BufferGeometry, order: number, paint: THREE.ShaderMaterialParameters) => THREE.Mesh, uniforms: Uniforms, paint: THREE.ShaderMaterialParameters, shade: THREE.ShaderMaterialParameters, noise: string) {
    const strands = TAIL.strands.map(s => { const curve = new THREE.CatmullRomCurve3(s.way.map(p => new V3(...p))), rest = curve.getSpacedPoints(ROWS - 1), step = curve.getLength() / (ROWS - 1); return { ...s, rest, step, at: rest.map(p => p.clone()), look: new V3(...s.face).normalize() }; });
    const many = strands.length * ROWS * ACROSS, shape = new THREE.BufferGeometry(), how = new Float32Array(many * 4), order: number[] = [];
    strands.forEach((_, n) => { for (let r = 0; r < ROWS; r++) for (let c = 0; c < ACROSS; c++) { const i = (n * ROWS + r) * ACROSS + c, u = r / (ROWS - 1); how.set([u, c / (ACROSS - 1) * 2 - 1, max(0.004, TAIL.wide(u)), n], i * 4); if (r < ROWS - 1 && c < ACROSS - 1) order.push(i, i + 1, i + ACROSS, i + 1, i + ACROSS + 1, i + ACROSS); } });
    for (const name of ['position', 'normal']) shape.setAttribute(name, new THREE.BufferAttribute(new Float32Array(many * 3), 3).setUsage(THREE.DynamicDrawUsage)); shape.setAttribute('aHow', new THREE.BufferAttribute(how, 4)); shape.setIndex(order);
    mesh(shape, 2.5, { ...shade, vertexShader: SHADOW }); mesh(shape, 8.05, { ...paint, depthWrite: true, side: THREE.DoubleSide, uniforms, vertexShader: VERTEX, fragmentShader: LOOK(noise) });
    this.made = { strands, shape };
  }
  private readonly was = new V3();
  /** on: where the root of the tail is. low: the ground. runs: from 0 to 1. big: its size. */
  frame(on: THREE.Matrix4, t: number, dt: number, low: number, runs: number, big: number) {
    const { strands, shape } = this.made, root = new V3(0, 1.2, -0.85).applyMatrix4(on), went = root.clone().sub(this.was), jumped = this.fresh || went.length() > 2; this.was.copy(root); this.fresh = false;
    const position = shape.getAttribute('position') as THREE.BufferAttribute, normal = shape.getAttribute('normal') as THREE.BufferAttribute, to = new V3(), T = new V3(), side = new V3(), N = new V3(), look = new V3();
    strands.forEach((s, n) => {
      look.copy(s.look).transformDirection(on);
      s.rest.forEach((p, i) => {
        const u = i / (ROWS - 1), q = s.at[i]!, wave = s.sway * u * u * mix(1, 1.5, runs); to.copy(p); to.x += wave * sin(t * 1.7 - u * 3.2 + n * 1.3); to.y += wave * 0.8 * sin(t * (2.1 + runs * 3) - u * 4 + n * 2.1); /* At a run a wave goes down it. */ const goes = s.sway * 2.8 * u ** 1.6 * runs; to.x += goes * sin(t * 6.2 - u * 3.6 + n * 0.8); to.y += goes * 0.45 * sin(t * 6.2 - u * 3.6 + n * 0.8 + 1.4); to.applyMatrix4(on);
        if (jumped || !i) { q.copy(to); return; }
        // It comes along with the body, the tip a little late, and never gets longer.
        q.addScaledVector(went, mix(1, 0.3, u)).lerp(to, 1 - exp(-dt * mix(s.firm[0], s.firm[1], Math.sqrt(u)))); q.y = max(q.y, low + 0.1);
        const before = s.at[i - 1]!; q.sub(before).setLength(s.step * big).add(before);
      });
      s.at.forEach((q, i) => {
        T.copy(s.at[min(ROWS - 1, i + 1)]!).sub(s.at[max(0, i - 1)]!).normalize(); side.crossVectors(T, look).normalize(); N.crossVectors(side, T); const u = i / (ROWS - 1), w = max(0.004, TAIL.wide(u)) * big;
        for (let c = 0; c < ACROSS; c++) { const v = c / (ACROSS - 1) * 2 - 1, j = (n * ROWS + i) * ACROSS + c, up = -TAIL.cup * w * v * v; position.setXYZ(j, q.x + side.x * w * v + N.x * up, q.y + side.y * w * v + N.y * up, q.z + side.z * w * v + N.z * up); to.copy(N).addScaledVector(side, 2 * TAIL.cup * v).normalize(); normal.setXYZ(j, to.x, to.y, to.z); }
      });
    });
    position.needsUpdate = normal.needsUpdate = true;
  }
  /** Somewhere on it, for the mist: mostly toward the tips. */
  spot(to: THREE.Vector3, random: () => number) { const { strands } = this.made, s = strands[(random() * strands.length) | 0]!; return to.copy(s.at[Math.floor((1 - (random() * 0.75) ** 1.4) * (ROWS - 1))]!); }
}
