// The Spirit Lamp, built like the lamps of the old spirit city: a pillar of pale stone with a line of light in it, and a blue crystal that floats inside two hoops of bronze.
// Its light at night is in `lampOf` in view/things.ts. By day a faint shine lies on the ground instead, just as wide, because no enemy appears in there at any time (rules/spirit-lamp.ts).
import * as THREE from 'three';
import { LAMPLIGHT_REACH } from '../../../rules/spirit-lamp';
import type { Game } from '../../game';
import { placing } from '../../placing';
import { ON_GROUND } from '../ink';
import { heightAt } from '../mountain/ground';
import { bare, join, put } from '../shapes';
import { SKY } from '../sky';
import { calm, soft, times, toward, turned, type Three, type Tones } from '../soft';
import type { FeatureView, Scene } from './scene';

const STONE: Tones = [0x5f6488, 0xa3a9c0, 0xdfe0e2], DARKER: Tones = [0x545878, 0x8d93ae, 0xc6c9d2], BRONZE: Tones = [0x8a5534, 0xd09a55, 0xf6cf86], BLUE: Tones = [0x3fa0e6, 0x86d4fb, 0xe8fbff], LINE: Tones = [0x6fd6f6, 0x9fe9ff, 0xd8fbff];
const MOSS = new THREE.Color(0x74b257), WHITE = new THREE.Color(0xf2fdff);
/** It faces the camera. */
const FACES = 0.733, SIDES = 8, HEART = 1.86;

/** A block with eight flat sides. */
const drum = (top: number, foot: number, tall: number, y: number, tones: Tones, moss = 0) => {
  const g = new THREE.CylinderGeometry(top, foot, tall, SIDES, 3).rotateY(Math.PI / SIDES).toNonIndexed(); g.computeVertexNormals();
  return soft(g.translate(0, y + tall / 2, 0), tones, c => { times(c, 0.84 + 0.16 * Math.min(1, c.p.y / 0.5)); if (moss && c.p.y < 0.24 && Math.sin(c.p.x * 7 + 1) + Math.cos(c.p.z * 6) > 1.5 - moss) toward(c, MOSS, 0.75); });
};
const hoop = (r: number, thick: number, at: Three, turn: Three) => soft(put(new THREE.TorusGeometry(r, thick, 8, 40), at, turn), BRONZE);
const crystal = (wide: number, tall: number, at: Three) => {
  const g = new THREE.LatheGeometry([[0, -tall / 2], [wide, -tall * 0.07], [wide * 0.94, tall * 0.1], [0, tall / 2]].map(([x, y]) => new THREE.Vector2(x, y)), 6).toNonIndexed(); g.computeVertexNormals();
  return bare(soft(put(g, at, [0, 0.3, 0]), BLUE, c => toward(c, WHITE, 0.75 * Math.max(0, c.n.y * 0.5 - c.n.x * 0.35 + c.n.z * 0.4))));
};
export function spiritLampShape(): { solid: THREE.BufferGeometry; glow: THREE.BufferGeometry } {
  const front = (parts: THREE.BufferGeometry[]) => put(join(parts), [0, 0, 0], [0, FACES, 0]);
  return {
    solid: calm(front([
      drum(0.36, 0.4, 0.14, 0, DARKER, 0.7), drum(0.27, 0.31, 0.12, 0.14, STONE, 0.4), drum(0.13, 0.21, 0.94, 0.26, STONE), drum(0.24, 0.15, 0.13, 1.2, STONE),
      hoop(0.175, 0.026, [0, 0.42, 0], [Math.PI / 2, 0, 0]), hoop(0.225, 0.03, [0, 1.34, 0], [Math.PI / 2, 0, 0]),
      hoop(0.4, 0.027, [0, HEART, 0], [0, 0.12, 0]), hoop(0.34, 0.022, [0, HEART, 0], [0.35, 1.05, 0.2]),
      soft(turned([[0, 0], [0.05, 0.01], [0.045, 0.06], [0, 0.09]], 6, 10).translate(0, 1.4, 0), BRONZE), soft(turned([[0, 0], [0.045, 0.03], [0, 0.11]], 6, 10).translate(0, HEART + 0.41, 0), BRONZE),
    ])),
    glow: front([
      crystal(0.165, 0.58, [0, HEART, 0]),
      // The line of light up its front, and one around the foot.
      bare(soft(put(new THREE.BoxGeometry(0.045, 0.62, 0.02), [0, 0.8, 0.165], [-0.085, 0, 0]), LINE)),
      bare(soft(put(new THREE.CylinderGeometry(0.315, 0.32, 0.035, SIDES).rotateY(Math.PI / SIDES), [0, 0.15, 0]), LINE)),
    ]),
  };
}

