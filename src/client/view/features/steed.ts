// Draws the Spirit Mount: a skin that its bones move, a coat of still light, and mist that keeps coming off it and dissolves in the air. It also holds whoever rides it. Its shape is fetched for whoever has bought it, or once it stands beside the old spirit that sells it.
import * as THREE from 'three';
import { known } from '../settle';
import { gently } from '../ahead';
import type { Game, Person } from '../../game';
import { learnPonds, overPond } from '../../../rules/steed';
import { hands } from '../../hands';
import bodyUrl from '../../steed/body.json?url';
import { BONES } from '../../steed/bones';
import { clamp, COMES, ease, mix, ownsSteed, RIDE, ridersIn, Spring, takenIn, Steed, steed as mine } from '../../steed/ride';
import { Tail } from '../../steed/tail';
import { water } from '../../steed/water';
import { isReading } from './companion';
import { INK_VALUES } from '../ink';
import { SKY } from '../sky';
import { Bits } from './bits';
import type { ForestView } from '../forest/forest';
import { footingAt } from '../forest/soil';
import type { FeatureView, Scene } from './scene';
import { PAINT } from './wim';

const { PI, sin, cos, min, max, exp, random } = Math, TAU = PI * 2, V3 = THREE.Vector3;
const raw = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
const id = (name: string) => BONES.findIndex(b => b[0] === name), N = BONES.length;
/** The seat, on the back of the body as it stands. SIT: how much of the rider's robe lies below it. */
const SEAT = new V3(0, 1.235, -0.14), SIT = 0.235, UNIT = 0.03;

/** How high someone leaps onto it and off it, in tiles, on top of the way between the ground and the seat. */
const LEAPS_UP = 0.72, LEAPS_OFF = 0.66;
/** How long someone falls whose mount is suddenly gone, in seconds. */
const FALLS = 0.3;
/** Drops of a pond. */
const WET = [0xe2f6e8, 0xb9e4dc, 0x9ad8cc];
const NOISE = /* glsl */`float h3(vec3 p){p=fract(p*vec3(.1031,.103,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z);}`;
const SKIN = /* glsl */`uniform mat4 uBones[${N}]; in vec4 aBone, aMuch; mat4 skin(){return uBones[int(aBone.x+.5)]*aMuch.x+uBones[int(aBone.y+.5)]*aMuch.y+uBones[int(aBone.z+.5)]*aMuch.z+uBones[int(aBone.w+.5)]*aMuch.w;}`;
const VERTEX = /* glsl */`${SKIN} uniform float uOut; out vec3 vRest, vNormalW, vEye; void main(){ mat4 m=skin(); vec4 w=m*vec4(position,1.); vRest=position; vNormalW=normalize(mat3(m)*normal); w.xyz+=vNormalW*uOut; vEye=normalize(mat3(viewMatrix)*vNormalW); gl_Position=projectionMatrix*viewMatrix*w; }`;
/** How much of it is there: its feet and the ends of its antlers come apart. */
const THERE = /* glsl */`uniform float uHere, uFront; /* It comes together out of patches: from its feet up where it stands, and from its head back at a run, which is also how it goes, the tail first. */ float come(vec3 q){ float e=mix(clamp(q.y/3.1,0.,1.),clamp((1.2-q.z)/2.3,0.,1.),uFront)*.5+ns(q*4.3+vec3(0.,-uT*.8,3.))*.5; return smoothstep(e,e+.25,uHere*1.25); } float there(vec3 q){ float n=ns(q*6.+vec3(0.,-uT*.5,uT*.6)); return smoothstep(-.06,.34,q.y+(n-.5)*.3)*(1.-.6*smoothstep(2.6,3.,q.y+(n-.5)*.3))*come(q); }`;
/** The almond, as a line around it, in the plane of the eye. */
const ALMOND = (() => { const S = 0.0088, half = (p: number[][]) => new THREE.CatmullRomCurve3(p.map(([x, y]) => new V3(x! * S, y! * S, 0))).getPoints(12).slice(0, -1); return [...half([[-5.6, -1.4], [-1.6, 3.4], [3, 3.6], [6, 0.8]]), ...half([[6, 0.8], [2.6, -3.4], [-2.2, -3.6], [-5.6, -1.4]])].map(p => `vec2(${p.x.toFixed(4)},${p.y.toFixed(4)})`); })();
const EYE = [0.13, 1.9, 0.99] as const, LOOKS = new V3(0.75, 0.3, 1).normalize();
const LIGHT = /* glsl */`precision highp float; uniform float uT, uLine, uDark; uniform vec3 uToSun; in vec3 vRest, vNormalW, vEye; out vec4 o; ${NOISE}${THERE}
void main(){ vec3 q=vRest,n=normalize(vNormalW); float F=there(q),s=dot(n,uToSun),rim=1.-max(0.,normalize(vEye).z);
  float far=clamp(smoothstep(-.7,-1.6,q.z)+smoothstep(2.05,2.8,q.y)+smoothstep(.75,.1,q.y)*.7,0.,1.); vec3 A=mix(vec3(.84,.95,1.),vec3(.93,.9,1.),far),B=mix(vec3(.33,.61,.93),vec3(.58,.5,.93),far),line=B*vec3(.6,.6,.8);
  /* Part of its coat: it never moves. Only the mist does. */ float flow=ns(vec3(q.x*3.2,q.y*3.8+sin(q.z*3.)*.5,q.z*1.8)+3.),band=smoothstep(.42,.78,flow);
  vec3 k=mix(B,A,.22+.42*smoothstep(-.35,.45,s+(flow-.5)*.3)); k=mix(k,A,band*.38); k=mix(k,B,smoothstep(.42,.2,flow)*.3); k=mix(k,vec3(.97,.99,1.),smoothstep(.5,.95,s+(flow-.5)*.3)*.3); k=mix(k,A,smoothstep(.55,.9,rim)*.4); k=mix(k,line,smoothstep(.8,.97,rim)*.5);
  k=mix(k,vec3(.3,.38,.66),1.-smoothstep(.85,1.1,length((q-vec3(0.,1.815,1.228))/vec3(.036,.026,.04))));
  { float side=q.x<0.?-1.:1.; vec3 ed=vec3(${LOOKS.x.toFixed(4)}*side,${LOOKS.y.toFixed(4)},${LOOKS.z.toFixed(4)}),r=q-vec3(${EYE[0]}*side,${EYE[1].toFixed(2)},${EYE[2]});
    if(length(r)<.09){ vec3 sd=normalize(cross(vec3(0,1,0),ed)),u=cross(ed,sd); vec2 w=vec2(dot(r,sd)*side,dot(r,u)); vec2 V[${ALMOND.length}]=vec2[${ALMOND.length}](${ALMOND.join(',')}); float g=dot(w-V[0],w-V[0]),sg=1.;
      for(int a=0,b=${ALMOND.length - 1};a<${ALMOND.length};b=a,a++){ vec2 e=V[b]-V[a],h=w-V[a],c=h-e*clamp(dot(h,e)/dot(e,e),0.,1.); g=min(g,dot(c,c)); bvec3 t=bvec3(w.y>=V[a].y,w.y<V[b].y,e.x*h.y>e.y*h.x); if(all(t)||all(not(t))) sg=-sg; } g=sg*sqrt(g)-.0044; k=mix(k,vec3(.2,.22,.42),1.-smoothstep(-uLine*.35,uLine*.35,g)); } }
  k=mix(vec3(.86,.95,1.),k,smoothstep(.55,1.,come(q))); k*=mix(vec3(1.),vec3(.74,.8,.98),uDark*.6); float a=mix(.9,.97,smoothstep(.25,.9,rim))*F; if(a<.01) discard; o=vec4(k*a,a); }`;
