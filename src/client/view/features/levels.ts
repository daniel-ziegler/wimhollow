// The shrines: a ring of old stones. For whoever hasn't used it, a whirl of light turns inside and holds the upper stones in the air. Once they have enough XP, lights drift around it.
// For whoever has, the light is gone and those stones lie in the grass. That is different for everyone, so only the foot is in the thing's own shape, and the ring is drawn here.
import * as THREE from 'three';
import type { LevelNews, LevelUpNews } from '../../../rules/features/levels';
import type { Thing } from '../../../rules/things';
import type { Game } from '../../game';
import { LIGHT as MOVES } from '../../new-pocket';
import { hasUsed, hearLevels, standingOf } from '../../levels';
import { pictureAt } from '../decoded';
import { Batch, custom, INK_VALUES, marks, shadow, SOLID } from '../ink';
import { heightAt } from '../mountain/ground';
import { LOOK_FROM, RIGHT, UP } from '../ruin/picture';
import { bare, join, put } from '../shapes';
import { FACES, HIGH, markShape, OVER, FALLS, poseOf, ringStones, RingShape, TURNS, under, WIDER, type RingStone } from '../shrine/ring';
import sheet from '../shrine/ring.webp';
import { LAMPLIGHT, SKY } from '../sky';
import { petal, soft, TONES, veined, type Tones } from '../soft';
import type { FeatureView, Scene } from './scene';
import { card, FACING, LIGHT, PAINT, PIECES, rgb, STUFF } from './wim';
import { between as smooth } from '../../../rules/numbers';

/** The light's pale and strong color and what glows around it. A cool mint: blue is Wim's, and the green of healing and of grass is much yellower. */
const PALE = 0xe4fff7, MINT = 0x3fc7b4, GLOW = 0xa2f3e0;
const MARK: Tones = [MINT, 0x8fe8d6, PALE];
const TAU = Math.PI * 2;

