// On trial in the lab (rules/element-tricks.ts): a ring on the ground around your target, with one notch for each stack, and a second, brighter round from 20 on. The shadow beside it is drawn by echoes.ts. And a ring of light around everyone who has the buff of a Radiance light, with one ray for each thing that it gives them.
import * as THREE from 'three';
import { GLOOM, TRICKS } from '../../../rules/element-tricks';
import type { Now, TricksNews } from '../../../rules/features/tricks';
import type { Game } from '../../game';
import { NOTHING, targetOf, tricksOf } from '../../tricks';
import { elementsOf } from '../../elements';
import { heightAt } from '../mountain/ground';
import type { FeatureView, Scene } from './scene';

const AT = new THREE.Matrix4();
function ring() {
  const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), uniforms = { uMany: { value: 0 }, uMost: { value: GLOOM.shows }, uBeat: { value: 0 }, uWide: { value: 1 } };
  const mesh = new THREE.Mesh(flat, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms,
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uMany, uMost, uBeat, uWide; varying vec2 vAt;
void main() {
  float d = length(vAt) * uWide, turn = fract(atan(vAt.x, -vAt.y) / 6.2832 + 1.), part = turn * uMost, off = abs(fract(part) - .5), on = step(floor(part), uMany - .5), more = step(floor(part), uMany - uMost - .5);
  float mid = uWide - .17, thick = mix(.05, .11, on) + uBeat * .05, band = 1. - smoothstep(thick - .025, thick, abs(d - mid)), gap = smoothstep(.5, .5 - .09 * uMost / 20., off);
  float o = band * gap * mix(.45, 1., on); if (o < .01) discard;
  gl_FragColor = vec4(mix(vec3(.13, .07, .2), mix(vec3(.62, .36, 1.), vec3(.93, .84, 1.), max(uBeat * .6, more)), on), o); }` }));
  mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 1; mesh.matrixAutoUpdate = false;
  return { mesh, uniforms };
}
const MOST = 8;
function rings() {
  const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), own = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2), 2), uniforms = { uTime: { value: 0 } };
  flat.setAttribute('aOwn', own);
  const mesh = new THREE.InstancedMesh(flat, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms,
    vertexShader: 'attribute vec2 aOwn; varying vec2 vOwn, vAt; void main() { vOwn = aOwn; vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uTime; varying vec2 vOwn, vAt;
void main() {
  float d = length(vAt), turn = fract(atan(vAt.y, vAt.x) / 6.2832 + uTime * .06), part = turn * ${MOST.toFixed(1)}, off = abs(fract(part) - .5) * 2.;
  float ring = 1. - smoothstep(.03, .07, abs(d - .5)), ray = step(floor(part), vOwn.x - .5) * smoothstep(.62, .5, off + max(0., d - .55) * 1.1) * smoothstep(.54, .6, d) * smoothstep(1., .94, d), pool = smoothstep(.5, .0, d) * .2;
  float o = max(max(ring * .8, ray), pool) * vOwn.y; if (o < .01) discard; gl_FragColor = vec4(mix(vec3(1., .74, .22), vec3(1., .97, .74), max(ray * .7, ring * .5)), o); }` }), MOST);
  mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; mesh.renderOrder = 1;
  return { mesh, own, uniforms };
}
function live(game: Game): Scene {
  const group = new THREE.Group(), mine = tricksOf(game); if (!TRICKS.on) return { group };
  const flat = ring(), manyOf = (n: Now) => n.shadows.find(o => o.by === game.you)?.many ?? 0; let beat = 0, before = 0; group.add(flat.mesh);
  const lights = rings(), shown = new Map<number, number>(), elements = elementsOf(game); group.add(lights.mesh);
  return {
    group, grounded: true, early: true,
    welcome() { mine.now = NOTHING; mine.ones.clear(); },
    news(news) { const m = news as unknown as TricksNews; if (m.t === 'light') { if (m.by === game.you) mine.light = { glow: m.glow, touched: m.touched, at: performance.now() }; return; }
      for (const { who } of m.gifts) if (!mine.now.gifts.some(g => g.who === who)) elements.drawn.push({ element: 'radiance', ms: 800, draw: fx => { fx.lift('radiance', () => { const p = game.people.get(who)?.shown; return { x: p?.x ?? 0, y: 0.5, z: p?.z ?? 0 }; }, 6, 700); } });
      if (manyOf(m) > manyOf(mine.now)) beat = 1; mine.now = m; },
    frame(now) {
      let n = 0;
      for (const { who, gift } of mine.now.gifts) {
        const p = game.people.get(who)?.shown; if (!p || n >= MOST) continue;
        const clear = Math.min(1, (shown.get(who) ?? 0) + 0.08); shown.set(who, clear);
        lights.mesh.setMatrixAt(n, AT.makeScale(1.25, 1, 1.25).setPosition(p.x, heightAt(p.x, p.z) + 0.06, p.z)); lights.own.setXY(n++, Math.min(MOST, 2 * Object.keys(gift).length), clear);
      }
      for (const who of shown.keys()) if (!mine.now.gifts.some(g => g.who === who)) shown.delete(who);
      lights.uniforms.uTime.value = now / 1000 % 1000; lights.mesh.count = n; lights.mesh.visible = n > 0; if (n) lights.mesh.instanceMatrix.needsUpdate = lights.own.needsUpdate = true;
      const s = mine.now.shadows.find(o => o.by === game.you); beat = Math.max(0, beat - Math.min(100, now - before) / 260); before = now; flat.mesh.visible = !!s; if (!s) return;
      const at = targetOf(game, s), wide = at.wide + 0.5; flat.uniforms.uMany.value = s.many; flat.uniforms.uBeat.value = beat; flat.uniforms.uWide.value = wide;
      flat.mesh.matrix.copy(AT.makeScale(wide, 1, wide).setPosition(at.x, heightAt(at.x, at.z) + 0.07, at.z)); flat.mesh.matrixWorldNeedsUpdate = true;
    },
  };
}
export const tricks = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
