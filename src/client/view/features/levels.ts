// The shrines: a ring of old stones. For whoever hasn't used it, a whirl of light turns inside and holds the upper stones in the air. Once they have enough XP, lights drift around it.
// For whoever has, the light is gone and those stones lie in the grass. That is different for everyone, so only the foot is in the thing's own shape, and the ring is drawn here.
import * as THREE from 'three';
import type { LevelNews, LevelUpNews } from '../../../rules/features/levels';
import type { Thing } from '../../../rules/things';
import type { Game } from '../../game';
import { hasUsed, hearLevels, standingOf } from '../../levels';
import { Batch, INK_VALUES } from '../ink';
import { heightAt } from '../mountain/ground';
import { LOOK_FROM, RIGHT, UP } from '../ruin/picture';
import { bare, join, put } from '../shapes';
import { LAMPLIGHT, SKY } from '../sky';
import { board, petal, soft, times, TONES, toward, veined, type Three, type Tones } from '../soft';
import type { FeatureView, Scene } from './scene';
import { card, FACING, LIGHT, PAINT, PIECES, rgb, STUFF } from './wim';

const STONE: Tones = [0x5a547a, 0xa9a0a6, 0xe6d9ba], PALE_STONE: Tones = [0x6b6385, 0xc3b8ae, 0xf0e5c9], MOSS = new THREE.Color(0x7ba35c);
/** The light's pale and strong color and what glows around it. A cool mint: blue is Wim's, and the green of healing and of grass is much yellower. */
const PALE = 0xe4fff7, MINT = 0x3fc7b4, GLOW = 0xa2f3e0;
const MARK: Tones = [MINT, 0x8fe8d6, PALE];
/** The ring: how many stones, how wide, and how high its middle is. It always faces the camera. */
const STONES = 12, WIDE = 0.92, HIGH = 1.16, FACES = THREE.MathUtils.degToRad(42);
const TAU = Math.PI * 2;

/** Moss lies where stone faces up, in patches. */
const worn = (c: Parameters<NonNullable<Parameters<typeof soft>[2]>>[0]) => {
  const patch = Math.sin(c.p.x * 9 + 1) + Math.sin(c.p.z * 8 - c.p.y * 5) + Math.sin(c.p.y * 11 + c.p.x * 4);
  times(c, 0.94 + 0.06 * Math.sin(c.p.x * 23 + c.p.y * 17 + c.p.z * 19));
  if (patch > 0.9) toward(c, MOSS, Math.min(0.6, (patch - 0.9) * 0.8));
};
/** What stands there for everyone: a sill, a few flat stones before it and some leaves. x is right on the screen, and z comes toward you. */
function foot(): THREE.BufferGeometry {
  const flat = Array.from({ length: 5 }, (_, i) => {
    const a = -0.95 + 0.475 * i, k = Math.sin(i * 12.9) * 0.5;
    return soft(put(board(0.4 + 0.06 * k, 0.14, 0.32, 0.05), [Math.sin(a) * (0.95 + 0.04 * k), 0.03 + 0.025 * k, Math.cos(a) * (0.95 + 0.04 * k)], [0.05 * k, a + 0.12 * k, 0.04 * k]), i % 3 ? STONE : PALE_STONE, worn);
  });
  const leaves = [[-0.72, 0.2, -0.8], [0.74, 0.15, 0.9]].flatMap(([x, z, turn]) => [0, 1, 2].map(i => soft(put(petal({ long: 0.3 + 0.06 * (i % 2), wide: 0.14, thick: 0.02, bend: 0.6, cup: 0.15 }).rotateX(0.7), [x!, 0.02, z!], [0, turn! + (i - 1) * 0.75, 0]), TONES.leaf, veined)));
  return join([soft(put(board(1.15, 0.2, 0.62, 0.06), [0, 0.07, 0]), STONE, worn), ...flat, ...leaves]).rotateY(FACES);
}
/** The stones of the ring come in a few shapes. Each has a mark, which is lit or dark. Only one of the two is ever drawn, because both lie in the same place and would flicker through each other. */
const KINDS = 4;
const DARK: Tones = [0x3f3b5c, 0x5a547a, 0x6b6385];
const mark = (kind: number, tones: Tones) => bare(soft(put(board(0.155, 0.095, 0.03, 0.012), [0, 0, deep(kind) / 2 + 0.002], [0, 0, 0.785]), tones));
const deep = (kind: number) => 0.36 + 0.013 * kind;
const stone = (kind: number) => soft(board(0.44, 0.3 + 0.016 * kind, deep(kind), 0.05), kind % 3 ? PALE_STONE : STONE, worn);

