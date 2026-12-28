// One chopping table: the berries on the board, the knives, the ghost and the bowl, and what a chop does. features/slicing.ts puts it into the world, and ui/features/slicing.ts takes the taps.
// Everything stands in the table's own measure, see shapes.ts, and SIZE makes it as small as the world needs it.
import * as THREE from 'three';
import { clamp } from '../../../rules/numbers';
import { CROP_ITEMS } from '../crops';
import { crate, handLantern } from '../furniture';
import { custom, inkFill, inkGlow, inkLine, marks, shadow, SOLID } from '../ink';
import { put } from '../shapes';
import { LAMPLIGHT, type Lamp } from '../sky';
import * as S from './shapes';
import { note, plop, sing, tok } from './sounds';

export interface Level { id: S.KnifeId | 'ghost'; name: string; /** Taps for each berry, or 0 where one does the whole row. */ taps: number; /** How many cuts each tap makes. */ cuts: readonly number[]; all: number; says: string }
const BERRIES = 3;
export const LEVELS: readonly Level[] = [
  { id: 'flint', name: 'Flint knife', taps: 3, cuts: [1, 1, 1], all: 9, says: 'Tap while the next dot glows for a better salad.' },
  { id: 'amber', name: 'Amber knife', taps: 2, cuts: [2, 1], all: 6, says: 'Sharper. The first tap cuts twice.' },
  { id: 'leaf', name: 'Silver leaf', taps: 1, cuts: [3], all: 3, says: 'One tap slices a whole berry.' },
  { id: 'long', name: 'Long leaf', taps: 0, cuts: [3], all: 1, says: 'One tap slices the whole row.' },
  { id: 'ghost', name: 'Haunted table', taps: 0, cuts: [3], all: 0, says: 'The haunted sword chops for you.' },
];
/** How many tiles one of its own measures is, and which way it faces: toward the camera. */
export const SIZE = 0.6, YAW = THREE.MathUtils.degToRad(42);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mix = (a: number, b: number, t: number) => a + (b - a) * t, ease = (t: number) => t * t * (3 - 2 * t);