/** The same way of darkening the ground as everyone's shadow, and never twice. */
const SHADE = { vertex: /* glsl */`${SKIN} uniform vec3 uToSun; uniform float uLow; void main(){ vec4 w=skin()*vec4(position,1.); w.xz-=uToSun.xz/uToSun.y*max(w.y-uLow,0.); w.y=uLow+.012; gl_Position=projectionMatrix*viewMatrix*w; gl_Position.z+=projectionMatrix[2][2]*.45; }`, fragment: 'precision highp float; uniform float uHere; out vec4 o; void main(){ o=vec4(mix(vec3(1.),vec3(.68,.72,.86),uHere),1.); }' };

const PUFF = {
  vertex: /* glsl */`in vec3 aAt, aFrom; in vec4 aHow; in vec2 aTurn; uniform vec3 uRight, uUp; out vec2 vAt; out vec4 vHow; out vec3 vAir; out float vSeed; void main(){ vAt=position.xy; vHow=aHow; vSeed=aTurn.y; float c=cos(aTurn.x),s=sin(aTurn.x); vec2 p=mat2(c,s,-s,c)*position.xy*aHow.x; vec3 wide=uRight*p.x+uUp*p.y; vAir=aFrom+wide; gl_Position=projectionMatrix*viewMatrix*vec4(aAt+wide,1.); }`,
  // All of them share one pattern, each the part where it came off. It takes that along, so it doesn't twinkle as it drifts, and that neighbors run together into wisps instead of standing there as balls. It frays with age, and what is left thins out: nothing ever just disappears.
  fragment: /* glsl */`precision highp float; in vec2 vAt; in vec4 vHow; in vec3 vAir; in float vSeed; uniform float uT; out vec4 o; ${NOISE}
void main(){ float r=length(vAt); if(r>1.) discard; float age=vHow.y,ball=1.-r*r; ball*=ball; vec3 q=vAir*vec3(2.6,3.1,2.6)+vec3(0.,-uT*.3,uT*.1); q+=.9*(ns(q*.9+uT*.12)-.5);
  float n=ns(q)*.55+ns(q*2.1+7.+vSeed*.6)*.3+ns(q*4.3)*.15, wisp=smoothstep(.3+age*.24,.68+age*.14,n); float a=ball*mix(.3+.7*wisp,wisp,smoothstep(0.,.45,age))*vHow.z; if(a<.004) discard;
  vec3 k=mix(mix(vec3(.56,.8,1.),vec3(.74,.72,1.),vHow.w),vec3(.9,.965,1.),wisp*.75*ball+.15); o=vec4(k*a,a*.82); }`,
};
/** Where the mist comes off: how much of it from there, how big it begins and gets, how long it lasts, how fast it rises, and how far it goes to the side. */
const FROM = [
  { name: 'feet', much: 0.36, size: [0.13, 0.42], lasts: 1.5, up: 0.12, out: 0.3, thick: 0.36, is: (p: THREE.Vector3) => p.y < 0.3 },
  { name: 'tail', much: 0.27, size: [0.1, 0.36], lasts: 2.0, up: 0.3, out: 0.16, thick: 0.4, is: (p: THREE.Vector3) => p.z < -0.95 },
  { name: 'antlers', much: 0.15, size: [0.06, 0.24], lasts: 1.7, up: 0.36, out: 0.1, thick: 0.42, is: (p: THREE.Vector3) => p.y > 2.2 },
  { name: 'back', much: 0.22, size: [0.1, 0.34], lasts: 1.6, up: 0.22, out: 0.2, thick: 0.34, is: (p: THREE.Vector3) => p.y > 0.7 && p.y < 1.3 && p.z < 0.75 },
] as const;