/** What each shrine shines with at night, by its number. things.ts makes lamps of these. */
const lights = new Map<number, [number, number, number]>();
export const shrineLight = (id: number): [number, number, number] => { let light = lights.get(id); if (!light) lights.set(id, light = [0, 0, 0]); return light; };

/** Only shrines this near are lit, in tiles. */
const SEEN = 34;
/** Lights that drift around one, that fly over to someone who levels up, and that rise around them. */
const DRIFT = 8, FLY = 16, RISE = 26, MOST = 120;
/** In seconds after a level-up: the ring opens and turns once, its light goes over to the person, and the stones fall. */
const TURNS = 1.7, LEAVES = [0.9, 1.7] as const, FALLS = 1.75, OVER = 3.4;
const smooth = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const own = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

/** Soft round lights that face the camera and fade out evenly. The third number of the color says how bright the middle is. */
function glows() {
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { uR: { value: RIGHT }, uU: { value: UP }, uV: { value: LOOK_FROM }, uDark: SKY.uDark },
    vertexShader: /* glsl */`in vec2 aShow; uniform vec3 uR, uU, uV; out vec2 vAt; flat out vec2 vShow; void main() { vAt = position.xy; vShow = aShow; float s = length(instanceMatrix[0].xyz);
      gl_Position = projectionMatrix*viewMatrix*vec4(instanceMatrix[3].xyz + (uR*vAt.x + uU*vAt.y)*s + uV*.3, 1.); }`,
    // aShow: how strong it is, and how much of it is a small clear middle.
    fragmentShader: /* glsl */`in vec2 vAt; flat in vec2 vShow; uniform float uDark; out vec4 o; void main() { float d = length(vAt); if (d > 1.) discard;
      float a = pow(1. - d, 1.8)*vShow.x, core = smoothstep(.34, .2, d)*vShow.y*vShow.x; vec3 c = mix(vec3(.5, .95, .85), vec3(.93, 1., .98), max(core, .35)); a = max(a*mix(.75, 1., uDark), core); o = vec4(c*a, a*mix(1., .6, uDark)); }`,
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

/** The whirl: streaks of light that chase each other around, in the same paint as Wim. It lies in the plane of the ring. */
const WHIRL = /* glsl */`${STUFF} uniform float uShow;
void main() { vec2 p = vAt; float d = 1., away = .5; for (int i = 0; i < 6; i++) { float f = float(i), big = mod(f, 2.) < .5 ? 1. : .62, turn = 6.2832*(f/6. + uT) + .2*sin(6.2832*(uT*2. + f*.37)), long1 = 2.35*big;
    float a = mod(atan(p.x, p.y) - turn + 3.1416, 6.2832) - 3.1416, r = length(p), u = -a/long1, home = (big > .9 ? .33 : .17) + .02*sin(6.2832*(uT*3. + f*.21));
    float in1 = clamp(u, 0., 1.), k = r - home - .07*in1*in1 - .022*sin(in1*7. - 6.2832*uT*3. + f)*in1, w = .105*big*pow(1. - in1, .75)*(1. - .22*exp(-in1*9.));
    vec2 head = home*vec2(sin(turn), cos(turn)); float e = u < 0. ? length(p - head) - .105*big*.78 : u > 1. ? length(vec2(k, (u - 1.)*long1*r)) : (abs(k) - w)*.9;
    e -= .05*climb(vec2(k*16. + f*3.1, in1*3.2), 6., f)*smoothstep(.12, .7, in1); if (e < d) away = mix(away, .12 + .8*in1, .9); d = melt(e, d, .02); }
  show(d, away, climb(p*vec2(11., 6.), 5., 51.), uShow); }`;
/** Deep, clear teal that fills the ring behind the whirl, so that the mint stands out from grass and snow. */
const DEEP = /* glsl */`uniform float uShow, uDark; in vec2 vAt; out vec4 o;
void main() { float r = length(vAt), edge = max(fwidth(r), 1e-4), a = smoothstep(.5 + edge, .5 - edge, r)*uShow*mix(.62, .5, uDark)*mix(.8, 1., smoothstep(.1, .45, r)); o = vec4(mix(vec3(.05, .36, .4), vec3(.03, .2, .29), smoothstep(.1, .5, r))*a, a); }`;
const ROUND = 6;
const FLAT = 'out vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }';
function makeWhirl() {
  const group = new THREE.Group(), uShow = { value: 1 }, uT = { value: 0 }, uK = { value: 0 }, none = { value: Array.from({ length: PIECES }, () => new THREE.Vector4()) };
  const light = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), new THREE.ShaderMaterial({ ...PAINT, side: THREE.DoubleSide,
    uniforms: { uT, uShow, uBeat: { value: 0 }, uBend: { value: 0 }, uDark: SKY.uDark, uLine: INK_VALUES.uLine, uA: rgb(PALE), uB: rgb(MINT), uPos: none, uForm: none, uPieces: { value: 0 } },
    vertexShader: FLAT, fragmentShader: WHIRL }));
  const back = new THREE.Mesh(light.geometry, new THREE.ShaderMaterial({ ...PAINT, side: THREE.DoubleSide, uniforms: { uShow, uDark: SKY.uDark }, vertexShader: FLAT, fragmentShader: DEEP }));
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...PAINT, uniforms: { ...FACING, uShape: { value: new THREE.Vector2(1, 1) }, uDark: SKY.uDark, uC: rgb(GLOW), uK }, vertexShader: card('-.1'), fragmentShader: LIGHT }));
  light.renderOrder = 9; back.renderOrder = 8; halo.renderOrder = 7; halo.scale.setScalar(1.35);
  // The halo's card turns to the camera in its shader, so its own bounds are wrong.
  halo.frustumCulled = false; group.rotation.y = FACES; group.add(light, back, halo);
  return { group, set(x: number, y: number, z: number, seconds: number, strong: number, size: number) { group.visible = strong > 0.01; group.position.set(x, y, z); light.scale.setScalar(1.6 * size); back.scale.copy(light.scale); uT.value = seconds / ROUND % 1; uShow.value = strong; uK.value = 0.55 * strong; } };
}