/** Where the shine lies on the ground: rings from the middle to the edge, which follow the ground up and down. */
const ROWS = 12, AROUND = 72, SHOWN = 6;
/** How strongly it shows by day, while a lamp is in hand, and at night, when the light itself is there. */
const SHOWS = { day: 0.55, hand: 1, night: 0.12 };
function ground(): THREE.BufferGeometry {
  const at: number[] = [], index: number[] = [];
  for (let i = 0; i <= ROWS; i++) for (let j = 0; j <= AROUND; j++) { const a = j / AROUND * Math.PI * 2, r = i / ROWS * LAMPLIGHT_REACH; at.push(Math.sin(a) * r, 0, Math.cos(a) * r); }
  for (let i = 0; i < ROWS; i++) for (let j = 0; j < AROUND; j++) { const a = i * (AROUND + 1) + j, b = a + AROUND + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setIndex(index);
}
class Shine {
  readonly show = { value: 0 };
  readonly mesh = new THREE.Mesh(ground(), new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, ...ON_GROUND, uniforms: { uShow: this.show },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: `varying vec2 vP; uniform float uShow; void main() { float r = length(vP)/${LAMPLIGHT_REACH.toFixed(1)}; if (r > 1.) discard;
  float rim = smoothstep(.93, .992, r)*(1. - smoothstep(.994, 1., r)), wash = .1 + .22*pow(max(0., 1. - r*2.2), 2.);
  gl_FragColor = vec4(mix(vec3(.45, .82, 1.), vec3(.8, .97, 1.), rim), uShow*(wash + rim*.4));
  #include <colorspace_fragment>
}`,
  }));
  private x = NaN; private z = NaN; private high = NaN;
  constructor() { this.mesh.renderOrder = 1.85; this.mesh.frustumCulled = false; }
  put(x: number, z: number) {
    // The heights of the mountain may come later than the lamp.
    const high = heightAt(x, z);
    if (x === this.x && z === this.z && high === this.high) return;
    this.x = x; this.z = z; this.high = high; this.mesh.position.set(x, 0, z);
    const at = this.mesh.geometry.getAttribute('position');
    for (let i = 0; i < at.count; i++) at.setY(i, heightAt(x + at.getX(i), z + at.getZ(i)) + 0.02);
    at.needsUpdate = true;
  }
}
function live(game: Game): Scene {
  const group = new THREE.Group(), shines: Shine[] = [];
  return {
    group, grounded: true, early: true,
    frame() {
      const me = game.me?.shown ?? game.position, { ghost, shown } = placing, inHand = ghost?.item === 'spirit_lamp', near = (at: { x: number; z: number }) => Math.hypot(at.x - me.x, at.z - me.z);
      const lamps = [...game.land.ofKind('spirit_lamp')].map(({ x, z }) => ({ x, z })).filter(l => near(l) < LAMPLIGHT_REACH + 30).sort((a, b) => near(a) - near(b)).slice(0, SHOWN);
      if (inHand && ghost.allowed) lamps.unshift(shown ? { ...shown } : { x: ghost.x, z: ghost.z });
      const much = inHand ? SHOWS.hand : SHOWS.day + (SHOWS.night - SHOWS.day) * SKY.uDark.value;
      lamps.forEach((at, i) => { let shine = shines[i]; if (!shine) { shines.push(shine = new Shine()); group.add(shine.mesh); } shine.mesh.visible = true; shine.show.value = much; shine.put(at.x, at.z); });
      for (let i = lamps.length; i < shines.length; i++) shines[i]!.mesh.visible = false;
    },
  };
}

export const spiritLamp = { live, shapes: { spirit_lamp: { draw: spiritLampShape } } } satisfies FeatureView;
