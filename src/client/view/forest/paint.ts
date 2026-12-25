// How the forest is painted. Everything takes its sunlight from one map of the ground, so shade falls the same on all of it.
import * as THREE from 'three';
import { CHUNK } from '../../../rules/forest';
import { ACROSS, drawBlades, drawStamps, STAMPS } from './stamps';
import { MOST_PEOPLE, PLANTS, SIZES } from './plants';
import { STYLE } from './style';

const vec = (color: number) => new THREE.Color(color);
const triple = (a: readonly number[]) => new THREE.Vector3(...(a as [number, number, number]));

function sheet(canvas: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(canvas);
  t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

const COMMON = /* glsl */`
precision highp float;
uniform sampler2D uMap; uniform vec4 uMapBox; uniform vec3 uSun, uShade;
vec4 ground(vec2 p) { return texture(uMap, (p - uMapBox.xy)*uMapBox.zw); }
vec3 lit(vec3 c, float s) { return c*mix(uShade, uSun, s); }
vec4 shown(vec3 c, float a) { c = clamp(c, 0., 1.); return vec4(mix(c*12.92, 1.055*pow(max(c, 1e-4), vec3(1./2.4)) - .055, step(.0031, c)), a); }
float hash(vec2 p) { return fract(sin(dot(mod(p, 289.), vec2(12.9898, 78.233)))*43758.5453); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }`;
const VIEW = /* glsl */`uniform vec3 uRight, uUp, uAway, uMe; uniform float uTime;
const vec2 WIND = vec2(.86, -.51);
float gust(vec2 p) { return smoothstep(.38, .82, ns(vec2(dot(p, WIND)*.17 - uTime*.55, dot(p, vec2(-WIND.y, WIND.x))*.1))); }`;
/** Reads a stamp and colors it. a is the shape, c the finished color before light. */
const STAMP = /* glsl */`uniform sampler2D uStamps; uniform float uOutline; uniform vec3 uLeafLine, uPetalLine;
vec4 stamp(vec2 uv, vec3 leaf, vec3 petal) {
  vec4 t = texture(uStamps, uv); float a = clamp((t.a - .5)/max(fwidth(t.a), .08) + .5, 0., 1.); if (a < .15) discard;
  t.rgb /= max(t.a, .01); vec3 c = mix(leaf, petal, t.g)*t.r*2.; return vec4(mix(c, mix(uLeafLine, uPetalLine, t.g), t.b*uOutline), a); }`;

export function makePaint(map: THREE.Texture, mapBox: THREE.Vector4, axes: { right: THREE.Vector3; up: THREE.Vector3; away: THREE.Vector3 }) {
  const kinds = PLANTS.map(k => STYLE.plants[k]), w = STYLE.water;
  const u = {
    uMap: { value: map }, uMapBox: { value: mapBox }, uSun: { value: triple(STYLE.sun) }, uShade: { value: triple(STYLE.shade) },
    uRight: { value: axes.right }, uUp: { value: axes.up }, uAway: { value: axes.away }, uTime: { value: 0 },
    /** Where you stand, and how wide the treetops are open around you now. */
    uMe: { value: new THREE.Vector3() }, uOpen: { value: 0 }, uLeafSize: { value: 1 },
    /** Everyone nearby: grass leans away from them, and each has a small shadow. */
    uPeople: { value: Array.from({ length: MOST_PEOPLE }, () => new THREE.Vector2(1e6, 1e6)) },
    uPick: { value: new THREE.Vector2(1e6, 1e6) },
    uStamps: { value: sheet(drawStamps()) }, uOutline: { value: STYLE.outline as number }, uLeafLine: { value: vec(STYLE.leafLine) }, uPetalLine: { value: vec(STYLE.petalLine) },
    uBlades: { value: sheet(drawBlades()) },
    uGrass: { value: STYLE.grass.map(vec) }, uGround: { value: [STYLE.path, STYLE.pathEdge, STYLE.cleared, STYLE.bank].map(vec) },
    uWater: { value: [w.shallow, w.middle, w.deep, w.glint, w.shoreLine].map(vec) }, uBladeStrength: { value: STYLE.blades },
    uLeaf: { value: kinds.map(k => vec(k.leaf)) },
    uPetal: { value: kinds.flatMap(k => [0, 1, 2].map(i => vec(k.petals[i % Math.max(1, k.petals.length)] ?? k.leaf))) },
    uSize: { value: PLANTS.map(k => new THREE.Vector2(...SIZES[k])) }, uCell: { value: PLANTS.map(k => { const i = STAMPS.indexOf(k); return new THREE.Vector2(i % ACROSS, Math.floor(i / ACROSS)); }) },
  };
  u.uStamps.value.premultiplyAlpha = true;
  u.uBlades.value.wrapS = u.uBlades.value.wrapT = THREE.RepeatWrapping;
  const make = (vertexShader: string, fragmentShader: string, leafy: boolean) => new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: u, vertexShader: COMMON + VIEW + vertexShader, fragmentShader: `${COMMON}${VIEW}${leafy ? STAMP : ''}out vec4 o;${fragmentShader}`,
    alphaToCoverage: leafy, side: leafy ? THREE.DoubleSide : THREE.FrontSide,
    // Coverage only softens edges. The page itself must stay solid.
    ...(leafy && { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }),
  });

  return {
    values: u,
    ground: make(/* glsl */`out vec3 vAt; void main() { vec4 w = modelMatrix*vec4(position, 1.); vAt = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`, /* glsl */`
      in vec3 vAt; uniform sampler2D uBlades; uniform vec3 uGrass[3], uGround[4], uWater[5]; uniform float uBladeStrength; uniform vec2 uPeople[${MOST_PEOPLE}];
      vec3 water(vec2 p, float w) {
        vec2 v = vec2(dot(p, uRight.xz), dot(p, uUp.xz)*1.55); v += vec2(sin(v.y*2.6 + uTime*.9), sin(v.x*1.7 + uTime*.7)*.35)*.07;
        float rough = ns(v*vec2(.5, 1.5) + vec2(uTime*.05, 0.)), d = clamp(-w/2.6, 0., 1.) + (rough - .5)*.14, e = fwidth(d) + 1e-4;
        vec3 c = mix(mix(uWater[0], uWater[1], smoothstep(.16 - e, .16 + e, d)), uWater[2], smoothstep(.55 - e, .55 + e, d));
        c = mix(c, uWater[3], smoothstep(.735, .765, ns(v*vec2(.9, 7.) + vec2(uTime*.13, uTime*.1)))*smoothstep(.44, .48, rough)*.6);
        float lap = w + .16 + .05*sin(p.x*4. + p.y*3. + uTime*1.3) + .03*sin(uTime*.9 + p.x*.8);
        return mix(c, uWater[4], smoothstep(.045, .025, abs(lap))*.85); }
      void main() {
        vec2 p = vAt.xz; vec4 g = ground(p); float shore = g.a*8. - 4., s = smoothstep(.36, .5, g.r + (ns(p*5.) - .5)*.18);
        if (shore < 0.) { o = shown(water(p, shore)*mix(vec3(.62, .74, .86), vec3(1.), s), 1.); return; }
        // Blades are painted standing up, so they are laid out across the screen and not across the ground.
        vec2 q = vec2(dot(p, uRight.xz), dot(p, uUp.xz)); float stroke = texture(uBlades, vec2(q.x, -q.y)/5.).r*2. - 1., patchy = ns(p*.31)*.65 + ns(p*1.1)*.35 + stroke*.09;
        vec3 c = mix(uGrass[0], uGrass[1], smoothstep(.55, .6, patchy)); c = mix(c, uGrass[2], smoothstep(.4, .35, patchy));
        float bare = smoothstep(.45, .6, g.b + stroke*.1); c = mix(c, uGround[2], bare*.6); c *= 1. + stroke*uBladeStrength*(1. - bare*.35);
        float way = g.g + (ns(p*3.) - .5)*.16 + stroke*.05; vec3 dirt = uGround[0]*(1. - .1*step(.62, ns(p*vec2(2.3, 2.9))));
        c = mix(c, mix(uGround[1], dirt, smoothstep(.5, .56, way)), smoothstep(.4, .43, way));
        c = mix(c, uGround[3], smoothstep(.3, .24, shore + stroke*.06));
        for (int i = 0; i < ${MOST_PEOPLE}; i++) s *= 1. - .75*smoothstep(.36, .3, length(p - uPeople[i] - vec2(.1, -.08)));
        o = shown(lit(c, s), 1.); }`, false),

    plants: make(/* glsl */`
      in vec4 aPlant; uniform vec3 uLeaf[${PLANTS.length}], uPetal[${PLANTS.length * 3}]; uniform vec2 uSize[${PLANTS.length}], uCell[${PLANTS.length}], uPeople[${MOST_PEOPLE}];
      out vec2 vUv; flat out vec3 vLeaf, vPetal; flat out float vSun, vTuft; out vec2 vCard;
      void main() {
        vec3 at = (modelMatrix*vec4(aPlant.x/65535.*${CHUNK}., 0., aPlant.y/65535.*${CHUNK}., 1.)).xyz; int k = int(aPlant.z)/4, petal = int(aPlant.z) - k*4; float r = aPlant.w/65535., r2 = fract(r*37.);
        float up = position.y + .5; vec2 size = uSize[k]*(.78 + .44*r); vLeaf = uLeaf[k]*(.9 + .2*r2); vPetal = uPetal[k*3 + petal];
        vec2 lean = WIND*(.02 + gust(at.xz)*.14 + .03*sin(uTime*2.3 + r*6.3 + at.x));
        for (int i = 0; i < ${MOST_PEOPLE}; i++) { vec2 d = at.xz - uPeople[i]; float l = length(d); lean += d/max(l, .1)*smoothstep(.75, .15, l)*.55; }
        vec3 w = at + uRight*position.x*size.x*(r2 < .5 ? -1. : 1.) + normalize(vec3(0., 1., 0.) + uUp*.35)*up*size.y + vec3(lean.x, 0., lean.y)*up*up*size.y;
        vUv = (uCell[k] + vec2(position.x + .5, 1. - up)*.98 + .01)/${ACROSS}.; vCard = vec2(position.x, up); vTuft = k == 0 ? 1. : 0.; vSun = smoothstep(.36, .5, ground(at.xz).r + (r2 - .5)*.1);
        // Plants are stacked by where they grow, never by how they lean, so swaying can't swap which one is in front.
        vec4 root = projectionMatrix*viewMatrix*vec4(at, 1.); gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.); gl_Position.z = root.z; }`, /* glsl */`
      in vec2 vUv, vCard; flat in vec3 vLeaf, vPetal; flat in float vSun, vTuft;
      void main() {
        // Tufts end in a ragged curve, so no flat edge shows where they meet the painted grass.
        if (vCard.y < vTuft*(.03 + 3.2*vCard.x*vCard.x + .16*abs(fract(vCard.x*13.) - .5))) discard;
        vec4 c = stamp(vUv, vLeaf, vPetal); o = shown(lit(c.rgb*(.86 + .2*vCard.y), vSun), c.a); }`, true),

    trees: make(/* glsl */`
      in vec4 aAt; in vec3 aColor; uniform float uOpen, uLeafSize; uniform vec2 uPick; out vec2 vUv; out vec3 vColor; out float vOpen;
      void main() {
        vec3 at = (instanceMatrix*vec4(aAt.xyz, 1.)).xyz; float size = length(instanceMatrix[0].xyz), leaf = 1. - step(.5, aAt.w); vOpen = 0.;
        if (abs(aAt.w - .5) < 1.) { vec3 d = at - uMe - vec3(0., .5, 0.); float near = length(vec2(dot(d, uRight), dot(d, uUp)));
          // Each clump lets go at its own distance, so the opening has a leafy edge and not a round one. The heart opens widest.
          float edge = uOpen*mix(1.12, .72 + .5*hash(floor(at.xz*2.5) + floor(at.y*2.5)*7.), leaf);
          vOpen = uOpen <= 0. || dot(d, uAway) > -.4 ? 0. : smoothstep(edge, edge*.8, near); }
        float g = gust(at.xz); vec3 w = at + (uRight*position.x + uUp*position.y)*size*uLeafSize*(1. - vOpen) + leaf*uRight*(g*.05 + sin(uTime*1.9 + at.x*2.1 + at.y*2.)*(.008 + .02*g));
        vUv = uv; vColor = aColor*(length(instanceMatrix[3].xz - uPick) < .01 ? 1.35 : 1.); gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.); }`, /* glsl */`
      in vec2 vUv; in vec3 vColor; in float vOpen;
      void main() { if (vOpen > .6) discard; vec4 c = stamp(vUv, vColor, vColor); o = shown(c.rgb, c.a); }`, true),
  };
}
export type Paint = ReturnType<typeof makePaint>;
