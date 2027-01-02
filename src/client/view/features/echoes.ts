// A ghost of someone steps out of them and strikes, whenever something of theirs acts for free (rules/features/echoes.ts): their own figure in their own clothes, with the weapon's own swing, made of light.
// A new weapon, outfit or move needs nothing here. The more there are, the fainter each gets, and beyond COUNT.most a strike joins them as one more cut through the air.
import { TRICKS } from '../../../rules/element-tricks';
import { standing as shadows } from '../../tricks';
import { TANK } from '../../../rules/tank-trial';
import * as THREE from 'three';
import type { EchoNews } from '../../../rules/features/echoes';
import { ECHO } from '../../../rules/features/echoes';
import { CLONE, cloneBlow, cloneReach, shoots } from '../../../rules/features/bosses/clones';
import { isWeapon, kinOf, moveIn, WEAPONS, type WeaponName } from '../../../rules/features/combat';
import { clamp, mix, out3, smooth } from '../../../rules/numbers';
import { kindOf } from '../../../rules/features/kinds';
import { fightOf } from '../../fight';
import type { Game, Person, Pose } from '../../game';
import { LOOK } from '../../pack/look';
import { knobsFor, tuned } from '../../tune';
import { custom, MOST_PARTS, PERSON } from '../ink';
import type { Piece } from '../joined';
import { aboveYou } from '../mountain/ground';
import { freeFist, onBlade, PeopleView, tipOf } from '../people';
import { tintOf } from '../wind/looks';
import { airOf } from '../wind/wind';
import { COPIES, facesFrom, wayFrom } from '../../../rules/features/daggers';
import { cameBy, goneAt, isThere, whereIs } from '../../../rules/features/sent';
import { msOf, type Swing } from '../../fight';
import { MIDNIGHT, MIDNIGHT_AIR } from './midnight';
import { NIGHTGLASS } from '../../makings/nightglass';
import { sentOf } from '../../sent';
import { DANCE, daggersEased } from '../moves/dagger-dance';
import { HealthBar } from './health-bar';
import { BlowSparks } from './blow-sparks';
import { FACING, poseOf, soloOf, type Solo, type Stance } from './combat';
import type { FeatureView, Scene } from './scene';
import { actor, others, share } from '../../others';

const LIGHT = tuned('echo_shell', 'Ghosts: how they look', { solid: 0.8, edge: 1, glow: 0.6, mist: 0.55, shimmer: 0.35, own: 0.08, element: 0, trail: 0.8, thin: 0.05 }, { solid: ['How solid they are', 0, 1], edge: ['How bright the edge is', 0, 1], glow: ['Glow around them', 0, 1], mist: ['How much they fade toward the feet', 0, 1], shimmer: ['Light that drifts up through them', 0, 1], own: ['Colors of your own clothes', 0, 1], element: ['Color of the element, beyond the edge', 0, 1], trail: ['Trail of the weapon', 0, 1.5], thin: ['How much fainter with each one more', 0, 0.6] });
const COUNT = tuned('echo_shell', 'Ghosts: how many and where', { most: 6, apart: 1.15, out: 2.4, beside: 0.95, holds: 380, fades: 420 }, { most: ['Most at once, for each person', 1, 12], apart: ['How far apart they stand', 0, 1.6], out: ['How far they step away from you', 0.3, 5], beside: ['How far to the side one stands that swings along with you', 0.4, 2], holds: ['How long they stay after the strike, ms', 0, 1000], fades: ['Time to dissolve, ms', 40, 900] });
knobsFor('echo_shell', 'Ghosts: when they strike', ECHO, { lead: ['Time until they strike, ms', 80, 600], gap: ['Time between two of them, ms', 0, 300], most: ['Longest wait, ms', 0, 1500], shows: ['For trying: ghosts for each strike', 1, 20], draws: ['How much slower than yours they swing, times', 1, 3], slows: ['How fast they move on after the strike', 0.1, 1] });

/** All are moonlight, whatever the element, or fire is lost on a path and life on grass. The element is in the edge, the trail and the sparks. */
const PALE = { body: new THREE.Color('#78b4ff'), light: new THREE.Color('#eef8ff'), sparks: ['#ffffff', '#dcebff', '#a9c9f5', '#86a8dc'].map(c => new THREE.Color(c)) };
/** Somebody's shadow: nearly black inside, then violet, and light pink where it frays at the edge, solid and close to the ground. holds, fades: how long it stays, in milliseconds. There is only one. It stays beside whom it strikes, and strikes again from there. */
const DARK = tuned('shadow_patch', 'Your shadow that strikes along', { solid: 1, faint: 0.94, edge: 1, wisps: 0.75, mist: 0.35, holds: 1100, fades: 320, brief: 140, from: 1.1, out: 1.25, aside: 1.5 }, { brief: ['One for a single hit: how long it stays, ms', 0, 800], from: ['One for a single hit: from how far away it comes', 0, 3], aside: ['How far around its target from you, in turns', 0.7, 3.1], out: ['How far from its target it stands', 0.5, 4], solid: ['How solid it is with all stacks', 0, 1], faint: ['How solid it is with few stacks', 0, 1], edge: ['How bright its edge is', 0, 1], wisps: ['Pink wisps around it', 0, 1], mist: ['How much it fades toward the feet', 0, 1], holds: ['How long it stays after the strike, ms', 0, 3000], fades: ['How long it takes to go, ms', 50, 1000] });
const NIGHT = { body: new THREE.Color('#150a2c'), middle: new THREE.Color('#7a2bb4'), light: new THREE.Color('#f0a6f2') };
/** The figure that the Nightglass Daggers send out, made of their glass. */
const GLASS = tuned('nightglass_daggers', 'The figure that copies you', { solid: 0.86, edge: 1, mist: 0.3, glow: 0.3, trail: 0.8, fades: 380 }, { solid: ['How solid it is', 0, 1], edge: ['How bright its edge is', 0, 1], mist: ['How much it fades toward the feet', 0, 1], glow: ['Glow around it', 0, 1], trail: ['Trail of its blades', 0, 1.5], fades: ['How long it takes to go, ms', 50, 1500] });
const DUSK = { body: new THREE.Color(NIGHTGLASS.GLASS), light: new THREE.Color(NIGHTGLASS.EDGE) };
/** A pose on its way from one to another. What only one of them has begins at nothing. */
const between = (a: unknown, b: unknown, t: number): unknown => {
  if (typeof b === 'number' || b === undefined && typeof a === 'number') return mix(typeof a === 'number' ? a : 0, (b as number | undefined) ?? 0, t);
  if (Array.isArray(b)) return b.map((v, i) => between(Array.isArray(a) ? a[i] : undefined, v, t));
  if (b && typeof b === 'object') return Object.fromEntries(Object.entries(b).map(([key, v]) => [key, between((a as Record<string, unknown> | null | undefined)?.[key], v, t)]));
  return b;
};
const BODY = new THREE.Color();
/** Where they stand around whom they strike, one after the other, as turns of COUNT.apart. Never in line with you, where you would hide them. */
const PLACES = [1, -1, 2, -2, 3, -3, 1.5, -1.5, 2.5, -2.5, 0.5, -0.5];
/** An off-hand or a pendant is thrown with the free hand: drawn back, and out. */
const DRAWN: Stance = [0.6, -0.08, 1, 0.5, 0.5, 0, 1, -0.8, 0], THROWN: Stance = [-0.55, 0.24, 1.8, -0.9, 0.4, -0.3, 1, 0.9, 0];
const throws: Pick<Solo, 'contact' | 'pose'> = { contact: 170, pose(ms, turn) { const t = ms < 90 ? 0 : out3(clamp((ms - 90) / 80)); return poseOf(DRAWN.map((v, i) => mix(v!, THROWN[i]!, t)) as unknown as Stance, null, turn); } };