export interface TableEvents { /** Something to show: a tap, a new round. */ changed(): void; /** Everything is in the bowl. fine: chopped on the beat. */ done(fine: boolean): void; /** The haunted table is ready for more berries. */ hungry(): void }
export type Table = ReturnType<typeof makeTable>;
/** A board on something else than its own stump, such as the counter of a cooking station. ground: how far the grass is below its feet, in its own measure. rest: the level it shows while nobody chops. */
export interface On { yaw: number; size: number; ground: number; rest: number }
/** x, y, z: where it stands in the world. */
export function makeTable(x0: number, y: number, z0: number, on_?: On) {
  const size0 = on_?.size ?? SIZE, rest = on_?.rest ?? 0;
  const table = new THREE.Group(); table.position.set(x0, y, z0); table.rotation.y = on_?.yaw ?? YAW; table.scale.setScalar(size0);
  /** Whether somebody works here. */
  let used = false;
  let on: TableEvents = { changed() {}, done() {}, hungry() {} };
  const changed = () => on.changed();
  /** Marks what lies on the table, so that shadows fall onto it and not across the berries. */
  const FLAT = 32, BOARD = 64, SHADED = 2;
  const solidOn = { ...marks(SOLID), stencilWriteMask: SOLID | FLAT | BOARD }, flatAs = (what: number) => ({ ...marks(SOLID | what), stencilWriteMask: SOLID | FLAT | BOARD });
  const fill = inkFill(solidOn), glow = inkGlow(solidOn), line = inkLine(solidOn), softLine = inkLine(solidOn, true), fillFlat = inkFill(flatAs(FLAT)), fillBoard = inkFill(flatAs(BOARD)), lineBoard = inkLine(flatAs(BOARD));
  /** Pressed onto the table's top, away from the light. */
  const onTable = (high: number, what: number) => custom(/* glsl */`uniform float uHigh; void main() { vec4 w = PLACE*vec4(position, 1.); w.xz -= uToSun.xz/uToSun.y*max(w.y - uHigh, 0.); w.y = uHigh; gl_Position = projectionMatrix*viewMatrix*w; }`,
    /* glsl */`void main() { o = vec4(mix(vec3(1.), pow(uShade/uSun, vec3(.4545)), .82), 1.); }`, { uHigh: { value: high } }, {
      transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      stencilWrite: true, stencilRef: what, stencilFuncMask: what | SHADED, stencilWriteMask: SHADED, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.InvertStencilOp });
  const BOARD_TOP = S.TOP + S.PLATE.thick + 0.016, onBoard = onTable(y + BOARD_TOP * size0, BOARD), onStump = onTable(y + (S.TOP + 0.02) * size0, FLAT);
  interface Look { paint?: THREE.Material; outline?: THREE.Material | null; shade?: THREE.Material | null }
  function thing(shape: THREE.BufferGeometry, { paint = fill, outline = line, shade = onBoard }: Look = {}, into: THREE.Object3D = table) {
    const group = new THREE.Group();
    for (const [i, p] of [paint, outline, shade].entries()) if (p) { const m = new THREE.Mesh(shape, p); m.frustumCulled = false; if (i === 2) m.renderOrder = 5; group.add(m); }
    into.add(group);
    return group;
  }
  const reshape = (group: THREE.Group, shape: THREE.BufferGeometry) => { for (const m of group.children) if (m instanceof THREE.Mesh) m.geometry = shape; };

  // ---- what stands there ----
  if (!on_) { const top = thing(S.stumpTop(), { paint: fillFlat, outline: null, shade: null }); top.position.y = 0.004; } // The thing itself has the same top, for where nothing moves.
  const plate = thing(S.choppingBoard(), { paint: fillBoard, outline: lineBoard, shade: onStump }); plate.position.set(S.PLATE.x, S.TOP + S.PLATE.thick / 2 + 0.014, 0);
  const bowl = new THREE.Group(); table.add(bowl); thing(S.bowl(), { shade: onStump }, bowl);
  const BOWL_AT = new THREE.Vector3(S.BOWL.x, S.TOP + 0.016, S.BOWL.z);
  /** The golden light of a well-chopped salad: rays that turn slowly on the table around the bowl, and a soft shine over it. */
  const added = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor } as const;
  const VERTEX = /* glsl */`out vec2 vUv; void main() { vUv = uv*2. - 1.; gl_Position = projectionMatrix*viewMatrix*PLACE*vec4(position, 1.); }`;
  const shines = { uFine: { value: 0 }, uTurn: { value: 0 } };
  const rays = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 3.1).rotateX(-Math.PI / 2), custom(VERTEX, /* glsl */`uniform float uFine, uTurn; in vec2 vUv; void main() { float r = length(vUv), a = atan(vUv.y, vUv.x) + uTurn, beam = smoothstep(.1, .75, .5 + .5*cos(a*9.))*(.75 + .25*cos(a*3. - uTurn*3.)), fade = pow(max(0., 1. - r), 1.5); o = vec4(vec3(1., .74, .26)*fade*(.55 + .75*beam)*uFine, 1.); }`, shines, added));
  const shineOver = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.7), custom(VERTEX, /* glsl */`uniform float uFine; in vec2 vUv; void main() { float k = max(0., 1. - length(vUv)); o = vec4(vec3(1., .8, .36)*k*k*.32*uFine, 1.); }`, shines, { ...added, depthTest: false }));
  rays.position.set(S.BOWL.x, S.TOP + 0.13, S.BOWL.z); shineOver.position.set(S.BOWL.x, S.TOP + 0.3, S.BOWL.z); shineOver.rotation.x = -THREE.MathUtils.degToRad(40);
  rays.renderOrder = 20; shineOver.renderOrder = 21; rays.visible = shineOver.visible = false; rays.frustumCulled = shineOver.frustumCulled = false; table.add(rays, shineOver);
  let fine = 0, nextStar = 0;
  /** A star that rises slowly out of the bowl, twinkling. */
  function twinkle() {
    const g = thing(starShape, { paint: glow, outline: null, shade: null }), a = Math.random() * 6.28, r = 0.12 + Math.random() * 0.38, size = 0.035 + Math.random() * 0.04, x = BOWL_AT.x + Math.sin(a) * r, z = BOWL_AT.z + Math.cos(a) * r, y = BOWL_AT.y + 0.3, sway = Math.random() * 6, life = 1.5 + Math.random() * 0.5;
    g.scale.setScalar(0.001);
    pieces.push({ group: g, age: 0, move: p => { const t = p.age / life; g.position.set(x + 0.05 * Math.sin(p.age * 3 + sway), y + 0.75 * t, z); g.rotation.set(-0.6, 0, sway + p.age); g.scale.setScalar(Math.max(0.001, size * Math.sin(Math.PI * clamp(t)) * (0.8 + 0.3 * Math.sin(p.age * 13 + sway)))); return t >= 1; } });
  }
  const haunted = new THREE.Group(); table.add(haunted);
  if (!on_) thing(S.toadstools(), { shade: shadow }, haunted);
  const LANTERN: [number, number, number] = [1.6, 0.02, -0.62];
  if (!on_) { const at = (g: THREE.BufferGeometry) => put(g, LANTERN, [0, 0.2, 0], 0.72), lantern = handLantern(true, 'blue'); thing(at(lantern.solid), { shade: shadow }, haunted); thing(at(lantern.glow!), { paint: glow, shade: null }, haunted); }
  const CANDLES = [[1.3, -0.28, 0.17], [1.12, -0.46, 0.25], [0.6, 0.66, 0.14]] as const;
  const flames = CANDLES.map(([x, z, high]) => { const c = thing(S.candle(high), { shade: onStump }, haunted); c.position.set(x, S.TOP + 0.016, z); const f = thing(S.flame(), { paint: glow, outline: null, shade: null }, haunted); f.position.set(x, S.TOP + high + 0.02, z); return f; });
  /** Where the ghost's berries come from. */
  const CRATE: [number, number, number] = on_ ? [-2.3, on_.ground, 0.75] : [-1.95, 0, 0.35];
  { thing(put(crate(), CRATE, [0, 0.35, 0], 0.72), { shade: shadow }, haunted); const pile = CROP_ITEMS.starberry().solid; [[-0.16, 0.1, 0.4], [0.12, 0.12, 1.9], [0, -0.13, 3.1]].forEach(([x, z, turn]) => { const b = thing(pile, { shade: null }, haunted); b.position.set(CRATE[0] + x!, CRATE[1] + 0.6, CRATE[2] + z!); b.rotation.set(-1.2, turn!, 0); b.scale.setScalar(0.62); }); }
  const spook = new THREE.Group(), GHOST = new THREE.Vector3(-0.42, 1.47, -0.98); haunted.add(spook);
  thing(S.ghost(), { paint: glow, outline: softLine, shade: null }, spook);
  { const cap = thing(S.hat(), { paint: glow, outline: softLine, shade: null }, spook); cap.position.set(0.015, 0.265, -0.02); cap.rotation.set(-0.12, 0, -0.1); }
  /** Its arms sway over the table and touch nothing. The sword moves by itself. */
  const arms = [1, -1].map(s => { const g = thing(S.ghostArm(), { paint: glow, outline: softLine, shade: null }, spook); g.position.set(s * 0.25, -0.1, 0.13); return { side: s, group: g }; });
  const sword = thing(S.sword(), { paint: glow }, haunted); sword.scale.setScalar(0.93); sword.rotation.order = 'YXZ';
  /** The light of what has got into the sword: wisps that lick up from the blade, and a shimmer that runs along it. */
  const spirit = { uTime: { value: 0 }, uPower: { value: 1 } };
  const SPIRIT = /* glsl */`uniform float uTime, uPower; in vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
  float along(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, w = b - a; return length(q - w*clamp(dot(q, w)/dot(w, w), 0., 1.)); }
  float away(vec2 p) { return min(along(p, vec2(-.16, .12), vec2(1.4, .1)) - .1*smoothstep(1.75, 1.1, p.x), along(p, vec2(-.7, .075), vec2(-.25, .075)) - .05); }`;
  const spirited = (front: boolean) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.5), custom(VERTEX, SPIRIT + (front
    ? /* glsl */`void main() { vec2 p = vUv*vec2(1.6, .75) + vec2(.4, .2); float d = away(p), run = pow(.5 + .5*sin(p.x*3.2 - uTime*2.2 + p.y*3.), 6.); o = vec4(vec3(.3, .95, .9)*smoothstep(.03, -.05, d)*(.16 + .34*run)*uPower, 1.); }`
    : /* glsl */`void main() { vec2 p = vUv*vec2(1.6, .75) + vec2(.4, .2); float up = smoothstep(.05, .4, p.y), n = noise(vec2(p.x*5. + .25*sin(uTime + p.y*6.), p.y*3.4 - uTime*1.25))*.65 + noise(vec2(p.x*11., p.y*7. - uTime*2.1))*.35; float d = max(0., away(p) - n*(.025 + .075*up)), halo = exp(-d*24.), core = exp(-d*55.); vec2 e = 1. - abs(vUv); halo *= smoothstep(0., .22, e.x)*smoothstep(0., .25, e.y); vec3 c = mix(vec3(.42, .34, 1.), vec3(.25, .95, .9), core)*(halo*.6 + core*.3)*(.75 + .5*n); o = vec4(min(c*uPower, vec3(1.)), 1.); }`), spirit, added)); q.position.set(0.4, 0.2, front ? 0.05 : -0.045); q.renderOrder = front ? 23 : 22; q.frustumCulled = false; sword.add(q); };
  spirited(false); spirited(true);
  /** The same light, faintly, around its hands. */
  const palms = arms.map(a => { const q = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), custom(VERTEX, /* glsl */`uniform float uPower; in vec2 vUv; void main() { float k = max(0., 1. - length(vUv)); o = vec4(vec3(.25, .9, .95)*k*k*.6*uPower, 1.); }`, spirit, added)); q.renderOrder = 22; q.frustumCulled = false; q.rotation.x = -THREE.MathUtils.degToRad(40); haunted.add(q); return { ...a, light: q }; });

  const knives = Object.fromEntries((Object.keys(S.KNIVES) as S.KnifeId[]).map(id => { const g = new THREE.Group(); table.add(g); thing(S.KNIVES[id].shape(), {}, g); g.visible = false; return [id, g]; })) as Record<S.KnifeId, THREE.Group>;

  // ---- a round ----
  interface Piece { group: THREE.Group; age: number; /** Runs until it returns true. */ move: (piece: Piece, step: number) => boolean }
  interface Berry { group: THREE.Group; guide: THREE.Group; x: number; size: number; /** Cuts made, and cuts asked for. */ cut: number; asked: number; taps: number; drop: number; hit: number; slices: THREE.Group[]; gone: boolean }
  let level = 0, berries: Berry[] = [], pieces: Piece[] = [], inBowl: THREE.Group[] = [], strikes: { at: Berry[]; cut: number }[] = [], strike: { at: Berry[]; cut: number; t: number; done: boolean } | null = null;
  let clock = 0, over = false, endAt = 0, taps: number[] = [], beats: boolean[] = [], made = 0, bowlTime = 9, bowlOut = false, wait = 0, jolt = 0, happy = 9, pauseGhost = 0;
  const knife = new THREE.Vector3(0, 1.2, 0.2);
  /** Where the leafy end of a berry is, from the board's middle toward the back, and how far it is raised: a berry lies on its side with its point down. */
  const Z0 = 0.13, TILT = 0.36, LYING = -Math.PI / 2 + TILT, HIGH = S.restsAt(TILT);
  /** A height on the berry's own axis, on the table. */
  const zOf = (b: Berry, y: number) => -Z0 - y * b.size * Math.cos(TILT), yOf = (b: Berry, y: number) => high(b) + y * b.size * Math.sin(TILT);
  const ghostly = () => LEVELS[level]!.id === 'ghost';

  function berry(i: number, delay: number): Berry {
    const size = [0.56, 0.52, 0.55][(i + made) % 3]!, x = S.PLATE.x - 0.5 + i * 0.5, group = thing(S.LEFT()[0]!), guide = new THREE.Group(); table.add(guide);
    for (const g of S.GUIDES()) thing(g, { paint: glow, outline: null, shade: null }, guide);
    return { group, guide, x, size, cut: 0, asked: 0, taps: 0, drop: -delay, hit: 0, slices: [], gone: false };
  }
  function clear() {
    for (const b of berries) { table.remove(b.group, b.guide); for (const s of b.slices) table.remove(s); }
    for (const p of pieces) p.group.removeFromParent();
    berries = []; pieces = []; strikes = []; strike = null;
  }
  function empty() { for (const s of inBowl) s.removeFromParent(); inBowl = []; coming = 0; over = false; taps = []; beats = []; bowlOut = false; wait = 0; }
  function round() {
    const used = inBowl.length > 0;
    clear(); empty(); if (used) bowlTime = 0;
    berries = Array.from({ length: BERRIES }, (_, i) => berry(i, 0.09 * i + (ghostly() ? 0.25 : 0.1)));
    changed();
  }

  /** Takes the next piece off a berry. */
  function slice(b: Berry) {
    const k = b.cut, size = b.size;
    if (k > 2) return;
    b.cut++; b.hit = 1; jolt = 1;
    const p = thing(S.PIECES()[k]!), y0 = S.middleOf(k), start = new THREE.Vector3(b.x, yOf(b, y0), zOf(b, y0));
    p.scale.setScalar(size); p.position.copy(start); p.rotation.set(LYING, 0, 0);
    if (k === 0) {
      // The leaves fly off to the back, into the grass.
      const vx = -1.5 + Math.random() * 0.5, turn = Math.random() * 6 - 3;
      pieces.push({ group: p, age: 0, move: q => { const t = q.age; p.position.set(start.x + vx * t, start.y + 1.5 * t - 3.4 * t * t, start.z - 1.5 * t); p.rotation.set(LYING - 7 * t, turn * t, 0); p.scale.setScalar(size * clamp((0.85 - t) / 0.25)); return t > 0.85; } });
      for (const m of p.children) if ((m as THREE.Mesh).material === onBoard) m.visible = false;
    } else {
      b.slices.push(p);
      const lean = 0.72 + TILT + Math.random() * 0.12, zTo = start.z - (k === 1 ? 0.1 : 0.045), low = BOARD_TOP + (k === 1 ? 0.16 : 0.15) * (size / 0.54), roll = (Math.random() - 0.5) * 0.24;
      pieces.push({ group: p, age: 0, move: q => { const t = clamp(q.age / 0.16), e = 1 - (1 - t) ** 2; p.rotation.set(LYING - lean * e, 0, roll * e); p.position.set(start.x, mix(start.y, low, e), mix(start.z, zTo, e)); return t >= 1; } });
    }
    reshape(b.group, S.LEFT()[b.cut]!);
    if (b.cut === 3) {
      // The point is measured from its own middle from now on, as the other pieces are.
      const y = S.middleOf(3); b.group.position.set(b.x, yOf(b, y), zOf(b, y)); reshape(b.group, S.PIECES()[3]!); b.group.rotation.set(LYING, 0, 0); b.group.scale.setScalar(size);
      b.slices.push(b.group); b.guide.visible = false; serve(b);
    }
    if (!calm) for (let i = 0; i < 5; i++) spray(new THREE.Vector3(b.x, yOf(b, S.CUTS[k]!) + 0.12, zOf(b, S.CUTS[k]!)), k === 0 ? leafShape : juiceShape, k === 0 ? 0.075 : 0.022 + Math.random() * 0.016);
  }
  const high = (b: Berry) => BOARD_TOP + HIGH * b.size;
  const juiceShape = S.juice(), leafShape = S.leaflet(), starShape = S.sparkle();
  function spray(at: THREE.Vector3, shape: THREE.BufferGeometry, size: number, paint: THREE.Material = shape === starShape ? glow : fill) {
    const g = thing(shape, { paint, outline: shape === starShape ? null : line, shade: null }), a = Math.random() * 6.28, out = shape === starShape ? 0.5 : 0.7 + Math.random() * 0.5, up = shape === starShape ? 0.9 + Math.random() * 0.7 : 1.3 + Math.random() * 0.8, fall = shape === starShape ? 0.8 : 4.6, life = shape === starShape ? 0.9 : 0.42;
    g.position.copy(at); g.scale.setScalar(size);
    pieces.push({ group: g, age: 0, move: p => { const t = p.age; g.position.set(at.x + Math.cos(a) * out * t, at.y + up * t - fall * t * t, at.z + Math.sin(a) * out * 0.6 * t); g.rotation.set(shape === starShape ? -0.6 : t * 9, 0, a + t * 3); g.scale.setScalar(size * clamp((life - t) / 0.2)); return t > life; } });
  }
  /** Once a berry is done, its slices hop into the bowl. */
  function serve(b: Berry) {
    b.slices.forEach((s, i) => hop(s, 0.3 + i * 0.085, b.size, i === 2));
    b.gone = true;
  }
  const SPOTS = Array.from({ length: 9 }, (_, i) => { const low = i < 6, a = low ? i * 1.047 + 0.3 : i * 2.09 + 0.6, r = low ? 0.2 : 0.1; return [Math.sin(a) * r, low ? 0.225 : 0.315, Math.cos(a) * r]; }) as [number, number, number][];
  let coming = 0;
  function hop(s: THREE.Group, delay: number, size: number, tip = false) {
    const n = coming++ % 9, [x, y, z] = SPOTS[n]!, to = new THREE.Vector3(x, y, z).add(BOWL_AT);
    let from: THREE.Vector3 | null = null, turn = new THREE.Quaternion();
    // They lie with their star up, leaning toward the middle and toward you.
    const rest = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, tip ? 1 : -1, 0), new THREE.Vector3(-x * 2.2, 1, 0.4 - z * 1.6).normalize());
    const spin = new THREE.Quaternion();
    pieces.push({ group: s, age: -delay, move: p => {
      if (p.age < 0) return false;
      if (!from) { from = s.position.clone(); turn = s.quaternion.clone(); for (const m of s.children) if ((m as THREE.Mesh).material === onBoard) (m as THREE.Mesh).visible = false; }
      const t = clamp(p.age / 0.4), e = ease(t);
      s.position.lerpVectors(from, to, e); s.position.y += Math.sin(Math.PI * t) * 0.55;
      s.quaternion.copy(turn).slerp(rest, e).premultiply(spin.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.sin(Math.PI * t) * 0.8));
      s.scale.setScalar(mix(size, size * 0.8, e));
      if (t < 1) return false;
      table.remove(s); bowl.add(s); s.position.sub(BOWL_AT); inBowl.push(s); plop(n, ghostly()); bowlHit = 1;
      return true;
    } });
  }
  let bowlHit = 0;

  const open = (b: Berry) => b.asked < 3 && b.drop > 0.12;
  /** An even beat: about as long since the last tap as between the two before it. The first tap always counts, and after a long pause the beat starts anew. The next dot glows for as long as this is true. */
  const LONGEST = 1.3;
  function onBeat() {
    const n = taps.length;
    if (n === 0) return true;
    const gap = clock - taps[n - 1]!, before = n > 1 ? taps[n - 1]! - taps[n - 2]! : LONGEST;
    return gap < LONGEST && (before >= LONGEST || gap / before > 0.68 && gap / before < 1.47);
  }
  function chop(b: Berry | null) {
    const { cuts, id } = LEVELS[level]!;
    if (over || !b) return;
    const all = id === 'long' || id === 'ghost', on = all ? berries.filter(open) : [b];
    if (all && on.length < BERRIES) return;
    const many = cuts[b.taps] ?? 1;
    for (let i = 0; i < many; i++) strikes.push({ at: on, cut: b.asked + i });
    for (const o of on) { o.asked += many; o.taps++; }
    if (id === 'ghost') return;
    beats.push(onBeat());
    taps.push(clock);
    sing(beats.length, beats.at(-1)!);
    changed();
  }
  // ---- each moment ----
  const HIT = 0.055, UP = 0.1;
  /** A chop of the haunted sword, in seconds: it drifts up, hangs there, drops, and stays down for a moment. */
  const HEAVE = { lift: 0.26, fall: 0.3, hit: 0.37, end: 0.44 } as const;
  function step(dt: number) {
    clock += dt;
    for (const p of [...pieces]) { p.age += dt; if (p.move(p, dt)) { pieces.splice(pieces.indexOf(p), 1); if (p.group.parent === table && !berries.some(b => b.slices.includes(p.group))) table.remove(p.group); } }
    // Berries drop onto the board. The ghost's come floating over from the crate.
    for (const [i, b] of berries.entries()) {
      b.drop += dt; b.hit = Math.max(0, b.hit - dt * 7);
      if (b.gone) continue;
      const t = clamp(b.drop / (ghostly() ? 0.55 : 0.3)), y = high(b); b.group.visible = b.drop > 0;
      if (ghostly()) { const e = ease(t); b.group.position.set(mix(CRATE[0], b.x, e), mix(CRATE[1] + 0.7, y, e) + Math.sin(Math.PI * t) * 0.75, mix(CRATE[2], 0, e) - Z0); b.group.rotation.set(LYING + (1 - e) * 3, 0, (1 - e) * 4); }
      else { const bounce = t < 1 ? 0 : Math.max(0, Math.sin(clamp((b.drop - 0.3) / 0.16) * Math.PI)) * 0.06; b.group.position.set(b.x, mix(y + 1.3, y, t * t) + bounce, -Z0); b.group.rotation.set(LYING, 0, (1 - t) * (i - 1) * 0.6); }
      const squash = 1 - b.hit * 0.06; b.group.scale.set(b.size * (2 - squash), b.size, b.size * squash);
      const { id } = LEVELS[level]!;
      // A line for every cut that the next tap makes.
      b.guide.visible = b.drop > 0.4 && b.cut === b.asked && b.cut < 3 && id !== 'ghost'; b.guide.children.forEach((g, n) => { g.visible = n >= b.cut && n < b.cut + (LEVELS[level]!.cuts[b.taps] ?? 1); }); b.guide.position.copy(b.group.position); b.guide.rotation.copy(b.group.rotation); b.guide.scale.setScalar(b.size * (1 + 0.035 * Math.sin(clock * 5)));
    }
    // The knife waits over the berry you would cut next, and comes down at once when you tap.
    const { id } = LEVELS[level]!, all = id === 'long' || id === 'ghost', k = knives[id === 'ghost' ? 'long' : id];
    if (!strike && strikes.length) strike = { ...strikes.shift()!, t: 0, done: false };
    const aim = strike ? strike.at[0]! : berries.length && !over ? pointed() : null;
    let down = 0;
    if (strike) {
      strike.t += dt;
      const fast = ghostly() ? HEAVE.hit / HIT : strikes.length > 1 ? 0.8 : 1;
      if (!strike.done && strike.t >= HIT * fast) { strike.done = true; for (const b of strike.at) slice(b); tok(ghostly()); }
      down = strike.t < HIT * fast ? strike.t / (HIT * fast) : 1 - clamp((strike.t - HIT * fast) / UP) * (strikes.length ? 0.55 : 1);
    }
    const reach = all ? S.PLATE.x + 0.55 : (aim?.x ?? S.PLATE.x + 0.78) + (id === 'flint' ? 0.03 : 0.08), cutZ = zOf(aim ?? { size: 0.54 } as Berry, S.CUTS[Math.min(2, strike ? strike.cut : aim?.asked ?? 0)]!);
    const goal = aim ? new THREE.Vector3(reach, 0, cutZ) : new THREE.Vector3(S.PLATE.x + (all ? 0.62 : 0.28), 0, 0.42), quick = 1 - Math.exp(-dt * (strike ? 60 : 16));
    knife.x += (goal.x - knife.x) * quick; knife.z += (goal.z - knife.z) * quick;
    const lift = aim ? 0.5 + 0.012 * Math.sin(clock * 3) : 0.02; knife.y += (lift - knife.y) * (1 - Math.exp(-dt * 14));
    k.position.set(knife.x, BOARD_TOP + mix(knife.y, 0.004, down), knife.z);
    // At rest it lies flat on the board.
    lie += ((aim ? 0 : 1) - lie) * (1 - Math.exp(-dt * 14));
    k.rotation.set(mix(TILT * (0.4 + 0.6 * down), -1.35, lie), mix(0, 0.12, lie), mix(-0.2 * (1 - down) * (all ? 0.4 : 1), 0, lie), 'YXZ');
    if (ghostly()) wield(dt, cutZ);
    if (strike && strike.t >= (ghostly() ? HEAVE.end : HIT + UP * (strikes.length ? 0.45 : 0.75))) strike = null;
    jolt = Math.max(0, jolt - dt * 9); plate.position.y = S.TOP + S.PLATE.thick / 2 + 0.014 - Math.sin(jolt * Math.PI) * 0.006;
    // The bowl slides in empty, and out when it is full.
    bowlTime += dt; bowlHit = Math.max(0, bowlHit - dt * 6);
    const come = bowlOut ? ease(clamp(bowlTime / 0.4)) : 1 - ease(clamp(bowlTime / 0.35)), cheer = over ? Math.max(0, Math.sin((clock - endAt) * 9)) * Math.exp(-(clock - endAt) * 3.2) * 0.14 : 0;
    bowl.position.copy(BOWL_AT); bowl.position.x += come * 2.6; bowl.position.y += Math.sin(Math.PI * come) * 0.35 + cheer; bowl.scale.set(1 + bowlHit * 0.025, 1 - bowlHit * 0.04, 1 + bowlHit * 0.025); bowl.visible = come < 0.999;
    fine += ((over && steadyHands() ? 1 : 0) - fine) * (1 - Math.exp(-dt * (over ? 5 : 14)));
    rays.visible = shineOver.visible = fine > 0.01; shines.uFine.value = fine * (calm ? 1 : 0.9 + 0.1 * Math.sin(clock * 3)); if (!calm) shines.uTurn.value = clock * 0.22;
    if (over && fine > 0.4 && !calm && clock > nextStar) { nextStar = clock + 0.13; twinkle(); }
    // A round ends when everything lies in the bowl.
    const ready = berries.length > 0 && inBowl.length >= BERRIES * 3 && !pieces.some(p => berries.some(b => b.slices.includes(p.group)));
    if (!ghostly()) { if (ready && !over) finish(); }
    else {
      pauseGhost -= dt;
      if (ready && !wait) { wait = clock + 0.7; made++; cheerGhost = 0; on.done(false); changed(); if (!calm) for (let i = 0; i < 5; i++) spray(BOWL_AT.clone().add(new THREE.Vector3(0, 0.4, 0.1)), starShape, 0.04); }
      if (wait && clock > wait) { if (!bowlOut) { bowlOut = true; bowlTime = 0; } else if (bowlTime > 0.45) { wait = 0; clear(); empty(); bowlOut = false; bowlTime = 0; pauseGhost = 0.7; changed(); on.hungry(); } }
      if (!wait && pauseGhost < 0 && !strikes.length && !strike && happy > 1.8 && berries.every(b => b.drop > 0.8 && b.asked === 0)) chop(berries[0]!);
      haunt();
    }
  }
  let lie = 0;
  /** How high the sword hangs: 0 on the board, 1 all the way up. `from` is where this chop began. */
  let swing = 0.86, from = 0.86, cutAt = 0, cheerGhost = 9;
  const READY = 0.86, way = new THREE.Vector3(), UPWARD = new THREE.Vector3(0, 1, 0);
  function wield(dt: number, z: number) {
    happy += dt; cheerGhost += dt;
    // The sword goes about its work alone. While it waits it drifts, as if on water.
    if (strike) {
      const t = strike.t; if (t <= dt * 1.5) from = swing;
      swing = t < HEAVE.lift ? mix(from, 1, ease(t / HEAVE.lift)) : t < HEAVE.fall ? 1 : t < HEAVE.hit ? 1 - ((t - HEAVE.fall) / (HEAVE.hit - HEAVE.fall)) ** 2 : 0;
    } else swing += (READY - swing) * (1 - Math.exp(-dt * 4));
    cutAt += (z - cutAt) * (1 - Math.exp(-dt * 16));
    const loose = swing * swing;
    sword.position.set(-0.93 + 0.035 * loose * Math.sin(clock * 1.1), BOARD_TOP + 0.004 + 0.62 * swing + 0.03 * loose * Math.sin(clock * 1.7), cutAt + 0.03 * loose * Math.sin(clock * 0.9 + 1));
    sword.rotation.set(TILT * (1 - 0.6 * swing) + 0.07 * loose * Math.sin(clock * 1.3), 0.04 * loose * Math.sin(clock * 0.8), 0.17 * swing + 0.035 * loose * Math.sin(clock * 1.5 + 2));
    spirit.uTime.value = clock; spirit.uPower.value = (1 + 0.1 * Math.sin(clock * 2.3)) * (0.5 + 0.5 * swing) + 0.2 * jolt; // Softer on the board, so that the slices keep their color.
    // The ghost never follows the cuts. It floats, and its arms sweep slowly over the table, one a little behind the other.
    const beat = clock * 1.45, waves = happy < 1.8 ? ease(clamp(happy / 0.35)) * ease(clamp((1.8 - happy) / 0.45)) : 0, cheers = cheerGhost < 1.6 ? Math.sin(cheerGhost / 1.6 * Math.PI) ** 2 : 0;
    spook.position.set(GHOST.x + 0.07 * Math.sin(beat * 0.5), GHOST.y + 0.035 * Math.sin(clock * 1.2) + 0.05 * cheers, GHOST.z);
    spook.rotation.set(-0.24, 0.1 * Math.sin(beat * 0.5 + 0.4), 0.045 * Math.sin(beat * 0.5)); spook.scale.setScalar(1.12); spook.updateMatrix();
    for (const { side, group, light } of palms) {
      const p = beat - (side > 0 ? 0 : 0.7);
      way.set(side * 0.66 + 0.4 * Math.sin(p), -0.12 + 0.2 * Math.cos(p) + 0.75 * cheers, 0.78);
      // To say hello, it waves with one hand.
      if (side < 0 && waves) way.lerp(new THREE.Vector3(-0.75 + 0.3 * Math.sin(happy * 9), 0.95, 0.35), waves);
      group.quaternion.setFromUnitVectors(UPWARD, way.normalize());
      light.position.copy(way).multiplyScalar(0.2).add(group.position).applyMatrix4(spook.matrix);
    }
  }
  function haunt() {
    flames.forEach((f, i) => { const s = 1 + 0.12 * Math.sin(clock * 11 + i * 2) + 0.07 * Math.sin(clock * 23 + i); f.scale.set(1, s, 1); });
  }

  const steadyHands = () => LEVELS[level]!.all > 0 && beats.length === LEVELS[level]!.all && beats.filter(Boolean).length >= beats.length * 0.85;
  function finish() {
    over = true; endAt = clock;
    if (!calm) for (let i = 0; i < 12; i++) spray(BOWL_AT.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.4, 0.1)), starShape, 0.04 + Math.random() * 0.035);
    (steadyHands() ? [784, 988, 1175, 1568, 1976] : [784, 988, 1175]).forEach((p, i) => note(p, 0.5 + i * 0.08, 0.05, 0.05 + i * 0.08));
    on.done(steadyHands()); changed();
  }

  /** The berry that the mouse is on, or the first one that is left. */
  let hover = 0;
  const pointed = () => { const b = berries[hover]; return b && open(b) ? b : berries.find(open) ?? null; };
  function setLevel(n: number) { level = n; made = 0; haunted.visible = ghostly(); for (const id of Object.keys(knives) as S.KnifeId[]) knives[id].visible = LEVELS[n]!.id === id; knife.set(0.5, 1.5, 0.3); changed(); }
  setLevel(rest);
  const lampAt = (x: number, high: number, z: number, wide: number, color: Lamp['color']): Lamp => { const v = new THREE.Vector3(x, high, z).applyMatrix4(table.matrixWorld); return { x: v.x, y: v.y, z: v.z, wide, color }; };
  return {
    group: table, step, chop: (i: number) => chop(berries[i] ?? null), round, setLevel,
    /** Whoever works here hears what happens. null: nobody does, and the board is cleared. */
    listen(to: TableEvents | null) { used = to !== null; on = to ?? { changed() {}, done() {}, hungry() {} }; if (!to) { clear(); empty(); setLevel(rest); } },
    clear() { clear(); empty(); changed(); },
    point(i: number) { hover = i; },
    /** The ghost waves. */
    greet() { happy = 0; note(880, 0.12, 0.05); note(1174, 0.16, 0.05, 0.09); if (!calm) for (let i = 0; i < 6; i++) spray(spook.position.clone().add(new THREE.Vector3(0, 0.2, 0.3)), starShape, 0.045); },
    /** Where a berry that can still be cut lies in the world, or null. */
    berryAt(i: number) { const b = berries[i]; return b && open(b) ? table.localToWorld(new THREE.Vector3(b.x, BOARD_TOP + 0.15, 0)) : null; },
    ghostAt: () => table.localToWorld(spook.position.clone()),
    /** Warm and even over the board, so that berries stay red at night, with blue around it where it is haunted. */
    lamps(): Lamp[] { table.updateMatrixWorld(); return used ? [lampAt(-0.1, 1.3, 0.25, 1.9, [0.62, 0.5, 0.4]), ...(ghostly() ? [...(on_ ? [] : [lampAt(LANTERN[0] - 0.1, 0.8, LANTERN[2] + 0.2, 0.7, LAMPLIGHT.blue)]), lampAt(GHOST.x, 1.7, GHOST.z - 0.35, 0.8, [0.3, 0.75, 0.85])] : [])] : []; },
    get state() { return { level, over, made, busy: berries.length > 0, ghost: ghostly(), beats: beats as readonly boolean[], taps: taps.length, onBeat: berries.some(open) && onBeat(), fine: over && steadyHands() }; },
  };
}
