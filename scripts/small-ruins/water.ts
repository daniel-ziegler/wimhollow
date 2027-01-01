// @ts-nocheck
// Still water between stones, for the wells, bowls and baths of the small ruins: dark below the near rim, where it mirrors the stones behind it, and paler where it mirrors the sky. The sun casts the rim's shade on it. Its slow sway is added in the game (WATER in client/view/ink.ts).
import * as THREE from 'three';
import { custom } from '../../src/client/view/ink';
import { LOOK_FROM } from '../../src/client/view/ruin/picture';
import { sun } from '../rocks/rock.js';

/** round: its radius, or none for a rectangle. half: how far its sheet reaches, which runs on under the stones. rim: how high the stones stand over it. tones: deep, water, sky. All in the numbers of the piece, which is `size` times as large and turned by `turn`. */
export function water({ round = 0, half, rim, tones = [0x1f4253, 0x356b7d, 0x9cc3c8] }, size, turn) {
  const back = turn.clone().invert(), eye = LOOK_FROM.clone().applyQuaternion(back), light = sun.clone().applyQuaternion(back), color = c => ({ value: new THREE.Color(c) });
  const paint = custom(/* glsl */`out vec2 vHere; out vec3 vAt; void main() { vHere = position.xz; vec4 w = modelMatrix*vec4(position*vec3(${size.toFixed(3)}, 1., ${size.toFixed(3)}), 1.); vAt = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  /* glsl */`in vec2 vHere; in vec3 vAt; uniform vec3 uDeep, uMain, uSky, uStone; uniform vec2 uHalf, uAway, uSunward; uniform float uRound, uRim;
float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); vec4 h = fract(sin(vec4(dot(i, vec2(12.99, 78.23)), dot(i + vec2(1., 0.), vec2(12.99, 78.23)), dot(i + vec2(0., 1.), vec2(12.99, 78.23)), dot(i + 1., vec2(12.99, 78.23))))*43758.5); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
/** How far it is from here to the stones, along a way. */
float reach(vec2 p, vec2 way) { vec2 n = normalize(way); if (uRound > 0.) { float b = dot(p, n), c = dot(p, p) - uRound*uRound; return max(0., -b + sqrt(max(0., b*b - c))); } vec2 t = (uHalf*sign(n) - p)/n; return max(0., min(t.x, t.y)); }
void main() {
  vec2 p = vHere; float away = reach(p, uAway), high = away/length(uAway);
  vec2 hit = p + normalize(uAway)*away; float along = uRound > 0. ? atan(hit.x, hit.y)*uRound : hit.x + hit.y;
  // The top of the mirrored stones, as uneven as they are.
  float top = uRim*(.86 + .3*grain(vec2(along*4.2, 3.))), sky = smoothstep(top*.82, top*1.18, high);
  float cloud = smoothstep(.25, .8, grain(p*2.1 + 7.)*.65 + grain(p*4.6 + 2.)*.35), open = smoothstep(uRim, uRim*4. + .3, high);
  vec3 stones = mix(uDeep, uStone, .2 + .22*grain(vec2(along*5.5, high*7.)));
  vec3 mirrored = mix(uMain, uSky, .12 + .3*cloud + .16*open);
  vec3 c = mix(stones, mirrored, sky);
  // Shade of the rim, and a darker edge all around where no light gets in.
  float lit = smoothstep(-.05, .07, reach(p, uSunward) - uRim*length(uSunward)*(.9 + .25*grain(p*5. + 20.)));
  float rim = uRound > 0. ? uRound - length(p) : min(uHalf.x - abs(p.x), uHalf.y - abs(p.y));
  c = mix(mix(c, uDeep, .5), c, lit); c = mix(c, uDeep, .4*(1. - smoothstep(0., .3*min(uHalf.x, uHalf.y), rim)));
  o = vec4(screen(inMist(inLight(c, lightOn(vAt)), mistOn(vAt))), 1.); }`,
  { uDeep: color(tones[0]), uMain: color(tones[1]), uSky: color(tones[2]), uStone: color(0x6f6c72), uHalf: { value: new THREE.Vector2(...half) }, uAway: { value: new THREE.Vector2(-eye.x, -eye.z).divideScalar(eye.y) }, uSunward: { value: new THREE.Vector2(light.x, light.z).divideScalar(light.y) }, uRound: { value: round }, uRim: { value: rim } }, { side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(round ? new THREE.CircleGeometry(half[0], 40).rotateX(-Math.PI / 2) : new THREE.PlaneGeometry(half[0] * 2, half[1] * 2).rotateX(-Math.PI / 2), paint); mesh.frustumCulled = false; return mesh;
}
