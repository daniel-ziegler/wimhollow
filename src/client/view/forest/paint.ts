// How the forest is painted. Everything takes its sunlight from one map of the ground, so shade falls the same on all of it.
import * as THREE from 'three';
import { BANK_GLSL } from '../coast/bank';
import { CHUNK } from '../../../rules/forest';
import { CUT } from './trunks';
import { sheets } from './stamp-maker';
import { ACROSS, DOWN, STAMPS, type Sheet, type Stamp } from './stamps';
import { clouds, EARTH } from './earth';
import { HEAP, INK_VALUES, LINE_GLSL, marks, TREE } from '../ink';
import { GRAIN_GLSL, MOST_MOONS, MOST_PUDDLES, SKY, SKY_GLSL } from '../sky';
import { CLIPPING_FRAGMENT, CLIPPING_VERTEX } from './clippings';
import { FEET, FIRST_LYING, FOOT_TALL, MOST_BEDS, MOST_PEOPLE, PLANTS, SIZES, STONE } from './plants';
import { BARK } from './bark';
import { rockPictures, SHORE } from './rocks';
import { slabPictures, SLABS } from './slabs';
import { SOIL_FRAGMENT, SOIL_VERTEX } from './soil';
import { MOST_RIPPLES, RIPPLE_SECONDS } from './ripples';
import { PLOT, SHORT } from './plot';
import { STYLE } from './style';
import { noHoles } from '../backdrop';
import { KINDLED_GLSL, KINDLE_GLSL, kindles, RISEN_GLSL, SHINING_GLSL } from './kindle';
import { BEND_UNIT, type Tread } from './tread';
import { HILL, HIGH_GLSL, SLOPE } from '../waterfall/bank';
import { FOAM, MOUTH, OPEN_SEA, RUNS, ROCK_FRAGMENT, ROCK_VERTEX, SAND, SEA_FRAGMENT, SEA_VERTEX, WASH_FRAGMENT, WASH_VERTEX } from '../coast/paint';

const vec = (color: number) => new THREE.Color(color);
const cellOf = (name: Stamp) => { const i = STAMPS.indexOf(name); return new THREE.Vector2(i % ACROSS, Math.floor(i / ACROSS)); };
const triple = (a: readonly number[]) => new THREE.Vector3(...(a as [number, number, number]));