const SAME = /* glsl */`uniform float uGone, uFloor; float grain(vec3 p) { vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
#define H(a) fract(sin(dot(i + a, vec3(127.1, 311.7, 74.7)))*43758.5453)
  return mix(mix(mix(H(vec3(0,0,0)), H(vec3(1,0,0)), f.x), mix(H(vec3(0,1,0)), H(vec3(1,1,0)), f.x), f.y), mix(mix(H(vec3(0,0,1)), H(vec3(1,0,1)), f.x), mix(H(vec3(0,1,1)), H(vec3(1,1,1)), f.x), f.y), f.z); }
// It dissolves from its feet up, in soft flakes.
float atLeast(vec3 at) { return clamp((at.y - uFloor)/1.5, 0., 1.)*.45 + .02 - uGone*1.05; }
// The flakes are only worked out where they can matter: not before it dissolves, and not where nothing of it can be gone yet.
float left(vec3 at) { return uGone < .001 ? 1. : grain(at*vec3(9., 6., 9.))*.55 + atLeast(at); }
bool isGone(vec3 at) { return atLeast(at) < 0. && left(at) < 0.; }`;
const VERTEX = /* glsl */`in vec3 color; out vec3 vColor, vNormal, vAt; void main() { mat4 place = PLACE; vColor = color; vNormal = mat3(place)*normal; vec4 w = place*vec4(position, 1.); vAt = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
/** Never over a person, so whoever it belongs to is always the clearest one. */
const BEHIND = { transparent: true, stencilWrite: true, stencilRef: PERSON, stencilFuncMask: PERSON, stencilWriteMask: 0, stencilFunc: THREE.NotEqualStencilFunc, defines: { PARTS: MOST_PARTS } } as const;
/** First only how near each one is, and then the light of the nearest. So neither their own arms nor other ghosts shine through, and many never add up to white. */
const near = () => custom(VERTEX, /* glsl */`in vec3 vAt; ${SAME} void main() { if (isGone(vAt)) discard; o = vec4(0.); }`, { uParts: { value: null }, uGone: { value: 0 }, uFloor: { value: 0 } }, { ...BEHIND, colorWrite: false, depthWrite: true });
const light = () => custom(VERTEX, /* glsl */`in vec3 vColor, vNormal, vAt; uniform vec3 uBody, uMiddle, uLight, uEye; uniform float uNight, uShow, uSolid, uEdge, uOwn, uFlash, uWisp, uShimmer, uClock; ${SAME}
void main() { float rest = left(vAt); if (rest < 0.) discard; vec3 n = normalize(vNormal); float turned = 1. - abs(dot(n, uEye)), edge = smoothstep(.55, .85, turned), lit = smoothstep(-.03, .08, dot(n, uToSun));
  float tone = dot(vColor, vec3(.3, .55, .15)); vec3 c = mix(uBody*mix(.78, 1.08, lit)*mix(.86, 1.15, smoothstep(.05, .6, tone)), mix(vColor, uBody, .25)*mix(.75, 1.1, lit), uOwn);
  float flakes = (1. - smoothstep(0., .12, rest))*step(.001, uGone); edge = max(edge*uEdge, flakes); c = mix(mix(c, uLight, edge), uLight, uFlash);
  // A shadow goes from black over violet to pink, by how far the shape turns away, and tongues of it rise along the edge.
  if (uNight > 0.) { float tongues = grain(vec3(vAt.x*5., vAt.y*3.2 - uClock*1.5, vAt.z*5.)), out_ = turned + (tongues - .5)*.42; vec3 dark = mix(uBody*mix(.75, 1.2, lit), uMiddle, smoothstep(.45, .85, out_)*uEdge); c = mix(mix(dark, uLight, max(smoothstep(.82, 1.08, out_)*uEdge*.85, flakes*.7)), uLight, uFlash); edge = flakes; }
  // Soft light drifts up through it, and toward its feet it is only mist.
  float high = vAt.y - uFloor, drift = uShimmer > 0. ? smoothstep(.45, .8, grain(vec3(vAt.x*3., high*2.2 - uClock*1.6, vAt.z*3.))) : 0.; c = mix(c, uLight, drift*uShimmer);
  o = vec4(screen(c), uShow*mix(1., smoothstep(-.1, .75, high), uWisp)*max(mix(uSolid, 1., max(edge*.9, drift*uShimmer*.5)), uFlash*.8)); }`,
  { uParts: { value: null }, uGone: { value: 0 }, uFloor: { value: 0 }, uWisp: { value: 0 }, uShimmer: { value: 0 }, uClock: { value: 0 }, uShow: { value: 0 }, uFlash: { value: 0 }, uSolid: { value: 0 }, uEdge: { value: 0 }, uOwn: { value: 0 }, uNight: { value: 0 }, uMiddle: { value: NIGHT.middle }, uBody: { value: new THREE.Color() }, uLight: { value: new THREE.Color() }, uEye: { value: new THREE.Vector3(0, 0, 1) } }, { ...BEHIND, depthWrite: false, depthFunc: THREE.LessEqualDepth });

/** Around a shadow, its own shape once more, a little bigger and drawn from behind: it frays into tongues that rise. Violet close to it, and light pink outside. */
const fray = (far: number, color: THREE.Color, thick: number) => custom(/* glsl */`in vec3 color; out vec3 vAt; out float vOut; uniform float uWisps, uClock; ${SAME}
void main() { mat4 place = PLACE; vec4 w = place*vec4(position, 1.); vec3 n = normalize(mat3(place)*normal); float tongue = grain(vec3(w.x*5., w.y*3. - uClock*1.6, w.z*5.)); vOut = tongue; w.xyz += (n*(.1 + 1.3*tongue*tongue) + vec3(0., 2.2*tongue*tongue*tongue, 0.))*uWisps*${far.toFixed(3)}; vAt = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
/* glsl */`in vec3 vAt; in float vOut; uniform vec3 uBody; uniform float uShow, uClock; ${SAME}
void main() { if (isGone(vAt)) discard; float holes = grain(vec3(vAt.x*8., vAt.y*5. - uClock*2.2, vAt.z*8.)); float a = smoothstep(.28, .62, holes*.75 + vOut*.45)*${thick.toFixed(2)}*uShow; if (a < .01) discard; o = vec4(screen(uBody), a); }`,
  { uParts: { value: null }, uGone: { value: 0 }, uFloor: { value: 0 }, uClock: { value: 0 }, uWisps: { value: 0 }, uShow: { value: 0 }, uBody: { value: color } }, { ...BEHIND, side: THREE.BackSide, depthWrite: false });