/** Where the upper stones lie once the light has left them: place and turn. The other seven stay up. */
const LYING: Record<number, readonly [Three, Three]> = { 4: [[-0.98, 0.12, 0.5], [0.1, 0.5, 0.08]], 5: [[-0.42, 0.13, 0.72], [0, 1.2, 0]], 6: [[0.34, 0.12, 0.62], [0, -0.3, 0.05]], 7: [[0.98, 0.12, 0.5], [0.05, 0.9, 0]], 8: [[1.3, 0.12, 0.05], [0, 0.2, 0.05]] };
const spot = new THREE.Vector3(), low = new THREE.Vector3(), turn = new THREE.Quaternion(), flat = new THREE.Quaternion(), euler = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
/** Where one stone is, on the ring at 0,0. age: seconds since the level-up, or null before it. t: for floating. */
function poseOf(i: number, age: number | null, t: number, ready: boolean): THREE.Matrix4 {
  const since = age ?? 0, floats = i > 2 && i < 10, opens = smooth(0, 0.5, since) * (1 - smooth(1.2, TURNS, since)), spin = age === null ? 0 : TAU * smooth(0.1, TURNS, since), a = i / STONES * TAU + Math.PI + spin;
  const r = WIDE * (1 + 0.14 * opens + (floats && age === null ? (ready ? 0.045 : 0.02) : 0)), bob = floats && since < FALLS ? (ready ? 0.022 : 0.012) * Math.sin(t * 1.3 + i * 1.7) : 0;
  spot.set(-Math.sin(a) * r, HIGH + 0.14 * opens + bob + Math.cos(a) * r, 0); turn.setFromEuler(euler.set(0, 0, a, 'YXZ'));
  const lies = LYING[i];
  if (lies && since > FALLS) {
    // It falls faster and faster, and hops once.
    const k = Math.min(1, (since - FALLS - 0.05 * Math.abs(i - 6)) / 0.5), fallen = Math.max(0, k) ** 2, hop = k >= 1 ? 0.09 * Math.max(0, Math.sin(Math.PI * Math.min(1, (since - FALLS - 0.05 * Math.abs(i - 6) - 0.5) / 0.24))) : 0;
    low.set(...lies[0]); turn.slerp(flat.setFromEuler(euler.set(...lies[1], 'YXZ')), fallen);
    spot.set(spot.x + (low.x - spot.x) * Math.max(0, k), spot.y + (low.y - spot.y) * fallen + hop, spot.z + (low.z - spot.z) * Math.max(0, k));
  }
  return new THREE.Matrix4().compose(spot, turn, one);
}

