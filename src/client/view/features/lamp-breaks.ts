// What shows that the glowing stones of a camp can be broken, and how far each one is (rules/features/camp-grounds/lamps.ts): a bar like an enemy's in its color, pieces that fly off with each blow, a glow that flickers and gets weaker,
// and a shell around it while enemies fight nearby, which hold it together. The stone itself falls apart in isle-shapes.ts.
import * as THREE from 'three';
import type { IsleNews } from '../../../rules/features/camp-grounds/stage';
import { heightAt } from '../mountain/ground';
import { Batch } from '../ink';
import { COLORS } from '../palette';
import { bare, boulder, join, part } from '../shapes';
import { HealthBar } from './health-bar';

type One = Extract<IsleNews, { t: 'lamps' }>['lamps'][number];
const { golds, corals, teals, stones } = COLORS;
const TONES = { stonered: corals[2], stonegold: golds[1], stoneteal: teals[2] } as const;
/** The bar counts in these, so that a quarter of a blow shows too. */
const MOST = 400;
/** In tiles: how high the bar floats, and the middle and size of the shell. FLIES, FLICKERS: in seconds. */
const BAR = 2.95, SHELL = { at: 1.05, size: 1.5 }, FLIES = 0.75, FLICKERS = 0.55;

export function lampBreaks() {
  const group = new THREE.Group(), chips = new Batch(join([part(boulder(1, 4), stones[2])]), true), sparks = Object.fromEntries(Object.entries(TONES).map(([look, color]) => [look, new Batch(join([bare(part(new THREE.OctahedronGeometry(1), color))]), true)])) as Record<keyof typeof TONES, Batch>;
  const facing = new THREE.Quaternion(), parts = new Map<number, { bar: HealthBar; shell: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>; hitAt: number; way: number; held: boolean; holds: number }>(), ball = new THREE.SphereGeometry(1, 26, 18);
  const batches = [chips, ...Object.values(sparks)];
  group.add(...batches.map(b => b.group));
  let lamps: readonly One[] = [], flying: { x: number; z: number; look: One[3]; at: number; held: boolean; many: number }[] = [], idle = true;
  const shellOf = (color: number) => {
    const mesh = new THREE.Mesh(ball, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTone: { value: new THREE.Color(color) }, uShow: { value: 0 }, uHit: { value: 0 }, uAge: { value: 0 } },
      vertexShader: 'varying vec3 vN, vP; void main() { vN = normalize(normalMatrix*normal); vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader: `varying vec3 vN, vP; uniform vec3 uTone; uniform float uShow, uHit, uAge;
void main() { float edge = 1. - abs(vN.z), rim = smoothstep(.5, .95, edge), band = smoothstep(.86, .98, sin(vP.y*5. + uAge*1.6)); gl_FragColor = vec4(mix(uTone, vec3(1., .98, .92), .35 + .3*band + .35*uHit), uShow*(.13 + .6*rim + .12*band + .35*uHit));
  #include <colorspace_fragment>
}` })); mesh.renderOrder = 7; mesh.visible = false; return mesh;
  };
  const drop = (id: number) => { const p = parts.get(id); if (!p) return; group.remove(p.bar.mesh, p.shell); p.bar.dispose(); p.shell.material.dispose(); parts.delete(id); };
  return {
    group,
    set(next: readonly One[]) {
      // One that is gone breaks with all that is left of it.
      for (const old of lamps) if (!next.some(n => n[0] === old[0]) && next.length + 1 === lamps.length) flying.push({ x: old[1], z: old[2], look: old[3], at: performance.now(), held: false, many: 22 });
      lamps = next; for (const id of [...parts.keys()]) if (!next.some(n => n[0] === id)) drop(id);
    },
    /** A blow landed on this thing. Returns whether it is a lamp, and whether it was held together. */
    hit(id: number, now: number): 'held' | 'free' | null {
      const one = lamps.find(l => l[0] === id);
      if (!one) return null;
      const p = parts.get(id); if (p) p.hitAt = now;
      flying.push({ x: one[1], z: one[2], look: one[3], at: performance.now(), held: one[5], many: one[5] ? 4 : 11 });
      return one[5] ? 'held' : 'free';
    },
    /** How brightly a lamp's fire burns: less with every blow, and it flickers after one. */
    bright(look: One[3], now: number): number {
      const one = lamps.find(l => l[3] === look), since = one ? (now - (parts.get(one[0])?.hitAt ?? -1e9)) / 1000 : 9;
      return one ? (0.4 + 0.6 * one[4]) * (since < FLICKERS ? 1 - 0.6 * (1 - since / FLICKERS) * (0.5 + 0.5 * Math.cos(since * 42)) : 1) : 1;
    },
    frame(now: number, seconds: number) {
      if (!lamps.length && !flying.length) { if (!idle) for (const b of batches) b.place([]); idle = true; return; }
      idle = false;
      for (const [id, x, z, look, left, held] of lamps) {
        let p = parts.get(id);
        if (!p) { p = { bar: new HealthBar(2), shell: shellOf(TONES[look]), hitAt: -1e9, way: 0, held, holds: 0 }; p.bar.mesh.material.uniforms.uFull = { value: new THREE.Color(TONES[look]) }; p.bar.mesh.material.uniforms.uLight = { value: new THREE.Color(golds[3]) }; p.bar.mesh.material.uniforms.uShade = { value: new THREE.Color(golds[1]) }; p.bar.mesh.onBeforeRender = (_renderer, _scene, camera) => { facing.copy(camera.quaternion); }; parts.set(id, p); group.add(p.bar.mesh, p.shell); }
        const y = heightAt(x, z), since = (now - p.hitAt) / 1000;
        p.bar.show(left * MOST, MOST, p.hitAt, now); p.bar.mesh.position.set(x, y + BAR, z); p.bar.mesh.quaternion.copy(facing);
        p.holds = Math.max(0, Math.min(1, p.holds + (held ? 1 : -1) * seconds / 0.3));
        p.shell.visible = p.holds > 0; const hit = since < 0.3 ? 1 - since / 0.3 : 0, size = SHELL.size * (0.85 + 0.15 * p.holds) * (1 + 0.05 * hit);
        p.shell.position.set(x, y + SHELL.at, z); p.shell.scale.setScalar(size);
        const u = p.shell.material.uniforms; u.uShow!.value = p.holds; u.uHit!.value = hit; u.uAge!.value = now / 1000 % 1000;
      }
      const at = performance.now(), stone: THREE.Matrix4[] = [], fire: Record<string, THREE.Matrix4[]> = { stonered: [], stonegold: [], stoneteal: [] };
      flying = flying.filter(f => at - f.at < FLIES * 1000);
      for (const f of flying) {
        const t = (at - f.at) / 1000, y = heightAt(f.x, f.z);
        for (let i = 0; i < f.many; i++) {
          const a = i * 2.4 + f.at % 6, fast = (f.many > 15 ? 2.6 : 1.9) * (0.6 + 0.4 * (i % 3) / 2), up = 1.6 + (i % 4) * 0.55, high = Math.max(0.05, 1.45 + up * t - 6.5 * t * t), size = (i % 2 ? 0.075 : 0.1) * (1 - (t / FLIES) ** 3);
          const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(t * 9 + i, t * 7, i)).scale(new THREE.Vector3(size, size, size)).setPosition(f.x + Math.sin(a) * (0.35 + fast * t), y + high, f.z + Math.cos(a) * (0.35 + fast * t));
          (i % 2 || f.held ? fire[f.look]! : stone).push(m);
        }
      }
      chips.place(stone); for (const [look, batch] of Object.entries(sparks)) batch.place(fire[look]!);
    },
    clear() { lamps = []; flying = []; for (const id of [...parts.keys()]) drop(id); },
  };
}