/** The light around one, on a sheet that faces the camera: softer the further it is from the body or the blade. Ends are given along the sheet. */
const HALO = 3.4;
const halo = () => custom(/* glsl */`out vec2 vOn; void main() { vOn = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }`, /* glsl */`in vec2 vOn; uniform vec2 uFeet, uHead, uHand, uTip; uniform vec3 uBody; uniform float uShow;
float off(vec2 a, vec2 b) { vec2 l = b - a, p = vOn - a; return length(p - l*clamp(dot(p, l)/max(dot(l, l), 1e-5), 0., 1.)); }
void main() { float body = 1. - smoothstep(.12, .95, off(uFeet, uHead)), blade = 1. - smoothstep(.02, .42, off(uHand, uTip)), a = max(body*body, blade*blade*.8); if (a*uShow < .004) discard; o = vec4(screen(uBody), a*uShow); }`,
  { uFeet: { value: new THREE.Vector2() }, uHead: { value: new THREE.Vector2() }, uHand: { value: new THREE.Vector2() }, uTip: { value: new THREE.Vector2() }, uBody: { value: new THREE.Color() }, uShow: { value: 0 } }, { ...BEHIND, depthWrite: false });
const SHEET = new THREE.PlaneGeometry(HALO, HALO);

/** How the daggers' figure waits. */
const easedAt = (now: number): Pose => { const { stance, blade, hop, more } = daggersEased(now); return poseOf(stance, blade, 0, 0, hop, more ?? null); };
/** All parts of someone as one shape, made once for each outfit and weapon. */
function joined(pieces: readonly Piece[]): THREE.BufferGeometry {
  const all = new THREE.BufferGeometry(), counts = pieces.map(p => p.shape.getAttribute('position').count), count = counts.reduce((a, b) => a + b, 0), index: number[] = [], part = new Float32Array(count);
  for (const name of ['position', 'normal', 'color']) {
    const to = new Float32Array(count * 3).fill(name === 'color' ? 0.8 : 0); let at = 0;
    pieces.forEach(({ shape }, i) => { const from = shape.getAttribute(name) as THREE.BufferAttribute | undefined; if (from) for (let k = 0; k < counts[i]!; k++) { to[(at + k) * 3] = from.getX(k); to[(at + k) * 3 + 1] = from.getY(k); to[(at + k) * 3 + 2] = from.getZ(k); } at += counts[i]!; });
    all.setAttribute(name, new THREE.BufferAttribute(to, 3));
  }
  let at = 0;
  pieces.forEach(({ shape }, i) => { const own = shape.index, many = own?.count ?? counts[i]!; for (let k = 0; k < many; k++) index.push((own ? own.getX(k) : k) + at); part.fill(i, at, at + counts[i]!); at += counts[i]!; });
  all.setAttribute('aPart', new THREE.BufferAttribute(part, 1)); all.setIndex(index);
  return all;
}
/** The same shape with far fewer corners, for the frayed edge of a shadow, where nobody sees small things: all corners of a part that lie in the same small cube become one. cube: in the units that people are drawn in, about 23 from foot to shoulder. It uses the corners of the whole shape, so it takes hardly any memory. */
function roughOf(all: THREE.BufferGeometry, cube = 1.6): THREE.BufferGeometry {
  const at = all.getAttribute('position'), part = all.getAttribute('aPart'), from = all.index!, first = new Map<number, number>(), to = new Uint32Array(at.count), index: number[] = [];
  for (let i = 0; i < at.count; i++) { const key = [at.getX(i), at.getY(i), at.getZ(i)].reduce((k, v) => k * 1024 + Math.round(v / cube) + 512, part.getX(i)); let one = first.get(key); if (one === undefined) first.set(key, one = i); to[i] = one; }
  for (let i = 0; i < from.count; i += 3) { const a = to[from.getX(i)]!, b = to[from.getX(i + 1)]!, c = to[from.getX(i + 2)]!; if (a !== b && b !== c && c !== a) index.push(a, b, c); }
  const rough = new THREE.BufferGeometry(); for (const name of ['position', 'normal', 'color', 'aPart']) rough.setAttribute(name, all.getAttribute(name)); rough.setIndex(index);
  all.addEventListener('dispose', () => rough.dispose());
  return rough;
}
const ROUGH = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
const rough = (all: THREE.BufferGeometry) => ROUGH.get(all) ?? ROUGH.set(all, roughOf(all)).get(all)!;
/** Someone's figure, which is put into the pose of each of their ghosts in turn. */
class Double {
  private readonly view = new PeopleView(document.createElement('div'), {});
  private shapes: { from: readonly THREE.BufferGeometry[]; all: THREE.BufferGeometry }[] = [];
  shape(owner: Person, weapon: string | null, pose: Pose, shield: boolean, /** How far along its steps it is, if it runs. */ runs: number | null = null): { pieces: Piece[]; all: THREE.BufferGeometry } {
    const armed = weapon !== null && weapon !== 'fists';
    const as: Person = { ...owner, id: -1000 - owner.id, shown: { x: 0, z: 0, facing: 0 }, walking: false, lunge: null, hand: null, shows: null, off: null, empty: false, flash: 0, ethereal: false, holds: armed ? weapon as Person['holds'] : owner.holds, drawn: armed && pose.blade ? 1 : 0, shield: shield ? { up: 1, hit: 0 } : null, pose };
    const known = () => this.shapes.find(s => s.from.length === pieces.length && s.from.every((g, i) => g === pieces[i]!.shape));
    // The shape is made once for each outfit and weapon. After that only the places of its parts change.
    let pieces = this.view.posed(as, this.shapes.length > 0, runs), own = known();
    if (!own && this.shapes.length) { pieces = this.view.posed(as, false, runs); own = known(); }
    if (!own) { this.shapes.push(own = { from: pieces.map(p => p.shape), all: joined(pieces) }); if (this.shapes.length > 6) this.shapes.shift()!.all.dispose(); }
    return { pieces, all: own.all };
  }
  dispose() { for (const { all } of this.shapes) all.dispose(); }
}

