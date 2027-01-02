// On trial in the lab (rules/element-tricks.ts): a ring on the ground around your target, with one notch for each stack, and a second, brighter round from 20 on. The shadow beside it is drawn by echoes.ts.
import * as THREE from 'three';
import { GLOOM, TRICKS } from '../../../rules/element-tricks';
import type { TricksNews } from '../../../rules/features/tricks';
import type { Game } from '../../game';
import { NOTHING, targetOf, tricksOf } from '../../tricks';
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
function live(game: Game): Scene {
  const group = new THREE.Group(), mine = tricksOf(game); if (!TRICKS.on) return { group };
  const flat = ring(), manyOf = (n: TricksNews) => n.shadows.find(o => o.by === game.you)?.many ?? 0; let beat = 0, before = 0; group.add(flat.mesh);
  return {
    group, grounded: true, early: true,
    welcome() { mine.now = NOTHING; mine.ones.clear(); },
    news(news) { const m = news as unknown as TricksNews; if (manyOf(m) > manyOf(mine.now)) beat = 1; mine.now = m; },
    frame(now) {
      const s = mine.now.shadows.find(o => o.by === game.you); beat = Math.max(0, beat - Math.min(100, now - before) / 260); before = now; flat.mesh.visible = !!s; if (!s) return;
      const at = targetOf(game, s), wide = at.wide + 0.5; flat.uniforms.uMany.value = s.many; flat.uniforms.uBeat.value = beat; flat.uniforms.uWide.value = wide;
      flat.mesh.matrix.copy(AT.makeScale(wide, 1, wide).setPosition(at.x, heightAt(at.x, at.z) + 0.07, at.z)); flat.mesh.matrixWorldNeedsUpdate = true;
    },
  };
}
export const tricks = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