function live(game: Game): Scene {
  const group = new THREE.Group();
  if (!game.gear) return { group };
  const kinds = Array.from({ length: KINDS }, (_, kind) => ({ stones: new Batch(stone(kind)), lit: new Batch(mark(kind, MARK), true), dark: new Batch(mark(kind, DARK)) })), whirls = [makeWhirl(), makeWhirl(), makeWhirl()], glow = glows(), calm = matchMedia('(prefers-reduced-motion: reduce)');
  group.add(...kinds.flatMap(({ stones, lit, dark }) => [stones.group, lit.group, dark.group]), ...whirls.map(w => w.group), glow.mesh);
  /** Who just went up a level, at which shrine, and when. */
  let ups: { who: number; shrine: number; at: number }[] = [];
  return {
    group, early: true,
    welcome() { ups = []; },
    news(news) {
      if ('up' in (news as object)) { const { up, shrine } = news as LevelUpNews; ups.push({ who: up, shrine, at: performance.now() }); } else hearLevels(game, news as LevelNews);
    },
    frame() {
      const now = performance.now(), t = calm.matches ? 0 : now / 1000, { ready } = standingOf(game), me = game.me?.id;
      ups = ups.filter(u => now - u.at < OVER * 1000);
      const far = (s: Thing) => Math.hypot(s.x - game.position.x, s.z - game.position.z), shrines = [...game.land.things.values()].filter(s => s.kind === 'shrine' && far(s) < SEEN).sort((a, b) => far(a) - far(b));
      const stones: THREE.Matrix4[][] = kinds.map(() => []), marks: THREE.Matrix4[][] = kinds.map(() => []), darks: THREE.Matrix4[][] = kinds.map(() => []);
      let lit = 0;
      glow.begin();
      for (const shrine of shrines) {
        const { id, x, z } = shrine, used = hasUsed(game, shrine), mine = ups.find(u => u.shrine === id && u.who === me), age = used ? (mine ? (calm.matches ? Math.max(FALLS, (now - mine.at) / 1000) : (now - mine.at) / 1000) : OVER) : null, light = shrineLight(id);
        // All of this is lifted to where you stand, and on the mountain a shrine can be higher or lower than that.
        const up = heightAt(x, z) - group.position.y, place = new THREE.Matrix4().makeRotationY(FACES).setPosition(x, up, z), stays = age === null ? 1 : 1 - smooth(...LEAVES, age), strong = stays * (ready || age !== null ? 1 : 0.72);
        for (let i = 0; i < STONES; i++) {
          const at = poseOf(i, age, t + id * 2.3, ready > 0).premultiply(place), kind = i * 7 % KINDS;
          stones[kind]!.push(at);
          // The lit one shrinks away first, and then the dark one grows.
          const size = Math.abs(stays * 2 - 1);
          if (size > 0.02) (stays > 0.5 ? marks : darks)[kind]!.push(at.clone().multiply(new THREE.Matrix4().makeScale(size, size, 1)));
        }
        LAMPLIGHT.mint.forEach((c, i) => { light[i] = c * strong; });
        if (strong > 0.01 && lit < whirls.length) whirls[lit++]!.set(x, up + HIGH, z, t + id * 2.3 + (age === null ? 0 : 2.5 * smooth(0, TURNS, age)), strong, 1 + (age === null ? 0 : 0.14 * smooth(0, 0.5, age)) - 0.75 * (1 - stays));
        if (used || !ready) continue;
        for (let i = 0; i < DRIFT; i++) {
          const a = i / DRIFT * TAU + t * (0.16 + 0.1 * own(i, 1)), out = 1.2 + 0.3 * own(i, 2), side = Math.sin(a) * out, front = 0.35 * Math.cos(a);
          glow.add(x + RIGHT.x * side + LOOK_FROM.x * front, up + 0.4 + 1.9 * own(i, 3) + 0.1 * Math.sin(t * 0.8 + i), z + RIGHT.z * side + LOOK_FROM.z * front, 0.15, 0.6 + 0.35 * Math.sin(t * 1.2 + i * 2.1), 1);
        }
      }
      for (const whirl of whirls.slice(lit)) whirl.group.visible = false;
      // The light goes over to whoever levelled up and winds slowly up around them, for everyone who is near.
      for (const { who, shrine, at } of ups) {
        const person = game.people.get(who), age = (now - at) / 1000, from = game.land.things.get(shrine);
        if (!person) continue;
        const { x, z } = person.shown;
        glow.add(x, 0.7, z, 1.6, 0.5 * smooth(0.9, 1.6, age) * (1 - smooth(2.2, OVER, age)), 0);
        if (calm.matches) continue;
        if (from) for (let i = 0; i < FLY; i++) {
          const k = (age - 0.7 - 0.7 * i / FLY) / 0.75;
          if (k <= 0 || k >= 1) continue;
          const s = smooth(0, 1, k), a = i * 2.4, wide = 0.42 * (1 - s), arc = 0.45 * Math.sin(Math.PI * s), y = heightAt(from.x, from.z) - group.position.y + HIGH;
          glow.add(from.x + (x - from.x) * s + RIGHT.x * Math.sin(a) * wide, y + (0.75 - y) * s + arc + Math.cos(a) * wide, from.z + (z - from.z) * s + RIGHT.z * Math.sin(a) * wide, 0.17 + 0.08 * own(i, 7), smooth(0, 0.15, k) * (1 - smooth(0.85, 1, k)), 1);
        }
        for (let i = 0; i < RISE; i++) {
          const k = (age - 0.9 - own(i, 4) * 0.8) / 1.6;
          if (k <= 0 || k >= 1) continue;
          const a = own(i, 5) * TAU + k * 3.4, out = 0.66 - 0.28 * k;
          glow.add(x + Math.sin(a) * out, 0.1 + 1.9 * k, z + Math.cos(a) * out, 0.1 + 0.08 * own(i, 6), smooth(0, 0.15, k) * (1 - smooth(0.7, 1, k)), 1);
        }
      }
      glow.end();
      kinds.forEach((kind, i) => { kind.stones.place(stones[i]!); kind.lit.place(marks[i]!); kind.dark.place(darks[i]!); });
    },
  };
}

export const levels = { shapes: { shrine: { draw: () => ({ solid: foot() }) } }, live } satisfies FeatureView;