function sheet(canvas: Sheet) {
  const t = new THREE.CanvasTexture(canvas);
  t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 1; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

const COMMON = /* glsl */`
precision highp float;
uniform sampler2D uMap; uniform vec4 uMapBox; uniform vec3 uSun, uShade;${SKY_GLSL}
vec4 ground(vec2 p) { return texture(uMap, (p - uMapBox.xy)*uMapBox.zw); }
vec3 lit(vec3 c, float s) { return c*mix(uShade, uSun, s); }
// What the picture keeps beside its colors says whether a tree is there, see backdrop.ts.
#ifndef KEPT
#define KEPT 1.
#endif
vec4 shown(vec3 c) { c = clamp(c, 0., 1.); return vec4(mix(c*12.92, 1.055*pow(max(c, 1e-4), vec3(1./2.4)) - .055, step(.0031, c)) + GRAIN, KEPT); }
float hash(vec2 p) { return fract(sin(dot(mod(p, 289.), vec2(12.9898, 78.233)))*43758.5453); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }`;
/** Grass comes in broad patches of one flat color. Tufts take the color of the patch they grow in, which gives patches a grassy edge. */
const TURF = /* glsl */`uniform vec3 uGrass[8]; uniform sampler2D uPlace, uTints;
/** 1 in the Mushroom Hollow and 0 outside it, with an uneven edge. */
float hollowness(vec2 p) { return texture(uPlace, (p - uMapBox.xy)*uMapBox.zw).r; }
float hollow(vec2 p) { return step(.5, texture(uPlace, (p - uMapBox.xy)*uMapBox.zw).r + (ns(p*.9) - .5)*.22 + (ns(p*3.7) - .5)*.1); }
${BANK_GLSL}
vec3 turf(vec2 p, float stroke) { float t = ns(p*.17 + 9.)*.6 + ns(p*.47)*.3 + ns(p*1.3)*.1 + stroke*.03;
  int k = t > .66 ? 1 : t > .4 ? 0 : t > .31 ? 2 : 3; float dusk = hollow(p); return banked(p, uGrass[dusk > .5 ? k + 4 : k]*texture(uTints, (p - uMapBox.xy)*uMapBox.zw).rgb*1.9922, dusk); }
/** Tiles to where the land ends in the sea, below 0 past it. Far inside, and on land that is no island, it stays at 6. */
float coast(vec2 p) { return texture(uPlace, (p - uMapBox.xy)*uMapBox.zw).a*16. - 10.; }
/** Above 0 on the sand of a beach, in tiles from the grass. */
float sandy(vec2 p) { return texture(uTints, (p - uMapBox.xy)*uMapBox.zw).a*8. - 4.; }
/** Above 0 on the stones of a path, and near them. */
float stony(vec2 p) { return texture(uPlace, (p - uMapBox.xy)*uMapBox.zw).g; }
/** Here and there the shore glows at night. */
float lively(vec2 p) { float night = uDark*uDark; return night > 0. ? night*smoothstep(.42, .62, ns(p*.33 + 2.)) : 0.; }
vec3 shoreGlow(float lively, float shore) { return vec3(.08, .4, .4)*lively*smoothstep(1.3, 0., shore)*.8; }
uniform vec4 uPuddles[${MOST_PUDDLES}]; uniform float uWet;
/** Tiles to the edge of the nearest puddle, above 0 in it. view/puddles.ts has the same sum. */
float puddle(vec2 p) { float most = -9.; if (uWet <= 0.) return most; float full = smoothstep(0., .8, uWet);
  for (int i = 0; i < ${MOST_PUDDLES}; i++) { vec4 u = uPuddles[i]; if (u.z <= 0.) break; vec2 d = p - u.xy; float l = dot(d, d); if (l > 6.) continue; float a = atan(d.y, d.x) + u.w*6.283;
    most = max(most, u.z*full*(1. + .2*sin(a*2.) + .06*sin(a*3. + u.w*17.) + .02*sin(a*5. + u.w*31.)) - sqrt(l)); }
  return most; }
/** The sun on the ground, with the uneven edge that the ground's own shade has. */
float sunny(vec2 p, float early) { return sunOn((p - uMapBox.xy)*uMapBox.zw, early, (ns(p*5.) - .5)*.18, .4, .46); }`;
const VIEW = /* glsl */`uniform vec3 uRight, uUp, uAway, uMe; uniform float uTime, uTide;
const vec2 WIND = vec2(.86, -.51);
float gust(vec2 p) { return smoothstep(.38, .82, ns(vec2(dot(p, WIND)*.17 - uTime*.55, dot(p, vec2(-WIND.y, WIND.x))*.1))); }`;
/** Where the leaves of a rare tree begin, and how far up from there the last of them begin to go. */
const CROWNS = { golden: [3.1, 3.4], moon: [1.5, 5.4], ember: [2.3, 4.6] } as const, crowned = (wood: keyof typeof CROWNS) => `vec2(${CROWNS[wood].map(n => n.toFixed(2)).join(', ')})`;
const glsl = (a: readonly number[]) => `vec3(${a.map(n => n.toFixed(3)).join(', ')})`, { soft } = STYLE;
/** Reads a stamp and colors it, before light. */
const STAMP = /* glsl */`uniform sampler2D uStamps; uniform float uOutline; uniform vec3 uLeafLine, uPetalLine;
/** How much of the last stamp is petal here. */
float petals = 0.;
/** How light it is there, and how much of it is line. */
float bright = 1., lines = 0.;
/** What the line around a leaf multiplies its color by. */
vec3 leafLine = vec3(-1.);
vec4 inked(vec2 uv, vec3 leaf, vec3 petal) {
  vec4 t = texture(uStamps, uv); float a = step(.5, t.a);
  t.rgb /= max(t.a, .01); petals = t.g; bright = t.r*2.; lines = t.b; vec3 c = mix(leaf, petal, t.g)*t.r*2.; return vec4(c*mix(vec3(1.), mix(leafLine.x < 0. ? uLeafLine : leafLine, uPetalLine, t.g), t.b*uOutline), a); }
vec4 stamp(vec2 uv, vec3 leaf, vec3 petal) { vec4 c = inked(uv, leaf, petal); if (c.a < .5) discard; return c; }
/** For what was just read: shade turns cooler and richer, and light warmer. Treetops keep their flat leaves, so for them leafy is 0. */
vec3 softly(vec3 c, float leafy) { float much = max(leafy, petals);
  vec3 by = bright < 1. ? mix(mix(${glsl(soft.leafDark)}, ${glsl(soft.petalDark)}, petals), vec3(1.), clamp((bright - .3)/.7, 0., 1.)) : mix(vec3(1.), mix(${glsl(soft.leafLight)}, ${glsl(soft.petalLight)}, petals), clamp((bright - 1.)*1.6, 0., 1.));
  return mix(c, ${glsl(soft.glow)}, .22*petals*clamp((bright - .92)*2.2, 0., 1.)*(1. - lines))*mix(vec3(1.), by, much); }`;

/** Roots go on under the ground. Where it covers them, it takes their mark away again. */
const UNMARKED = { ...marks(TREE), stencilRef: 0 };

/** Longer than any edge of a triangle in the heart of a treetop, in tiles of a tree of size 1. */
const HEART = 0.6;

/** place says where the Mushroom Hollow is, and where the path of stones runs, each from 0 to 1, and how far the dirt paths are. It covers the same ground as the map. */
export function makePaint(map: THREE.Texture, place: THREE.Texture, tread: Tread, mapBox: THREE.Vector4, tints: THREE.Texture, bank: { map: THREE.Texture; box: THREE.Vector4 }, axes: { right: THREE.Vector3; up: THREE.Vector3; away: THREE.Vector3 }, /** The only drawings of plants that this land needs. */ only?: ReadonlySet<Stamp>) {
  const [stamps, blades] = sheets(only), kinds = PLANTS.map(k => STYLE.plants[k]), w = STYLE.water, h = STYLE.hollow;
  const u = {
    ...SKY,
    uMap: { value: map }, uPlace: { value: place }, uTints: { value: tints }, uBank: { value: bank.map }, uBankBox: { value: bank.box }, uMapBox: { value: mapBox }, uShade: { value: triple(STYLE.shade) },
    uRight: { value: axes.right }, uUp: { value: axes.up }, uAway: { value: axes.away }, uTime: { value: 0 },
    /** How many waves have come up the beaches, see coast/waves.ts. */
    uTide: { value: 0 },
    /** Where you stand, and how wide the treetops are open around you now. */
    uMe: { value: new THREE.Vector3() }, uOpen: { value: 0 }, uWim: { value: new THREE.Vector4() }, uLeafSize: { value: 1 },
    /** Everyone nearby. Each has a small shadow. */
    /** Where they stand, and 1 for whoever is in the water. */
    uPeople: { value: Array.from({ length: MOST_PEOPLE }, () => new THREE.Vector3(1e6, 1e6, 0)) },
    /** How plants bend because of whoever walks there, see tread.ts. */
    uTread: { value: tread.map },
    /** What elements do to them, see kindle.ts. */
    uKindle: { value: tread.kindle.map }, uKindles: { value: kindles },
    /** Who lies on the ground: the middle of them, and how flat they lie, from 0 to 1. Plants lie down there, and rise again as they get up. */
    uBeds: { value: Array.from({ length: MOST_BEDS }, () => new THREE.Vector3(0, 0, 0)) },
    /** Rings on the water: where, and how old in seconds. */
    uRipples: { value: Array.from({ length: MOST_RIPPLES }, () => new THREE.Vector4(0, 0, -1, 1)) },
    ...rockPictures(only !== undefined), ...slabPictures(only !== undefined),
    uPick: { value: new THREE.Vector2(1e6, 1e6) },
    uStamps: { value: sheet(stamps!) }, uOutline: { value: STYLE.outline as number }, uLeafLine: { value: triple(STYLE.leafLine) }, uTreeLine: { value: triple(STYLE.treeLine) }, uPetalLine: { value: triple(STYLE.petalLine) }, uLine: INK_VALUES.uLine, uInk: INK_VALUES.uInk,
    uBlades: { value: sheet(blades!) },
    uHigh: { value: null as THREE.Texture | null }, uHighFrom: { value: new THREE.Vector2() },
    uTrunk: { value: STYLE.trunk.map(vec) }, uDusk: { value: STYLE.hollow.trunk.map(vec) }, uBark: { value: STYLE.barkTints.map(triple) },
    uGrass: { value: [...STYLE.grass, ...h.grass].map(vec) }, uGround: { value: [STYLE.earth[0], STYLE.earth[1], STYLE.cleared, STYLE.bank, STYLE.earth[2], STYLE.earth[5], STYLE.earth[2], h.cleared, h.bank].map(vec) }, uEarth: { value: [...STYLE.earth, ...h.earth].map(vec) }, uClouds: { value: clouds() },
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
    glslVersion: THREE.GLSL3, uniforms: u, vertexShader: COMMON + TURF + SLABS + VIEW + EARTH + vertexShader, fragmentShader: `${GRAIN_GLSL}${COMMON}${TURF}${SLABS}${VIEW}${EARTH}${leafy ? STAMP : ''}out vec4 o;${fragmentShader}`,
    side: leafy ? THREE.DoubleSide : THREE.FrontSide,
    ...extra,
  });

  const ground = (extra: THREE.ShaderMaterialParameters) => make(/* glsl */`out vec3 vAt;
#ifdef HILL
${HIGH_GLSL}
#endif
#ifdef RIVER
      in vec4 aFlow; in vec3 aRock; out vec4 vFlow; out vec3 vRock;
#endif
      void main() { vec4 w = modelMatrix*vec4(position, 1.);
#ifdef RIVER
        vFlow = aFlow; vRock = aRock;
#endif
#ifdef HILL
        w.y += high(w.xz);
#endif
        vAt = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`, /* glsl */`
      in vec3 vAt; uniform sampler2D uBlades, uTread; uniform vec3 uGround[9], uWater[10]; uniform float uBladeStrength; uniform vec4 uRipples[${MOST_RIPPLES}]; uniform vec3 uMoons[${MOST_MOONS}]; uniform float uMoon;
      float rim = 0.;
#ifdef HILL
${HIGH_GLSL}${SLOPE}
#endif
#ifdef PLOT
${PLOT}
#endif
#ifdef RIVER
      // vFlow: how far the water has come, how far it is from the middle, how far outside in a bend, and how much it runs. vRock: how close to the foam of a stone, how sheltered behind it, and how far it is pushed aside.
      in vec4 vFlow; in vec3 vRock;
#endif
${OPEN_SEA}${MOUTH}
      vec3 water(vec2 p, float w) { int k = hollow(p) > .5 ? 5 : 0;
        vec2 v = vec2(dot(p, uRight.xz), dot(p, uUp.xz)*1.55); v += vec2(sin(v.y*2.6 + uTime*.9), sin(v.x*1.7 + uTime*.7)*.35)*.07;
        float rough = ns(v*vec2(.5, 1.5) + vec2(uTime*.05, 0.)), d = clamp(-w/2.6, 0., 1.) + (rough - .5)*.14 + (ns(p*.55 + 7.) - .5)*.04;
#ifdef RIVER
        // Everything in it moves down the river at one speed, and spreads around stones. Its banks stand still.
        float run = vFlow.x - uTime*${RUNS}, aside = vFlow.y - vRock.z + (ns(vec2(run*.16, 3.)) - .5)*.7;
        rough = mix(rough, ns(vec2(run*.3, aside*1.15)), vFlow.w); d = clamp(-w/2.6, 0., 1.) + (rough - .5)*.2;
#endif
        // Three clear depths with a narrow soft edge between them. The bank up the screen throws its shade on the water below it.
        vec3 c = mix(mix(uWater[k + 0], uWater[k + 1], smoothstep(.17, .23, d)), uWater[k + 2], smoothstep(.53, .61, d));
        float bank = ground(p + normalize(uUp.xz)*.85).a*8. - 4.; c *= mix(vec3(1.), vec3(.66, .76, .86), smoothstep(-.26, -.14, bank)*smoothstep(-.02, -.3, w));
        // Light drifts over it, only a little paler than the water.
        float gleam = ns(v*vec2(.7, 4.2) + vec2(uTime*.13, uTime*.1))*.75 + ns(v*vec2(1.6, 9.) - vec2(uTime*.09, 0.))*.25; c = mix(c, mix(uWater[k + 0], uWater[k + 3], .25), smoothstep(.738, .782, gleam)*smoothstep(.48, .52, rough)*.5
#ifdef RIVER
          *(1. - vFlow.w)
#endif
          );
        // Close to the sea it slowly turns into it, and the line along its banks into the foam of the waves there.
        float edge = coast(p), open = smoothstep(4.6, .2, edge), beach = smoothstep(2.6, 0., edge); vec2 wide = vec2(dot(p, uRight.xz), dot(p, uUp.xz)*1.55); if (open > 0.) c = mix(c, openSea(wide, min(DEEP, max(0., -w)*1.25), 0.), open);
#ifdef RIVER
        // More streaks run in the middle, and none in the calm water behind a stone.
        c = running(c, run, aside, vFlow.w*current(aside)*smoothstep(-.25, -.9, w)*(1. - min(1., vRock.y)), uWater[k + 0], uWater[k + 4]);
#endif
        if (beach > 0.) c = surf(c, p, wide, max(0., -w), beach*waves(-w), ${FOAM});
        float lap = w + .16 + .05*sin(p.x*4. + p.y*3. + uTime*1.3) + .03*sin(uTime*.9 + p.x*.8);
        // Where the water gets deeper only slowly, as in a corner, the line along the shore would spread into a white patch.
        float steep = clamp(length(vec2(dFdx(w), dFdy(w)))/max(length(vec2(length(dFdx(p)), length(dFdy(p))))*.71, 1e-5), .25, 1.);
        // Each ring grows, breaks into pieces and fades. It pushes the line along the shore a little as it passes.
        float ring = 0., torn = ns(p*5. + uTime*.3);
        for (int i = 0; i < ${MOST_RIPPLES}; i++) { float age = uRipples[i].z/${RIPPLE_SECONDS.toFixed(1)}; if (age < 0.) continue;
          float l = length(p - uRipples[i].xy), much = uRipples[i].w, big = .12 + much*(much > 1.2 ? 1. - pow(1. - age, 3.) : age*(1.6 - .6*age)), left = 1. - age; if (l > big + .5) continue;
          lap += .13*left*sin((l - big)*11.)*smoothstep(.5, 0., abs(l - big));
          for (int j = 0; j < 2; j++) ring = max(ring, smoothstep(.042, .022, abs(l - big*(1. - .42*float(j))))*smoothstep(age - .12, age + .02, torn + .3)*left*(1. - .35*float(j))); }
#ifdef RIVER
        // It breaks where it meets something: at a stone, in the two lines that leave it, and on the outer bank of a bend.
        float churn = ns(vec2(run*2.1, aside*5.))*.6 + ns(vec2(run*4.6 + 9., aside*10.))*.4, meets = max(vRock.x, min(1., vFlow.z)*smoothstep(-.6, -.15, w)*.7);
        ring = max(ring, smoothstep(.62, .76, meets*.62 + churn*.62)*smoothstep(-.02, -.12, w)*vFlow.w);
#endif
        ring *= 1. - open;
        rim = max(ring*.9, smoothstep(.045, .025, abs(lap)/steep)*.85*(1. - beach)); return mix(c, uWater[k + 4], rim); }
      /** The moon and stars in the water at night. No clouds or colored sky at dawn and dusk, because Becca asked for clear water. */
      vec3 mirrored(vec3 c, vec2 p, float w) { vec2 q = vec2(dot(p, ACROSS), dot(p, UPWARD)); float inside = smoothstep(-.2, -.3, w);
        if (uMoon <= 0.) return c;
        float sway = (ns(vec2(uTime*.25, q.y*9.)) - .5)*.12, far = 9.;
#ifndef RIVER
        // Fast water breaks the moon into nothing.
        for (int i = 0; i < ${MOST_MOONS}; i++) { vec3 m = uMoons[i]; if (m.z <= 0.) continue; vec2 e = q - vec2(dot(m.xy, ACROSS), dot(m.xy, UPWARD)); e.x += sway; float l = length(e*vec2(1., 1.45))/m.z, cut = step(.26, ns(vec2(q.x*.8 + 5., q.y*7. + uTime*.12))); far = min(far, l);
          c = mix(c, vec3(.22, .5, .6), smoothstep(2., 1.95, l)*.4*cut*uMoon*inside); c = mix(c, vec3(.86, .93, .95), smoothstep(1., .96, l)*cut*uMoon*inside); }
#endif
        vec2 cell = floor(q*1.5), at = (cell + .1 + .8*vec2(hash(cell), hash(cell + 9.)))/1.5; float own = hash(cell + 3.);
        if (hash(cell + 31.) < .22 && far > 2.2) c = mix(c, vec3(.75, .9, 1.), smoothstep(.055, .045, length(q - at)*(.8 + own))*(.65 + .35*sin(uTime*(.6 + own) + own*40.))*uMoon*inside);
        return c; }
${SHINING_GLSL}
${SAND}
      void main() {
        vec2 p = vAt.xz; float edge = coast(p);
#ifdef RIVER
        // It lies a hair above the ground, so it is seen a hair further in. It goes on that much, or single points of the calm water below it show in a row where the sea begins.
        if (edge < -.02) discard;
#else
        if (edge < 0.) discard;
#endif
        vec4 g = ground(p); float shore = g.a*8. - 4., s = sunny(p, g.r); vec3 k = lightOn(vAt); float mist = mistOn(vAt), glow = lively(p);
#ifdef RIVER
        if (shore >= 0. || abs(vFlow.y) > 4.4) discard;
#endif
        if (shore < 0.) { vec3 c = inLight(water(p, shore)*mix(vec3(.55, .7, .82), vec3(1.04), s), k); c = shining(mix(mirrored(c, p, shore), vec3(.3, .95, .9), rim*glow*.8), p); o = shown(inMist(c, mist)); return; }
        k += shoreGlow(glow, shore);
        // Blades are painted standing up, so they are laid out across the screen and not across the ground.
        vec2 q = vec2(dot(p, uRight.xz), dot(p, uUp.xz)); vec4 trod = texture(uTread, p*${tread.across}); trod.b *= 1. - trod.a;
        // Under a blow the painted blades lean aside with those that stand there, and show their pale side.
        vec2 leans = (trod.xy*255. - 128.)/${BEND_UNIT}.*(1. - trod.a); float stroke = texture(uBlades, vec2(q.x, -q.y)/5. - vec2(dot(leans, uRight.xz), -dot(leans, uUp.xz))*.03).r*2. - 1.;
        vec3 c = turf(p, stroke); float bare = smoothstep(.5, .56, g.b + stroke*.14); bool dusk = hollow(p) > .5; if (dusk) c = mix(c, uGround[7], bare*.75); c *= 1. + stroke*uBladeStrength*(1. + 1.5*trod.b); c *= 1. + trod.b*(.07 + .22*smoothstep(.1, .7, stroke));
        float far = min(fromPath(p), dusk ? 9. : fromPatch(g.b));
#ifdef PLOT
        vec3 grass = c; float beyond = plotAt(p).y; far = min(far, fromPlot(beyond));
#endif
        vec4 dirt = earth(p, c, stroke, far);
#ifdef PLOT
        dirt.a = max(dirt.a, smoothstep(.3, .2, beyond));
#endif
        c = mix(c, dirt.rgb, dirt.a);
#ifdef PLOT
        c = planted(c, grass, p, q, stroke);
#endif
        c = mix(c, uGround[dusk ? 8 : 3], smoothstep(.2, .17, shore + stroke*.05));
#ifdef HILL
        c = banked(c, p, vAt.y, stroke);
#endif
        if (sandy(p) > -2.) { float rag = sandy(p) + stroke*.35 + (ns(p*1.9) - .5)*.8 + (ns(p*.55 + 9.) - .5)*2.2 + (ns(vec2(q.x*7., q.y*1.6)) - .5)*.7; c = mix(c, sand(p, min(edge, shore*1.3 + edge*.4)), smoothstep(-.04, .04, rag)); }
        // Rain makes earth darker and richer, and grass a little. A puddle is shallow: the wet ground shows through it, most of all along its edge, and the gray sky lies on its middle. Grass reaches into its edge, and a pale glint only catches it here and there.
        if (uWet > 0.) { c = mix(c, c*mix(vec3(.93, .96, .97), vec3(.66, .62, .66), dirt.a), uWet);
          float pool = puddle(p) + (ns(p*3.1) - .5)*.07 + (stroke*.26 + (ns(vec2(q.x*9., q.y*2.)) - .5)*.16)*(1. - dirt.a); if (pool > -.2) { float bend = ns(p*1.7), patchy = ns(p*2.3 + 31.); vec2 v = vec2(q.x, q.y*1.55 + (bend - .5)*.35);
            float gleam = ns(v*vec2(1.3, 4.5) + vec2(uTime*.1, uTime*.06)), lap = pool + (bend - .5)*.2, mid = smoothstep(.1, .13, lap), deep = smoothstep(.27, .3, lap);
            c *= mix(vec3(1.), vec3(.8, .8, .84), smoothstep(-.14, -.1, pool + (patchy - .5)*.16)); vec3 bed = c*vec3(.72, .76, .84);
            vec3 w = mix(mix(uWater[dusk ? 5 : 0], vec3(.44, .55, .66), .7), mix(uWater[dusk ? 6 : 1], vec3(.3, .42, .55), .65), deep); w = mix(w, vec3(.62, .77, .82), smoothstep(.62, .68, gleam)*smoothstep(.06, .2, pool)*.4); w = shining(w, p);
            w = mix(bed, w, .24 + .2*mid + .18*deep); w = mix(w, uWater[dusk ? 9 : 4], smoothstep(.018, .006, abs(pool - .03))*smoothstep(.5, .62, patchy)*.5);
            c = mix(c, w, smoothstep(-.005, .008, pool)); } }
        c = lit(c, s);
        // The path's stones have their light painted on, as the big rocks do. Under the orange sun of the evening their shade would be a bright blue, so most of that color fades. In the Hollow they are pale moonstone, which Becca chose, so that the path stands out from the purple. Each stone changes as a whole.
        if (stony(p) > .02) { vec4 stone = slab(p); if (hollow(slabMiddle) > .5) stone.rgb = dot(stone.rgb, vec3(.3, .6, .1))*(stone.g > stone.r*1.08 ? vec3(.4, 1.2, 1.05) : vec3(1.3, 1.21, 1.5)); vec3 shade = min(uShade/uSun, 1.); shade = mix(shade, vec3(dot(shade, vec3(.3, .6, .1))), smoothstep(0., .5, uDark)*.75); c = c*(1. - stone.a) + stone.rgb*mix(shade, vec3(1.), s); }
        o = shown(inMist(inLight(c, k), mist)); }`, false, { ...UNMARKED, ...extra });
  const plants = (extra?: THREE.ShaderMaterialParameters) => make(/* glsl */`
      const int SHORE = ${PLANTS.indexOf('boulder')}; const float SHORES = ${SHORE.length}.; in vec4 aPlant; uniform vec3 uLeaf[${PLANTS.length}], uPetal[${PLANTS.length * 3}]; uniform vec2 uSize[${PLANTS.length}], uCell[${PLANTS.length}], uFootCell[3]; uniform sampler2D uTread; ${KINDLED_GLSL}${RISEN_GLSL} flat out vec4 vKindle; uniform vec3 uBeds[${MOST_BEDS}], uFoot[${PLANTS.length}];
#ifdef HILL
${HIGH_GLSL}${SLOPE}
#endif
      out vec2 vUv, vGround; out vec3 vFoot; flat out vec2 vFootCell; flat out vec3 vLeaf, vPetal, vLight; flat out float vSun, vTuft, vShine, vMist, vTip; out vec2 vCard;
      /** 1 where a light makes the flowers around it shine. */
      float shining(vec3 p) { if (uDark <= 0.) return 0.; for (int i = 0; i < uLampCount; i++) { if (uLampColors[i].w > .5 && length(p.xz - uLamps[i].xz) < uLamps[i].w*.65) return uDark*uDark; } return 0.; }
      void main() {
        vec3 at = (modelMatrix*vec4(aPlant.x/65535.*${CHUNK}., 0., aPlant.y/65535.*${CHUNK}., 1.)).xyz; int k = int(aPlant.z)/4, petal = int(aPlant.z) - k*4; float r = aPlant.w/65535., r2 = fract(r*37.);
        bool lying = k >= ${FIRST_LYING}; float up = position.y + .5; vec2 size = uSize[k]*(k == SHORE ? ${STONE.least} + ${STONE.more}*r*r : .78 + .44*r); vTip = k > 0 ? 1. : r2 > .93 ? 1.14 : r2 < .06 ? .86 : 1.; vLeaf = k == 0 ? turf(at.xz, 0.) : uLeaf[k]*(r2 < .5 ? .84 : 1.12); vPetal = uPetal[k*3 + petal]; float base = 0.;
#ifdef HILL
        base = high(at.xz); at.y = base; if (k == 0) vLeaf *= sloping(at.xz);
#endif
#ifdef PLOT
        size *= k == 0 ? ${SHORT} : .5;
#else
        // Beside a dirt path they thin out toward it, as the grass painted there does, and stay low.
        if (k == 0 && stony(at.xz) < .1) { float far = fromPath(at.xz); if (far < 2.1) size *= hash(at.xz*7.) > pow(greenAt(swept(onScreen(at.xz)), far), 1.8)*mix(.8, 1., smoothstep(1.4, 2., far)) ? 0. : far < 1.6 ? .55 + .35*r2 : 1.; }
#endif
        // Nothing grows out of the stones of a path.
        if (stony(at.xz) > .02 && slab(at.xz).a > .6) size = vec2(0.);
        // Nor on the bare earth of a bank.
        if (bareBank(at.xz) > 0.) size = vec2(0.);
        // Nor in a puddle.
        if (puddle(at.xz) > -.14) size = vec2(0.);
        // More room on the side of the camera, where a plant would hide them.
        for (int i = 0; i < ${MOST_BEDS}; i++) size.y *= 1. - .92*uBeds[i].z*smoothstep(1.7, 1.15, length(at.xz - uBeds[i].xy + normalize(uAway.xz)*.5));
        // Bodies push plants aside, and a little down. Each part of the drawing feels what is right beside it, so a clump opens around a leg instead of moving as one flat card.
        float side = position.x*size.x*(r2 < .5 ? -1. : 1.); vec4 tread = texture(uTread, at.xz*${tread.across}); vKindle = texture(uKindle, at.xz*${tread.across}); float clear = 1. - max(tread.a, alight(vKindle)); size.y *= (1. - .4*tread.b)*risen(vKindle);
        // Grass that lies down shows its pale side, so a blow over a plain meadow can be seen in it.
        if (k == 0) vLeaf *= 1. + .4*tread.b*clear;
        vec2 push = (texture(uTread, (at.xz + uRight.xz*side*.8)*${tread.across}).xy*255. - 128.)/${BEND_UNIT}.*(.8 + .4*fract(r*91.)), lean = WIND*(.02 + gust(at.xz)*.07 + .02*sin(uTime*2.3 + r*6.3 + at.x))*(1. - tread.b);
        // A stem bends in a curve and keeps its length: its foot stays, and its tip goes furthest.
        float bend = min(length(push), 1.2), tall = up; vec2 aside = vec2(0.); if (bend > .02) { tall = sin(bend*up)/bend; aside = normalize(push)*(1. - cos(bend*up))/bend; }
        vec3 w = at + uRight*side + normalize(vec3(0., 1., 0.) + uUp*.35)*tall*size.y + vec3(lean.x*up + aside.x, 0., lean.y*up + aside.y)*size.y;
        if (k == SHORE) { vec2 card = position.xy + .5; vUv = vec2((floor(r2*SHORES) + card.x)/SHORES, card.y); w += uRight*position.x*size.x*(r2 < .5 ? 2. : 0.); } else vUv = (uCell[k] + vec2(position.x + .5, 1. - up)*.98 + .01)/vec2(${ACROSS}., ${DOWN}.); vCard = vec2(position.x, up); vTuft = k == 0 ? 1. : k == SHORE ? -1. : 0.; vSun = sunOn((at.xz - uMapBox.xy)*uMapBox.zw, ground(at.xz).r, (r2 - .5)*.1, .4, .46); vLight = lightOn(at + vec3(0., .3, 0.)); vMist = mistOn(at + vec3(0., .2, 0.)); vShine = k == ${PLANTS.indexOf('lily')} ? uDark*uDark : shining(at);
        if (lying) { if (hollow(at.xz) > .5) vLeaf *= vec3(.62, .8, 1.); float t = r*6.3; vec2 d = mat2(cos(t), sin(t), -sin(t), cos(t))*position.xy*size.x; w = at + vec3(d.x + .02*sin(uTime*.8 + r*9.), .01, d.y); at.y = base + .01; }
        // Its foot, and the spot of ground behind each point of it on the screen.
        vec4 g = ground(at.xz); bool earth = g.b > .45 || g.g > .42; vFoot = vec3(position.x*uFoot[k].x*(r2 < .5 ? 1. : -1.) + .5, up*uFoot[k].y, up*size.y); vFootCell = uFootCell[earth ? 2 : int(uFoot[k].z)]; if (uFoot[k].x <= 0.) vFootCell.x = -1.;
        vGround = at.xz + (uRight*position.x*size.x*(r2 < .5 ? -1. : 1.)).xz + normalize(uUp.xz)*up*size.y*dot(normalize(vec3(0., 1., 0.) + uUp*.35), uUp)/length(uUp.xz);
        // Plants are stacked as if each stood straight up where it grows, never by how it leans, so swaying can't swap which one is in front.
        // Close to a body they count as lying flat, so that tall ones don't hide a person's face or seem to go through an animal.
        float high = lying ? 0. : clear*up*size.y*dot(normalize(vec3(0., 1., 0.) + uUp*.35), uUp)/uUp.y;
        vec4 root = projectionMatrix*viewMatrix*vec4(at + vec3(0., high, 0.), 1.); gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.); gl_Position.z = root.z; if (lying) gl_Position.z = (projectionMatrix*viewMatrix*vec4(w + vec3(0., .02 + .02*r, 0.), 1.)).z; }`, /* glsl */`
      in vec2 vUv, vCard, vGround; in vec3 vFoot; flat in vec2 vFootCell; uniform vec3 uGround[9]; flat in vec3 vLeaf, vPetal, vLight; flat in float vSun, vTuft, vShine, vMist, vTip; flat in vec4 vKindle; ${KINDLE_GLSL} uniform sampler2D uShore;
      vec4 shoreStone(vec2 uv) { vec4 t = texture(uShore, uv); return vec4(t.rgb/max(t.a, .01), step(.5, t.a)); }
      void main() {
        // Tufts end in a ragged curve, so no flat edge shows where they meet the painted grass.
        if (vCard.y < vTuft*(.03 + 3.2*vCard.x*vCard.x + .16*abs(fract(vCard.x*13.) - .5))) discard;
        vec4 c = vTuft < -.5 ? shoreStone(vUv) : inked(vUv, vLeaf, vPetal), foot = vec4(0.), g = foot; float petal = petals, light = bright; if (vTuft > -.5) c.rgb = softly(c.rgb, 1.); vec3 soil = vec3(0.);
        if (vTuft > .5) {
          if (c.a < .15) discard;
          // Blades go from the ground's own color to lighter tips.
          c.rgb = vLeaf*mix(1., mix(.94, 1.1, vCard.y)*mix(1., clamp(light, .6, 1.35), .45), smoothstep(.12, .5, vCard.y))*(vTip == 1. || vCard.y > .2 + .25*hash(floor(vUv*300.).xx) ? vTip : 1.);
        } else if (vFootCell.x >= 0. && vFoot.y < 1.) {
          if (abs(vFoot.x - .5) < .5) foot = inked((vFootCell + vec2(vFoot.x, 1. - vFoot.y)*.98 + .01)/vec2(${ACROSS}., ${DOWN}.), vec3(1., 0., 0.), vec3(0., 1., 0.));
          // The ground's color is only worked out where it shows.
          float rise = c.a < .15 ? 0. : (1. - petal)*(.38*step(vFoot.z, .1 + .1*hash(floor(vUv*230.).xx)) + .3*step(vFoot.z, .06 + .05*hash(floor(vUv*230.).xx + 5.)));
          if (foot.a > .15 || rise > 0.) {
            g = ground(vGround); bool dusk = hollow(vGround) > .5; vec3 turfy = turf(vGround, 0.); soil = dusk ? mix(turfy, uGround[7], smoothstep(.5, .56, g.b)*.75) : turfy; if (g.g > .01 || (!dusk && g.b > .01)) { vec4 dirt = earth(vGround, soil, 0., min(fromPath(vGround), dusk ? 9. : fromPatch(g.b))); soil = mix(soil, dirt.rgb, dirt.a); } soil = mix(soil, uGround[dusk ? 8 : 3], smoothstep(.2, .17, g.a*8. - 4.));
            // Its own color rises into the stems, up to an uneven edge.
            c.rgb = mix(c.rgb, soil*.72, rise); foot.rgb = turfy*foot.r + soil*foot.g;
            // Nothing grows on the stones of a path.
            if (g.g > .4 && stony(vGround) > .1) foot.a = 0.;
          }
        }
        float a = max(c.a, foot.a); if (a < .15) discard;
        // The blue of a shade turns cream and yellow petals gray, as if they were dead. They keep their warmth there.
        float pale = petal*(1. - vSun)*smoothstep(.3, .6, 1. - c.b/max(c.r, .01))*smoothstep(.45, .75, c.g/max(c.r, .01)); c.rgb *= mix(vec3(1.), vec3(1.75, 1.3, .86), pale);
        vec3 plant = mix(inLight(lit(c.rgb, vSun), vLight), c.rgb*1.15, petal*vShine);
        // What grows around it is lit as the ground there is, so that nothing shows where one ends and the other begins.
        if (foot.a > .15) { vec3 on = vec3(vGround.x, 0., vGround.y); plant = mix(plant, inLight(lit(foot.rgb, sunny(vGround, g.r)), lightOn(on) + shoreGlow(lively(vGround), g.a*8. - 4.)), c.a > .15 ? foot.a : 1.); }
        if (vTuft > -.5 && isKindled(vKindle)) plant = kindled(plant, c.rgb, vKindle, vCard.y, ns(vCard*vec2(7., 5.) + vGround*3. + vec2(0., -uTime*1.5)));
        // The mist of dawn lies low: it covers the foot of a plant and thins out softly, so the tip stands clear of it. Short grass stays in it.
        o = shown(inMist(plant, vMist*(1. - .88*smoothstep(.14, .62, vFoot.z)))); }`, true, extra);

  const around = () => ({ ...u, uHole: { value: noHoles() } });
  const trees = (extra?: THREE.ShaderMaterialParameters) => make(/* glsl */`
      in vec4 aAt; in vec3 aColor; uniform float uOpen, uLeafSize; uniform vec2 uPick; uniform float uLine; uniform vec4 uHole[2], uWim; out vec2 vUv; out vec3 vColor; out float vOpen, vHole; out vec3 vWay; out float vHigh, vCalm, vUnder; flat out float vPart, vInk, vTree, vDusk; out float vFade; out vec3 vHeart; out vec4 vLight; flat out vec2 vRare;
      void main() {
        vec3 at = (instanceMatrix*vec4(aAt.xyz, 1.)).xyz; float size = length(instanceMatrix[0].xyz), leaf = 1. - step(.5, aAt.w); bool crown = abs(aAt.w - .5) < 1.; vOpen = 0.; vHole = 1.;
        // The free corner of the last column is 2 and more for a tree that makes way for a fight (clearing.ts), and what is over 2 says how far.
        bool clears = crown && instanceMatrix[3].w > 1.5;
#ifdef HOLE
        // The backdrop leaves out all treetops around you and Wim, as whole leaves and with room to walk on, and those are drawn right on the page.
        if (crown) for (int i = 0; i < 2; i++) { vec3 d = at - uHole[i].xyz - vec3(0., .5, 0.); if (uHole[i].w > 0. && dot(d, uAway) < 3.) vHole = min(vHole, length(vec2(dot(d, uRight), dot(d, uUp))) - uHole[i].w); }
        if (clears) vHole = -1.;
#endif
#ifndef BEHIND
        // Its leaves go one by one, those further out a little sooner, and then what is behind them.
        if (clears) { float turn = leaf > .5 ? .55*hash(floor(aAt.xz*6.) + floor(aAt.y*6.)*3.7) : .35; vOpen = smoothstep(turn, turn + .4, instanceMatrix[3].w - 2.); }
        if (crown) for (int i = 0; i < 2; i++) { vec3 d = i == 0 ? at - uMe - vec3(0., .5, 0.) : at - uWim.xyz; float wide = i == 0 ? uOpen : uWim.w, near = length(vec2(dot(d, uRight), dot(d, uUp)));
          // Each clump lets go at its own distance and as a whole, so the opening has an edge of whole leaves. The heart opens widest.
          float edge = wide*mix(1.12, .84 + .36*hash(floor(at.xz*2.5) + floor(at.y*2.5)*7.), leaf);
          if (wide > 0. && dot(d, uAway) <= -.4) vOpen = max(vOpen, smoothstep(edge, edge*.8, near)); }
#endif
        // A rare tree that people cut (heldAs in client/chopping/leaving.ts). Its leaves turn to light, let go and fly up, bit by bit and then more and more. vRare: how far it is gold, and where the trunk ends.
        float packs = instanceMatrix[2].w, tree = floor(packs/1000.); packs -= tree*1000.; float fade = packs - floor(packs/4.)*4., over = max(0., fade - 1.), stays = 1., rises = 0.; vRare = vec2(floor(packs/4.)/50., 99.); vFade = 0.; vHeart = vec3(0.);
        if (fade > 0.) {
          // gone: how much of the crown is off. tall: how high in the crown it is, for the top goes first. turn: when this leaf goes. p: from 0 to 1 while it flies.
          fade = min(fade, 1.); vec2 crowned = tree < .5 ? ${crowned('golden')} : tree < 1.5 ? ${crowned('moon')} : ${crowned('ember')};
          float own = hash(floor(aAt.xz*7.) + floor(aAt.y*7.)*3.1), gone = .015*min(1., fade*20.) + .78*pow(fade, 2.) + .5*min(1., over*1.6), tall = clamp((aAt.y - crowned.x)/crowned.y, 0., 1.), turn = .5*(1. - tall) + .5*own, p = (gone - turn*.93)/(.04 + .045*gone);
          if (crown && leaf > .5) { vFade = step(-.25, p); float q = clamp(p, 0., 1.); stays = (1. + .35*smoothstep(-.25, 0., p)*(1. - q))*(1. - q*q); rises = q*q*(2.2 + 1.8*own) + q*.5; }
          // What is behind the leaves gets holes that grow, and the branches go with it, so that no bare gray tree ever stands there.
          if (leaf < .5) vHeart = vec3(dot(aAt.xyz, uRight)*2.4, dot(aAt.xyz, uUp)*2.4, (crown ? 1. : step(2.4, aAt.y))*1.15*smoothstep(0., .5, gone - .5*(1. - tall) - .02));
          if (over > 0.) vRare.y = mix(4., -.6, smoothstep(.1, .55, over));
        }
        float g = gust(at.xz); vec3 w = at + (uRight*position.x + uUp*position.y)*size*uLeafSize*(1. - vOpen)*stays + vec3(0., rises, 0.) + leaf*uRight*(g*.05 + sin(uTime*1.9 + at.x*2.1 + at.y*2.)*(.008 + .02*g))
          // Someone struck it: its leaves rustle, each clump by itself.
          + leaf*instanceMatrix[0].w*(uRight*sin(uTime*31. + at.x*7. + at.y*9.) + uUp*.6*sin(uTime*37. + at.z*8. + at.y*5.));
        vInk = aAt.w > 3.2 ? 2. : step(2.5, aAt.w); if (vInk > .5) w = at + normalize(mat3(instanceMatrix)*position)*uLine*(vInk > 1.5 ? .55 : 1.); else if (aAt.w > 1.5) w = at;
        vTree = hash(floor(instanceMatrix[3].xz*8.)); vDusk = 0.; vUnder = 0.; if (abs(aAt.w - 2.2) < .1 || abs(aAt.w - 3.1) < .05) { vDusk = aColor.g; vUnder = aColor.b; } vWay = vec3(0.); vHigh = aAt.y; vCalm = 0.; vPart = instanceMatrix[1].w; // where the trunk is cut through: above 0 for what lies on top of that, below 0 for the stump
        // Bark, and the line around it, which has the color of the bark beside it and ends where the soil begins.
        if (abs(aAt.w - 2.2) < .1) { vWay = normalize(mat3(instanceMatrix)*position); vInk = -1.; vCalm = aColor.r; }
        if (abs(aAt.w - 3.1) < .05) { vWay = normalize(mat3(instanceMatrix)*position); vInk = 1.3; vCalm = aColor.r; w = at + vWay*uLine*.85*smoothstep(.08, .3, aAt.y); }
        if (abs(aAt.w - 1.7) < .1) { vInk = -3.; vDusk = hollow(instanceMatrix[3].xz); }
        vUv = uv; vColor = (vCalm > 0. || abs(vWay.x) + abs(vWay.y) + abs(vWay.z) > 0. ? vec3(1.) : aColor)*(abs(aAt.w) < 1.5 ? mix(vec3(.84, 1.02, 1.12), vec3(1.08, 1., .84), hash(floor(instanceMatrix[3].xz*8.))) : vec3(1.))*(length(instanceMatrix[3].xz - uPick) < .01 ? 1.35 : 1.); vec3 seen = leaf > .5 ? at : w; vLight = vec4(lightOn(seen), mistOn(seen)); gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.);
#ifdef NEARBY
        // Whole pieces go that every point of them would leave out: past the places where the backdrop left something out, and where the treetop is wide open. Drawing them for nothing was most of the work under trees without a good graphics chip.
        float piece = ${HEART}*size, past = 1e9; bool open = false;
        for (int i = 0; i < 2; i++) { vec3 d = at - uHole[i].xyz - vec3(0., .5, 0.); if (uHole[i].w > 0. && dot(d, uAway) < 3. + piece) past = min(past, length(vec2(dot(d, uRight), dot(d, uUp))) - uHole[i].w); }
        if (clears) { past = -1e9; if (vOpen > .99) open = true; }
        for (int i = 0; i < 2; i++) { vec3 d = i == 0 ? at - uMe - vec3(0., .5, 0.) : at - uWim.xyz; if (dot(d, uAway) <= -.4 - piece && length(vec2(dot(d, uRight), dot(d, uUp))) < (i == 0 ? uOpen : uWim.w)*.89 - piece) open = true; }
        if (!crown || (leaf > .5 ? vHole >= 0. : past > piece + .05 || open)) gl_Position = vec4(2., 2., 2., 1.);
#endif
      }`, /* glsl */`
      in vec4 vLight; in vec2 vUv; in vec3 vColor; in float vOpen, vHole; in vec3 vWay; in float vHigh, vCalm, vUnder; flat in float vPart, vInk, vTree, vDusk; in float vFade; in vec3 vHeart; flat in vec2 vRare; uniform vec3 uTreeLine, uGround[9]; uniform vec3 uInk; uniform sampler2D uRocks;
      ${BARK}
      ${LINE_GLSL}
      /** 1 for the Hollow's leaves, which are shaded softly. */
      float platter(vec2 uv) { vec2 at = floor(uv*vec2(${ACROSS}., ${DOWN}.)); return at == vec2(${cellOf('platter').x}., ${cellOf('platter').y}.) ? 1. : 0.; }
      /** Light in three flat steps, which shines at night too. */
      vec3 light(vec3 c, vec2 steps) { float l = dot(c, vec3(.35, .5, .15)); return l > steps.x ? vec3(1., .95, .76) : l > steps.y ? vec3(1., .84, .5) : vec3(.98, .68, .3); }
      vec3 fading(vec3 c) { return vFade < .5 ? c : light(c, vec2(.2, .07)); }
      /** The wood that people have won so far: gold, from the cut to both sides, with an edge that runs along the grain. It shines a little at night. */
      vec3 won(vec3 c, vec3 lit) {
        float work = min(1., vRare.x); if (work <= 0.) return lit;
        float d = max(vHigh - ${CUT} - work*2.7, ${CUT} - work*.75 - vHigh) + (ns(vec2(vUv.x*26., vHigh*1.3)) - .5)*.42*min(1., work*5.), l = dot(c, vec3(.35, .5, .15));
        if (d > 0.) return lit;
        vec3 gold = d > -.07 ? vec3(1., .93, .62) : l > .2 ? vec3(1., .72, .2) : l > .085 ? vec3(.95, .5, .08) : vec3(.62, .25, .04); return mix(gold*lit/max(c, .02), gold, .75);
      }
      void main() {
#ifdef NEARBY
        if (vHole > .05) discard; // the two overlap a little, so that no gap shows
#elif defined(BEHIND)
        if (vHole < 0.) discard;
#endif
        if (vPart > 0. ? vHigh < vPart : vPart < 0. && vHigh > -vPart) discard;
        bool wood = abs(vWay.x) + abs(vWay.y) + abs(vWay.z) > 0.; if (wood && vHigh > vRare.y + (ns(vec2(vHigh*3., vUv.x*9.)) - .5)*.3) discard;
        if (vOpen > .6 || vHeart.z > 0. && ns(vHeart.xy) < vHeart.z*1.3 - .1) discard;
#ifndef TOPS
        dusky = vDusk; vec3 under = mix(vec3(1.), vec3(.5, .5, .72), vUnder*vDusk);
        if (vInk > .5) { if (gl_FrontFacing) discard; if (vInk > 1.2 && vInk < 1.4) { o = shown(inMist(fading(inLight(bark(normalize(vWay), vUv, vHigh, vTree, 1.)*under*vColor*mix(.7, 1., smoothstep(.15, .6, vCalm)), vLight.rgb)), vLight.a)); return; }
          o = shown(vInk > 1.5 ? inMist(inLight(vColor, vLight.rgb), vLight.a) : lineOf(uInk, vColor)*uTint); return; }
        // On violet ground the green moss of a rock is blue, as on the Hollow's own.
        if (vInk < -2.5) { vec3 rock = texture(uRocks, vUv).rgb; if (vDusk > .5) rock = mix(rock, rock.g*vec3(.45, .75, 1.45), smoothstep(.01, .09, min(rock.g - rock.r, rock.g - rock.b))); o = shown(inMist(inLight(rock*vColor, vLight.rgb), vLight.a)); return; }
        if (vInk < -.5) { vec3 c = bark(normalize(vWay), vUv, vHigh, vTree, vCalm)*under*vColor;
          // Earth clings to the lowest part.
          float dusty = vHigh + (ns(vUv*4. + vTree*90.) - .5)*.2; c = mix(c, vDusk > .5 ? vec3(.055, .03, .14) : mix(uGround[2], vec3(.2, .095, .045), .5)*.72, .5*smoothstep(.36, .3, dusty) + .2*smoothstep(.27, .22, dusty)); vec3 lit = won(c, fading(inLight(c, vLight.rgb))); if (vRare.y < 90.) lit = light(vHigh > vRare.y - .3 ? vec3(1.) : lit, vec2(.1, .04)); o = shown(inMist(lit, vLight.a)); return; }
#endif
        leafLine = uTreeLine; vec4 c = stamp(vUv, vColor, vColor); c.rgb = softly(c.rgb, platter(vUv)*.75); vec3 lit = fading(inLight(c.rgb, vLight.rgb)); if (vRare.x > 1. && vHigh < mix(2.2, 7.2, vRare.x - 1.)) { float l = dot(lit, vec3(.35, .5, .15)); lit = l > .3 ? vec3(1., .93, .6) : l > .13 ? vec3(1., .74, .22) : l > .05 ? vec3(.95, .52, .1) : vec3(.72, .3, .05); } o = shown(inMist(lit, vLight.a)); }`, true, { ...marks(TREE), ...extra });

  const hidden = around();
  return {
    values: u,
    ground: ground({}), plants: plants(),
    /** For blades of grass that fly off, see clippings.ts. */
    clippings: make(CLIPPING_VERTEX, CLIPPING_FRAGMENT, false, { side: THREE.DoubleSide }),
    /** For the bank at the waterfall. Nothing else has to work out heights. */
    bank: ground({ defines: HILL }), bankPlants: plants({ defines: HILL }),
    /** For the running water of the brook, see river.ts. */
    river: ground({ defines: { RIVER: '' }, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),

    /** For the cliffs, columns and boulders of the shore, see coast/. */
    cliffs: make(ROCK_VERTEX, ROCK_FRAGMENT, false, { ...marks(TREE), stencilRef: 0 }),
    /** For the waves on a beach's sand, which lie on the ground. */
    wash: make(WASH_VERTEX, WASH_FRAGMENT, false, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    /** For one square of the sea. `contact` says how far every spot of it is from the nearest rock. */
    sea(contact: THREE.Texture, box: THREE.Vector3) { const paint = make(SEA_VERTEX, SEA_FRAGMENT, false); paint.uniforms = { ...u, uContact: { value: contact }, uSquare: { value: box } }; return paint; },

    /** For the ground and the short grass of one fence garden, see plot.ts. */
    plot(picture: THREE.Texture, box: THREE.Vector4) {
      const both = { ground: ground({ defines: { PLOT: '' } }), plants: plants({ defines: { PLOT: '' } }) };
      both.ground.uniforms = { ...u, uPlot: { value: picture }, uPlotBox: { value: box } };
      return both;
    },

    /** For backdrop.ts, which finds trees by what the picture keeps. `leaves` is for all that is drawn right on the page. */
    trees: Object.assign(trees({ defines: { KEPT: '.5', HOLE: '', BEHIND: '' } }), { uniforms: hidden }), leaves: trees(),
    /** The same for treetops and bushes, which are nothing but leaves. Bark, rocks and lines are left out of it, because some graphics chips work all of that out for every point, whether it is used or not. */
    tops: Object.assign(trees({ defines: { KEPT: '.5', HOLE: '', BEHIND: '', TOPS: '' } }), { uniforms: hidden }),
    /** The treetops around you that the backdrop leaves out while they hide you, so that they open right where you are. */
    nearby: Object.assign(trees({ defines: { HOLE: '', NEARBY: '', TOPS: '' } }), { uniforms: around() }),

    /** Marks on the ground show on it as they do on the ground itself. */
    soil: make(SOIL_VERTEX, SOIL_FRAGMENT, true, { ...UNMARKED, stencilRef: HEAP, stencilWriteMask: TREE | HEAP }),
  };
}
export type Paint = ReturnType<typeof makePaint>;
