// The shrines: a low pillar of old stone with a flower on it. For whoever hasn't used it, the flower is open and shines, and once they have enough XP, lights drift around it.
// For whoever has, it is a closed bud, and dark. That is different for everyone, so only the stones are in the thing's own shape, and the flower is drawn here.
import * as THREE from 'three';
import type { LevelNews, LevelUpNews } from '../../../rules/features/levels';
import type { Thing } from '../../../rules/things';
import type { Game } from '../../game';
import { hasUsed, hearLevels, standingOf } from '../../levels';
import { Batch } from '../ink';
import { heightAt } from '../mountain/ground';
import { LOOK_FROM, RIGHT, UP } from '../ruin/picture';
import { join, put } from '../shapes';
import { LAMPLIGHT, SKY } from '../sky';
import { board, petal, rings, soft, times, TONES, toward, turned, veined, type Tones } from '../soft';
import type { FeatureView, Scene } from './scene';
import { CONCEPTS, shrineConcepts } from './shrine-concepts';

export const STONE: Tones = [0x5a547a, 0xa9a0a6, 0xe6d9ba], PALE_STONE: Tones = [0x6b6385, 0xc3b8ae, 0xf0e5c9], MOSS = new THREE.Color(0x7ba35c);
const OPEN: Tones = [0x8f7fd0, 0xd9cdf6, 0xffffff], INNER: Tones = [0xa58fdc, 0xebe2fb, 0xffffff], SHUT: Tones = [0x4d4a74, 0x857fa6, 0xa9a5bf];
/** How high the flower sits. */
const HIGH = 0.72;
const TAU = Math.PI * 2;

/** Moss lies where stone faces up, in patches. */
export const worn = (c: Parameters<NonNullable<Parameters<typeof soft>[2]>>[0]) => {
  const patch = Math.sin(c.p.x * 9 + 1) + Math.sin(c.p.z * 8 - c.p.y * 5) + Math.sin(c.p.y * 11 + c.p.x * 4);
  times(c, 0.94 + 0.06 * Math.sin(c.p.x * 23 + c.p.y * 17 + c.p.z * 19));
  if (patch > 0.9) toward(c, MOSS, Math.min(0.6, (patch - 0.9) * 0.8));
};
/** Paving around it, then the pillar with its bowl. */
function stones(): THREE.BufferGeometry {
  const ring = Array.from({ length: 9 }, (_, i) => {
    const a = i / 9 * TAU, k = Math.sin(i * 12.9) * 0.5;
    return soft(put(board(0.4 + 0.05 * k, 0.16, 0.34, 0.05), [Math.sin(a) * (0.66 + 0.03 * k), 0.04 + 0.025 * k, Math.cos(a) * (0.66 + 0.03 * k)], [0.05 * k, a + 0.09 * k, 0.04 * k]), i % 3 ? STONE : PALE_STONE, worn);
  });
  const pillar = soft(turned([[0, 0], [0.43, 0], [0.44, 0.12], [0.33, 0.2], [0.25, 0.32], [0.24, 0.44], [0.32, 0.55], [0.42, 0.62], [0.42, 0.7], [0.33, 0.71], [0, 0.64]], 26, 18), PALE_STONE, worn);
  const leaves = [0.5, 1.5, 3.1, 4.4, 5.3].map((a, i) => soft(put(petal({ long: 0.3 + 0.05 * (i % 2), wide: 0.15, thick: 0.02, bend: 0.7, cup: 0.15 }).rotateX(0.75).translate(0, 0.06, 0.78), [0, 0, 0], [0, a, 0]), TONES.leaf, veined));
  return join([...ring, pillar, ...leaves]);
}
/** A circle of petals. lean: 0 stands up, and above 1 lies almost flat. */
const petals = (count: number, lean: number, long: number, wide: number, bend: number, tones: Tones, turn = 0, up = 0) => Array.from({ length: count }, (_, i) =>
  soft(petal({ long, wide, thick: 0.026, bend, cup: 0.3, belly: 0.55, tip: 1.5 }).translate(0, 0, 0.05).rotateX(lean).translate(0, up, 0).rotateY((i + turn) / count * TAU), tones, c => times(c, 0.84 + 0.16 * Math.min(1, c.l.y / 0.6))));
