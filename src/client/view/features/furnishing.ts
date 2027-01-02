// Draws furniture, the piece in your hands, and the mark under it: green where it fits, red with stripes where it doesn't, with an arrow at its front.
// The shapes were made ahead (concept/furniture/bake.ts), one file for each pack. A pack is fetched once some of it stands in the world or is about to.
import * as THREE from 'three';
import { hangs, heightOf, holderOf, isRug, outOf, packOf, partOf, roomOf, standsOf, turnOf, into, type PieceId, type Stands } from '../../../rules/furniture';
import type { Thing } from '../../../rules/things';
import { furnishing as mine } from '../../furnishing';
import type { Game } from '../../game';
import { floorAt } from '../../../rules/spots';
import { footingAt } from '../forest/soil';
import { Batch } from '../ink';
import { landingsOf } from '../landing';
import { LampFades } from '../lamp-fades';
import { unpack, type Layer } from '../packed';
import { COLORS } from '../palette';
import { low } from '../low';
import { groundAt } from '../mountain/ground';
import { storiesAway } from '../things';
import { STORY, storyOf } from '../../../rules/flights';
import { join } from '../shapes';
import { LAMPLIGHT, type Lamp } from '../sky';
import type { FeatureView, Near, Scene } from './scene';

// The one page of `npm run try` would get seven megabytes larger with them.
const FILES: Record<string, string> = __TRY__ ? {} : import.meta.glob('../home-furniture/*.bin', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

interface Shape { solid: THREE.BufferGeometry; glow?: THREE.BufferGeometry }
const shapes = new Map<PieceId, Shape>(), asked = new Set<string>();
let loads = 0;
async function load(pack: string) {
  if (asked.has(pack)) return;
  asked.add(pack);
  const url = FILES[`../home-furniture/${pack}.bin`];
  if (!url) return;
  try {
    const answer = await fetch(url);
    if (!answer.ok) throw new Error(String(answer.status));
    const file = await answer.arrayBuffer(), long = new DataView(file).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, long))) as Record<string, { solid: Layer; glow?: Layer }>;
    for (const [part, { solid, glow }] of Object.entries(head)) shapes.set(`${pack}_${part}` as PieceId, { solid: unpack(file, 4 + long, solid), ...(glow && { glow: unpack(file, 4 + long, glow) }) });
    loads++;
  } catch { setTimeout(() => asked.delete(pack), 5000); }
}

const probe = new THREE.Raycaster(), body = new THREE.Mesh(), turned = new THREE.Matrix4();
body.material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
/** How far along the way from one place to another it meets this piece as it is drawn, or null when it passes by. y: how high its feet are. undefined while its pack isn't here yet. */
export function meets(at: Stands, y: number, from: THREE.Vector3, way: THREE.Vector3): number | null | undefined {
  const shape = shapes.get(at.piece);
  if (!shape) return undefined;
  turned.makeRotationY(turnOf(at.way)).setPosition(at.x, y, at.z); body.matrixWorld.copy(turned);
  probe.set(from, way);
  let near: number | null = null;
  for (const part of [shape.solid, shape.glow]) if (part) { body.geometry = part; const hit = probe.intersectObject(body, false)[0]; if (hit && (near === null || hit.distance < near)) near = hit.distance; }
  return near;
}

/** What lies under the piece in your hands: a green frame that it fits in, or red stripes, and an arrow before its front. */
const markPaint = () => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  uniforms: { uHalf: { value: new THREE.Vector2(1, 1) }, uOk: { value: 1 }, uFront: { value: 1 } },
  vertexShader: /* glsl */`uniform vec2 uHalf; out vec2 vA; void main() { vA = position.xy*(uHalf + .38); gl_Position = projectionMatrix*modelViewMatrix*vec4(vA, 0., 1.); }`,
  fragmentShader: /* glsl */`precision highp float; in vec2 vA; uniform vec2 uHalf; uniform float uOk, uFront; out vec4 o;
void main() { vec2 q = abs(vA) - uHalf - .04; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .06, e = fwidth(d) + .001, in1 = smoothstep(e, -e, d), rim = in1*smoothstep(-.045 - e, -.045 + e, d);
 float s = (vA.x + vA.y)*5., se = fwidth(s), st = smoothstep(.5 - se, .5 + se, abs(fract(s) - .5)*2.);
 vec3 good = vec3(.25, .93, .62), bad = vec3(.93, .16, .16); float a = max(rim, in1*mix(.30 + .5*st, .42, uOk));
 vec2 t = vec2(vA.x, -vA.y - uHalf.y - .15); float tri = max(abs(t.x)*.9 + t.y - .13, -t.y), te = fwidth(tri) + .001; a = max(a, smoothstep(te, -te, tri)*uFront);
 vec3 c = mix(mix(bad, good, uOk), vec3(1.), rim*.35); if (a < .01) discard; o = vec4(c, a); }` });