let stones: RingStone[] | null = null;
/** Broken only once, by the first shrine that is drawn. */
const ringOf = () => (stones ??= ringStones());
/** What stands there for everyone: the sill, the flat stones before it and some leaves. The pictures of the stones lie over it. */
function foot(): THREE.BufferGeometry {
  const leaves = [[-0.78, 0.22, -0.8], [0.8, 0.17, 0.9]].flatMap(([x, z, turn]) => [0, 1, 2].map(i => soft(put(petal({ long: 0.3 + 0.06 * (i % 2), wide: 0.14, thick: 0.02, bend: 0.6, cup: 0.15 }).rotateX(0.7), [x!, 0.02, z!], [0, turn! + (i - 1) * 0.75, 0]), TONES.leaf, veined)));
  return join([...under(ringOf()), join(leaves).rotateY(FACES)]);
}
/** The light in the mark of a stone. The dark mark under it is only in the picture. */
const lit = () => bare(soft(new THREE.ExtrudeGeometry(markShape(), { depth: 0.012, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, WIDER + 0.004), MARK));

/** What each shrine shines with at night, by its number. things.ts makes lamps of these. */
const lights = new Map<number, [number, number, number]>();
export const shrineLight = (id: number): [number, number, number] => { let light = lights.get(id); if (!light) lights.set(id, light = [0, 0, 0]); return light; };

/** Only shrines this near are lit, in tiles. */
const SEEN = 34;
/** Lights that drift around one, and the most that are drawn at once. */
const DRIFT = 8, MOST = 120;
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
  show(d, away, climb(p*vec2(11., 6.), 5., 51.), uShow); o *= mix(.78, .55, smoothstep(.2, .9, away)); }`;
/** Clear air with a soft bright rim along the stones, which sets the ring apart from grass and from snow. */
const AIR = /* glsl */`uniform float uShow; in vec2 vAt; out vec4 o;
void main() { float r = length(vAt), edge = max(fwidth(r), 1e-4), rim = smoothstep(.24, .5, r), a = smoothstep(.5 + edge, .5 - edge, r)*uShow*(.14 + .62*rim*rim); o = vec4(mix(vec3(.45, .86, .78), vec3(.72, 1., .93), rim)*a, a); }`;
const ROUND = 6;
const FLAT = 'out vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }';
function makeWhirl() {
  const group = new THREE.Group(), uShow = { value: 1 }, uT = { value: 0 }, uK = { value: 0 }, none = { value: Array.from({ length: PIECES }, () => new THREE.Vector4()) };
  const light = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), new THREE.ShaderMaterial({ ...PAINT, side: THREE.DoubleSide,
    uniforms: { uT, uShow, uBeat: { value: 0 }, uBend: { value: 0 }, uDark: SKY.uDark, uLine: INK_VALUES.uLine, uA: rgb(PALE), uB: rgb(MINT), uPos: none, uForm: none, uPieces: { value: 0 } },
    vertexShader: FLAT, fragmentShader: WHIRL }));
  const back = new THREE.Mesh(light.geometry, new THREE.ShaderMaterial({ ...PAINT, side: THREE.DoubleSide, uniforms: { uShow }, vertexShader: FLAT, fragmentShader: AIR }));
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...PAINT, uniforms: { ...FACING, uShape: { value: new THREE.Vector2(1, 1) }, uDark: SKY.uDark, uC: rgb(GLOW), uK }, vertexShader: card('-.1'), fragmentShader: LIGHT }));
  light.renderOrder = 9; back.renderOrder = 8; halo.renderOrder = 7; halo.scale.setScalar(1.35);
  // The halo's card turns to the camera in its shader, so its own bounds are wrong.
  halo.frustumCulled = false; group.rotation.y = FACES; group.add(light, back, halo);
  return { group, set(x: number, y: number, z: number, seconds: number, strong: number, size: number) { group.visible = strong > 0.01; group.position.set(x, y, z); light.scale.setScalar(1.6 * size); back.scale.copy(light.scale); uT.value = seconds / ROUND % 1; uShow.value = strong; uK.value = 0.55 * strong; } };
}

/** The pictures of the stones, and `uBlue`: where on the sheet the ones with blue moss begin. */
const PICTURE = { value: null as THREE.Texture | null };
const load = async () => { const t = await pictureAt(sheet); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.premultiplyAlpha = true; PICTURE.value = t; };
const painted = (blue: boolean) => custom('out vec3 vAt; out vec2 vUv; void main() { vec4 w = PLACE*vec4(position, 1.); vAt = w.xyz; vUv = uv; gl_Position = projectionMatrix*viewMatrix*w; }',
  'in vec3 vAt; in vec2 vUv; uniform sampler2D uPicture; uniform float uBlue; void main() { vec4 c = texture(uPicture, vUv - vec2(0., uBlue)); if (c.a < .5) discard; o = vec4(screen(inMist(inLight(c.rgb/pow(c.a, 2.2), lightOn(vAt)), mistOn(vAt))), 1.); }',
  { uPicture: PICTURE, uBlue: { value: blue ? 0.5 : 0 } }, marks(SOLID));

/** Like a ring's shape, which has no normals: with them it would be another shader. */
const sampleShape = () => new THREE.PlaneGeometry(1, 1).deleteAttribute('normal');

function live(game: Game): Scene {
  const group = new THREE.Group();
  if (!game.gear) return { group };
  void load();
  const paints = [painted(false), painted(true)] as const, marked = new Batch(lit(), true), spots = ringOf().flatMap(s => s.mark ?? []), whirls = [makeWhirl(), makeWhirl(), makeWhirl()], flying = [makeWhirl(), makeWhirl()], glow = glows(), calm = matchMedia('(prefers-reduced-motion: reduce)');
  group.add(marked.group, ...[...whirls, ...flying].map(w => w.group), glow.mesh);
  /** The stones of each shrine that has been near, and whether they lie still. */
  const rings = new Map<number, { ring: RingShape; group: THREE.Group; still: boolean }>();
  const ringFor = ({ id, state }: Thing) => {
    let own = rings.get(id);
    if (!own) {
      const ring = new RingShape(ringOf()), both = new THREE.Group();
      both.add(new THREE.Mesh(ring.shape, paints[String(state.name).startsWith('hollow') ? 1 : 0]), new THREE.Mesh(ring.shape, shadow));
      group.add(both); rings.set(id, own = { ring, group: both, still: false });
    }
    return own;
  };
  /** Who just went up a level, at which shrine, and when. */
  let ups: { who: number; shrine: number; at: number }[] = [];
  return {
    group, early: true,
    first: () => paints.map(paint => new THREE.Mesh(sampleShape(), paint)),
    welcome() { ups = []; },
    news(news) {
      if ('up' in (news as object)) { const { up, shrine } = news as LevelUpNews; ups.push({ who: up, shrine, at: performance.now() }); } else hearLevels(game, news as LevelNews);
    },
    frame() {
      const now = performance.now(), t = calm.matches ? 0 : now / 1000, { ready } = standingOf(game), me = game.me?.id;
      ups = ups.filter(u => now - u.at < OVER * 1000);
      const far = (s: Thing) => Math.hypot(s.x - game.position.x, s.z - game.position.z), shrines = [...game.land.ofKind('shrine')].filter(s => far(s) < SEEN).sort((a, b) => far(a) - far(b));
      const shining: THREE.Matrix4[] = [];
      let turning = 0;
      for (const { group } of rings.values()) group.visible = false;
      glow.begin();
      for (const shrine of shrines) {
        const { id, x, z } = shrine, used = hasUsed(game, shrine), mine = ups.find(u => u.shrine === id && u.who === me), /* The last of them works again at once, but its stones come down first like everywhere. */ age = mine ? (calm.matches ? Math.max(FALLS, (now - mine.at) / 1000) : (now - mine.at) / 1000) : used ? OVER : null, light = shrineLight(id);
        // All of this is lifted to where you stand, and on the mountain a shrine can be higher or lower than that.
        const up = heightAt(x, z) - group.position.y, place = new THREE.Matrix4().makeTranslation(x, up, z), stays = age === null ? 1 : age * 1000 < MOVES.leaves ? 1 : 0, strong = stays * (ready || age !== null ? 1 : 0.72);
        const here = ringFor(shrine), still = age !== null && age >= OVER;
        here.group.visible = PICTURE.value !== null; here.group.position.set(x, up, z);
        if (!still || !here.still) {
          const poses = spots.map((_, i) => poseOf(i, age, t + id * 2.3, ready > 0));
          here.ring.move(poses, age); here.still = still;
          if (stays > 0.02) poses.forEach((pose, i) => shining.push(pose.premultiply(place).multiply(spots[i]!).multiply(new THREE.Matrix4().makeScale(stays, stays, 1))));
        }
        LAMPLIGHT.mint.forEach((c, i) => { light[i] = c * strong; });
        if (strong > 0.01 && turning < whirls.length) whirls[turning++]!.set(x, up + HIGH, z, t + id * 2.3 + (age === null ? 0 : 2.5 * smooth(0, TURNS, age)), strong, 1 + (age === null ? 0 : 0.14 * smooth(0, 0.5, age)) - 0.75 * (1 - stays));
        if (age !== null || !ready) continue;
        for (let i = 0; i < DRIFT; i++) {
          const a = i / DRIFT * TAU + t * (0.16 + 0.1 * own(i, 1)), out = 1.2 + 0.3 * own(i, 2), side = Math.sin(a) * out, front = 0.35 * Math.cos(a);
          glow.add(x + RIGHT.x * side + LOOK_FROM.x * front, up + 0.4 + 1.9 * own(i, 3) + 0.1 * Math.sin(t * 0.8 + i), z + RIGHT.z * side + LOOK_FROM.z * front, 0.15, 0.6 + 0.35 * Math.sin(t * 1.2 + i * 2.1), 1);
        }
      }
      for (const whirl of whirls.slice(turning)) whirl.group.visible = false;
      // The light goes over to whoever levelled up and into them, for everyone who is near.
      let flies = 0;
      for (const f of flying) f.group.visible = false;
      for (const { who, shrine, at } of ups) {
        const person = game.people.get(who), age = (now - at) / 1000, from = game.land.things.get(shrine);
        if (!person) continue;
        const { x, z } = person.shown;
        // The whirl itself goes over and into them, in one piece, and they shine for a while.
        const k = (age * 1000 - MOVES.leaves) / (MOVES.there - MOVES.leaves), s = smooth(0, 1, k), light = from && flying[flies], y = from ? heightAt(from.x, from.z) - group.position.y + HIGH : 0;
        if (light && from && k > 0 && k < 1.15 && !calm.matches) { flies++; light.set(from.x + (x - from.x) * s, y + (0.75 - y) * s + 0.5 * Math.sin(Math.PI * s), from.z + (z - from.z) * s, t + shrine * 2.3 + 2.5 * smooth(0, TURNS, age), 1 - smooth(0.95, 1.15, k), 1.14 - 0.74 * s); }
        const shines = smooth(MOVES.there / 1000 - 0.1, MOVES.there / 1000 + 0.15, age) * (1 - smooth(2.6, OVER, age));
        glow.add(x, 0.7, z, 1.9, 0.85 * shines, 0); glow.add(x, 0.7, z, 1.1, 0.5 * shines, 0);
      }
      glow.end();
      marked.place(shining);
    },
  };
}

export const levels = { shapes: { shrine: { draw: () => ({ solid: foot() }) } }, live } satisfies FeatureView;