const open = () => join([
  ...petals(7, 1.5, 0.5, 0.25, -0.35, TONES.leaf, 0.5, -0.02), ...petals(9, 1.12, 0.58, 0.29, -0.5, OPEN), ...petals(8, 0.66, 0.5, 0.26, -0.4, INNER, 0.5, 0.03),
]);
const heart = () => join([
  soft(rings(8, 12, (t, a) => { const e = t * Math.PI, w = Math.sin(e) * 0.13; return new THREE.Vector3(-Math.cos(a) * w, 0.17 - Math.cos(e) * 0.12, Math.sin(a) * w); }), [0xe0a04a, 0xffd872, 0xfff3c0]),
]);
const shut = () => join([...petals(6, 0.34, 0.38, 0.26, -0.5, TONES.teal, 0.5, -0.01), ...petals(6, 0.16, 0.56, 0.36, -0.42, SHUT), ...petals(4, 0.03, 0.58, 0.28, -0.3, SHUT, 0.5)]);

/** What each shrine shines with at night, by its number. things.ts makes lamps of these. */
const lights = new Map<number, [number, number, number]>();
export const shrineLight = (id: number): [number, number, number] => { let light = lights.get(id); if (!light) lights.set(id, light = [0, 0, 0]); return light; };

/** Only shrines this near are lit, in tiles. */
const SEEN = 34;
/** Lights that drift around one, and that rise around someone who levels up. */
const DRIFT = 8, RISE = 26, MOST = 90;
/** Seconds until the flower has closed, and until the last light is gone. */
const CLOSES = 1.5, OVER = 3.4;
const smooth = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const own = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

/** Soft round lights that face the camera and fade out evenly. The third number of the color says how bright the middle is. */
export function glows(outer = 'vec3(1., .87, .52)', inner = 'vec3(1., .97, .82)') {
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { uR: { value: RIGHT }, uU: { value: UP }, uV: { value: LOOK_FROM }, uDark: SKY.uDark },
    vertexShader: /* glsl */`in vec2 aShow; uniform vec3 uR, uU, uV; out vec2 vAt; flat out vec2 vShow; void main() { vAt = position.xy; vShow = aShow; float s = length(instanceMatrix[0].xyz);
      gl_Position = projectionMatrix*viewMatrix*vec4(instanceMatrix[3].xyz + (uR*vAt.x + uU*vAt.y)*s + uV*.3, 1.); }`,
    // aShow: how strong it is, and how much of it is a small clear middle.
    fragmentShader: /* glsl */`in vec2 vAt; flat in vec2 vShow; uniform float uDark; out vec4 o; void main() { float d = length(vAt); if (d > 1.) discard;
      float a = pow(1. - d, 1.8)*vShow.x, core = smoothstep(.34, .2, d)*vShow.y*vShow.x; vec3 c = mix(${outer}, ${inner}, max(core, .35)); a = max(a*mix(.75, 1., uDark), core); o = vec4(c*a, a*mix(1., .6, uDark)); }`,
  }), MOST);
  const show = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2), 2);
  mesh.geometry.setAttribute('aShow', show);
  mesh.frustumCulled = false; mesh.renderOrder = 9; mesh.count = 0;
  const place = new THREE.Matrix4();
  let count = 0;
  return {
    mesh,
    begin() { count = 0; },
    add(x: number, y: number, z: number, size: number, strong: number, core: number) {
      if (count >= MOST || strong <= 0.004) return;
      mesh.setMatrixAt(count, place.makeScale(size, size, size).setPosition(x, y, z)); show.setXY(count++, strong, core);
    },
    end() { mesh.count = count; mesh.visible = count > 0; mesh.instanceMatrix.needsUpdate = show.needsUpdate = count > 0; },
  };
}

