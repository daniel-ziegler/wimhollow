// What the three lamps of a camp do for its leader (rules/features/isles/lamps.ts), so that nobody misses it: a beam of light from each lamp to the leader,
// and on the leader itself flames for red, a shell for gold, and for green a wave that comes along the beam and rises around it as it heals.
import * as THREE from 'three';
import { heightAt } from '../mountain/ground';
import { COLORS } from '../palette';
import { Batch } from '../ink';
import { bare, join, part } from '../shapes';

const { golds, corals, teals } = COLORS;
export type BeamLook = 'lampred' | 'lampgold' | 'lampteal';
const TONES: Record<BeamLook, number> = { lampred: corals[2], lampgold: golds[1], lampteal: teals[2] };
/** In tiles: how high a beam begins and ends, how far it rises in between, and how wide it is. HEALS: seconds that a wave takes. */
const FROM = 1.7, TO = 0.95, RISES = 2.6, WIDE = 0.5, PARTS = 28, HEALS = 0.9;
/** From the ground to the camera, which never turns. */
const TO_CAMERA = new THREE.Vector3(0.5, 0.75, 0.55).normalize();

function beam(color: number) {
  const g = new THREE.BufferGeometry(), at = new Float32Array((PARTS + 1) * 6), uv: number[] = [], index: number[] = [];
  for (let i = 0; i <= PARTS; i++) { uv.push(i / PARTS, -1, i / PARTS, 1); if (i < PARTS) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index);
  const material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTone: { value: new THREE.Color(color) }, uAge: { value: 0 }, uLong: { value: 1 }, uWave: { value: -1 } },
    vertexShader: 'varying vec2 vP; void main() { vP = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: `varying vec2 vP; uniform vec3 uTone; uniform float uAge, uLong, uWave;
void main() {
  float s = vP.x*uLong, wave = uWave < 0. ? 0. : exp(-pow((s - uWave*uLong)/1.1, 2.));
  // Two bands that wind around a light core, and run toward the leader.
  float flow = sin(s*1.5 - uAge*7.), core = 1. - smoothstep(.08 + .34*wave, .26 + .34*wave, abs(vP.y - .16*flow)), body = 1. - smoothstep(.56 + .34*wave, .68 + .3*wave, abs(vP.y + .1*flow));
  vec3 tone = mix(uTone, vec3(1., .97, .86), .5*core);
  gl_FragColor = vec4(tone, max(body*.9, core)*smoothstep(0., .02, vP.x));
  #include <colorspace_fragment>
}` });
  const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 6;
  return mesh;
}

export function lampBeams() {
  const group = new THREE.Group(), beams = Object.fromEntries((Object.keys(TONES) as BeamLook[]).map(look => [look, beam(TONES[look])])) as Record<BeamLook, ReturnType<typeof beam>>;
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1.25, 30, 20), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTone: { value: new THREE.Color(golds[1]) }, uAge: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vP; void main() { vN = normalize(normalMatrix*normal); vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: `varying vec3 vN; varying vec3 vP; uniform vec3 uTone; uniform float uAge;
void main() { float edge = 1. - abs(vN.z), rim = smoothstep(.55, .8, edge), band = smoothstep(.9, .96, sin(vP.y*4.2 - uAge*2.4)); gl_FragColor = vec4(mix(uTone, vec3(1., .97, .8), .45*band), .3 + .65*rim + .3*band);
  #include <colorspace_fragment>
}` }));
  shell.visible = false; shell.renderOrder = 5;
  const flame = (color: number) => { const shape = new THREE.ConeGeometry(0.23, 0.95, 9).translate(0, 0.47, 0); return new Batch(join([bare(part(shape, color))]), true); };
  const flames = [flame(corals[2]), flame(golds[2])], rings = new Batch(join([bare(part(new THREE.TorusGeometry(1, 0.055, 8, 40).rotateX(Math.PI / 2), teals[2]))]), true);
  group.add(shell, rings.group, ...flames.map(f => f.group), ...Object.values(beams));
  const a = new THREE.Vector3(), b = new THREE.Vector3(), p = new THREE.Vector3(), last = new THREE.Vector3(), side = new THREE.Vector3(), one = new THREE.Matrix4();
  let healed = -1e9, seen = 0;
  return {
    group,
    /** The leader got some of its health back. */
    heals() { healed = seen; },
    /** The lamps that burn, and where their leader is, or null once nobody is left to help. */
    frame(now: number, links: readonly (readonly [x: number, z: number, look: BeamLook, to: number, ...rest: unknown[]])[], leader: { x: number; z: number } | null) {
      seen = now;
      const has = new Set(leader ? links.map(l => l[2]) : []), age = now / 1000 % 1000, heal = (now - healed) / 1000 / HEALS, y = leader ? heightAt(leader.x, leader.z) : 0;
      for (const look of Object.keys(beams) as BeamLook[]) {
        const mesh = beams[look], link = links.find(l => l[2] === look);
        mesh.visible = !!link && !!leader;
        if (!link || !leader) continue;
        a.set(link[0], heightAt(link[0], link[1]) + FROM, link[1]); b.set(leader.x, y + TO, leader.z);
        const at = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
        const spot = (t: number, out: THREE.Vector3) => { out.lerpVectors(a, b, t); out.y += RISES * 4 * t * (1 - t); return out; };
        for (let i = 0; i <= PARTS; i++) { const t = i / PARTS; spot(t, p); spot(t + 0.01, last).sub(p); side.crossVectors(last, TO_CAMERA).normalize().multiplyScalar(WIDE); at.setXYZ(i * 2, p.x - side.x, p.y - side.y, p.z - side.z); at.setXYZ(i * 2 + 1, p.x + side.x, p.y + side.y, p.z + side.z); }
        at.needsUpdate = true;
        const u = mesh.material.uniforms; u.uAge!.value = age; u.uLong!.value = a.distanceTo(b); u.uWave!.value = look === 'lampteal' && heal < 1 ? heal : -1;
      }
      shell.visible = has.has('lampgold') && !!leader;
      if (leader) { shell.position.set(leader.x, y + 0.75, leader.z); (shell.material as THREE.ShaderMaterial).uniforms.uAge!.value = age; }
      flames.forEach((batch, k) => batch.place(!leader || !has.has('lampred') ? [] : Array.from({ length: 9 }, (_, i) => { const way = i / 9 * Math.PI * 2 + k * 0.3, tall = (k ? 0.65 : 1.15) * (0.8 + 0.3 * Math.sin(now / 90 + i * 2.3)), out = 0.98 - k * 0.08; return one.clone().makeScale(1 - k * 0.3, tall, 1 - k * 0.3).setPosition(leader.x + Math.sin(way) * out, y, leader.z + Math.cos(way) * out); })));
      rings.place(!leader || !has.has('lampteal') ? [] : [0, 0.33, 0.66].map(from => { const t = (now / 1500 + from) % 1, size = (heal < 1.4 ? 1.35 : 0.95) * Math.min(1, t * 5, (1 - t) * 5); return one.clone().makeScale(size, 1, size).setPosition(leader.x, y + 0.1 + 1.7 * t, leader.z); }));
    },
  };
}
