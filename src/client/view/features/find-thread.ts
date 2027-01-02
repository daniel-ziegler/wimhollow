// A thin thread of light that runs from you toward what your Treasure map marks nearby, and now and then a loop runs along it, as in a thread that somebody pulls. Which finds: client/find-leads.ts.
import * as THREE from 'three';
import { clamp } from '../../../rules/numbers';
import { findLead, findLeads, LEAD_TONES, leadId } from '../../find-leads';
import type { Find } from '../../finds-near';
import type { Game } from '../../game';
import { custom, PERSON } from '../ink';
import { aboveYou } from '../mountain/ground';
import type { FeatureView, Scene } from './scene';

/** In tiles: where it begins before your body, how long it is at most, how far before the find it ends, and how near you are when it is no longer needed. */
const BEGINS = 0.55, LONG = 7.5, BEFORE = 0.9, THERE = [3, 4.5] as const;
/** In milliseconds: it runs out, is bright for a moment, and then stays at a share of that. */
const RUNS = 700, BRIGHT = 500, SETTLES = 900, STAYS = 0.75, GOES = 400;
const PARTS = 180;

const STRIP = (() => {
  const shape = new THREE.BufferGeometry(), at: number[] = [], index: number[] = [];
  for (let i = 0; i <= PARTS; i++) { at.push(i / PARTS, -1, 0, i / PARTS, 1, 0); if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1); }
  shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); shape.setIndex(index);
  return shape;
})();
const paint = () => custom(/* glsl */`uniform vec3 uFrom, uTo; uniform float uTime, uSeed; out vec2 vAt; out float vFar;
vec3 along(float d, float wide, vec3 dir, vec3 side) {
  // It hangs a little, and sways more in its middle than at you.
  float loose = smoothstep(0., 1.6, d), k = d/wide;
  vec3 p = mix(uFrom, uTo, k) + side*loose*(.17*sin(d*.95 - uTime*.9 + uSeed) + .07*sin(d*2.1 - uTime*1.3)) + vec3(0., loose*.09*sin(d*1.35 - uTime*1.1 + uSeed*2.) - .22*sin(3.1416*k), 0.);
  float loop = mod(uTime*1.5 + uSeed*3., wide + 7.) - 1., turn = 6.2832*smoothstep(-.75, .75, d - loop);
  return p + dir*.3*sin(turn) + normalize(vec3(0., 1., 0.) + side*.8)*.3*(1. - cos(turn));
}
void main() {
  vec3 whole = uTo - uFrom; float wide = max(length(whole), .01), d = position.x*wide; vec3 dir = whole/wide, side = normalize(vec3(-dir.z, 0., dir.x) + vec3(1e-5, 0., 0.));
  vec4 a = viewMatrix*vec4(along(d, wide, dir, side), 1.), b = viewMatrix*vec4(along(d + .02, wide, dir, side), 1.);
  vec2 way = b.xy - a.xy; way /= max(length(way), 1e-5); a.xy += vec2(-way.y, way.x)*position.y*.065;
  vAt = vec2(d, position.y); vFar = wide; gl_Position = projectionMatrix*a; }`,
/* glsl */`in vec2 vAt; in float vFar; uniform vec3 uDeep, uPale; uniform float uShown, uRun, uOpen;
void main() {
  float y = abs(vAt.y), px = fwidth(vAt.y), head = uRun*vFar; if (vAt.x > head) discard;
  float heart = smoothstep(.5 + px, .5 - px, y), edge = smoothstep(1., 1. - min(px, .9), y);
  // Where the find is further away than it reaches, it thins out into the air.
  float ends = mix(1., 1. - smoothstep(.45, 1., vAt.x/vFar), uOpen), a = mix(.6*edge, 1., heart)*ends*smoothstep(0., .5, vAt.x)*uShown;
  if (a < .004) discard; o = vec4(screen(mix(uDeep, uPale, heart)), a); }`,
  { uFrom: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3() }, uTime: { value: 0 }, uSeed: { value: 0 }, uShown: { value: 0 }, uRun: { value: 0 }, uOpen: { value: 1 }, uDeep: { value: new THREE.Color() }, uPale: { value: new THREE.Color() } },
  // Light shows through trees and rocks, or a wood would hide it most of the time, but it never lies over a person.
  { transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, stencilWrite: true, stencilWriteMask: 0, stencilRef: 0, stencilFuncMask: PERSON, stencilFunc: THREE.EqualStencilFunc });

interface Thread { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; find: Find; since: number; much: number }
function live(game: Game): Scene {
  const group = new THREE.Group(), threads = new Map<string, Thread>(), calm = matchMedia('(prefers-reduced-motion: reduce)');
  let before = 0;
  const make = () => { const mesh = new THREE.Mesh(STRIP, paint()); mesh.frustumCulled = false; mesh.renderOrder = 2.8; return mesh; };
  const forget = (id: string, { mesh }: Thread) => { group.remove(mesh); mesh.material.dispose(); threads.delete(id); };
  return {
    group, first: () => [make()],
    welcome() { for (const [id, thread] of threads) forget(id, thread); },
    frame(now) {
      const passed = Math.min(100, now - before), on = findLead.how === 'thread' || findLead.how === 'both', leads = on ? findLeads(game) : []; before = now;
      if (!leads.length && !threads.size) return;
      const you = game.me?.shown; if (!you) return;
      for (const find of leads) {
        const id = leadId(find); if (threads.has(id)) continue;
        const mesh = make(), [deep, pale] = LEAD_TONES[find.icon]!, u = mesh.material.uniforms;
        (u.uDeep!.value as THREE.Color).set(deep); (u.uPale!.value as THREE.Color).set(pale); u.uSeed!.value = Math.abs(find.x * 0.37 + find.z * 0.61) % 6;
        group.add(mesh); threads.set(id, { mesh, find, since: now, much: 0 });
      }
      for (const [id, thread] of threads) {
        const { mesh, find, since } = thread, x = find.x - you.x, z = find.z - you.z, far = Math.hypot(x, z) || 1, leadsOn = leads.some(lead => leadId(lead) === id);
        thread.much = clamp(thread.much + (leadsOn ? 1 : -1) * passed / GOES);
        if (!thread.much && !leadsOn) { forget(id, thread); continue; }
        const long = Math.min(LONG, Math.max(0.5, far - BEGINS - BEFORE)), age = now - since, u = mesh.material.uniforms, end = BEGINS + long, at = (d: number) => [you.x + x / far * d, you.z + z / far * d] as const, [ax, az] = at(BEGINS), [bx, bz] = at(end);
        (u.uFrom!.value as THREE.Vector3).set(ax, aboveYou(you.x, you.z) + 0.85, az); (u.uTo!.value as THREE.Vector3).set(bx, aboveYou(bx, bz) + 0.7, bz);
        u.uTime!.value = calm.matches ? 0 : now / 1000 % 3600; u.uRun!.value = 1 - (1 - clamp(age / RUNS)) ** 2; u.uOpen!.value = clamp((far - LONG - BEGINS - BEFORE) / 2);
        u.uShown!.value = thread.much * clamp((far - THERE[0]) / (THERE[1] - THERE[0])) * (1 - (1 - STAYS) * clamp((age - RUNS - BRIGHT) / SETTLES));
      }
    },
  };
}
export const findThread = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