function live(game: Game): Scene {
  if (CONCEPTS) return shrineConcepts(game);
  const group = new THREE.Group();
  if (!game.gear) return { group };
  const flower = new Batch(open()), middle = new Batch(heart(), true), bud = new Batch(shut()), glow = glows(), calm = matchMedia('(prefers-reduced-motion: reduce)');
  group.add(flower.group, middle.group, bud.group, glow.mesh);
  /** Who just went up a level, at which shrine, and when. */
  let ups: { who: number; shrine: number; at: number }[] = [];
  return {
    group, early: true,
    welcome() { ups = []; },
    news(news) {
      if ('up' in (news as object)) { const { up, shrine } = news as LevelUpNews; ups.push({ who: up, shrine, at: performance.now() }); } else hearLevels(game, news as LevelNews);
    },
    frame() {
      const now = performance.now(), t = now / 1000, { ready } = standingOf(game), me = game.me?.id;
      ups = ups.filter(u => now - u.at < OVER * 1000);
      const near = (s: Thing) => Math.hypot(s.x - game.position.x, s.z - game.position.z) < SEEN, shrines: Thing[] = [];
      for (const thing of game.land.things.values()) if (thing.kind === 'shrine' && near(thing)) shrines.push(thing);
      const opened: THREE.Matrix4[] = [], closed: THREE.Matrix4[] = [];
      glow.begin();
      for (const { id, x, z, ...rest } of shrines) {
        const used = hasUsed(game, { id, x, z, ...rest }), mine = ups.find(u => u.shrine === id && u.who === me), age = mine ? (now - mine.at) / 1000 : Infinity, closing = used ? smooth(0.2, CLOSES, age) : 0, light = shrineLight(id);
        // All of this is lifted to where you stand, and on the mountain a shrine can be higher or lower than that.
        const up = heightAt(x, z) - group.position.y;
        const at = new THREE.Matrix4().makeRotationY(id * 1.7).setPosition(x, up + HIGH, z), shows = 1 - closing;
        // It draws its petals together, and then it is a bud.
        if (shows > 0.02) opened.push(at.multiply(new THREE.Matrix4().makeScale(0.35 + 0.65 * shows, 1 + 0.25 * closing, 0.35 + 0.65 * shows))); else closed.push(at);
        const strong = shows * (ready || mine ? 1 : 0.55);
        LAMPLIGHT.gold.forEach((c, i) => { light[i] = c * strong; });
        glow.add(x, up + HIGH + 0.2, z, 0.95, 0.42 * strong, 0);
        if (used || !ready) continue;
        for (let i = 0; i < DRIFT; i++) {
          const turn = i / DRIFT * TAU + (calm.matches ? 0 : t * (0.16 + 0.1 * own(i, 1))), out = 0.55 + 0.4 * own(i, 2);
          glow.add(x + Math.sin(turn) * out, up + 0.55 + 0.9 * own(i, 3) + 0.1 * Math.sin(t * 0.8 + i), z + Math.cos(turn) * out, 0.15, 0.55 + 0.35 * Math.sin(t * 1.2 + i * 2.1), 1);
        }
      }
      // Lights that wind slowly up around whoever levelled up, for everyone who is near.
      for (const { who, at } of ups) {
        const person = game.people.get(who), age = (now - at) / 1000;
        if (!person) continue;
        const { x, z } = person.shown;
        glow.add(x, 0.7, z, 1.5, 0.34 * smooth(0, 0.6, age) * (1 - smooth(1.8, OVER, age)), 0);
        if (!calm.matches) for (let i = 0; i < RISE; i++) {
          const k = (age - own(i, 4) * 1.4) / 1.9;
          if (k <= 0 || k >= 1) continue;
          const turn = own(i, 5) * TAU + k * 2.6, out = 0.62 - 0.28 * k;
          glow.add(x + Math.sin(turn) * out, 0.1 + 1.9 * k, z + Math.cos(turn) * out, 0.1 + 0.07 * own(i, 6), smooth(0, 0.15, k) * (1 - smooth(0.7, 1, k)), 1);
        }
      }
      glow.end();
      flower.place(opened); middle.place(opened); bud.place(closed);
    },
  };
}

export const levels = { shapes: { shrine: { look: () => (CONCEPTS ? null : 'all'), draw: () => ({ solid: stones() }) } }, live } satisfies FeatureView;