/** A lamp of each color of the packs, and how far each kind of piece shines, in tiles. What isn't here only glows. */
const colorOf = (pack: string) => (pack === 'spirit' || pack === 'mush' ? LAMPLIGHT.blue : LAMPLIGHT.gold), SHINES: Partial<Record<ReturnType<typeof partOf>, number>> = { desk: 2, light: 3, special: 2.4 };
/** How high the boards of a floor are, in tiles. */
const BOARDS = 0.052;
/** How high the mark lies, so that it also shows on a rug. */
const OVER_RUGS = 0.1;

class Furniture implements Scene {
  readonly group = new THREE.Group();
  readonly grounded = true;
  private readonly fades = new LampFades();
  get lamps(): readonly Lamp[] { return this.fades.lamps; }
  private readonly batches = new Map<PieceId, { solid: Batch; glow: Batch | null }>();
  /** Where the pieces of each kind stand, and which kinds had one landing in the last picture. */
  private places = new Map<PieceId, { at: THREE.Matrix4[]; ids: number[] }>(); private landed = new Set<PieceId>();
  private drawn: readonly Thing[] = [];
  private hidden = ''; private loaded = 0; private floors = 0; private lows = 0; private stories: ReadonlySet<number> = storiesAway;
  private readonly near = new THREE.MeshBasicMaterial({ colorWrite: false }); private readonly paint = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthFunc: THREE.LessEqualDepth });
  private readonly held = new THREE.Group(); private readonly mark = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), markPaint());
  /** Of each piece, its two layers in one for the hands. */
  private readonly whole = new Map<PieceId, THREE.BufferGeometry>();
  private carried = ''; private red = 0;
  private readonly refused = new THREE.Color(COLORS.refused); private readonly white = new THREE.Color(0xffffff);
  constructor(private readonly game: Game) {
    // The vertex shader takes it flat in x and y.
    this.mark.rotation.order = 'YXZ'; this.mark.rotation.x = -Math.PI / 2;
    this.mark.frustumCulled = false; this.mark.visible = false; this.mark.renderOrder = 2.5;
    this.group.add(this.held, this.mark);
  }
  first() { const mark = new THREE.Mesh(this.mark.geometry, this.mark.material); mark.frustumCulled = false; return [mark]; }
  /** story: on which one it is. Yours, for what you hold or point at. */
  private high(at: Stands, story = this.game.position.story ?? 0) { const { land } = this.game; return (story ? groundAt(at.x, at.z) + story * STORY : footingAt(land.map, at.x, at.z, 0)) + heightOf(land, at) + (floorAt(land.on(story), at) ? BOARDS : 0); }

  private lay(all: readonly Thing[]) {
    const places = this.places = new Map(), lamps: Lamp[] = [];
    for (const thing of all) {
      const at = standsOf(thing);
      if (!at) continue;
      void load(packOf(at.piece));
      if (mine.away.has(thing.id) || storiesAway.has(thing.id) || (low.ids.size && hangs(at.piece) && low.ids.has(holderOf(this.game.land.on(storyOf(thing)), at)?.id ?? -1))) continue;
      const y = this.high(at, storyOf(thing)), list: { at: THREE.Matrix4[]; ids: number[] } = places.get(at.piece) ?? { at: [], ids: [] }, { lamp } = roomOf(at.piece), wide = SHINES[partOf(at.piece)];
      list.at.push(new THREE.Matrix4().makeRotationY(turnOf(at.way)).setPosition(at.x, y, at.z)); list.ids.push(thing.id);
      places.set(at.piece, list);
      if (lamp && wide) { const { x, z } = outOf(at, lamp); lamps.push({ x, y: y + lamp.y, z, wide, color: colorOf(packOf(at.piece)) }); }
    }
    for (const piece of new Set([...places.keys(), ...this.batches.keys()])) {
      const shape = shapes.get(piece);
      if (!shape) continue;
      let both = this.batches.get(piece);
      if (!both) { this.batches.set(piece, both = { solid: new Batch(shape.solid), glow: shape.glow ? new Batch(shape.glow, true) : null }); this.group.add(both.solid.group); if (both.glow) this.group.add(both.glow.group); }
      const { at, ids } = places.get(piece) ?? { at: [], ids: [] };
      both.solid.place(at, ids); both.glow?.place(at);
    }
    this.fades.set(lamps);
  }
  /** What somebody has just set down lands like a workbench does (view/landing.ts). Rugs lie flat, and what hangs on a wall doesn't fall. */
  private land() {
    const landings = landingsOf(this.game), ids = new Set(landings.ids), were = this.landed;
    if (!ids.size && !were.size) return;
    this.landed = new Set();
    for (const [piece, list] of this.places) {
      const lands = !hangs(piece) && !isRug(piece) && list.ids.some(id => ids.has(id)), both = this.batches.get(piece);
      if (lands) this.landed.add(piece);
      if (!both || (!lands && !were.has(piece))) continue;
      const at = lands ? list.at.map((place, i) => (ids.has(list.ids[i]!) ? landings.apply(place.clone(), list.ids[i]!) : place)) : list.at;
      both.solid.place(at, list.ids); both.glow?.place(at);
    }
  }
  /** What you hold, with what stands on it, see-through. */
  private carry(at: Stands, elapsed: number) {
    const fits = !mine.taking && mine.why === null, from = mine.held?.from ?? 0, table = from ? this.game.land.things.get(from) : undefined, was = table && standsOf(table);
    const all: { piece: PieceId; x: number; z: number; y: number; way: number }[] = [{ ...at, y: this.high(at) }];
    if (was) for (const thing of this.drawn) { const kid = standsOf(thing); if (kid?.on === from) all.push({ piece: kid.piece, ...outOf(at, into(was, kid)), y: all[0]!.y + (roomOf(at.piece).top?.y ?? 0), way: kid.way + at.way - was.way }); }
    const key = `${this.loaded}${all.map(p => p.piece).join()}`;
    if (key !== this.carried) {
      this.carried = key; this.red = fits ? 0 : 1; this.held.clear();
      for (const { piece } of all) {
        void load(packOf(piece));
        const shape = shapes.get(piece);
        let one = this.whole.get(piece);
        if (!one && shape) this.whole.set(piece, one = shape.glow ? join([shape.solid, shape.glow]) : shape.solid);
        const pair = new THREE.Group(), before = new THREE.Mesh(one ?? new THREE.BufferGeometry(), this.near), ghost = new THREE.Mesh(before.geometry, this.paint);
        // First only how near it is, so that you don't see its own back through its front.
        before.renderOrder = 3; ghost.renderOrder = 3.1; pair.add(before, ghost); this.held.add(pair);
      }
    }
    all.forEach((p, i) => { const one = this.held.children[i]!; one.position.set(p.x, p.y + 0.02, p.z); one.scale.setScalar(mine.taking ? 1.03 : 1); one.rotation.y = turnOf(p.way); });
    this.red += ((fits ? 0 : 1) - this.red) * (1 - Math.exp(-elapsed / 70));
    this.paint.color.lerpColors(this.white, this.refused, this.red); this.paint.opacity = 0.92 - this.red * 0.3;
    // What doesn't fit shows over everything else, so that it can't hide inside what is in its way, and so does what would hang on the far side of a wall.
    this.near.depthTest = this.paint.depthTest = fits && !mine.behind;
  }
  frame(_now: number, elapsed: number, _near?: Near) {
    if (mine.out) for (const pack of mine.has.packs) void load(pack);
    const all = [...this.game.land.ofKind('furniture')], hidden = [...mine.away].join(), floors = [...this.game.land.ofKind('floor')].length + this.game.land.raises * 10_000;
    if (all.length !== this.drawn.length || hidden !== this.hidden || loads !== this.loaded || floors !== this.floors || low.version !== this.lows || storiesAway !== this.stories || all.some((t, i) => t !== this.drawn[i])) { this.drawn = all; this.hidden = hidden; this.loaded = loads; this.floors = floors; this.lows = low.version; this.stories = storiesAway; this.lay(all); }
    this.land();
    this.fades.frame(elapsed);
    const at = mine.held && mine.at, under = at || mine.over, { uHalf, uOk, uFront } = this.mark.material.uniforms as Record<'uHalf' | 'uOk' | 'uFront', THREE.IUniform>;
    const shown = at || (mine.taking ? mine.over : null);
    this.held.visible = shown !== null; this.mark.visible = under !== null;
    if (shown) this.carry(shown, elapsed);
    if (!under) return;
    const { x, z } = roomOf(under.piece), fits = at ? mine.why === null : !mine.taking;
    this.mark.position.set(under.x, this.high(under) + (under.on ? 0.01 : OVER_RUGS), under.z); this.mark.rotation.y = turnOf(under.way);
    (uHalf.value as THREE.Vector2).set(x, z); uOk.value = fits ? 1 : 0; uFront.value = at ? 1 : 0;
    this.mark.material.depthTest = fits || !at;
  }
}

export const furnishing = { shapes: { furniture: { look: () => null, draw: () => ({}) } }, live: game => new Furniture(game) } satisfies FeatureView;