interface Ghost { /** Only for a shadow: the one before it, from where it goes on, where it stands around its target, and where it was last. */ follows?: Ghost | undefined; way?: number; last?: { x: number; z: number }; news: EchoNews; at: number; place: number; /** How many were there before it. */ others: number; solo: Pick<Solo, 'contact' | 'pose'> & Partial<Solo>; from: { x: number; z: number } | null; struck: boolean; /** When it begins to dissolve, and how long that takes. */ ends: number; fades: number; joins: number; key: object; mesh: Mesh }
/** What one of them is drawn with. */
class Mesh {
  readonly group = new THREE.Group(); readonly places = new Float32Array(MOST_PARTS * 16);
  readonly near = near(); readonly light = light();
  private readonly both = [this.near, this.light].map((paint, i) => { const mesh = new THREE.Mesh(new THREE.BufferGeometry(), paint); paint.uniforms.uParts!.value = this.places; mesh.renderOrder = 2.8 + i / 10; mesh.frustumCulled = false; this.group.add(mesh); return mesh; });
  readonly halo = halo(); readonly sheet = new THREE.Mesh(SHEET, this.halo);
  readonly frays = [fray(0.2, NIGHT.light, 0.6), fray(0.1, NIGHT.middle, 0.9)].map((paint, i) => { const mesh = new THREE.Mesh(new THREE.BufferGeometry(), paint); paint.uniforms.uParts!.value = this.places; mesh.renderOrder = 2.76 + i / 100; mesh.frustumCulled = false; mesh.visible = false; this.group.add(mesh); return { paint, mesh }; });
  used = false;
  constructor() { this.sheet.renderOrder = 2.75; this.sheet.frustumCulled = false; this.group.add(this.sheet); }
  show(shape: THREE.BufferGeometry) { for (const mesh of this.both) mesh.geometry = shape; }
  dispose() { this.near.dispose(); this.light.dispose(); this.halo.dispose(); for (const { paint } of this.frays) paint.dispose(); }
}

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), wind = airOf(game), sparks = new BlowSparks(), doubles = new Map<number, Double>(), meshes: Mesh[] = [], ready = new Map<number, string>();
  let ghosts: Ghost[] = [], cuts: { at: number; news: EchoNews }[] = [], turn = 0;
  const tip = new THREE.Vector3(), hand = new THREE.Vector3(), eye = new THREE.Vector3(), back = new THREE.Quaternion();
  group.add(sparks.mesh);
  const doubleOf = (who: number) => doubles.get(who) ?? doubles.set(who, new Double()).get(who)!;
  const meshFor = () => { let mesh = meshes.find(m => !m.used); if (!mesh) { meshes.push(mesh = new Mesh()); group.add(mesh.group); } mesh.used = true; return mesh; };
  /** Shadows that stand there by themselves, for as long as they are in `fight.shades`. */
  interface Clone { mesh: Mesh; weapon: WeaponName; /** Which blow this is, and since when. */ blow: string; solo: Solo; /** The pose now, and the one that it goes over from since `at`. */ pose: Pose | null; from: Pose | null; at: number; key: object; struck: boolean; steps: number; bar: HealthBar }
  const loose = new Map<number, Clone>();
  const stand = (now: number, elapsed: number) => {
    const shades = TRICKS.on ? [...fight.shades, ...shadows(game, now)] : fight.shades;
    for (const [id, l] of loose) if (!shades.some(s => s.id === id)) { paintOf(l.mesh, NIGHT); l.mesh.used = false; l.mesh.group.visible = false; l.bar.mesh.removeFromParent(); l.bar.dispose(); loose.delete(id); }
    for (const s of shades) {
      const owner = game.people.get(s.of); if (!owner) continue;
      const weapon = s.weapon ?? (owner.holds && isWeapon(owner.holds) ? owner.holds : 'fists'), strikes = s.swing >= 0, blow = `${weapon} ${strikes ? s.move : 'rests'}`;
      let l = loose.get(s.id); if (!l) { loose.set(s.id, l = { mesh: meshFor(), weapon, blow: '', solo: soloOf(weapon, 0), pose: null, from: null, at: now, key: {}, struck: true, steps: s.id, bar: new HealthBar() }); group.add(l.bar.mesh); }
      const again = l.blow === blow && strikes && s.swing < 0.1 && l.struck;
      if (l.blow !== blow || again) {
        // One blow of a combo flows into the next by itself. Into the first and out of the last it goes over softly.
        const flows = strikes && s.move > 0 && l.weapon === weapon; l.from = flows ? null : l.pose; l.at = now; l.blow = blow; l.weapon = weapon; l.solo = soloOf(weapon, strikes ? s.move : 0); l.key = {}; l.struck = !strikes;
      }
      const { mesh, solo } = l, { lands } = cloneBlow(weapon, strikes ? s.move : 0);
      // It draws back in its own time, and goes through as fast as its person does.
      const ms = !strikes ? 0 : s.swing < lands ? solo.contact * (s.swing / lands) ** 1.6 : solo.contact + (s.swing - lands) * 1000 / CLONE.slower, goal = solo.pose(ms, 0), t = clamp((now - l.at) / (strikes ? 90 : 200)), own = l.from && t < 1 ? between({ ...l.from, turn: Math.atan2(Math.sin(l.from.turn ?? 0), Math.cos(l.from.turn ?? 0)) }, goal, smooth(t)) as Pose : goal;
      l.pose = own; l.steps += elapsed / 1000 * 17;
      const pose: Pose = { ...own, turn: s.facing + (own.turn ?? 0), lean: (own.lean ?? 0) + (s.dashes ? 0.45 : s.runs && !strikes ? 0.14 : 0) }, { pieces, all } = doubleOf(s.of).shape(owner, weapon, pose, false, s.runs || s.dashes ? l.steps : null), floor = aboveYou(s.x, s.z), gone = 1 - clamp(s.age / 0.6), high = floor + 0.04, u = mesh.light.uniforms, flash = Math.max(0, 1 - s.hurt / 0.15);
      if (strikes) {
        const trail = solo.wind(l.key, { x: s.x, z: s.z }, s.facing, ms, 1, null), tint = MIDNIGHT_AIR;
        if (trail) wind.blade(-4000 - s.id, { ...trail, tint }, now);
        if (!l.struck && s.swing >= lands) { l.struck = true; if (solo.straight && !shoots(weapon)) wind.stab(onBlade({ x: s.x, z: s.z, facing: s.facing }, pose, 0.2, hand).clone(), tip.set(s.x + Math.sin(s.facing) * cloneReach(weapon, s.move), 0.6, s.z + Math.cos(s.facing) * cloneReach(weapon, s.move)).clone(), 0.12, tint, now); }
      }
      l.bar.show(s.health, s.full, now - s.hurt * 1000, now); l.bar.mesh.visible = gone < 0.5 && !s.size; l.bar.mesh.position.set(s.x, floor + 1.78, s.z); l.bar.mesh.quaternion.copy(FACING);
      pieces.slice(0, MOST_PARTS).forEach(({ joint }, i) => { const { elements } = joint.matrixWorld, at = i * 16; mesh.places.set(elements, at); if (s.size) for (let n = at; n < at + 15; n++) mesh.places[n]! *= s.size; mesh.places[at + 12]! += s.x; mesh.places[at + 13]! += high; mesh.places[at + 14]! += s.z; });
      mesh.show(all); mesh.group.visible = true; paintOf(mesh, MIDNIGHT);
      (u.uBody!.value as THREE.Color).copy(MIDNIGHT.body); (u.uLight!.value as THREE.Color).copy(MIDNIGHT.light); (u.uEye!.value as THREE.Vector3).copy(eye);
      u.uShow!.value = 1; u.uSolid!.value = DARK.solid; u.uEdge!.value = DARK.edge; u.uOwn!.value = 0; u.uFlash!.value = flash; u.uNight!.value = 1; u.uWisp!.value = DARK.mist; u.uShimmer!.value = 0; u.uClock!.value = now / 1000 + s.id; u.uFloor!.value = mesh.near.uniforms.uFloor!.value = floor; u.uGone!.value = mesh.near.uniforms.uGone!.value = gone;
      mesh.frays.forEach(({ paint, mesh: around }) => { around.visible = DARK.wisps > 0; around.geometry = rough(all); const f = paint.uniforms; f.uWisps!.value = DARK.wisps; f.uShow!.value = 1; f.uGone!.value = gone; f.uFloor!.value = floor; f.uClock!.value = now / 1000 + s.id; });
      mesh.halo.uniforms.uShow!.value = 0;
    }
  };
  /** Whose colors the edge of a shadow has. */
  const paintOf = (mesh: Mesh, of: { middle: THREE.Color; light: THREE.Color }) => { mesh.light.uniforms.uMiddle!.value = of.middle; mesh.frays[0]!.paint.uniforms.uBody!.value = of.light; mesh.frays[1]!.paint.uniforms.uBody!.value = of.middle; };
  /** One figure of the daggers for each person. swing: which of its owner's it copies now, and solo how. from: the pose that it goes over from, since `at`. eases: whether it has come and waits. trail: a key for each hand. */
  interface Figure { mesh: Mesh; idle: Solo; swing: Swing | null; next: Swing | null; solo: Solo | null; way: number; faces: number; pose: Pose | null; from: Pose | null; at: number; eases: boolean; struck: boolean; trail: readonly [object, object] }
  const figures = new Map<number, Figure>();
  const copy = (now: number, elapsed: number) => {
    const all = sentOf(game), weapon = 'nightglass_daggers', { moves: { length }, reach } = WEAPONS[weapon];
    for (const [who, f] of figures) if (all.get(who)?.item !== weapon) { f.mesh.used = false; f.mesh.group.visible = false; figures.delete(who); }
    for (const [who, sent] of all) {
      const owner = game.people.get(who); if (sent.item !== weapon || !owner) continue;
      actor(who);
      let f = figures.get(who); if (!f) figures.set(who, f = { mesh: meshFor(), idle: soloOf(weapon, 0), swing: null, next: null, solo: null, way: sent.dir, faces: sent.dir, pose: null, from: null, at: now, eases: false, struck: true, trail: [{}, {}] });
      const { mesh } = f, { x, z } = whereIs(sent, now), big = fight.bigOf(who), theirs = fight.swings.get(who);
      // It does what they did a moment ago, so the next of their swings waits until then.
      if (theirs && theirs.weapon === weapon && theirs.move !== length && theirs !== f.swing) f.next = theirs;
      const starts = f.next && now - COPIES.late >= f.next.at, over = f.swing && !fight.busy(who, now) && msOf(f.swing, now - COPIES.late) > DANCE.rests[f.swing.move]! + 60;
      if (starts) {
        const goesOn = f.swing && f.next!.move === f.swing.move + 1; f.swing = f.next; f.next = null; f.solo = soloOf(weapon, f.swing!.move); f.struck = false; f.trail = [{}, {}];
        if (!goesOn) { f.from = f.pose; f.at = now; }
        const near = facesFrom({ x, z }, (moveIn(weapon, f.swing!.move).reach ?? reach) * big, [...fight.imps.values()].filter(i => i.state !== 'dead'), i => kindOf(i).target), { boss } = fight, foe = near ?? (boss && Math.hypot(boss.x - x, boss.z - z) - boss.radius < reach * big + COPIES.sees ? boss : null);
        f.faces = wayFrom({ x, z }, f.swing!.points, foe, f.swing!.dir);
      } else if (over) { f.swing = null; f.solo = null; f.from = f.pose; f.at = now; }
      // It comes on guard. Once it is there it stands at ease until it strikes, and again after that.
      const eases = !f.swing && isThere(sent, now); if (eases && !f.eases && f.pose) { f.from = f.pose; f.at = now; } f.eases = eases;
      f.way += Math.atan2(Math.sin(f.faces - f.way), Math.cos(f.faces - f.way)) * (1 - Math.exp(-elapsed / 35));
      const ms = f.swing ? msOf(f.swing, now - COPIES.late) : 0, solo = f.solo ?? f.idle, goal = eases ? easedAt(now) : solo.pose(ms, 0), t = clamp((now - f.at) / (f.swing ? 55 : eases ? 420 : 220)), eased = f.from && t < 1 ? between({ ...f.from, turn: Math.atan2(Math.sin(f.from.turn ?? 0), Math.cos(f.from.turn ?? 0)) }, goal, smooth(t)) as Pose : goal;
      f.pose = eased;
      const pose: Pose = { ...eased, turn: f.way + (eased.turn ?? 0) }, { pieces, all: shape } = doubleOf(who).shape(owner, weapon, pose, false), floor = aboveYou(x, z), high = floor + 0.05, u = mesh.light.uniforms, gone = clamp((now - goneAt(sent) + GLASS.fades) / GLASS.fades);
      pieces.slice(0, MOST_PARTS).forEach(({ joint }, i) => { const { elements } = joint.matrixWorld, at = i * 16; mesh.places.set(elements, at); mesh.places[at + 12]! += x; mesh.places[at + 13]! += high; mesh.places[at + 14]! += z; });
      mesh.show(shape); mesh.group.visible = true; for (const { mesh: around } of mesh.frays) around.visible = false;
      (u.uBody!.value as THREE.Color).copy(DUSK.body); (u.uLight!.value as THREE.Color).copy(DUSK.light); (u.uEye!.value as THREE.Vector3).copy(eye);
      u.uShow!.value = (sent.far > 0 ? smooth(clamp(cameBy(sent, now) / 0.7)) : 1) * share(); u.uSolid!.value = GLASS.solid; u.uEdge!.value = GLASS.edge; u.uOwn!.value = 0; u.uFlash!.value = 0; u.uNight!.value = 0; u.uWisp!.value = GLASS.mist; u.uShimmer!.value = 0; u.uClock!.value = now / 1000; u.uFloor!.value = mesh.near.uniforms.uFloor!.value = floor; u.uGone!.value = mesh.near.uniforms.uGone!.value = gone;
      const { halo: h, sheet } = mesh, flat = (name: string, p: THREE.Vector3) => { p.sub(sheet.position).applyQuaternion(back); (h.uniforms[name]!.value as THREE.Vector2).set(p.x, p.y); };
      sheet.position.set(x, floor + 0.75, z).addScaledVector(eye, 0.5); sheet.quaternion.copy(FACING); back.copy(FACING).invert();
      flat('uFeet', tip.set(x, high + 0.3, z)); flat('uHead', tip.set(x, high + 1.15, z)); flat('uHand', tip.set(x, high + 0.7, z)); flat('uTip', tip.set(x, high + 0.7, z));
      (h.uniforms.uBody!.value as THREE.Color).copy(DUSK.light); h.uniforms.uShow!.value = GLASS.glow * u.uShow!.value * (1 - gone);
      if (!f.swing || !f.solo) continue;
      const both = DANCE.trails[f.swing.move] === 'both';
      for (const [i, key] of f.trail.entries()) { if (i && !both) break; const trail = f.solo.wind(key, { x, z }, f.way, ms, big, null, both ? i === 1 : undefined); if (trail) wind.blade(-(i ? 3000 : 2000) - who, { ...trail, strong: trail.strong * GLASS.trail }, now); }
      if (!f.struck && ms >= f.solo.contact) {
        f.struck = true;
        if (f.solo.straight) wind.stab(onBlade({ x, z, facing: f.way }, pose, 0.2, hand).clone(), tip.set(x + Math.sin(f.way) * 1.9 * big, 0.6, z + Math.cos(f.way) * 1.9 * big).clone(), 0.1, tintOf(weapon, null), now);
      }
    }
    actor(null);
  };
  const leave = (g: Ghost) => { g.mesh.used = false; g.mesh.group.visible = false; };
  const colorsOf = (e: EchoNews['element']) => (e ? { body: LOOK[e].middle, light: LOOK[e].core } : null);
  /** Where it stands as it strikes, and which way it looks. */
  const standing = (g: Ghost, { x, z }: { x: number; z: number }) => {
    const { news: { to, item, slot, dir, beside, stays, dark }, place, solo, others } = g;
    // A shadow stands beside its target, wherever you are, and stays on that side unless you come there.
    if (dark !== undefined && to) {
      g.way ??= g.news.way;
      if (g.way === undefined) {
        const you = game.people.get(g.news.by)?.shown ?? { x, z }, yours = Math.atan2(you.x - to.x, you.z - to.z), before = g.follows, others_ = ghosts.filter(o => o !== g && o !== before && o.news.by === g.news.by && o.news.dark !== undefined && o.news.twin !== g.news.twin && o.last && o.news.to && Math.hypot(o.news.to.x - to.x, o.news.to.z - to.z) < 0.8), same = before?.news.to && Math.hypot(before.news.to.x - to.x, before.news.to.z - to.z) < 0.8;
        // Wherever there is the most room around it, and where you don't stand in front of it.
        const room = (way: number) => { const at = { x: to.x + Math.sin(way) * DARK.out, z: to.z + Math.cos(way) * DARK.out }, far = (o: { x: number; z: number }) => Math.hypot(o.x - at.x, o.z - at.z); return Math.min(1.5, far(you), ...others_.map(o => far(o.last!)), ...[...fight.imps.values()].filter(i => i.state !== 'dead' && Math.hypot(i.x - to.x, i.z - to.z) > 0.3).map(i => far(i) - 0.6 * ((kindOf(i).power?.size ?? 1) - 1))) + (same && way === before.way ? 0.5 : 0) + (Math.cos(way) < -0.6 ? -0.1 : 0); };
        g.way = [...(same && before.way !== undefined ? [before.way] : []), ...[1, -1, 1.35, -1.35, 1.7, -1.7, 2.09].map(n => yours + DARK.aside * n), ...(g.news.twin ? [Math.PI + yours, yours + 0.8, yours - 0.8] : [])].reduce((a, b) => (room(b) > room(a) ? b : a));
      }
      const at = { x: to.x + Math.sin(g.way) * DARK.out, z: to.z + Math.cos(g.way) * DARK.out };
      return { ...at, dir: g.way + Math.PI };
    }
    const weapon = slot === 'weapon' && isWeapon(item) ? item : null, afar = !weapon || (solo.straight === true && kinOf(weapon) !== 'edelweiss_spear') || weapon === 'cloud_staff', side = place * COUNT.apart;
    // Left behind, and only aside of any others that are there.
    if (stays) { const way = dir + Math.sign(place) * Math.PI / 2, far = Math.min(4, others) * 0.4, at = { x: x + Math.sin(way) * far, z: z + Math.cos(way) * far }; return { ...at, dir: to ? Math.atan2(to.x - at.x, to.z - at.z) : dir }; }
    // Shoulder to shoulder with you, half a step back, on one side and then the other.
    if (beside) { const way = dir + Math.sign(place) * 1.85, far = COUNT.beside + 0.35 * (Math.abs(place) - 1); return { x: x + Math.sin(way) * far, z: z + Math.cos(way) * far, dir }; }
    if (afar || !to) {
      // Whoever throws or shoots stays beside you, in a row that bends around you.
      const way = dir + Math.sign(side) * Math.min(2.6, 0.9 + Math.abs(side) * 0.6), far = 0.75 + 0.12 * Math.abs(place), at = { x: x + Math.sin(way) * far, z: z + Math.cos(way) * far };
      return { ...at, dir: to ? Math.atan2(to.x - at.x, to.z - at.z) : dir };
    }
    const reach = Math.max(0.8, tipOf(weapon!) * 0.75 + 0.15), back = Math.atan2(x - to.x, z - to.z) + side, at = { x: to.x + Math.sin(back) * reach, z: to.z + Math.cos(back) * reach }, gone = Math.hypot(at.x - x, at.z - z), k = Math.min(1, COUNT.out / Math.max(0.01, gone));
    at.x = x + (at.x - x) * k; at.z = z + (at.z - z) * k;
    return { ...at, dir: Math.atan2(to.x - at.x, to.z - at.z) };
  };
  /** One more cut through the air where the others strike. */
  const cut = ({ to, x, z, dir, item, element }: EchoNews, now: number) => {
    const at = to ?? { x: x + Math.sin(dir) * 1.2, z: z + Math.cos(dir) * 1.2 }, way = Math.random() * 6.28, far = 1.15;
    wind.sweep({ x: at.x - Math.sin(way) * far * 0.8, z: at.z - Math.cos(way) * far * 0.8, y: 0.45 + Math.random() * 0.4, dir: way, arc: 0.95, far, deep: 0.3, ms: 80, back: Math.random() < 0.5, tint: tintOf(isWeapon(item) ? item : 'moonsliver', element), hard: 1 }, now);
  };
  return {
    group, early: true,
    first: () => [new THREE.Mesh(SHEET, halo()), ...[near(), light()].map(paint => { paint.uniforms.uParts!.value = new Float32Array(MOST_PARTS * 16); const shape = new THREE.PlaneGeometry(1, 1); shape.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12), 3)); shape.setAttribute('aPart', new THREE.Float32BufferAttribute(new Float32Array(4), 1)); return new THREE.Mesh(shape, paint); })],
    welcome() { ghosts.forEach(leave); ghosts = []; cuts = []; for (const f of figures.values()) { f.mesh.used = false; f.mesh.group.visible = false; } figures.clear(); },
    news(heard) {
      const news = heard as EchoNews, at = performance.now() + news.wait, hits = at + news.lead, mine = ghosts.filter(g => g.news.by === news.by), soon = performance.now(), isDark = news.dark !== undefined, brief = isDark && news.way !== undefined;
      // With friends, only your own show. Four people with four each would hide the enemy.
      if (news.twin && others.you >= 0 && news.by !== others.you) return;
      // Whoever has struck makes room for the next one.
      if (!news.twin && mine.filter(g => g.ends > soon).length >= Math.round(COUNT.most)) { const done = mine.find(g => g.ends > soon && soon > g.at + g.news.lead + 100); if (done) { done.ends = soon; done.fades = Math.min(done.fades, 160); } }
      const all = mine.filter(g => g.ends > soon);
      // Those that throw take half of the places at most, so that there is room for those with the weapon.
      const throwers = news.slot === 'weapon' ? 0 : all.filter(g => g.news.slot !== 'weapon').length;
      if (!news.twin && all.length >= Math.round(COUNT.most) || throwers >= Math.ceil(COUNT.most / 2)) {
        const with_ = all.filter(g => !g.struck).at(-1);
        if (with_) with_.joins++;
        cuts.push({ at: hits - 40, news }); return;
      }
      // One that comes for a single hit is there by itself, and never takes the place of another.
      const before = isDark && !brief ? mine.filter(g => g.news.dark !== undefined && g.news.way === undefined && g.news.twin === news.twin && g.ends + g.fades > at).at(-1) : undefined;
      if (before) { before.ends = Math.min(before.ends, Math.max(at, before.at + before.news.lead + 60)); before.fades = 1; }
      const taken = new Set(all.map(g => g.place)), free = PLACES.filter(p => !taken.has(p)), next = free[0] ?? 1;
      // The first of them comes from the left and from the right in turn.
      const place = isDark ? 1 : all.length ? next : next * (turn++ % 2 ? -1 : 1);
      ghosts.push({ news, at, place, others: all.length, solo: news.slot === 'weapon' && isWeapon(news.item) ? soloOf(news.item, news.move, news.turned) : throws, from: null, struck: false, ends: news.goes !== undefined ? Math.max(hits + 120, Math.min(hits + DARK.holds, soon + news.goes)) : hits + (brief ? DARK.brief : isDark ? DARK.holds : COUNT.holds), fades: Math.max(1, isDark ? DARK.fades : COUNT.fades), joins: 0, key: {}, mesh: meshFor(), ...(before && { follows: before }) });
    },
    frame(now, elapsed) {
      cuts = cuts.filter(c => { if (now < c.at) return true; actor(c.news.by); cut(c.news, now); return false; });
      const much = new Map<number, number>(); for (const g of ghosts) if (now >= g.at) much.set(g.news.by, (much.get(g.news.by) ?? 0) + 1);
      eye.set(0, 0, 1).applyQuaternion(FACING);
      ghosts = ghosts.filter(g => {
        actor(g.news.by); const { news, mesh, solo } = g, owner = game.people.get(news.by), t = now - g.at, gone = clamp((now - g.ends) / g.fades);
        if (!owner || gone >= 1) { leave(g); return false; }
        mesh.group.visible = t >= 0;
        if (t < 0) return true;
        // It rushes in from further out on its side.
        if (news.way !== undefined && news.to) g.from ??= { x: news.to.x + Math.sin(news.way) * (DARK.out + DARK.from), z: news.to.z + Math.cos(news.way) * (DARK.out + DARK.from) };
        g.from ??= g.follows?.last ? { ...g.follows.last } : news.stays ? { x: news.x, z: news.z } : { x: owner.shown.x, z: owner.shown.z };
        const goal = standing(g, g.from), k = out3(clamp(t / (news.lead * 0.55))), x = mix(g.from.x, goal.x, k), z = mix(g.from.z, goal.z, k), weapon = news.slot === 'weapon' && isWeapon(news.item) ? news.item : null;
        // After the strike it moves on slowly, so that the eye has time for it.
        // Before it, a quick swing takes longer than yours and a long one less, so that all of it is seen.
        const past = t - news.lead, takes = Math.max(1, Math.min(news.lead * 0.8, solo.contact * ECHO.draws)), ms = past < 0 ? solo.contact * clamp(1 + past / takes) ** 1.25 : solo.contact + (past < ECHO.keeps ? past : ECHO.keeps + (past - ECHO.keeps) * ECHO.slows), pose = solo.pose(ms, goal.dir), { pieces, all } = doubleOf(news.by).shape(owner, weapon, pose, news.item === 'acorn_shield');
        g.last = { x, z };
        const floor = aboveYou(x, z), high = floor + 0.06 + 0.02 * Math.sin(t / 160) + 0.16 * gone;
        pieces.slice(0, MOST_PARTS).forEach(({ joint }, i) => { const { elements } = joint.matrixWorld, at = i * 16; mesh.places.set(elements, at); mesh.places[at + 12]! += x; mesh.places[at + 13]! += high; mesh.places[at + 14]! += z; });
        mesh.show(all);
        const crowd = 1 / (1 + LIGHT.thin * ((much.get(news.by) ?? 1) - 1)), since = t - news.lead, flash = since < 0 ? 0 : Math.exp(-since / 45) * Math.min(1, 0.35 + 0.15 * g.joins), own = colorsOf(news.element), u = mesh.light.uniforms;
        (u.uBody!.value as THREE.Color).copy(PALE.body); (u.uLight!.value as THREE.Color).copy(PALE.light); if (own) { (u.uBody!.value as THREE.Color).lerp(BODY.set(own.body), TANK.radiant ? 0.85 : LIGHT.element); (u.uLight!.value as THREE.Color).set(own.light); }
        u.uShow!.value = (g.follows ? 1 : smooth(clamp(t / 60))) * crowd * (1 - gone * 0.4) * share(); u.uSolid!.value = LIGHT.solid; u.uEdge!.value = LIGHT.edge; u.uOwn!.value = LIGHT.own; u.uFlash!.value = flash; (u.uEye!.value as THREE.Vector3).copy(eye);
        const { dark } = news;
        if (dark !== undefined) { (u.uBody!.value as THREE.Color).copy(NIGHT.body); (u.uLight!.value as THREE.Color).copy(NIGHT.light); u.uShow!.value *= mix(DARK.faint, 1, dark) / Math.max(0.01, crowd); u.uSolid!.value = DARK.solid; u.uEdge!.value = DARK.edge; u.uOwn!.value = 0; u.uFlash!.value = flash * 0.3; }
        u.uNight!.value = dark === undefined ? 0 : 1;
        mesh.frays.forEach(({ paint, mesh: around }) => { around.visible = dark !== undefined && DARK.wisps > 0; if (around.visible) around.geometry = rough(all); const f = paint.uniforms; f.uWisps!.value = DARK.wisps; f.uShow!.value = u.uShow!.value; f.uGone!.value = gone; f.uFloor!.value = floor; f.uClock!.value = t / 1000 + g.place; });
        u.uWisp!.value = dark === undefined ? LIGHT.mist : DARK.mist; u.uShimmer!.value = dark === undefined ? LIGHT.shimmer : 0; u.uClock!.value = t / 1000 + g.place; u.uFloor!.value = mesh.near.uniforms.uFloor!.value = floor;
        // A little toward the camera, or the ground would cut it off.
        const { halo: h, sheet } = mesh, on = { x, z, facing: goal.dir }, flat = (name: string, p: THREE.Vector3) => { p.sub(sheet.position).applyQuaternion(back); (h.uniforms[name]!.value as THREE.Vector2).set(p.x, p.y); };
        sheet.position.set(x, floor + 0.75, z).addScaledVector(eye, 0.5); sheet.quaternion.copy(FACING); back.copy(FACING).invert();
        flat('uFeet', tip.set(x, high + 0.3, z)); flat('uHead', tip.set(x, high + 1.15, z)); flat('uHand', weapon && pose.blade ? onBlade(on, pose, 0, tip) : tip.set(x, high + 0.7, z)); flat('uTip', weapon && pose.blade ? onBlade(on, pose, tipOf(weapon), tip) : tip.set(x, high + 0.7, z));
        (h.uniforms.uBody!.value as THREE.Color).copy(u.uBody!.value as THREE.Color).lerp(u.uLight!.value as THREE.Color, 0.35); h.uniforms.uShow!.value = (dark === undefined ? LIGHT.glow : 0) * u.uShow!.value * (1 - gone) * (1 + 0.6 * flash);
        u.uGone!.value = mesh.near.uniforms.uGone!.value = gone;
        const trail = weapon && solo.wind?.(g.key, { x, z }, goal.dir, ms, fight.bigOf(news.by), news.element);
        if (trail) wind.blade(-1000 - meshes.indexOf(mesh), { ...trail, strong: trail.strong * LIGHT.trail * crowd }, now);
        if (!g.struck && since >= 0) {
          g.struck = true;
          const spot = { x, z, facing: goal.dir }, from = weapon ? onBlade(spot, pose, 0.3, hand) : hand.copy(freeFist(spot, pose) as THREE.Vector3), { to } = news;
          // What goes straight leaves a line of air: from the spear as far as it reaches, and from a bow or a staff all the way.
          if (weapon && solo.straight && news.element !== 'life') wind.stab(from.clone(), to ? tip.set(to.x, 0.6, to.z).clone() : tip.set(x + Math.sin(goal.dir) * 2, 0.6, z + Math.cos(goal.dir) * 2).clone(), 0.12, tintOf(weapon, news.element), now);
          if (to && weapon) sparks.throw(to.x, 0.65, to.z, goal.dir, 7 + 3 * g.joins, 1, own ? [LOOK[news.element!].core, LOOK[news.element!].bright, LOOK[news.element!].middle, LOOK[news.element!].middle].map(c => new THREE.Color(c)) : PALE.sparks, 4);
          fight.note({ t: 'echo', who: news.by, x, z, heavy: weapon && ['greatsword', 'acorn_maul'].includes(kinOf(weapon)) ? 1 : 0.4 });
        }
        return true;
      });
      actor(null);
      stand(now, elapsed); copy(now, elapsed);
      for (const [who, double] of doubles) if (!game.people.has(who)) { double.dispose(); doubles.delete(who); ready.delete(who); }
      // Yours is made as soon as you hold a weapon, so that the first ghost doesn't stop the picture.
      const me = game.people.get(game.you), holds = me?.holds;
      if (me && holds && isWeapon(holds) && me.drawn === 0) { const key = `${holds} ${me.wears} ${JSON.stringify(me.outfit ?? null)}`; if (ready.get(me.id) !== key) { ready.set(me.id, key); doubleOf(me.id).shape(me, holds, soloOf(holds, 0).pose(0, 0), false); } }
      sparks.frame(elapsed / 1000);
    },
  };
}

export const echoes = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
