// How the forest is painted. Everything takes its sunlight from one map of the ground, so shade falls the same on all of it.
import * as THREE from 'three';
import { CHUNK } from '../../../rules/forest';
import { ACROSS, DOWN, drawBlades, drawStamps, STAMPS, type Stamp } from './stamps';
import { INK_VALUES, LINE_GLSL, marks, TREE } from '../ink';
import { GRAIN_GLSL, MOST_MOONS, SKY, SKY_GLSL } from '../sky';
import { FEET, FIRST_LYING, FOOT_TALL, MOST_BEDS, MOST_PEOPLE, PLANTS, SIZES } from './plants';
import { MOST_RIPPLES, RIPPLE_SECONDS } from './ripples';
import { STYLE } from './style';
import { oakValues, RICH } from '../../concept/oaks';
import { LEAN_UNIT, type Tread } from './tread';

const vec = (color: number) => new THREE.Color(color);
const cellOf = (name: Stamp) => { const i = STAMPS.indexOf(name); return new THREE.Vector2(i % ACROSS, Math.floor(i / ACROSS)); };
const triple = (a: readonly number[]) => new THREE.Vector3(...(a as [number, number, number]));

function sheet(canvas: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(canvas);
  t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

const COMMON = /* glsl */`
precision highp float;
uniform sampler2D uMap; uniform vec4 uMapBox; uniform vec3 uSun, uShade;${SKY_GLSL}
vec4 ground(vec2 p) { return texture(uMap, (p - uMapBox.xy)*uMapBox.zw); }
vec3 lit(vec3 c, float s) { return c*mix(uShade, uSun, s); }
vec4 shown(vec3 c, float a) { c = clamp(c, 0., 1.); return vec4(mix(c*12.92, 1.055*pow(max(c, 1e-4), vec3(1./2.4)) - .055, step(.0031, c)) + GRAIN, a); }
float hash(vec2 p) { return fract(sin(dot(mod(p, 289.), vec2(12.9898, 78.233)))*43758.5453); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }`;
/** Grass comes in broad patches of one flat color. Tufts take the color of the patch they grow in, which gives patches a grassy edge. */
const TURF = /* glsl */`uniform vec3 uGrass[8]; uniform sampler2D uPlace;
/** 1 in the Mushroom Hollow and 0 outside it, with an uneven edge. */
float hollow(vec2 p) { return step(.5, texture(uPlace, (p - uMapBox.xy)*uMapBox.zw).r + (ns(p*.9) - .5)*.22 + (ns(p*3.7) - .5)*.1); }
vec3 turf(vec2 p, float stroke) { float t = ns(p*.17 + 9.)*.6 + ns(p*.47)*.3 + ns(p*1.3)*.1 + stroke*.03;
  int k = t > .66 ? 1 : t > .4 ? 0 : t > .31 ? 2 : 3; return uGrass[hollow(p) > .5 ? k + 4 : k]; }
/** Above 0 on the stones of a path, and near them. */
float stony(vec2 p) { return texture(uPlace, (p - uMapBox.xy)*uMapBox.zw).g; }
/** Here and there the shore glows at night. */
float lively(vec2 p) { float night = uDark*uDark; return night > 0. ? night*smoothstep(.42, .62, ns(p*.33 + 2.)) : 0.; }
vec3 shoreGlow(float lively, float shore) { return vec3(.08, .4, .4)*lively*smoothstep(1.3, 0., shore)*.8; }
/** The sun on the ground, with the uneven edge that the ground's own shade has. */
float sunny(vec2 p, float early) { return sunOn((p - uMapBox.xy)*uMapBox.zw, early, (ns(p*5.) - .5)*.18, .4, .46); }`;
const VIEW = /* glsl */`uniform vec3 uRight, uUp, uAway, uMe; uniform float uTime;
const vec2 WIND = vec2(.86, -.51);
float gust(vec2 p) { return smoothstep(.38, .82, ns(vec2(dot(p, WIND)*.17 - uTime*.55, dot(p, vec2(-WIND.y, WIND.x))*.1))); }`;
/** Reads a stamp and colors it, before light. */
const STAMP = /* glsl */`uniform sampler2D uStamps; uniform float uOutline, uLeafSoft; float softer = 0.; uniform vec3 uLeafLine, uPetalLine;
/** How much of the last stamp is petal here. */
float petals = 0.;
vec4 inked(vec2 uv, vec3 leaf, vec3 petal) {
  vec4 t = texture(uStamps, uv); float a = step(.5, t.a);
  t.rgb /= max(t.a, .01); petals = t.g; vec3 c = mix(leaf, petal, t.g)*t.r*2.; return vec4(c*mix(vec3(1.), mix(mix(uLeafLine, uPetalLine, t.g), vec3(1.), softer), t.b*uOutline), a); }
vec4 stamp(vec2 uv, vec3 leaf, vec3 petal) { vec4 c = inked(uv, leaf, petal); if (c.a < .5) discard; return c; }`;

/** A trunk in flat steps of light. way is where it faces, and tree a number of its own for each tree, which moves the edges between the steps and tints it. */
const TRUNK = /* glsl */`uniform vec3 uToSun, uTrunk[4], uBark[4];
float edge(float d) { float e = fwidth(d)*.75 + 1e-5; return smoothstep(-e, e, d); }
vec3 trunk(vec3 way, float high, float tree) {
  float a = fract(tree*7.31), b = fract(tree*17.7), c = fract(tree*41.3), light = dot(way, uToSun);
  float wave = sin(high*(2.2 + 2.6*b) + tree*40.)*(.03 + .07*c), sun = light - mix(.34, .6, a) + wave, day = light - mix(-.1, .2, b) + wave*.8, deep = light + mix(.24, .5, c) - wave*.7;
  return mix(uTrunk[0], mix(uTrunk[1], mix(uTrunk[2], uTrunk[3], edge(sun)), edge(day)), edge(deep))*mix(vec3(1.), uBark[int(tree*3.999)], .55 + .45*a); }`;

/** Roots go on under the ground. Where it covers them, it takes their mark away again. */
const UNMARKED = { ...marks(TREE), stencilRef: 0 };

/** place says where the Mushroom Hollow is, and where the path of stones runs, each from 0 to 1. It covers the same ground as the map. */
export function makePaint(map: THREE.Texture, place: THREE.Texture, tread: Tread, mapBox: THREE.Vector4, axes: { right: THREE.Vector3; up: THREE.Vector3; away: THREE.Vector3 }) {
  const kinds = PLANTS.map(k => STYLE.plants[k]), w = STYLE.water, h = STYLE.hollow;
  const u = {
    ...oakValues,
    ...SKY,
    uMap: { value: map }, uPlace: { value: place }, uMapBox: { value: mapBox }, uShade: { value: triple(STYLE.shade) },
    uRight: { value: axes.right }, uUp: { value: axes.up }, uAway: { value: axes.away }, uTime: { value: 0 },
    /** Where you stand, and how wide the treetops are open around you now. */
    uMe: { value: new THREE.Vector3() }, uOpen: { value: 0 }, uLeafSize: { value: 1 },
    /** Everyone nearby. Each has a small shadow. */
    uPeople: { value: Array.from({ length: MOST_PEOPLE }, () => new THREE.Vector2(1e6, 1e6)) },
    /** How plants lean and lie because of whoever walks there, see tread.ts. */
    uTread: { value: tread.map },
    /** Who lies on the ground: the middle of them, and how flat they lie, from 0 to 1. Plants lie down there, and rise again as they get up. */
    uBeds: { value: Array.from({ length: MOST_BEDS }, () => new THREE.Vector3(0, 0, 0)) },
    /** Rings on the water: where, and how old in seconds. */
    uRipples: { value: Array.from({ length: MOST_RIPPLES }, () => new THREE.Vector3(0, 0, -1)) },
    uPick: { value: new THREE.Vector2(1e6, 1e6) },
    uStamps: { value: sheet(drawStamps()) }, uOutline: { value: STYLE.outline as number }, uLeafLine: { value: triple(STYLE.leafLine) }, uPetalLine: { value: triple(STYLE.petalLine) }, uLine: INK_VALUES.uLine, uInk: INK_VALUES.uInk,
    uBlades: { value: sheet(drawBlades()) },
    uTrunk: { value: STYLE.trunk.map(vec) }, uBark: { value: STYLE.barkTints.map(triple) },
    uGrass: { value: [...STYLE.grass, ...h.grass].map(vec) }, uGround: { value: [STYLE.path, STYLE.pathEdge, STYLE.cleared, STYLE.bank, STYLE.pathDark, STYLE.pebble, STYLE.pebbleDark, h.cleared, h.bank].map(vec) }, uStones: { value: [...STYLE.stones, STYLE.stoneLight].map(vec) },
    uWater: { value: [w, h.water].flatMap(c => [c.shallow, c.middle, c.deep, c.glint, c.shoreLine]).map(vec) }, uBladeStrength: { value: STYLE.blades },
    uLeaf: { value: kinds.map(k => vec(k.leaf)) },
    uPetal: { value: kinds.flatMap(k => [0, 1, 2].map(i => vec(k.petals[i % Math.max(1, k.petals.length)] ?? k.leaf))) },
    uSize: { value: PLANTS.map(k => new THREE.Vector2(...SIZES[k])) }, uCell: { value: PLANTS.map(k => { const look = STYLE.plants[k]; return cellOf('stamp' in look ? look.stamp : k as Stamp); }) },
    /** How often the drawing of a foot would fit in the plant's own, across and up, and which of them it is on grass. */
    uFoot: { value: PLANTS.map(k => { const wide = FEET[k]; return wide ? new THREE.Vector3(SIZES[k][0] / wide, SIZES[k][1] / FOOT_TALL, wide > 0.7 ? 1 : 0) : new THREE.Vector3(); }) },
    uFootCell: { value: (['foot', 'widefoot', 'mound'] as const).map(cellOf) },
  };
  u.uStamps.value.premultiplyAlpha = true;
  u.uBlades.value.wrapS = u.uBlades.value.wrapT = THREE.RepeatWrapping;
  const make = (vertexShader: string, fragmentShader: string, leafy: boolean, extra?: THREE.ShaderMaterialParameters) => new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: u, vertexShader: COMMON + TURF + VIEW + vertexShader, fragmentShader: `${GRAIN_GLSL}${COMMON}${TURF}${VIEW}${leafy ? STAMP : ''}out vec4 o;${fragmentShader}`,
    side: leafy ? THREE.DoubleSide : THREE.FrontSide,
    ...extra,
  });

  return {
    values: u,
    ground: make(/* glsl */`out vec3 vAt; void main() { vec4 w = modelMatrix*vec4(position, 1.); vAt = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`, /* glsl */`
      in vec3 vAt; uniform sampler2D uBlades; uniform vec3 uGround[9], uStones[5], uWater[10]; uniform float uBladeStrength; uniform vec2 uPeople[${MOST_PEOPLE}]; uniform vec3 uRipples[${MOST_RIPPLES}], uMirror, uMoons[${MOST_MOONS}]; uniform float uMirrored, uMoon;
      float rim = 0.;
      const float SLAB = .74;
      vec2 slabAt(vec2 cell) { return (cell + .16 + .68*vec2(hash(cell + 3.), hash(cell + 57.)))*SLAB; }
      /** A path of flat stones, each cut to fit its neighbors. Every stone lies there whole or not at all, so the edges are uneven. The ground around them shows between them, and its grass reaches over their rims. */
      vec3 slabs(vec3 c, vec2 p, bool dusk) {
        vec2 home = floor(p/SLAB), mine = home, at = vec2(0.); float near = 9.;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 cell = home + vec2(i, j), a = slabAt(cell); float d = length(a - p); if (d < near) { near = d; mine = cell; at = a; } }
        float own = hash(mine + 11.), way = stony(at); if (way < .52 + .16*own) return c;
        // Blades of grass root in the gap below a stone and stand up in front of it, more of them toward the edge of the path.
        vec2 upward = normalize(uUp.xz); float across = dot(p, uRight.xz), wild = smoothstep(.95, .6, way);
        float tall = (.03 + .3*pow(ns(vec2(across*27., own*9.)), 1.4))*smoothstep(.5 - .38*wild, .66 - .38*wild, ns(p*1.7 + 4.));
        // How far it is to the edge of this stone, to the edge that faces away from the sun, and from the foot of a blade to the edge.
        float gap = 9., low = 9., foot = 9.; vec2 sunny = p + normalize(uRight.xz - uUp.xz)*.045, below = p - upward*tall;
        for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 cell = mine + vec2(i, j); if (cell == mine) continue; vec2 a = slabAt(cell), away = normalize(a - at), mid = (a + at)*.5; gap = min(gap, dot(mid - p, away)); low = min(low, dot(mid - sunny, away)); foot = min(foot, dot(mid - below, away)); }
        float rough = (ns(p*7.) - .5)*.035; gap += rough; low += rough;
        vec3 stone = uStones[int(own*3.999)]*(ns(p*2.3 + own*30.) > .62 ? .93 : 1.), light = uStones[4], grass = c;
        if (dusk) { stone *= vec3(.74, .62, .92); light *= vec3(.8, .68, .98); }
        c = mix(c, c*.7, smoothstep(.022, .034, gap)); c = mix(c, light, smoothstep(.05, .06, min(gap, low + .03))); c = mix(c, stone, smoothstep(.05, .06, min(gap - .02, low)));
        return mix(c, grass, smoothstep(.045, .03, foot)*step(.01, tall)); }
      vec3 water(vec2 p, float w) { int k = hollow(p) > .5 ? 5 : 0;
        vec2 v = vec2(dot(p, uRight.xz), dot(p, uUp.xz)*1.55); v += vec2(sin(v.y*2.6 + uTime*.9), sin(v.x*1.7 + uTime*.7)*.35)*.07;
        float rough = ns(v*vec2(.5, 1.5) + vec2(uTime*.05, 0.)), d = clamp(-w/2.6, 0., 1.) + (rough - .5)*.14, e = fwidth(d) + 1e-4;
        vec3 c = mix(mix(uWater[k + 0], uWater[k + 1], smoothstep(.16 - e, .16 + e, d)), uWater[k + 2], smoothstep(.55 - e, .55 + e, d));
        c = mix(c, uWater[k + 3], smoothstep(.735, .765, ns(v*vec2(.9, 7.) + vec2(uTime*.13, uTime*.1)))*smoothstep(.44, .48, rough)*.6);
        float lap = w + .16 + .05*sin(p.x*4. + p.y*3. + uTime*1.3) + .03*sin(uTime*.9 + p.x*.8);
        // Each ring grows, breaks into pieces and fades. It pushes the line along the shore a little as it passes.
        float ring = 0., torn = ns(p*5. + uTime*.3);
        for (int i = 0; i < ${MOST_RIPPLES}; i++) { float age = uRipples[i].z/${RIPPLE_SECONDS.toFixed(1)}; if (age < 0.) continue;
          float l = length(p - uRipples[i].xy), big = .12 + 1.15*age*(1.6 - .6*age), left = 1. - age; if (l > big + .5) continue;
          lap += .13*left*sin((l - big)*11.)*smoothstep(.5, 0., abs(l - big));
          for (int j = 0; j < 2; j++) ring = max(ring, smoothstep(.042, .022, abs(l - big*(1. - .42*float(j))))*smoothstep(age - .12, age + .02, torn + .3)*left*(1. - .35*float(j))); }
        for (int i = 0; i < ${MOST_PEOPLE}; i++) ring = max(ring, smoothstep(.04, .02, abs(length(p - uPeople[i]) - .33 - .03*sin(uTime*3.)))*.9);
        rim = max(ring*.9, smoothstep(.045, .025, abs(lap))*.85); return mix(c, uWater[k + 4], rim); }
      /** The sky in the water: streaks of color at dawn and dusk, and the moon and stars at night. */
      vec3 mirrored(vec3 c, vec2 p, float w) { vec2 q = vec2(dot(p, ACROSS), dot(p, UPWARD)); float inside = smoothstep(-.2, -.3, w);
        if (uMirrored > 0.) { float n = ns(vec2(q.x*.55, q.y*3.6 + uTime*.03) + 3.), s = smoothstep(.6, .615, n)*.55 + smoothstep(.72, .735, n)*.45; c = mix(c, uMirror, s*uMirrored*inside); }
        if (uMoon <= 0.) return c;
        float sway = (ns(vec2(uTime*.25, q.y*9.)) - .5)*.12, far = 9.;
        for (int i = 0; i < ${MOST_MOONS}; i++) { vec3 m = uMoons[i]; if (m.z <= 0.) continue; vec2 e = q - vec2(dot(m.xy, ACROSS), dot(m.xy, UPWARD)); e.x += sway; float l = length(e*vec2(1., 1.45))/m.z, cut = step(.26, ns(vec2(q.x*.8 + 5., q.y*7. + uTime*.12))); far = min(far, l);
          c = mix(c, vec3(.22, .5, .6), smoothstep(2., 1.95, l)*.4*cut*uMoon*inside); c = mix(c, vec3(.86, .93, .95), smoothstep(1., .96, l)*cut*uMoon*inside); }
        vec2 cell = floor(q*1.5), at = (cell + .1 + .8*vec2(hash(cell), hash(cell + 9.)))/1.5; float own = hash(cell + 3.);
        if (hash(cell + 31.) < .22 && far > 2.2) c = mix(c, vec3(.75, .9, 1.), smoothstep(.055, .045, length(q - at)*(.8 + own))*(.65 + .35*sin(uTime*(.6 + own) + own*40.))*uMoon*inside);
        return c; }
      void main() {
        vec2 p = vAt.xz; vec4 g = ground(p); float shore = g.a*8. - 4., s = sunny(p, g.r); vec3 k = lightOn(vAt); float mist = mistOn(vAt), glow = lively(p);
        if (shore < 0.) { vec3 c = inLight(water(p, shore)*mix(vec3(.55, .7, .82), vec3(1.04), s), k); c = mix(mirrored(c, p, shore), vec3(.3, .95, .9), rim*glow*.8); o = shown(inMist(c, mist), 1.); return; }
        k += shoreGlow(glow, shore);
        // Blades are painted standing up, so they are laid out across the screen and not across the ground.
        vec2 q = vec2(dot(p, uRight.xz), dot(p, uUp.xz)); float stroke = texture(uBlades, vec2(q.x, -q.y)/5.).r*2. - 1.;
        vec3 c = turf(p, stroke); float bare = smoothstep(.5, .56, g.b + stroke*.14); bool dusk = hollow(p) > .5; c = mix(c, uGround[dusk ? 7 : 2], bare*.75); c *= 1. + stroke*uBladeStrength;
        float way = g.g + (ns(p*3.) - .5)*.18 + (ns(vec2(q.x*9., q.y*1.6)) - .5)*.14 + stroke*.1;
        float worn = ns(p*vec2(1.1, 1.4) + 5.)*.7 + ns(p*3.1)*.3; vec3 dirt = mix(uGround[0], uGround[4], smoothstep(.6, .61, worn));
        // Flat stones set into the path, each with a sunny top and a shaded rim.
        vec2 cell = floor(p/.95), at = (cell + .25 + .5*vec2(hash(cell), hash(cell + 41.)))*.95; float big = .1 + .1*hash(cell + 7.);
        if (hash(cell + 19.) < .5 && ground(at).g > .62) { vec2 d = p - at; d = vec2(dot(d, uRight.xz), dot(d, uUp.xz)); float l = length(d*vec2(.8, 1.05)), rim = length((d - vec2(.025, -.04))*vec2(.8, 1.05));
          dirt = mix(dirt, uGround[6]*.8, smoothstep(big + .012, big, rim)); dirt = mix(dirt, uGround[5], smoothstep(big, big - .012, l)); }
        if (stony(p) > .02) c = slabs(c, p, dusk);
        c = mix(c, mix(uGround[1], dirt, smoothstep(.475, .495, way)), smoothstep(.44, .455, way));
        c = mix(c, uGround[dusk ? 8 : 3], smoothstep(.2, .17, shore + stroke*.05));
        for (int i = 0; i < ${MOST_PEOPLE}; i++) c *= 1. - .22*smoothstep(.27, .25, length(p - uPeople[i]));
        o = shown(inMist(inLight(lit(c, s), k), mist), 1.); }`, false, UNMARKED),

    plants: make(/* glsl */`
      in vec4 aPlant; uniform vec3 uLeaf[${PLANTS.length}], uPetal[${PLANTS.length * 3}]; uniform vec2 uSize[${PLANTS.length}], uCell[${PLANTS.length}], uFootCell[3]; uniform sampler2D uTread; uniform vec3 uBeds[${MOST_BEDS}], uFoot[${PLANTS.length}];
      out vec2 vUv, vGround; out vec3 vFoot; flat out vec2 vFootCell; flat out vec3 vLeaf, vPetal, vLight; flat out float vSun, vTuft, vShine, vMist, vTip; out vec2 vCard;
      /** 1 where a light makes the flowers around it shine. */
      float shining(vec3 p) { if (uDark <= 0.) return 0.; for (int i = 0; i < uLampCount; i++) { if (uLampColors[i].w > .5 && length(p.xz - uLamps[i].xz) < uLamps[i].w*.65) return uDark*uDark; } return 0.; }
      void main() {
        vec3 at = (modelMatrix*vec4(aPlant.x/65535.*${CHUNK}., 0., aPlant.y/65535.*${CHUNK}., 1.)).xyz; int k = int(aPlant.z)/4, petal = int(aPlant.z) - k*4; float r = aPlant.w/65535., r2 = fract(r*37.);
        bool lying = k >= ${FIRST_LYING}; float up = position.y + .5; vec2 size = uSize[k]*(.78 + .44*r); vTip = k > 0 ? 1. : r2 > .93 ? 1.14 : r2 < .06 ? .86 : 1.; vLeaf = k == 0 ? turf(at.xz, 0.) : uLeaf[k]*(r2 < .5 ? .84 : 1.12); vPetal = uPetal[k*3 + petal];
        // More room on the side of the camera, where a plant would hide them.
        for (int i = 0; i < ${MOST_BEDS}; i++) size.y *= 1. - .92*uBeds[i].z*smoothstep(1.7, 1.15, length(at.xz - uBeds[i].xy + normalize(uAway.xz)*.5));
        // Bodies push plants aside and down. What leans further reaches less high, because stems don't get longer.
        vec4 tread = texture(uTread, at.xz*${tread.across}); vec2 push = (tread.xy*255. - 128.)/${LEAN_UNIT}.; float clear = 1. - tread.a; size *= vec2(1. - .6*tread.b, (1. - .74*tread.b)/sqrt(1. + dot(push, push)));
        vec2 lean = WIND*(.02 + gust(at.xz)*.14 + .03*sin(uTime*2.3 + r*6.3 + at.x));
        lean = lean*(1. - tread.b) + push;
        vec3 w = at + uRight*position.x*size.x*(r2 < .5 ? -1. : 1.) + normalize(vec3(0., 1., 0.) + uUp*.35)*up*size.y + vec3(lean.x, 0., lean.y)*up*up*size.y;
        vUv = (uCell[k] + vec2(position.x + .5, 1. - up)*.98 + .01)/vec2(${ACROSS}., ${DOWN}.); vCard = vec2(position.x, up); vTuft = k == 0 ? 1. : 0.; vSun = sunOn((at.xz - uMapBox.xy)*uMapBox.zw, ground(at.xz).r, (r2 - .5)*.1, .4, .46); vLight = lightOn(at + vec3(0., .3, 0.)); vMist = mistOn(at + vec3(0., .2, 0.)); vShine = k == ${PLANTS.indexOf('lily')} ? uDark*uDark : shining(at);
        if (lying) { if (hollow(at.xz) > .5) vLeaf *= vec3(.62, .8, 1.); float t = r*6.3; vec2 d = mat2(cos(t), sin(t), -sin(t), cos(t))*position.xy*size.x; w = at + vec3(d.x + .02*sin(uTime*.8 + r*9.), .01, d.y); at.y = .01; }
        // Its foot, and the spot of ground behind each point of it on the screen.
        vec4 g = ground(at.xz); bool earth = g.b > .45 || g.g > .42; vFoot = vec3(position.x*uFoot[k].x*(r2 < .5 ? 1. : -1.) + .5, up*uFoot[k].y, up*size.y); vFootCell = uFootCell[earth ? 2 : int(uFoot[k].z)]; if (uFoot[k].x <= 0.) vFootCell.x = -1.;
        vGround = at.xz + (uRight*position.x*size.x*(r2 < .5 ? -1. : 1.)).xz + normalize(uUp.xz)*up*size.y*dot(normalize(vec3(0., 1., 0.) + uUp*.35), uUp)/length(uUp.xz);
        // Plants are stacked as if each stood straight up where it grows, never by how it leans, so swaying can't swap which one is in front.
        // Close to a person they count as lying flat, so that tall ones don't hide the person's face.
        float high = lying ? 0. : clear*up*size.y*dot(normalize(vec3(0., 1., 0.) + uUp*.35), uUp)/uUp.y;
        vec4 root = projectionMatrix*viewMatrix*vec4(at + vec3(0., high, 0.), 1.); gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.); gl_Position.z = root.z; if (lying) gl_Position.z = (projectionMatrix*viewMatrix*vec4(w + vec3(0., .02 + .02*r, 0.), 1.)).z; }`, /* glsl */`
      in vec2 vUv, vCard, vGround; in vec3 vFoot; flat in vec2 vFootCell; uniform vec3 uGround[9]; flat in vec3 vLeaf, vPetal, vLight; flat in float vSun, vTuft, vShine, vMist, vTip;
      void main() {
        // Tufts end in a ragged curve, so no flat edge shows where they meet the painted grass.
        if (vCard.y < vTuft*(.03 + 3.2*vCard.x*vCard.x + .16*abs(fract(vCard.x*13.) - .5))) discard;
        vec4 c = inked(vUv, vLeaf, vPetal), foot = vec4(0.), g = foot; float petal = petals; vec3 soil = vec3(0.);
        if (vTuft > .5) {
          if (c.a < .15) discard;
          // Beside a dirt path they stay behind its edge, at uneven heights, instead of hanging over it.
          if (vCard.y < .34 && vCard.y < .14 + .2*hash(floor(vUv*170.).xx + 2.) && ground(vGround).g > .46 && stony(vGround) < .1) discard;
          c.rgb = vLeaf*(vTip == 1. || vCard.y > .2 + .25*hash(floor(vUv*300.).xx) ? vTip : 1.);
        } else if (vFootCell.x >= 0. && vFoot.y < 1.) {
          if (abs(vFoot.x - .5) < .5) foot = inked((vFootCell + vec2(vFoot.x, 1. - vFoot.y)*.98 + .01)/vec2(${ACROSS}., ${DOWN}.), vec3(1., 0., 0.), vec3(0., 1., 0.));
          // The ground's color is only worked out where it shows.
          float rise = c.a < .15 ? 0. : (1. - petal)*(.38*step(vFoot.z, .1 + .1*hash(floor(vUv*230.).xx)) + .3*step(vFoot.z, .06 + .05*hash(floor(vUv*230.).xx + 5.)));
          if (foot.a > .15 || rise > 0.) {
            g = ground(vGround); bool dusk = hollow(vGround) > .5; vec3 turfy = turf(vGround, 0.); soil = mix(turfy, uGround[dusk ? 7 : 2], smoothstep(.5, .56, g.b)*.75); soil = mix(soil, uGround[0], smoothstep(.44, .46, g.g)); soil = mix(soil, uGround[dusk ? 8 : 3], smoothstep(.2, .17, g.a*8. - 4.));
            // Its own color rises into the stems, up to an uneven edge.
            c.rgb = mix(c.rgb, soil*.72, rise); foot.rgb = turfy*foot.r + soil*foot.g;
            // Nothing grows on the stones of a path.
            if (g.g > .4 && stony(vGround) > .1) foot.a = 0.;
          }
        }
        float a = max(c.a, foot.a); if (a < .15) discard;
        vec3 plant = mix(inLight(lit(c.rgb, vSun), vLight), c.rgb*1.15, petal*vShine);
        // What grows around it is lit as the ground there is, so that nothing shows where one ends and the other begins.
        if (foot.a > .15) { vec3 on = vec3(vGround.x, 0., vGround.y); plant = mix(plant, inLight(lit(foot.rgb, sunny(vGround, g.r)), lightOn(on) + shoreGlow(lively(vGround), g.a*8. - 4.)), c.a > .15 ? foot.a : 1.); }
        o = shown(inMist(plant, vMist), a); }`, true),

    trees: make(/* glsl */`
      in vec4 aAt; in vec3 aColor; uniform float uOpen, uLeafSize; uniform vec2 uPick; uniform float uLine; out vec2 vUv; out vec3 vColor; out float vOpen; out vec3 vWay; out float vHigh, vCalm; flat out float vInk, vKind; out vec4 vLight; out vec2 vGround;
      void main() {
        vec3 at = (instanceMatrix*vec4(aAt.xyz, 1.)).xyz; float size = length(instanceMatrix[0].xyz), leaf = 1. - step(.5, aAt.w); vOpen = 0.;
        if (abs(aAt.w - .5) < 1.) { vec3 d = at - uMe - vec3(0., .5, 0.); float near = length(vec2(dot(d, uRight), dot(d, uUp)));
          // Each clump lets go at its own distance, so the opening has a leafy edge and not a round one. The heart opens widest.
          float edge = uOpen*mix(1.12, .84 + .36*hash(floor(at.xz*2.5) + floor(at.y*2.5)*7.), leaf);
          vOpen = uOpen <= 0. || dot(d, uAway) > -.4 ? 0. : smoothstep(edge, edge*.8, near); }
        float g = gust(at.xz); vec3 w = at + (uRight*position.x + uUp*position.y)*size*uLeafSize*(1. - vOpen) + leaf*uRight*(g*.05 + sin(uTime*1.9 + at.x*2.1 + at.y*2.)*(.008 + .02*g));
        vInk = step(2.5, aAt.w); if (vInk > .5) w = at + normalize(mat3(instanceMatrix)*position)*uLine*(aColor.b > 1.5 ? .85*smoothstep(.08, .3, aAt.y) : 1.); else if (aAt.w > 1.5) w = at;
        vKind = vCalm = 0.; vWay = vec3(0.); vHigh = aAt.y; if (abs(aAt.w - 2.2) < .1) { vWay = normalize(mat3(instanceMatrix)*position); vInk = -1. - hash(floor(instanceMatrix[3].xz*8.)); }
        vUv = uv; vColor = aColor*(abs(aAt.w) < 1.5 ? mix(vec3(.84, 1.02, 1.12), vec3(1.08, 1., .84), hash(floor(instanceMatrix[3].xz*8.))) : vec3(1.)); if (abs(aAt.w - 2.2) < .1) { vKind = aColor.r; vCalm = aColor.g; vColor = vec3(1.); }
        // A line in the bark's own color is shaded as the bark beside it.
        if (vInk > .5 && aColor.b > 1.5) { vKind = aColor.r; vCalm = aColor.g; vWay = normalize(mat3(instanceMatrix)*position); vColor = vec3(1.); }
        vGround = w.xz + normalize(uUp.xz)*w.y*uUp.y/length(uUp.xz); vColor *= (length(instanceMatrix[3].xz - uPick) < .01 ? 1.35 : 1.); vec3 seen = leaf > .5 ? at : w; vLight = vec4(lightOn(seen), mistOn(seen)); gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.); }`, /* glsl */`
      in vec4 vLight; in vec2 vUv; in vec3 vColor; in float vOpen; in vec3 vWay; in float vHigh, vCalm; flat in float vInk, vKind; in vec2 vGround; uniform vec3 uInk, uGround[9]; uniform sampler2D uBlades; uniform float uBladeStrength;
      ${TRUNK}${RICH}
      ${LINE_GLSL}
      /** Soil that roots have pushed up: light where it faces the sun, crumbly, and torn at its edge, where grass takes over. near is 1 at the bark and 0 where the ground is flat again. */
      vec3 heap(vec2 p, vec3 way, float near) { vec4 g = ground(p); vec2 q = vec2(dot(p, uRight.xz), dot(p, uUp.xz)); float stroke = texture(uBlades, vec2(q.x, -q.y)/5.).r*2. - 1., clod = ns(p*7.) - .5, crumb = ns(p*19.) - .5;
        float light = dot(way, uToSun) + clod*.4 + crumb*.2;
        vec3 soil = mix(uGround[2], vec3(.2, .095, .045), .5), c = soil*mix(.62, mix(.8, mix(1., 1.2, tone(light - .78, 1.)), tone(light - .56, 1.)), tone(light - .3, 1.));
        c *= 1. - .24*smoothstep(.86, 1., near + clod*.12);
        float torn = near + stroke*.3 + clod*.36 + crumb*.12; vec3 grass = turf(p, stroke)*(1. + stroke*uBladeStrength);
        // Grass comes in little by little: first a green tint, then thin strokes of it, then all of it.
        c = mix(c, mix(grass, c, .45), smoothstep(.9, .5, near + clod*.2)*.75); c = mix(mix(grass, c, .5), c, smoothstep(.52, .6, torn)); c = mix(grass, c, smoothstep(.36, .43, torn));
        return inLight(lit(c, sunny(p, g.r)), lightOn(vec3(p.x, 0., p.y))); }
      void main() { if (vOpen > .6) discard;
        if (vKind > 50. && vCalm > 1.5) { float row = floor((vCalm - 2.)*.5 + .001), up = clamp(vCalm - 2. - row*2., 0., 1.), tint = 1.; bool cut = true;
          for (int i = 0; i < 2; i++) { float x = vUv.x*(i == 0 ? 31. : 23.) + float(i)*7.3, own = hash(vec2(floor(x), 3. + float(i))), some = ns(vec2(vUv.x*2.3 + float(i)*9., 1.)) + row*.13, tall = (.35 + .65*own)*smoothstep(.4, .72, some);
            if (up < tall && abs(fract(x) - .5 - (own - .5)*.9*up*up) < .42*pow(1. - up/tall, .7)) { cut = false; tint = own > .6 ? 1.06 : own < .25 ? .92 : 1.; } }
          if (cut) discard; o = shown(inMist(inLight(lit(turf(vGround, 0.)*tint, sunny(vGround, ground(vGround).r)), lightOn(vec3(vGround.x, 0., vGround.y))), vLight.a), 1.); return; }
        if (vKind > 50.) { o = shown(inMist(heap(vGround, normalize(vWay), vCalm), vLight.a), 1.); return; }
        if (vInk > .5 && vKind > .5) { if (gl_FrontFacing) discard; o = shown(inMist(inLight(rich(normalize(vWay), vUv, vHigh, .5, int(vKind + .5) - 1, 1.)*mix(.7, 1., smoothstep(.15, .6, vCalm)), vLight.rgb), vLight.a), 1.); return; }
        if (vInk > .5) { if (gl_FrontFacing) discard; o = shown(lineOf(uInk, vColor)*uTint, 1.); return; }
        if (vInk < -.5) { vec3 c = inLight((vKind > .5 ? rich(normalize(vWay), vUv, vHigh, -1. - vInk, int(vKind + .5) - 1, vCalm) : trunk(normalize(vWay), vHigh, -1. - vInk))*vColor, vLight.rgb);
          // Earth clings to the lowest part of the smooth kinds.
          if (vKind > .5 && uBarkC[int(vKind + .5) - 1].y > .5) { float dusty = vHigh + (ns(vGround*6.) - .5)*.16; c = mix(c, heap(vGround, vec3(0., 1., 0.), 1.)*.8, .55*smoothstep(.34, .18, dusty)); }
          o = shown(inMist(c, vLight.a), 1.); return; }
        softer = uLeafSoft; vec4 c = stamp(vUv, vColor, vColor); o = shown(inMist(inLight(c.rgb, vLight.rgb), vLight.a), c.a); }`, true, marks(TREE)),
  };
}
export type Paint = ReturnType<typeof makePaint>;