interface Body { at: string; out: string; bones: string; weights: string; order: string }
type Walker = { x: number; z: number; r: number };
/** who: whoever rides it. */
function build(game: Game, BODY: Body, walkers: readonly Walker[], steed: Steed, who: () => Person | null, /** How thick its mist is. In a group everyone has less, or it would hide them. */ thick: () => number) {
  const group = new THREE.Group(), position = Float32Array.from(new Int16Array(raw(BODY.at)), v => v / 8000), shape = new THREE.BufferGeometry(), bone = new Uint8Array(raw(BODY.bones)), much = new Uint8Array(raw(BODY.weights));
  shape.setAttribute('position', new THREE.BufferAttribute(position, 3)); shape.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(raw(BODY.out)), 3, true));
  shape.setAttribute('aBone', new THREE.BufferAttribute(Float32Array.from(bone), 4)); shape.setAttribute('aMuch', new THREE.BufferAttribute(much, 4, true)); shape.setIndex(new THREE.BufferAttribute(new Uint16Array(raw(BODY.order)), 1));
  const uBones = { value: BONES.map(() => new THREE.Matrix4()) }, uT = { value: 0 }, uLow = { value: 0 }, uHere = { value: 0 }, uFront = { value: 1 }, own = { uBones, uT, uLow, uHere, uFront, uToSun: SKY.uToSun, uDark: SKY.uDark, uLine: INK_VALUES.uLine };
  const mesh = (geometry: THREE.BufferGeometry, order: number, paint: THREE.ShaderMaterialParameters) => { const m = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, ...paint })); m.renderOrder = order; m.frustumCulled = false; group.add(m); return m; };
  mesh(shape, 2.5, { ...PAINT, uniforms: own, vertexShader: SHADE.vertex, fragmentShader: SHADE.fragment, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, stencilWrite: true, stencilRef: 0, stencilFuncMask: 2, stencilWriteMask: 2, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.InvertStencilOp, side: THREE.DoubleSide });
  // First only how near it is, so that its far side doesn't shine through.
  mesh(shape, 8, { uniforms: { ...own, uOut: { value: 0 } }, transparent: true, colorWrite: false, vertexShader: VERTEX, fragmentShader: `precision highp float; uniform float uT; in vec3 vRest; out vec4 o; ${NOISE}${THERE} void main(){ if(there(vRest)<.45) discard; o=vec4(0.); }` });
  mesh(shape, 8.1, { ...PAINT, depthFunc: THREE.LessEqualDepth, uniforms: { ...own, uOut: { value: 0 } }, vertexShader: VERTEX, fragmentShader: LIGHT });

  const tail = new Tail(mesh, own, PAINT, { ...PAINT, uniforms: own, fragmentShader: SHADE.fragment, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, stencilWrite: true, stencilRef: 0, stencilFuncMask: 2, stencilWriteMask: 2, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.InvertStencilOp, side: THREE.DoubleSide }, NOISE);

  // The reins: two soft cords of light from its mouth.
  const LONG = 18, ROUND = 6, cords = [0, 1].map(() => { const g = new THREE.BufferGeometry(), order: number[] = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((LONG + 1) * ROUND * 3), 3)); for (let i = 0; i < LONG; i++) for (let j = 0; j < ROUND; j++) { const a = i * ROUND + j, b = i * ROUND + (j + 1) % ROUND; order.push(a, b, a + ROUND, b, b + ROUND, a + ROUND); } g.setIndex(order); mesh(g, 8.15, { side: THREE.DoubleSide, uniforms: own, vertexShader: 'void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'precision highp float; uniform float uDark, uHere; out vec4 o; void main(){ float a=smoothstep(.55,1.,uHere); if(a<.01) discard; /* or they would cut a line out of the mist behind them. */ o=vec4(mix(vec3(1.,.93,.74),vec3(.85,.86,.9),uDark*.6),a); }', transparent: true }); return g; });

  // The mist.
  const MANY = (hands.touch ? 300 : 560) * (steed === mine ? 1 : 0.4) | 0, quad = new THREE.InstancedBufferGeometry(), at = new THREE.InstancedBufferAttribute(new Float32Array(MANY * 3), 3), how = new THREE.InstancedBufferAttribute(new Float32Array(MANY * 4), 4), turn = new THREE.InstancedBufferAttribute(new Float32Array(MANY * 2), 2), born = new THREE.InstancedBufferAttribute(new Float32Array(MANY * 3), 3);
  quad.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); quad.setIndex([0, 1, 2, 0, 2, 3]); for (const [name, a] of [['aAt', at], ['aHow', how], ['aTurn', turn], ['aFrom', born]] as const) { a.setUsage(THREE.DynamicDrawUsage); quad.setAttribute(name, a); }
  const uRight = { value: new V3(1, 0, 0) }, uUp = { value: new V3(0, 1, 0) }, fog = mesh(quad, 9, { ...PAINT, uniforms: { uT, uRight, uUp }, vertexShader: PUFF.vertex, fragmentShader: PUFF.fragment });
  fog.onBeforeRender = (_r, _s, camera) => { uRight.value.setFromMatrixColumn(camera.matrixWorld, 0); uUp.value.setFromMatrixColumn(camera.matrixWorld, 1); };
  const puffs = Array.from({ length: MANY }, () => ({ x: 0, y: 0, z: 0, from: new V3(), home: false, to: new V3(), off: new V3(), vx: 0, vy: 0, vz: 0, age: 9, lasts: 1, a: 0.1, b: 0.4, thick: 0, spin: 0, turn: 0, seed: random(), lilac: 0 })); let next = 0, owed = 0, burst = 0, alive = 0;
  const spots = FROM.map(f => { const all: number[] = [], p = new V3(); for (let i = 0; i < position.length / 3; i += 3) if (f.is(p.fromArray(position, i * 3))) all.push(i); return all; });

  // The bones.
  const joints = BONES.map(([, up, p]) => { const o = new THREE.Object3D(), q = up < 0 ? [0, 0, 0] : BONES[up]![2]; o.position.set(p[0] - q[0]!, p[1] - q[1]!, p[2] - q[2]!); o.rotation.order = 'YXZ'; return o; }), root = new THREE.Object3D(), unrest = BONES.map(([, , p]) => new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2]));
  BONES.forEach(([name, up], i) => { joints[i]!.name = name; (up < 0 ? root : joints[up]!).add(joints[i]!); }); known(group, 'Spirit Mount', joints);
  const J = Object.fromEntries(BONES.map(([name], i) => [name, joints[i]!])) as Record<string, THREE.Object3D>, BASE = joints[0]!.position.y, BACK = joints[0]!.position.z;
  const placed = (name: string, x: number, y: number, z: number, to = new V3()) => to.set(x, y, z).applyMatrix4(uBones.value[id(name)]!);
  const skinned = (i: number, to: THREE.Vector3) => { const p = new V3().fromArray(position, i * 3); to.set(0, 0, 0); const q = new V3(); for (let j = 0; j < 4; j++) { const w = much[i * 4 + j]! / 255; if (w) to.addScaledVector(q.copy(p).applyMatrix4(uBones.value[bone[i * 4 + j]!]!), w); } return to; };
  const flops = [0, 1].map(() => ({ ear: new Spring(0, 11, 0.75), lobe: new Spring(0, 9, 0.65), yaw: new Spring(0, 8, 0.8) })); let headWas = 1.9, headFast = 0;
  /** On the way somewhere else by magic: see takenIn. */ let trip: { gone: number; lift: number; leaves: boolean } | undefined;
  let air = 0, nose = 0, bank = 0, fast = 0, holds = 0;

  /** Its hooves on a pond: a ring and a few drops where each comes down, and a drip. */
  let land: ForestView | null = null, leapt = false, wet = 0; const rounds = [0, 0, 0, 0], falls: string[] = [], nears: string[] = [], bits = new Bits(); bits.mesh.visible = false; group.add(bits.mesh);
  function hoof(name: string, big: number) {
    const [x, y, z] = BONES[id(name)]![2], at = placed(name, x, y, z); if (!land?.splash(at.x, at.z) && !(land && overPond(game.land, at.x, at.z))) return;
    bits.throw('drop', Math.round(2 + 4 * big), at.x, at.z, steed.facing, 1.5, 0.8 + 1.3 * big, WET, steed.ground + 0.05, 0.06); wet = 1.5;
  }
  /** The drop that is heard for one hoof. Speakers are always a little late, so while it walks or runs this comes just before the hoof is down (NEAR of its round). */
  const NEAR = 0.93;
  /** One hoof in four makes no sound, so that there are slightly fewer drops than steps. */
  const SILENT = 'heel0';
  function drop(name: string, big: number, after = 0) { if (name === SILENT) return; const [x, y, z] = BONES[id(name)]![2], at = placed(name, x, y, z); if (land && (land.groundAt(at.x, at.z) === 'water' || overPond(game.land, at.x, at.z)) && steed === mine) water.step(big, after); }
  /** The stride. Every leg goes its own round: back while it carries, and up and forward again. */
  function run(t: number, dt: number) {
    const rush = clamp(steed.rushes / 5), comes = steed.comes, back = comes * steed.start.back, aside = comes * steed.start.aside, { stride: p, speed } = steed, g = max(steed.gallop, rush), moving = max(steed.moves, rush), u = steed.jump?.u ?? 1; air += ((steed.jump && u < 0.86 ? 1 : 0) - air) * (1 - exp(-dt * 11)); nose += ((steed.jump ? 0.3 * cos(PI * u) : 0) - nose) * (1 - exp(-dt * 13)); const m = moving * (1 - air), w = m * (1 - g), r = m * g, still = (1 - moving) * (1 - air);
    fast += ((speed / RIDE.fast) - fast) * (1 - exp(-dt * 5)); bank += (clamp(steed.turns, -5, 5) * (speed / RIDE.fast) * -0.065 - bank) * (1 - exp(-dt * 6));
    // It comes in with a bound out of the light.
    const bound = steed.mode === 'up' ? clamp(steed.t / COMES.takes) : 1, sf = sin(steed.facing), cf = cos(steed.facing);
    root.position.set(steed.x - sf * back + cf * aside, steed.ground + steed.up + (trip?.lift ?? 0) + 0.3 * sin(PI * bound), steed.z - cf * back - sf * aside); root.rotation.set(-nose - steed.tilt.x - (bound < 1 ? 0.24 * cos(PI * bound) * ease(bound * 5) * ease((1 - bound) * 5) : 0), steed.facing, bank, 'YXZ'); const big = steed.pop.x * (1 - 0.1 * ease(1 - steed.here) * (steed.mode === 'free' || steed.mode === 'down' ? 1 : 0)); root.scale.set(mix(0.6, 1, min(1, big)), big, mix(0.6, 1, min(1, big)));
    const wave = (at: number, times = 1) => cos(TAU * times * (p - at)), breath = sin(t * 1.7);
    J.body!.position.set(0, BASE + r * 0.1 * wave(0.97) + w * 0.022 * wave(0.1, 2) + still * 0.008 * breath + steed.dip.x - r * 0.03, BACK + r * 0.05 * wave(0.2));
    J.body!.rotation.set(-r * 0.095 * wave(0.42) + w * 0.018 * wave(0.3, 2) - steed.dip.x * 0.25, 0, w * 0.03 * wave(0.1));
    J.hips!.rotation.set(-r * (0.23 * wave(0.02) - 0.03), w * 0.05 * wave(0), w * 0.035 * wave(0.25)); J.chest!.rotation.set(r * (0.1 * wave(0.05) + 0.02) + still * 0.008 * breath, -w * 0.04 * wave(0), 0);
    const looks = still * (0.3 * ease(sin(t * 0.31) * 2) * sin(t * 0.23 + 1)), pitch = J.body!.rotation.x + J.chest!.rotation.x, swing = clamp(steed.turns, -3, 3);
    J.neck!.rotation.set(r * (0.34 + 0.13 * wave(0.55)) + w * (0.07 + 0.04 * wave(0.2, 2)) - pitch * 0.5 + still * 0.02 * sin(t * 0.9), looks * 0.45 + swing * 0.05, 0);
    J.nape!.rotation.set(-r * (0.05 + 0.05 * wave(0.62)) - w * 0.02 + still * 0.02 * sin(t * 0.9 + 1), looks * 0.35 + swing * 0.06, 0);
    J.head!.rotation.set(-J.neck!.rotation.x - J.nape!.rotation.x - pitch * 0.8 + r * 0.17 + w * 0.05 * wave(0.35, 2) + still * 0.03 * sin(t * 0.7), looks * 0.4 + swing * 0.05, looks * 0.08);
    for (const [i, a] of [0.55, 0.8, 1].entries()) J[`tail${i + 1}`]!.rotation.set(r * (0.1 * (1 - i) + 0.13 * a * wave(0.12 + i * 0.13)) + 0.05 * a * sin(t * 1.4 - i * 0.8), (0.1 + 0.05 * m) * a * sin(t * 1.9 - i * 0.9) - swing * 0.06, 0);
    for (let i = 0; i < 2; i++) {
      for (const front of [true, false]) {
        const off = front ? mix([0.25, 0.75][i]!, [0.4, 0.55][i]!, g) : mix([0.5, 0.0][i]!, [0.12, 0.0][i]!, g), q = (((p - off) % 1) + 1) % 1, leg = i * 2 + (front ? 0 : 1), down = q < rounds[leg]! - 0.5 && !steed.jump,  c = cos(TAU * q), near = (q + 1 - NEAR) % 1 < (rounds[leg]! + 1 - NEAR) % 1 - 0.5 && !steed.jump, lifts = q > 0.46 ? Math.pow(sin(PI * (q - 0.46) / 0.54), 1.4) : 0; rounds[leg] = q; const hoofed = `${front ? 'toe' : 'heel'}${i}`; if (steed.moves > 0.3) { if (down) falls.push(hoofed); if (near) nears.push(hoofed); }
        if (front) {
          J[`arm${i}`]!.rotation.set(-(w * 0.4 * c + r * (0.78 * c + 0.12)) - lifts * (w * 0.12 + r * 0.22), 0, 0); J[`knee${i}`]!.rotation.set(lifts * (w * 0.75 + r * 1.55), 0, 0); J[`toe${i}`]!.rotation.set(lifts * (w * 0.4 + r * 0.75) + max(0, -c) * r * 0.25, 0, 0);
        } else {
          J[`thigh${i}`]!.rotation.set(-(w * 0.34 * c + r * (0.68 * c - 0.02)) - lifts * (w * 0.14 + r * 0.25), 0, 0); J[`hock${i}`]!.rotation.set(lifts * (w * 0.5 + r * 0.95) - max(0, -c) * r * 0.22, 0, 0); J[`heel${i}`]!.rotation.set(-lifts * (w * 0.45 + r * 0.75) + max(0, -c) * r * 0.3, 0, 0);
        }
      }
    }
    // In a leap it folds its front legs under its chest and draws its hind legs after it.
    if (air > 0.001) { const late = air * ease((u - 0.42) / 0.42); for (let i = 0; i < 2; i++) { J[`arm${i}`]!.rotation.x += air * (-0.95 + i * 0.16 + late * 0.25); J[`knee${i}`]!.rotation.x += air * (1.65 - late * 0.95); J[`toe${i}`]!.rotation.x += air * 0.5; J[`thigh${i}`]!.rotation.x += air * 0.75 - late * 1.15; J[`hock${i}`]!.rotation.x += -air * 0.15 + late * 1.0; J[`heel${i}`]!.rotation.x += air * 0.35 - late * 0.8; } J.neck!.rotation.x += air * 0.16; J.head!.rotation.x += nose - air * 0.1; J.tail1!.rotation.x += air * 0.2; }
    // Standing, one front foot is a little ahead.
    J.arm1!.rotation.x -= still * 0.1; J.knee1!.rotation.x += still * 0.12; J.thigh0!.rotation.x += still * 0.07;
    // Its ears are heavy: they fly up as the head drops, swing after its turns and trail behind it at a run.
    const headAt = steed.up + J.body!.position.y + J.neck!.rotation.x * -0.5, headGoes = (headAt - headWas) / max(dt, 0.004), jolt = clamp((headGoes - headFast) / max(dt, 0.004), -30, 30); headWas = headAt; headFast = headGoes;
    flops.forEach((f, i) => { const s = i ? 1 : -1; f.ear.go(clamp(-headGoes * 0.07 - jolt * 0.002, -0.05, 0.18) + fast * 0.12 + still * 0.03 * sin(t * 1.3 + i), dt); f.lobe.go(clamp(-headGoes * 0.11 - jolt * 0.003, -0.07, 0.24) + fast * 0.18, dt); f.yaw.go(fast * 0.4 + clamp(steed.turns, -3, 3) * 0.04 * s, dt); J[`ear${i}`]!.rotation.set(0, s * f.yaw.x, s * f.ear.x); J[`lobe${i}`]!.rotation.set(f.yaw.x * 0.5, 0, s * f.lobe.x); });
    root.updateMatrixWorld(true); joints.forEach((o, i) => uBones.value[i]!.multiplyMatrices(o.matrixWorld, unrest[i]!));
    // Down from a leap it lands on all four.
    if (leapt && !steed.jump) for (const [i, name] of ['toe0', 'toe1', 'heel0', 'heel1'].entries()) { hoof(name, 1); drop(name, 1, i * 0.045); } else if (steed.here > 0.5) { for (const name of falls) hoof(name, 0.2 + 0.5 * g); for (const name of nears) drop(name, 0.2 + 0.5 * g); } falls.length = nears.length = 0; leapt = !!steed.jump;
    const s = placed('body', SEAT.x, SEAT.y, SEAT.z), h = placed('hips', SEAT.x, SEAT.y, SEAT.z); s.lerp(h, 0.35); steed.seat.x = s.x; steed.seat.y = s.y; steed.seat.z = s.z;
  }

  /** Whoever rides: they follow the back of the animal a moment late, lean into its turns and give with every stride. */
  const bounce = new Spring(0, 24, 0.5), nods = new Spring(0, 13, 0.55), sways = new Spring(0, 10, 0.6); let seatWas = 1.2, seatFast = 0;
  const hand = [new V3(), new V3()]; let rises = false, seated = false;
  function ride(dt: number) {
    const me = who(); if (!me) return;
    // Called in the middle of a blow, it lifts them as they stand there, and turns them from that and not from the way they walked.
    if (steed.mode === 'up' && !rises && me.pose?.turn !== undefined) steed.from.facing = me.pose.turn;
    rises = steed.mode === 'up';
    if (!steed.rides) {
      if (holds > 0) me.pose = null; holds = 0;
      // It was gone at once, because they lost their last heart or the rules took them elsewhere: they fall from where they sat.
      const { falls } = steed; if (falls) { falls.t += dt; const u = falls.t / FALLS; if (u >= 1 || me.pose?.afloat) steed.falls = null; else me.pose = { ...me.pose, lift: (me.pose?.lift ?? 0) + falls.high * (1 - u * u) }; }
      return;
    }
    // Whoever is knocked out falls as they are, and doesn't leap.
    if (steed.mode === 'down' && (me.pose?.lie ?? 0) > 0) { steed.end(); holds = 0; return; }
    const { mode, t, seat, stride: p, gallop: g, moves: m } = steed, low = seat.y - SIT, r = m * g, w = m * (1 - g);
    const v = (seat.y - seatWas) / max(dt, 0.004); seatWas = seat.y; const push = clamp((v - seatFast) / max(dt, 0.004), -40, 40); seatFast = v;
    // As the back comes up it presses them together, and as it drops they are light for a moment.
    bounce.go(-push * 0.0021, dt); nods.go(r * (0.17 + 0.1 * cos(TAU * (p - 0.5))) + w * (0.02 + 0.03 * cos(TAU * 2 * (p - 0.35))) - steed.dip.x * 0.8 + nose * 0.75 + air * 0.08, dt); sways.go(-bank * 0.9 + w * 0.05 * cos(TAU * (p - 0.1)), dt);
    const up = max(-0.03, bounce.x * 0.8), give = clamp(-bounce.x * 1.1, -0.07, 0.1);
    let sits = 1, x = seat.x, y = low + up, z = seat.z, facing = steed.facing, lean = nods.x, arms = 0.62 - r * 0.05 + 0.06 * r * cos(TAU * (p - 0.6)), out = 0.22 + 0.1 * r * cos(TAU * (p - 0.55)), drop = 0, squash = 0, tips = 0, swings = 0, leg = 1;
    const turned = (from: number, to: number, k: number) => from + Math.atan2(sin(to - from), cos(to - from)) * k, { from, launch } = steed, ground = mode === 'down' ? footingAt(game.land.map, launch.x, launch.z) : steed.ground;
    if (mode === 'up') {
      // They leap as it comes in under them, high over its back with one leg swung wide, and land in the seat. They go to where the seat will be, and not to where it is on its run.
      const u = clamp(t / COMES.seated), s = sin(steed.facing), c = cos(steed.facing), back = steed.comes * steed.start.back, aside = steed.comes * steed.start.aside, bound = 0.3 * sin(PI * clamp(t / COMES.takes)), off = (u < 0.16 ? u * u / 0.32 : u - 0.08) / 0.92, k = ease(u * 0.9 + 0.1 * u * u);
      x = mix(steed.x + from.x, x + s * back - c * aside, k); z = mix(steed.z + from.z, z + c * back + s * aside, k); const sat = low - bound; y = u < 1 ? max(ground, mix(ground, sat, off) + 4 * LEAPS_UP * off * (1 - off)) : low + up;
      const air = sin(PI * u), swung = sin(PI * clamp((u - 0.12) / 0.8)); facing = turned(from.facing, facing, ease(u * 1.5)); sits = ease(u * 1.5 - 0.5); lean = mix(0.3 * sin(TAU * min(u, 0.5)) - 0.12 * air, lean, ease(u * 2 - 1)); arms = mix(1.9 * air, arms, ease(u * 2 - 1)); out = mix(0.9 * air, out, ease(u * 2 - 1)); squash = 0.09 * (1 - ease(u / 0.14)) * ease(u / 0.05) - 0.07 * air; tips = -0.3 * air; swings = swung;
      if (u >= 1 && !seated) { steed.dip.v = -1.25; bounce.v += 1.6; } seated = u >= 1;
      if (t <= dt * 1.5) { bounce.x = bounce.v = nods.x = nods.v = sways.x = sways.v = 0; seatFast = 0; }
    } else if (mode === 'down') {
      // The same leap as onto it, the other way around: they press into the seat, leap up and off with one leg swung wide over its back, and come down on their feet, looking where they rode.
      const u = clamp(t / steed.drops), k = 1.34 * u - 0.34 * u * u; x = mix(from.x, launch.x, k); z = mix(from.z, launch.z, k); const air = sin(PI * u), off = (u < 0.16 ? u * u / 0.32 : u - 0.08) / 0.92, high = LEAPS_OFF + (steed.drops - RIDE.drops) * 1.6; y = mix(from.y, ground, off) + 4 * high * off * (1 - off); facing = turned(steed.facing, from.facing, ease(u * 2.5));
      // The leg on the far side goes over. Their arms fly up, and they are ready to run as they land.
      leg = (launch.x - from.x) * cos(steed.facing) - (launch.z - from.z) * sin(steed.facing) > 0 ? -1 : 1;
      if (t <= dt * 1.5) steed.dip.v = -1.5;
      sits = 1 - ease(u * 1.5); lean = mix(lean, 0.06, ease(u * 2)) + 0.3 * sin(TAU * min(u, 0.5)) - 0.12 * air; arms = mix(arms, 0, ease(u * 2)) + 1.9 * air; out = mix(out, 0, ease(u * 2)) + 0.9 * air; squash = 0.09 * (1 - ease(u / 0.14)) * ease(u / 0.05) - 0.07 * air; tips = -0.3 * air * leg; swings = sin(PI * clamp((u - 0.08) / 0.8));
      if (u >= 1) { const b = sin(PI * Math.pow(clamp((t - steed.drops) / RIDE.lands), 0.7)); y = ground; drop = 3.4 * b; squash = 0.07 * b; lean = 0.06 + 0.1 * b; out = 0; }
    }
    if (mode !== 'up') seated = false;
    const on = mode === 'on', side = sways.x * sits + tips; steed.rider.x = x; steed.rider.y = y; steed.rider.z = z; steed.rider.facing = facing;
    if (on) steed.from.y = y;
    if (steed === mine) game.carry({ x, z, facing }); me.walking = false; me.drawn = 0; me.empty = true;
    const foot = (s: number) => [s * 4.6 * sits + (s === leg ? s * 6 * swings * (1 - sits) : 0), 5.4 * sits + (s === leg ? 6 : 2.5) * swings * (1 - sits), (8 + 1.4 * r * cos(TAU * (p - 0.5))) * sits, s * 0.3 * sits] as const;
    me.pose = { ...(trip ? { gone: trip.gone } : {}), afloat: true, lift: y, drop, turn: facing, lean, bend: 0.07 * r * sits, twist: (0.04 * w * cos(TAU * p) + clamp(steed.turns, -2, 2) * 0.05) * sits, arms: [{ up: arms, out }, { up: arms, out }],
      more: { side, x: 0, z: 0, give: give * sits + squash, head: [clamp(steed.turns, -3, 3) * 0.09 * sits, -lean * 0.7, -side * 0.6], free: { yaw: 0, elev: 0, far: 1, much: 0 }, feet: [foot(-1), foot(1)] } };
    holds += ((on || (mode === 'up' && t > COMES.seated * 0.8) ? 1 : 0) - holds) * (1 - exp(-dt * 16)); holds = max(holds, 1e-3);
    const c = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(lean, facing, side, 'YXZ')).setPosition(x, y, z);
    hand.forEach((h, i) => { const a = -(1.75 - out * 0.25) * arms, Y = -9 * (1 + out * 0.4), Z = 3.4; h.set((i ? 1 : -1) * 5.4 * UNIT, (21 + Y * cos(a) - Z * sin(a)) * UNIT, (0.8 + Y * sin(a) + Z * cos(a)) * UNIT).applyMatrix4(c); });
  }

  const curve = new THREE.CatmullRomCurve3([new V3(), new V3(), new V3(), new V3()]), spot = new V3(), along = new V3(), a1 = new V3(), a2 = new V3(), rest = new V3();
  function reins() {
    const h = ease(holds);
    cords.forEach((g, i) => {
      const s = i ? 1 : -1, P = curve.points as THREE.Vector3[], H = hand[i]!; placed('head', s * 0.085, 1.8, 1.06, P[0]);
      placed('nape', s * mix(0.24, 0.3, h), mix(1.58, 1.6, h), 0.72, P[1]!); placed('chest', s * 0.25, 1.36, 0.34, P[2]!); placed('chest', 0, 1.27, 0.0, P[3]!);
      if (h > 0) { a1.lerpVectors(P[1]!, H, 0.62); a1.y -= 0.05; P[2]!.lerp(a1, h); P[3]!.lerp(H, h); }
      const out = g.getAttribute('position') as THREE.BufferAttribute;
      for (let n = 0; n <= LONG; n++) { curve.getPoint(n / LONG, spot); curve.getTangent(n / LONG, along); a1.set(0, 1, 0).cross(along).normalize(); a2.copy(along).cross(a1); for (let j = 0; j < ROUND; j++) { const a = j / ROUND * TAU; rest.copy(spot).addScaledVector(a1, cos(a) * 0.017).addScaledVector(a2, sin(a) * 0.017); out.setXYZ(n * ROUND + j, rest.x, rest.y, rest.z); } }
      out.needsUpdate = true;
    });
  }

  function mist(t: number, dt: number) {
    const vx = sin(steed.facing) * steed.speed, vz = cos(steed.facing) * steed.speed, quick = clamp(steed.speed / RIDE.fast);
    // Much of it as the deer comes, around it out of the ground, and as it goes, out of all of its body.
    const { mode, here } = steed, runs = mode === 'up', comes = (runs && steed.t < COMES.takes) || (mode === 'shown' && steed.t < RIDE.rises * 0.8), goes = (mode === 'down' || mode === 'free' || (trip?.leaves === true && trip.gone > 0.01)) && here > 0.12;
    if (comes || goes) burst = min(30, burst + dt * MANY * (comes ? 0.62 : 0.66)); if (here > 0 && !goes) owed = min(40, owed + dt * MANY / 1.75 * mix(0.55, 1, clamp(quick * 1.4)) * here);
    while (owed >= 1 || burst >= 1) {
      const bursts = burst >= 1; if (bursts) burst--; else owed--;
      let pick = random(), f = 0; while (f < FROM.length - 1 && pick > FROM[f]!.much) pick -= FROM[f++]!.much;
      const from = FROM[f]!, all = spots[f]!, q = puffs[next = (next + 1) % MANY]!, a = random() * TAU, o = from.out * (0.4 + random() * 0.6), size = 0.75 + random() * 0.6; if (from.name === 'tail') tail.spot(spot, random); else skinned(bursts && goes ? (random() * position.length / 3) | 0 : all[(random() * all.length) | 0]!, spot);
      if (bursts && comes && !runs) spot.set(steed.x + sin(a) * (0.3 + random() * 0.6), steed.ground + 0.06 + random() * 0.15, steed.z + cos(a) * (0.3 + random() * 0.6));
      // Spread along the way of this picture, so that it never comes off in lumps.
      const k = random() * dt; q.x = spot.x - vx * k + sin(a) * 0.04; q.y = max(steed.ground + 0.06, spot.y + (random() - 0.4) * 0.05); q.z = spot.z - vz * k + cos(a) * 0.04;
      q.from.set(q.x, q.y, q.z); const keeps = 0.42 + random() * 0.2; q.vx = vx * keeps + sin(a) * o; q.vz = vz * keeps + cos(a) * o; q.vy = from.up * (0.6 + random() * 0.8); q.age = 0; q.lasts = from.lasts * (0.65 + random() * 0.7) * mix(1, 0.86, quick); q.a = from.size[0] * size; q.b = from.size[1] * size * (1 + quick * 0.5); q.thick = from.thick * (0.7 + random() * 0.5) * 1.25; q.turn = random() * TAU; q.spin = (random() - 0.5) * 1.3; q.seed = random(); q.lilac = random() * (from.name === 'tail' || from.name === 'antlers' ? 1 : 0.5);
      // Out of the air around and behind it, and into it, as it gallops in.
      q.home = bursts && runs; if (q.home) { const ahead = 0.5 + random() * 1.5, b = random() * TAU, wide = 0.25 + random() * 0.55, s = sin(steed.facing), c = cos(steed.facing), u = cos(b) * wide; q.to.set(spot.x - root.position.x, spot.y - root.position.y, spot.z - root.position.z); q.off.set(-s * ahead + c * u, sin(b) * wide * 0.7, -c * ahead - s * u); q.lasts = 0.26 + random() * 0.2; q.a = 0.17 + random() * 0.16; q.b = 0.24 + random() * 0.12; q.thick = 0.62; continue; }
      // Around it and up, as it comes up where it stands. Softly apart and up, as it goes.
      if (bursts) { if (comes) { q.vx = vx * 0.8 + cos(a) * 1.5 + sin(a) * 0.5; q.vz = vz * 0.8 - sin(a) * 1.5 + cos(a) * 0.5; q.vy = 0.7 + random() * 1.3; q.lasts = 0.7 + random() * 0.7; } else { /* It streams after it. */ const more = 0.35 + random() * 0.35; q.vx += vx * more; q.vz += vz * more; q.vy = 0.2 + random() * 0.45; q.lasts = 0.35 + random() * 0.6; } q.a = 0.14 + random() * 0.08; q.b = 0.38 + random() * 0.2; q.thick = comes ? 0.5 : 0.33; }
    }
    const veil = thick(), slow = exp(-dt * 2.3), P = at.array as Float32Array, H = how.array as Float32Array, T = turn.array as Float32Array;
    alive = 0; puffs.forEach((q, i) => {
      if (q.age >= q.lasts) { H[i * 4] = 0; return; }
      q.age += dt; alive++; const u = q.age / q.lasts;
      if (u >= 1) { H[i * 4] = 0; return; }
      if (q.home) {
        const k = 1 - ease(u), x = root.position.x + q.to.x + q.off.x * k, y = root.position.y + q.to.y + q.off.y * k, z = root.position.z + q.to.z + q.off.z * k;
        q.x = P[i * 3] = x; q.y = P[i * 3 + 1] = max(steed.ground + 0.05, y); q.z = P[i * 3 + 2] = z; born.setXYZ(i, q.from.x, q.from.y, q.from.z); H[i * 4] = mix(q.a, q.b, u); H[i * 4 + 1] = 0.45; H[i * 4 + 2] = veil * q.thick * ease(u / 0.3) * (1 - ease((u - 0.6) / 0.4)); H[i * 4 + 3] = q.lilac; T[i * 2] = q.turn; T[i * 2 + 1] = q.seed; return;
      }
      // The air itself moves in slow curls.
      const cx = sin(q.z * 2.1 + t * 0.9) + sin(q.y * 3.3 - t * 1.3 + q.seed * 4), cz = cos(q.x * 2.3 - t * 0.8) + sin(q.y * 2.7 + t * 1.1 + q.seed * 6);
      q.vx = q.vx * slow + cx * 0.34 * dt; q.vz = q.vz * slow + cz * 0.34 * dt; q.vy += (0.24 - q.vy) * dt * 0.7; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.turn += q.spin * dt;
      P[i * 3] = q.x; P[i * 3 + 1] = q.y; P[i * 3 + 2] = q.z; born.setXYZ(i, q.from.x, q.from.y, q.from.z); H[i * 4] = mix(q.a, q.b, 1 - (1 - u) * (1 - u)); H[i * 4 + 1] = u; H[i * 4 + 2] = veil * q.thick * ease(u / 0.22) * (1 - ease((u - 0.45) / 0.55)); H[i * 4 + 3] = q.lilac; T[i * 2] = q.turn; T[i * 2 + 1] = q.seed;
    });
    at.needsUpdate = how.needsUpdate = turn.needsUpdate = born.needsUpdate = true;
  }

  const solid = group.children.filter(o => o !== fog && o !== bits.mesh); let called = 0;
  return {
    group, onLand(to: ForestView) { land = to; },
    frame(now: number, elapsed: number) {
      const dt = min(0.05, max(0.001, elapsed / 1000)), t = now / 1000;
      if (!steed.placed) { if (__TRY__) Object.assign(globalThis, { steed, land: game.land }); /* for trying it from a script */ if (!game.me) return; steed.placed = true; }
      uT.value = t % 1000; if (steed === mine) steed.update(game, dt); else { const rider = who(); steed.follow(game, rider?.shown ?? steed, rider !== null && ridersIn(game).has(rider.id), dt); } trip = takenIn(game).get(who()?.id ?? -1); if (trip) steed.here = min(steed.here, 1 - trip.gone); const { here } = steed; uHere.value = here; uFront.value = steed.mode === 'shown' ? 0 : 1; for (const m of solid) m.visible = here > 0;
      if (steed.calls !== called) { called = steed.calls; tail.fresh = true; fast = steed.speed / RIDE.fast; bank = air = nose = 0; }
      if (here > 0) { run(t, dt); tail.frame(uBones.value[id('tail1')]!, t, dt, steed.ground, clamp(fast), min(1, steed.pop.x)); }
      wet = max(0, wet - dt); bits.mesh.visible = wet > 0; if (wet) bits.frame(dt);
      ride(dt); if (here > 0) reins(); fog.visible = here > 0 || alive > 0; if (fog.visible) mist(t, dt); uLow.value = steed.ground;
      walkers.forEach((o, i) => { const k = i ? -0.45 : 0.45, off = here > 0.4 ? 0 : 1e4; o.x = steed.x + sin(steed.facing) * k + off; o.z = steed.z + cos(steed.facing) * k; });
    },
  };
}
/** It only takes room and time once somebody has it or sees it. Everyone else who rides has one of their own here, which is made for them the first time and kept for the next. */
function live(game: Game): Scene {
  const group = new THREE.Group(), walkers: Walker[] = [], deer = new Map<Steed, ReturnType<typeof build>>(), others = new Map<number, Steed>();
  let many = 1, body: Body | null = null, asked = false, land: ForestView | null = null;
  async function load() {
    asked = true;
    try {
      const answer = await fetch(bodyUrl);
      if (!answer.ok) throw new Error(String(answer.status));
      body = await answer.json() as Body;
      const { map } = game.land; gently(learnPonds(map), () => {}, () => game.land.map !== map);
    } catch { setTimeout(() => { asked = false; }, 5000); }
  }
  function make(steed: Steed, who: () => Person | null) {
    const feet: Walker[] = [{ x: 1e4, z: 1e4, r: 0.45 }, { x: 1e4, z: 1e4, r: 0.45 }], one = build(game, body!, feet, steed, who, () => 1.6 / (0.6 + Math.max(1, many)));
    walkers.push(...feet); deer.set(steed, one); group.add(one.group); if (land) one.onLand(land);
  }
  return {
    group, grounded: true, early: true, walkers, onLand(to) { land = to; for (const one of deer.values()) one.onLand(to); },
    frame(now, elapsed) {
      // Nobody's mount stands in front of a stone that you read, like the people on them.
      group.visible = !isReading();
      const riders = ridersIn(game), wanted = ownsSteed(game) || mine.mode !== 'free';
      if (!body) { if (!asked && (wanted || riders.size)) void load(); return; }
      if (wanted && !deer.has(mine)) make(mine, () => game.me ?? null);
      for (const id of riders) if (id !== game.you && !others.has(id) && game.people.has(id)) { const theirs = new Steed(); others.set(id, theirs); make(theirs, () => game.people.get(id) ?? null); }
      // However many come or go at once, the mist of all of them together stays about as thick.
      let here = 0; for (const s of deer.keys()) if (s.here > 0) here++; many += (Math.max(1, here) - many) * (1 - exp(-elapsed / (here > many ? 60 : 900)));
      for (const one of deer.values()) one.frame(now, elapsed);
    },
  };
}
export const steedView: FeatureView = { live };
