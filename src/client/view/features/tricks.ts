// On trial in the lab (rules/element-tricks.ts): a ring of light around everyone who has the buff of a Radiance light, with one ray for each thing that it gives them, and everyone's shadow over the ground, under the enemy that it is after (shadow-pool.ts). The figure beside it is drawn by echoes.ts.
import * as THREE from 'three';
import { TRICKS } from '../../../rules/element-tricks';
import type { TricksNews } from '../../../rules/features/tricks';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { elementsOf } from '../../elements';
import { NOTHING, targetOf, tricksOf } from '../../tricks';
import { heightAt } from '../mountain/ground';
import type { FeatureView, Scene } from './scene';
import { ShadowPool } from './shadow-pool';

/** How far the picture moves with the strongest burst, in tiles, and for how long, in milliseconds. */
const KICK = { far: 0.16, lasts: 170 } as const;

const AT = new THREE.Matrix4();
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
  const group = new THREE.Group(), mine = tricksOf(game), fight = fightOf(game); if (!TRICKS.on) return { group };
  const pools = new Map<number, ShadowPool>(), nudge = { x: 0, z: 0 }, calm = matchMedia('(prefers-reduced-motion: reduce)'); let kicked = -Infinity, hard = 0, way = 0;
  const lights = rings(), shown = new Map<number, number>(), elements = elementsOf(game); group.add(lights.mesh);
  return {
    group, nudge, grounded: true, early: true, first: () => { const one = new ShadowPool(); for (const mesh of one.group.children) mesh.visible = true; return [...one.group.children]; },
    welcome() { mine.now = NOTHING; mine.ones.clear(); for (const p of pools.values()) p.dispose(); pools.clear(); },
    news(news) { const m = news as unknown as TricksNews; if (m.t === 'light') { if (m.by === game.you) mine.light = { glow: m.glow, touched: m.touched, at: performance.now() }; return; }
      for (const { who } of m.gifts) if (!mine.now.gifts.some(g => g.who === who)) elements.drawn.push({ element: 'radiance', ms: 800, draw: fx => { fx.lift('radiance', () => { const p = game.people.get(who)?.shown; return { x: p?.x ?? 0, y: 0.5, z: p?.z ?? 0 }; }, 6, 700); } });
      mine.now = m; },
    frame(now, elapsedMs) {
      let n = 0;
      for (const { who, gift } of mine.now.gifts) {
        const p = game.people.get(who)?.shown; if (!p || n >= MOST) continue;
        const clear = Math.min(1, (shown.get(who) ?? 0) + 0.08); shown.set(who, clear);
        lights.mesh.setMatrixAt(n, AT.makeScale(1.25, 1, 1.25).setPosition(p.x, heightAt(p.x, p.z) + 0.06, p.z)); lights.own.setXY(n++, Math.min(MOST, 2 * Object.keys(gift).length), clear);
      }
      for (const who of shown.keys()) if (!mine.now.gifts.some(g => g.who === who)) shown.delete(who);
      lights.uniforms.uTime.value = now / 1000 % 1000; lights.mesh.count = n; lights.mesh.visible = n > 0; if (n) lights.mesh.instanceMatrix.needsUpdate = lights.own.needsUpdate = true;
      for (const s of mine.now.shadows) if (!pools.has(s.by)) { const p = new ShadowPool(); pools.set(s.by, p); group.add(p.group); }
      for (const h of fight.harmed) if (h.from === 'shadow') {
        const power = pools.get(h.by)?.strikes(h.much) ?? 0;
        if (power) fight.note({ t: 'reaps', by: h.by, x: h.x, z: h.z, much: power });
        if (power && h.by === game.you) { kicked = now; hard = power; way = Math.atan2(h.x - game.position.x, h.z - game.position.z); }
      }
      for (const [by, p] of pools) {
        const s = mine.now.shadows.find(o => o.by === by), at = s && targetOf(game, s), from = mine.ones.get(by);
        p.frame(s && at ? { ...at, y: heightAt(at.x, at.z), many: s.many, from: from ?? at, drawn: from?.drawn ?? 0 } : null, elapsedMs);
        if (!s && p.gone) { p.dispose(); pools.delete(by); }
      }
      const t = (now - kicked) / KICK.lasts, far = t < 1 && !calm.matches ? KICK.far * hard * Math.sin(Math.PI * Math.sqrt(t)) * (1 - t) : 0; nudge.x = Math.sin(way) * far; nudge.z = Math.cos(way) * far;
    },
  };
}
export const tricks = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
