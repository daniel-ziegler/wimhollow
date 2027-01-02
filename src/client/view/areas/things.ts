// The giant trunks, flowers and mushrooms of the areas. Each was painted ahead from its real shape, exactly as the camera sees it, with a second picture that says how near every point is (scripts/areas).
// So one flat card stands for it, and still people walk in front of it, behind it and between its roots.
import * as THREE from 'three';
import solid from '../../../rules/area-solids.json';
import { floorOf, type Bridge } from '../../../rules/brook';
import { gripOf, type Held } from '../forest/held';
import { GRANDS, isDeck, type AreaId } from '../../../rules/areas-map';
import { isBloom } from '../../../rules/blooms';
import type { Scenery } from '../../../rules/map';
import { STRUCK, sway, TOUCH, type Swing } from '../forest/hollow-things';
import { custom, HEAP, marks, TREE } from '../ink';
import { breath, Coming, decoded } from '../decoded';
import { Clearing } from '../clearing';
import { openAt, Opening } from '../opening';
import { heapCovers } from './heaps';
import type { Look } from '../land';
import { LAMPLIGHT, type Lamp } from '../sky';
import { FIRST, LETS_GO, MOUTHS, PAUSE, Spores, strain } from './spores';
import sheets from './sheets.json';

const PICTURES = import.meta.glob('./*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
/** Where it lies on the sheet, its edges on the screen measured in tiles from its foot, and how near its points are at the least and the most. */
type Card = readonly [x: number, y: number, wide: number, high: number, left: number, bottom: number, right: number, top: number, least: number, most: number];
const cardsOf = (look: number) => { const { key, area, sheet } = GRANDS[look]!; return (sheets[sheet ?? area].cards as unknown as Record<string, readonly Card[]>)[key] ?? []; };
/** The bridges over the deep river around the start, whose arches rest on its cliffs: each painted for its own banks (scripts/areas/gorges.py). Only what they look like differs from the others of the same turn. */
const GORGES: { readonly [key: string]: readonly Card[] } = { 'brook-bridge3': sheets.gorge.cards.gorge1, 'brook-bridge4': sheets.gorge.cards.gorge2, 'brook-bridge5': sheets.gorge.cards.gorge3 } as unknown as Record<string, readonly Card[]>;
const RISE = 0.7660444; // how much of a height shows on the screen
/** The wind moves these: how far, at the top. The giant trunks have -1 there instead, which bends their roots. */
const SWAYS: { readonly [A in SheetId]?: number } = { birches: 0.1, flowers: 0.16, blooms: 0.3 };
const HIGHEST = 44; // where the giant trunks end, above any picture
const topOf = (top: number) => (top > 15 ? HIGHEST : top), isTrunk = (s: Scenery) => GRANDS[s.look!]!.key.startsWith('trunk'), isRuin = (s: Scenery) => { const { key } = GRANDS[s.look!]!; return key.includes('ruin') || isDeck(key); };
/** Which way a bridge is painted. */
const turnOf = (key: string) => (Number(key.at(-1)) - 1) as Bridge;
/** Points of your body on the screen, in tiles from your feet, and how many of them are covered when it begins to open and when it is all open. A mere sliver doesn't count, because the hole would show beside someone in full view. */
const BODY = [0.1, 0.28, 0.46, 0.64, 0.82, 1].flatMap(y => [-0.22, -0.11, 0, 0.11, 0.22].map(x => [x, y] as const)), BEGINS = 4, ALL_OPEN = 18;
/** The same for Wim, from its middle, and how large the opening is around you and around Wim, next to that in the treetops. */
const SPARK = [-0.2, -0.1, 0, 0.1, 0.2].flatMap(y => [-0.2, -0.1, 0, 0.1, 0.2].map(x => [x, y] as const)), WIDE = [0.62, 0.36] as const;
/** The same for whoever fights, with room around them. */
const roomy = (room: number) => [-room * 0.6, 0.1, 0.5, 1, 1 + room * 0.8].flatMap(y => [-room, -room / 2, 0, room / 2, room].map(x => [x, y] as const));
const COARSE = 8; // points of a sheet for each one of its outline
/** Everything here that grows leans away from whoever bumps into it, by default: how far its top goes, in tiles. Only what is as heavy as a house or made of stone stands still. */
const BUMPED = 0.26;
/** The wide flowers already lean when somebody walks past this much further from them, in tiles, which Becca asked for. */
const NEARBY = 0.6;
const yields = ({ look }: Scenery) => { const { foot } = GRANDS[look!]!; return foot > 0 && foot < 2.1; };
const NUMBERS = 24, SOON = 30, FAR = 90; // tiles around the picture where an area's sheet is fetched, and where it is let go

const VERTEX = /* glsl */`in vec4 aSpot, aFrame, aAt, aNear, aLean, aCut; uniform vec3 uRight; uniform vec2 uSheet; uniform float uTime; out vec3 vAt, vPlain; out vec2 vUv, vDepth; flat out vec4 vOwn; flat out float vShown, vNearer, vRooted; flat out vec2 vOpens; flat out float vThin; flat out vec4 vPart; flat out vec2 vTile; out float vUp; flat out vec3 vCut; out float vSide;
float wave(float t) { return sin(t) + .5*sin(t*1.7 + 1.); }
void main() { vec2 k = position.xy + .5; vec2 s = mix(aFrame.xy, aFrame.zw, k)*aSpot.z; vUv = vec2(mix(aAt.x + 1., aAt.z - 1., k.x), mix(aAt.w - 1., aAt.y + 1., k.y))/uSheet; vUp = s.y; vSide = s.x; vCut = aCut.yzw; s.y *= 1. + aLean.y; if (aCut.w < .5) s.x *= 1. + aCut.x; // a puffball swells
  float lean = max(s.y, 0.)*max(s.y, 0.)*.022*max(aNear.z, 0.)*(.4 + wave(uTime*.9 + aSpot.x*.35 + aSpot.y*.2)) + max(s.y, 0.)*aLean.x;
  // It falls over around the place where it was cut through.
  if (aCut.w > 1.5) { vec2 q = s - vec2(0., aCut.y); float c = cos(aCut.x), n = sin(aCut.x); s = vec2(q.x*c + q.y*n, q.y*c - q.x*n) + vec2(0., aCut.y); lean = 0.; }
  vPlain = vec3(aSpot.x, 0., aSpot.y) + uRight*s.x + vec3(0., s.y/${RISE}, 0.); vAt = vPlain; vOwn = vec4(aNear.xy*aSpot.z, aNear.w > 1.5 && aNear.w < 2.5 ? 1. : 0., aSpot.w); float thins = floor(aLean.z/256.), opens = aLean.z - thins*256.; vThin = thins/100.; vOpens = vec2(floor(opens)/255., fract(opens)/.99); vNearer = aLean.w; vRooted = step(aNear.z, -.5); vPart = vec4(aAt.xy + 1., aAt.zw - 1.)/uSheet.xyxy; vTile = (aAt.zw - aAt.xy)/((aFrame.zw - aFrame.xy)*aSpot.z)/uSheet; vShown = aNear.w > 1.5 ? 1. : aNear.w;
  gl_Position = projectionMatrix*viewMatrix*vec4(vPlain + uRight*lean, 1.); vDepth = vec2(gl_Position.z, projectionMatrix[2][2]); }`;
const FRAGMENT = /* glsl */`in vec3 vAt, vPlain; in vec2 vUv, vDepth; flat in vec4 vOwn; flat in float vShown, vNearer, vRooted; flat in vec2 vOpens; flat in float vThin; flat in vec4 vPart; flat in vec2 vTile; in float vUp; flat in vec3 vCut; in float vSide; uniform sampler2D uPicture, uNear, uBare, uLeaves; uniform vec2 uSheet; uniform vec3 uFrom, uRight, uUp, uMe[2]; uniform vec2 uOpen; uniform float uLeafy, uSoft, uCapped;
float dot2(vec2 p) { return fract(sin(dot(mod(p, 289.), vec2(12.9898, 78.233)))*43758.5453); }
float lump(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(dot2(i), dot2(i + vec2(1, 0)), f.x), mix(dot2(i + vec2(0, 1)), dot2(i + 1.), f.x), f.y) - .5; }
/** Whether it is open here. q: from the middle of your body on the screen, in tiles, on: the same place on the land, wide: the opening, and paint: the color, which the pieces at the edge change a little.
 *  The edge breaks up into leaf shapes, as in the treetops. They stay where they are on the thing, and each goes as a whole at its own distance. */
bool opened(vec2 q, vec2 on, float wide, inout vec3 paint) {
  float far = length(q); if (far < wide*.6) return true;
  if (far > wide*1.3) return false;
  const float CELL = .34; vec2 home = floor(on/CELL); vec3 leaf = vec3(0.); float top = -1.;
  for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) {
    vec2 id = home + vec2(i, j); float n = dot2(id + 11.), m = dot2(id + 57.), order = fract(n*7.3); vec2 off = on - (id + .5 + (vec2(m, n) - .5)*.4)*CELL;
    float edge = wide*(.8 + .34*n), left = smoothstep(edge*.84, edge, length(q - off)), turn = m*6.283; if (left < .3 || order < top) continue;
    vec2 v = mat2(cos(turn), -sin(turn), sin(turn), cos(turn))*off/(vec2(.21, .4)*(.8 + .4*m)*left);
    if (abs(v.x) < 1. - v.y*v.y) { top = order; leaf = vec3(v.x/(1.02 - v.y*v.y), n, 1.); } }
  if (leaf.z < .5) return far < wide*1.14;
  paint *= 1. + smoothstep(wide*1.3, wide*.95, far)*((leaf.y - .5)*.3 + leaf.x*.16 - .1*smoothstep(.12, 0., abs(leaf.x)));
  return false;
}
void main() { vec2 uv = vUv;
  // The roots of a giant trunk were painted almost straight. They bend here, each tree's its own way, and less the higher up.
  if (vRooted > .5) { vec2 q = vec2(dot(vPlain, uRight), dot(vPlain, uUp)), rim = min(uv - vPart.xy, vPart.zw - uv)/vTile; float k = smoothstep(2.3, .7, vUp)*smoothstep(0., .5, min(rim.x, rim.y));
    uv += vec2(lump(q*.75 + 7.)*.8 + lump(q*1.9 + 3.)*.28, lump(q*.75 + 41.)*.8 + lump(q*1.9 + 23.)*.28)*k*vTile; }
  // The petals of a wide flower right beside you bend away from you, and no others. Where they are is taken from the ground a little above it, which has no edges as the painted distances do.
  if (uSoft > .5) { vec3 low = vPlain + uFrom*((.55 - vPlain.y)/uFrom.y); vec2 off = low.xz - uMe[0].xz; float far = length(off), k = smoothstep(1.8, .3, far)*smoothstep(0., .2, far)*.13; vec3 push = vec3(off.x, 0., off.y)/max(far, .01)*k;
    uv -= vec2(dot(push, uRight), -dot(push, uUp))*vTile; if (any(lessThan(uv, vPart.xy)) || any(greaterThan(uv, vPart.zw))) discard; }
  vec4 c = texture(uPicture, uv); if (c.a < .5) discard;
  // Cut through: a stump with its rings, or what lay on top of that.
  float ring = 9.; if (vCut.z > .5) { vec2 q = vec2(vSide, (vUp - vCut.x)/.643)/vCut.y; ring = length(q); float rim = abs(q.x) < 1. ? -sqrt(1. - q.x*q.x)*.643*vCut.y : 0.;
    bool root = abs(q.x) > 1. && vUp < vCut.x + vCut.y*min((abs(q.x) - 1.)*1.1 + lump(vec2(vSide, vUp)*2.)*.12, 1.7);
    if (vCut.z < 1.5 ? vUp > vCut.x && ring > 1. && !root : vUp < vCut.x + rim || root) discard; if (vCut.z > 1.5) ring = 9.; }
  // A giant trunk comes and goes in fine dots.
  if (vShown < .999 && fract(52.9829189*fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) >= vShown) discard;
  float near = mix(vOwn.x, vOwn.y, texture(uNear, uv).r); if (vCut.z > 1.5) near += vCut.y*.7; vec3 at = vPlain + uFrom*near;
  // Soil covers its lowest edge, here more and there less. The heap in heaps.ts lies right behind it.
  if (vRooted > .5 && vCut.z < 1.5 && at.y < .3 + lump(at.xz*1.5)*.62 + lump(at.xz*4.3)*.26) discard;
  // What hides you or Wim opens around you, and nothing beside it does, which Becca asked for. A ruin never does: a hole in it looks like a gap between two broken halves.
  for (int i = 0; i < 2; i++) if (uOpen[i]*vOpens[i] > 0.) { vec3 d = at - uMe[i]; if (dot(d, uFrom) > .35) { vec2 q = vec2(dot(d, uRight), dot(d, uUp)); float wide = uOpen[i]*vOpens[i]*(uSoft > .5 ? .58 : 1.); // a larger hole would leave little of a wide flower
    if (uLeafy < .5) { if (opened(q, vec2(dot(at, uRight), dot(at, uUp)), wide, c.rgb)) discard; }
    // A tree loses whole leaves, each at its own distance as in the forest, down to its trunk and branches. scripts/areas/leaves.py painted which point belongs to which leaf.
    else if (length(q) < wide*1.2 + .5) { vec3 leaf = floor(texelFetch(uLeaves, ivec2(uv*uSheet), 0).rgb*255. + .5);
      if (leaf.r > .5) { vec2 off = (leaf.rg - 128.)*.5/uSheet/vTile*vec2(1., -1.), middle = q + off, on = vec2(dot(at, uRight), dot(at, uUp)) + off; bool heart = leaf.r == 128. && leaf.g == 128.;
        float edge = wide*(heart ? 1.12 : .84 + .36*(lump(on*2.5) + .5)), gone = smoothstep(edge, edge*.8, length(middle));
        if (heart ? gone > .5 : length(off) > .42*(1. - gone)) { c = texture(uBare, uv*uSheet/vec2(textureSize(uBare, 0))); if (c.a < .5) discard;
          near = mix(vOwn.x, vOwn.y, leaf.b/255.); at = vPlain + uFrom*near; } } } } }
  // A tree that makes way for a fight loses its leaves one by one, wherever they are.
  if (uLeafy > .5 && vThin > 0.) { vec3 leaf = floor(texelFetch(uLeaves, ivec2(uv*uSheet), 0).rgb*255. + .5);
    if (leaf.r > .5) { vec2 off = (leaf.rg - 128.)*.5/uSheet/vTile*vec2(1., -1.), on = vec2(dot(at, uRight), dot(at, uUp)) + off; bool heart = leaf.r == 128. && leaf.g == 128.;
      float turn = heart ? .4 : .55*(lump(on*2.5) + .5), gone = smoothstep(turn, turn + .4, vThin);
      if (heart ? gone > .5 : length(off) > .42*(1. - gone)) { c = texture(uBare, uv*uSheet/vec2(textureSize(uBare, 0))); if (c.a < .5) discard; near = mix(vOwn.x, vOwn.y, leaf.b/255.); at = vPlain + uFrom*near; } } }
  // A giant mushroom that makes way opens in the middle of its cap, and as far as a fight needs it. A ragged rim and the stem stay, so that you still see what blocks you.
  if (uCapped > .5 && vThin > 0.) { vec2 size = (vPart.zw - vPart.xy)/vTile, q = ((uv - vPart.xy)/(vPart.zw - vPart.xy) - vec2(.5, .31))*size*vec2(1., -1.); q.y *= .5*size.x/(.31*size.y);
    if (opened(q, vec2(dot(at, uRight), dot(at, uUp)), .39*size.x*vThin, c.rgb)) discard; }
  // Whoever walks on it stands in front of it.
  gl_FragDepth = (vDepth.x + (near + vNearer)*vDepth.y)*.5 + .5;
  c.rgb /= pow(c.a, 2.2);
  if (ring < 1.) { float wave = ring + (lump(vec2(vSide, vUp)*(3./vCut.y)) + .5)*.05, grain = smoothstep(.35, .65, abs(fract(wave*3.) - .5)*2.); c.rgb = mix(vec3(.72, .37, .13), vec3(.87, .62, .32), grain)*(1. - .55*smoothstep(.9, .97, wave)); }
  vec3 k = lightOn(at); if (vOwn.z > 0.) k = mix(k, vec3(1.02, 1.06, 1.1), uDark*vOwn.z*smoothstep(.15, .6, vUp/vOwn.w));
  if (vCut.z < .5) k = mix(k, vec3(1.02, 1.0, 1.06), uDark*vCut.x*.5*smoothstep(.1, 1., vUp/vOwn.w)); // a puffball about to let its spores go
  o = vec4(screen(inMist(inLight(c.rgb, k), mistOn(at))), 1.); }`;

/** Where a sheet is painted and how near, small enough to ask it which points hide you. */
interface Outline { readonly wide: number; readonly solid: Uint8Array; readonly near: Uint8Array }
/** What lets a tree lose its leaves one by one: how it looks without them, and which point belongs to which leaf. */
const LEAFY: readonly SheetId[] = ['birches'];
/** Where giant mushrooms grow. Their caps are as wide as four people, and hid whole fights. */
const CAPPED: readonly SheetId[] = ['caps', 'glow'];
/** A cap opens as a whole, so it asks for a little more than a tree: room around a body, in tiles, and so many of its 25 points may be covered before. */
const CAP = { room: 0.6, sliver: 3 };
const makesWay = (area: SheetId, s: Scenery) => LEAFY.includes(area) || (CAPPED.includes(area) && GRANDS[s.look!]!.tall > 2.5);
async function outlineOf(color: THREE.Texture, near: THREE.Texture, [w, h]: readonly number[]): Promise<Outline> {
  const wide = Math.ceil(w! / COARSE), high = Math.ceil(h! / COARSE), canvas = document.createElement('canvas');
  canvas.width = wide; canvas.height = high;
  const pen = canvas.getContext('2d', { willReadFrequently: true })!, read = ({ image }: THREE.Texture, part: number) => {
    pen.clearRect(0, 0, wide, high); pen.drawImage(image as CanvasImageSource, 0, 0, w! / COARSE, h! / COARSE);
    const { data } = pen.getImageData(0, 0, wide, high);
    return Uint8Array.from({ length: wide * high }, (_, i) => data[i * 4 + part]!);
  };
  const solid = read(color, 3);
  await breath();
  return { wide, solid, near: read(near, 0) };
}
type SheetId = AreaId | 'blooms' | 'gorge';
interface Sheet { readonly area: SheetId; readonly all: Scenery[]; mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> | null; asked: boolean; outline: Outline | null; readonly box: readonly [west: number, east: number, north: number, south: number] }
/** Its colors and how near they are, and for trees with leaves also the tree without them and whose leaf is where. */
type Painted = readonly [color: THREE.Texture, near: THREE.Texture, bare?: THREE.Texture, leaves?: THREE.Texture];
const load = async (area: SheetId): Promise<Painted> => {
  const [color, near] = await Promise.all([`./${area}.webp`, `./${area}-near.webp`].map((name, i) => decoded(PICTURES[name]!, !i)));
  color!.colorSpace = THREE.SRGBColorSpace; color!.anisotropy = 2;
  near!.generateMipmaps = false; near!.minFilter = THREE.LinearFilter;
  if (!LEAFY.includes(area)) return [color!, near!];
  const [bare, leaves] = await Promise.all([decoded(PICTURES[`./${area}-bare.webp`]!, true), decoded(PICTURES[`./${area}-leaves.webp`]!, false)]);
  bare.colorSpace = THREE.SRGBColorSpace; leaves.generateMipmaps = false; leaves.minFilter = leaves.magFilter = THREE.NearestFilter;
  return [color!, near!, bare, leaves];
};

export class AreaThings {
  readonly group = new THREE.Group();
  readonly lamps: readonly Lamp[];
  /** Whether the loading screen waits for this. */
  hurried = false;
  private readonly sheets: Sheet[];
  private readonly shared;
  private readonly card = new THREE.PlaneGeometry(1, 1);
  /** What someone bumped into, until it stands still again, and what is drawn now, with the numbers of its cards. */
  private readonly swings = new Map<Scenery, Swing>();
  /** How far those are open that hide you, from 0 to 1, and those that hide Wim. */
  private readonly open = [new Map<Scenery, Opening>(), new Map<Scenery, Opening>()] as const;
  private drawn: { s: Scenery; mesh: NonNullable<Sheet['mesh']>; first: number; cards: number }[] = [];
  private readonly there = new Set<Scenery>();
  /** Trees that people are cutting, see held.ts, and whether everything has to be put in its place again. */
  private readonly held = new Map<Scenery['id'], Held>();
  private stale = false;
  /** Puffballs that hold their breath: since when, and whether the spores are out. Time here stands still while the game does. */
  private readonly strains = new Map<Scenery, { since: number; out: boolean }>();
  private readonly spores: Spores | null = null;
  private clock = 0;
  private nextPuff = FIRST;
  private drawnAt = { x: 1e9, z: 1e9, wide: 0, tall: 0 };
  private gone = false;
  /** Sheets on their way to the graphics chip, which get drawn once all of it is there. */
  private readonly coming = new Coming();
  /** How much shows of the giant trunks that are coming or going. */
  private readonly fading = new Map<Scenery, number>();

  constructor(scenery: readonly Scenery[], private readonly isFelled: (id: number) => boolean, private readonly isBare: (id: number) => boolean, private readonly axes: { right: THREE.Vector3; up: THREE.Vector3; from: THREE.Vector3 }, /** Whether the sea lies under this place. */ private readonly isSea: (x: number, z: number) => boolean = () => false) {
    const byArea = new Map<SheetId, Scenery[]>();
    for (const s of scenery) if (s.kind === 'grand') { const own = GRANDS[s.look!]!, area: SheetId = this.overGorge(s) ? 'gorge' : own.sheet ?? own.area, list = byArea.get(area); if (list) list.push(s); else byArea.set(area, [s]); }
    this.sheets = [...byArea].map(([area, all]) => ({ area, all, mesh: null, asked: false, outline: null, box: [Math.min(...all.map(s => s.x)), Math.max(...all.map(s => s.x)), Math.min(...all.map(s => s.z)), Math.max(...all.map(s => s.z))] }));
    this.shared = { uRight: { value: axes.right }, uUp: { value: axes.up }, uFrom: { value: axes.from }, uTime: { value: 0 }, uMe: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uOpen: { value: new THREE.Vector2() } };
    // Never seen: it gets the shader ready behind the loading screen, for when the first area comes near.
    const spare = this.meshOf([1, 1], []); spare.visible = false; this.group.add(spare);
    if (byArea.has('puffs')) this.group.add((this.spores = new Spores(axes)).mesh);
    this.lamps = (byArea.get('glow') ?? []).flatMap((s): Lamp[] => {
      const { key, tall, foot } = GRANDS[s.look!]!, color = key.startsWith('mint') || key === 'shine1' ? LAMPLIGHT.mint : key.startsWith('blue') || key === 'shine2' ? LAMPLIGHT.blue : LAMPLIGHT.violet;
      return foot > 0 ? [{ x: s.x, y: Math.min(1.6, tall * 0.4), z: s.z, wide: tall > 2 ? 2.6 + tall * 0.42 : 1.7, color }] : [];
    });
  }

  private overGorge(s: Scenery) { const { key } = GRANDS[s.look!]!; return key in GORGES && this.isSea(s.x, s.z); }
  private cardsFor(s: Scenery) { return this.overGorge(s) ? GORGES[GRANDS[s.look!]!.key]! : cardsOf(s.look!); }
  private async make(sheet: Sheet) {
    sheet.asked = true;
    const { area } = sheet, painted = await load(area), { size } = sheets[area], [color, near] = painted, pictures = painted.filter(p => p !== undefined);
    if (!this.gone) sheet.outline = await outlineOf(color, near, size);
    await breath();
    if (this.gone) { for (const p of pictures) p.dispose(); return; }
    const mesh = this.meshOf(size, painted, area === 'blooms', area === 'brook' || area === 'gorge', CAPPED.includes(area)), show = () => { this.group.add(sheet.mesh = mesh); this.drawnAt.x = 1e9; };
    this.coming.add(pictures, show, () => { for (const p of pictures) p.dispose(); mesh.material.dispose(); });
  }
  /** Sends the graphics chip a little more of the sheets that are coming, and all of them behind the loading screen, where nobody sees a picture that takes longer. Call once for each picture, also while nothing is drawn. */
  send(renderer: THREE.WebGLRenderer) { this.coming.send(renderer, this.hurried); }
  renew() { this.coming.renew(); }
  /** floors: people walk on all of it, so flat marks lie on it as on the ground. Shadows still don't. */
  private meshOf(size: readonly number[], painted: Painted | readonly [], soft = false, floors = false, capped = false): NonNullable<Sheet['mesh']> {
    const shape = new THREE.InstancedBufferGeometry(), paint = custom(VERTEX, FRAGMENT, { ...this.shared, uSheet: { value: new THREE.Vector2(size[0], size[1]) }, uPicture: { value: painted[0] ?? null }, uNear: { value: painted[1] ?? null }, uBare: { value: painted[2] ?? null }, uLeaves: { value: painted[3] ?? null }, uLeafy: { value: painted[3] ? 1 : 0 }, uSoft: { value: soft ? 1 : 0 }, uCapped: { value: capped ? 1 : 0 } }, marks(floors ? HEAP : TREE));
    for (const p of painted) if (p) p.flipY = false;
    shape.index = this.card.index; shape.setAttribute('position', this.card.getAttribute('position')); shape.instanceCount = 0;
    const mesh = new THREE.Mesh(shape, paint);
    mesh.frustumCulled = false; mesh.renderOrder = -2; mesh.matrixAutoUpdate = false;
    return mesh;
  }
  private drop(sheet: Sheet) {
    const { mesh } = sheet;
    if (!mesh) return;
    this.group.remove(mesh); mesh.geometry.deleteAttribute('position'); mesh.geometry.index = null; mesh.geometry.dispose();
    for (const name of ['uPicture', 'uNear', 'uBare', 'uLeaves']) (mesh.material.uniforms[name]!.value as THREE.Texture | null)?.dispose();
    mesh.material.dispose(); sheet.mesh = sheet.outline = null; sheet.asked = false;
  }

  /** Something was felled, or is back. */
  changed() { this.stale = true; }
  hold(s: Scenery, how: Held | null) { if (how) this.held.set(s.id, how); else this.held.delete(s.id); this.stale = true; }
  /** The numbers for how it is cut: how far it has fallen on the screen, where, how wide it is there, and which part this is. */
  private cutOf(s: Scenery, part: 0 | 1 | 2): readonly [number, number, number, number] {
    if (!part) { const now = this.strainOf(s); return now ? [now.wide, now.lit, 0, 0] : [0, 0, 0, 0]; }
    const { r, high } = gripOf(s), held = this.held.get(s.id), { right } = this.axes, side = held && Math.sin(held.dir) * right.x + Math.cos(held.dir) * right.z < 0 ? -1 : 1;
    return [(held?.lean ?? 0) * side, high * RISE, r, part];
  }

  private strainOf(s: Scenery) { const own = this.strains.get(s); return own ? strain(this.clock - own.since) : null; }
  /** Every now and then one puffball in the picture strains, and puffs out its spores. */
  private puff({ focus, wide, tall, elapsed }: Look) {
    if (!this.spores) return;
    this.clock += Math.min(elapsed, 0.1);
    for (const [s, own] of this.strains) {
      const seen = this.drawn.find(d => d.s === s), over = !this.strainOf(s);
      if (over || !seen) this.strains.delete(s);
      if (!seen) continue;
      this.tell(seen.mesh, s, seen.first, seen.cards);
      if (!own.out && this.clock - own.since >= LETS_GO) { own.out = true; this.spores.puff(s.x, s.z, s.size, MOUTHS[GRANDS[s.look!]!.key]!, RISE, this.clock); }
    }
    this.spores.frame(this.clock);
    if (this.clock < this.nextPuff) return;
    const { right, up } = this.axes, ready = this.drawn.filter(({ s }) => {
      const mouth = MOUTHS[GRANDS[s.look!]!.key], dx = s.x - focus.x, dz = s.z - focus.z;
      return mouth && GRANDS[s.look!]!.area === 'puffs' && !this.strains.has(s) && !this.held.has(s.id) && Math.abs(dx * right.x + dz * right.z) < wide / 2 - 1 && Math.abs(dx * up.x + dz * up.z + mouth.up * s.size) < tall / 2 - 1;
    });
    const one = ready[Math.floor(Math.random() * ready.length)];
    if (one) this.strains.set(one.s, { since: this.clock, out: false });
    this.nextPuff = this.clock + (one ? PAUSE[0] + Math.random() * (PAUSE[1] - PAUSE[0]) : 1);
  }

  /** What people and animals bump into leans away, and comes back. */
  private bump(walkers: Look['walkers'], elapsed: number) {
    for (const { s, mesh, first, cards } of this.drawn) {
      if (!yields(s)) continue;
      let swing = this.swings.get(s);
      if (!swing) {
        const fresh = swingOf(s);
        if (!walkers.some(w => Math.hypot(w.x - s.x, w.z - s.z) < fresh.reach + w.r)) continue;
        this.swings.set(s, swing = fresh);
      }
      if (sway(swing, walkers, elapsed)) this.tell(mesh, s, first, cards); else this.swings.delete(s);
    }
  }
  private tell(mesh: NonNullable<Sheet['mesh']>, s: Scenery, first: number, cards: number) {
    const held = (mesh.geometry.getAttribute('aLean') as THREE.InterleavedBufferAttribute).data, lean = this.leanOf(s);
    const cut = this.cutOf(s, 0);
    for (let i = first; i < first + cards; i++) { (held.array as Float32Array).set(lean, i * NUMBERS + 16); (held.array as Float32Array).set(cut, i * NUMBERS + 20); }
    held.needsUpdate = true;
  }
  /** How it leans on the screen, to the right and up, and how far it is open around you and Wim, both in one number: steps of 1/255 for you, and what is behind the point for Wim. */
  private leanOf(s: Scenery): readonly [number, number, number] {
    const swing = this.swings.get(s), { right, up } = this.axes;
    const [mine, wims] = this.open, opens = Math.floor(this.thins.of(s) * 100) * 256 + Math.floor((mine.get(s)?.now ?? 0) * 255) + (wims.get(s)?.now ?? 0) * 0.99, held = this.held.get(s.id);
    if (held && !held.parted) return [held.x * right.x + held.z * right.z + Math.sin(held.lean) * (Math.sin(held.dir) * right.x + Math.cos(held.dir) * right.z), 0, opens];
    const higher = this.strainOf(s)?.high ?? 0;
    return swing ? [swing.leanX * right.x + swing.leanZ * right.z, (swing.leanX * up.x + swing.leanZ * up.z) / RISE + higher, opens] : [0, higher, opens];
  }
  /** A blow makes it lean over. way: which way it is pushed. */
  strike(s: Scenery, way: number, hard: number) {
    if (!yields(s)) return;
    const swing = this.swings.get(s) ?? swingOf(s), push = STRUCK * swing.most * Math.min(hard, 1.8);
    swing.speedX += Math.sin(way) * push; swing.speedZ += Math.cos(way) * push; swing.still = false;
    this.swings.set(s, swing);
  }

  /** How many of these points of a body this covers: what is painted there on it is nearer to the camera than they are. The points are counted from me.y above the ground. */
  private covers(s: Scenery, { wide, solid, near }: Outline, me: { x: number; y: number; z: number }, body: readonly (readonly [number, number])[]) {
    const { right, up, from } = this.axes, dx = s.x - me.x, dz = s.z - me.z, size = s.size;
    const across = -(dx * right.x + dz * right.z), high = me.y * RISE - (dx * up.x + dz * up.z), nearer = dx * from.x + dz * from.z + (high / RISE - me.y) * from.y;
    const cards = this.cardsFor(s).filter(([, , , , l, b, r, top]) => across + 0.3 > l * size && across - 0.3 < r * size && high + 1.1 > b * size && high - 0.3 < topOf(top) * size);
    if (!cards.length) return 0;
    return body.filter(([bx, by]) => cards.some(([ax, ay, w, h, l, b, r, top, least, most]) => {
      const t = topOf(top), u = ((across + bx) / size - l) / (r - l), v = (t - (high + by) / size) / (t - b);
      if (u < 0 || u >= 1 || v < 0 || v >= 1) return false;
      const at = Math.floor((ay + v * h) / COARSE) * wide + Math.floor((ax + u * w) / COARSE);
      return solid[at]! > 127 && nearer + (least + (most - least) * near[at]! / 255) * size > 0.35;
    })).length;
  }
  private readonly thins = new Clearing<Scenery>();
  private clear(look: Look, high: number) {
    const was = new Set(this.thins.keys());
    if (!this.thins.frame(look.fighters ?? [], look.elapsed, fighters => this.hiding(fighters, high))) return;
    for (const s of this.thins.keys()) was.add(s);
    for (const { s, mesh, first, cards } of this.drawn) if (was.has(s)) this.tell(mesh, s, first, cards);
  }
  /** The trees with leaves of their own, and the giant mushrooms, that cover somebody in a fight, or the room around them. */
  private *hiding(fighters: readonly { x: number; z: number; room: number }[], high: number) {
    for (const { area, all, mesh, outline } of this.sheets) { const leafy = LEAFY.includes(area); if (mesh && outline && (leafy || CAPPED.includes(area))) for (const s of all) if (makesWay(area, s) && !isRuin(s) && !this.isFelled(s.id) && fighters.some(({ x, z, room }) => Math.abs(s.x - x) + Math.abs(s.z - z) < 16 && this.covers(s, outline, { x, y: high, z }, roomy(leafy ? room : Math.min(room, CAP.room))) > (leafy ? 0 : CAP.sliver))) yield s; }
  }
  /** Opens each thing by itself, by how much of you or Wim it covers, so nothing opens beside you, which Becca asked for. Ruins stay whole. */
  private openUp(who: 0 | 1, me: { x: number; y: number; z: number } | null, elapsed: number, foe: { x: number; y: number; z: number } | null = null) {
    const open = this.open[who];
    for (const { all, mesh, outline } of this.sheets) if (mesh && outline) for (const s of all) {
      const own = open.get(s), was = own?.now ?? 0, close = me !== null && Math.abs(s.x - me.x) + Math.abs(s.z - me.z) < 40 && !isRuin(s) && !this.isFelled(s.id) && (!isTrunk(s) || this.there.has(s));
      if (!own && !close) continue;
      const hides = close ? Math.max(this.covers(s, outline, me, who ? SPARK : BODY), foe ? this.covers(s, outline, foe, BODY) : 0) : 0, goal = close ? openAt(-hides, -BEGINS, -ALL_OPEN) : 0;
      if (!own && !goal) continue;
      const opening = own ?? new Opening(), now = opening.frame(goal, elapsed);
      if (now) open.set(s, opening); else open.delete(s);
      if (now === was) continue;
      const drawn = this.drawn.find(d => d.s === s);
      if (drawn) this.tell(drawn.mesh, s, drawn.first, drawn.cards);
    }
  }

  frame(look: Look, opens: number, /** How much wider it opens around you, in a fight. */ wider = 1) {
    const { focus, wide, tall, seconds, elapsed, walkers, me, high = 0, wim, foe } = look, { x, z } = focus, d = this.drawnAt;
    this.shared.uTime.value = seconds % 1000;
    if (me) this.shared.uMe.value[0]!.set(me.x, high + 0.5, me.z); if (wim) this.shared.uMe.value[1]!.set(wim.x, wim.y, wim.z);
    this.shared.uOpen.value.set(opens * WIDE[0] * wider, opens * WIDE[1]);
    this.openUp(0, opens > 0 && me ? { x: me.x, y: high, z: me.z } : null, elapsed, foe ? { x: foe.x, y: high, z: foe.z } : null); this.openUp(1, opens > 0 ? wim : null, elapsed); this.clear(look, high);
    for (const sheet of this.sheets) {
      const [west, east, north, south] = sheet.box, off = Math.hypot(Math.max(0, west - x, x - east), Math.max(0, north - z, z - south)) - tall;
      if (!sheet.asked && off < SOON) void this.make(sheet).catch(error => console.error(`Couldn't draw the ${sheet.area}`, error)); else if (sheet.mesh && off > FAR) this.drop(sheet);
    }
    this.bump(walkers, elapsed); this.puff(look);
    if (!this.fading.size && !this.stale && Math.abs(d.x - x) + Math.abs(d.z - z) < 1 && d.wide === wide && d.tall === tall) return;
    const jumped = Math.abs(d.x - x) + Math.abs(d.z - z) > 12;
    this.drawnAt = { x, z, wide, tall }; this.stale = false;
    const { right, up } = this.axes;
    this.drawn = [];
    for (const { all, mesh, area } of this.sheets) {
      if (!mesh) continue;
      const cards: number[] = [], size = 1.5;
      for (const s of all) {
        const dx = s.x - x, dz = s.z - z, across = dx * right.x + dz * right.z, high = dx * up.x + dz * up.z;
        if (Math.abs(across) > wide / 2 + 14 || high > tall / 2 + 6 || high < -tall / 2 - 32) continue;
        // A giant whose foot lies below the picture would hide most of it, so it isn't there until you see where it stands.
        let shown = 1;
        if (isTrunk(s)) {
          const wanted = high > -tall / 2 - (this.there.has(s) ? 1.6 : 0.6) ? 1 : 0, before = this.fading.get(s) ?? (this.there.has(s) ? 1 : 0);
          shown = jumped ? wanted : Math.min(1, Math.max(0, before + (wanted ? elapsed : -elapsed) / 0.45));
          if (Math.abs(shown - wanted) < 0.01) { shown = wanted; this.fading.delete(s); } else this.fading.set(s, shown);
          if (wanted) this.there.add(s); else this.there.delete(s);
          if (!shown) continue;
        }
        const pose = this.held.get(s.id), parted = pose?.parted, down = parted || this.isFelled(s.id), scale = s.size * (pose?.size ?? 1);
        if (down && !parted && (area === 'blooms' || this.isBare(s.id))) continue;
        for (const part of parted ? this.isBare(s.id) ? [2] as const : [1, 2] as const : down ? [1] as const : [0] as const) for (const [ax, ay, w, h, l, b, r, top, least, most] of this.cardsFor(s)) {
          const t = topOf(top);
          if (!parted && (across + r * s.size < -wide / 2 - size || across + l * s.size > wide / 2 + size || high + t * s.size < -tall / 2 - size || high + b * s.size > tall / 2 + size)) continue;
          const own = GRANDS[s.look!]!, glows = area === 'glow' && own.foot > 0;
          if (!isRuin(s) && !down) { const last = this.drawn.at(-1); if (last?.s === s) last.cards++; else this.drawn.push({ s, mesh, first: cards.length / NUMBERS, cards: 1 }); }
          cards.push(s.x, s.z, scale, t * scale, l, b, r, t, ax, ay, ax + w, ay + h, least, most, isTrunk(s) ? -1 : own.foot > 0 ? SWAYS[area] ?? 0 : 0, isRuin(s) ? 3 : glows ? 2 : shown, ...this.leanOf(s), isDeck(own.key) ? -0.06 : 0.1, ...this.cutOf(s, part));
        }
      }
      const { geometry: shape } = mesh, count = cards.length / NUMBERS;
      let held = (shape.getAttribute('aSpot') as THREE.InterleavedBufferAttribute | undefined)?.data as THREE.InstancedInterleavedBuffer | undefined;
      if (!held || held.count < count) {
        shape.dispose(); held = new THREE.InstancedInterleavedBuffer(new Float32Array(Math.max(64, count * 2) * NUMBERS), NUMBERS);
        ['aSpot', 'aFrame', 'aAt', 'aNear', 'aLean', 'aCut'].forEach((name, i) => shape.setAttribute(name, new THREE.InterleavedBufferAttribute(held!, 4, i * 4)));
      }
      (held.array as Float32Array).set(cards); held.needsUpdate = true;
      shape.instanceCount = count; mesh.visible = count > 0;
    }
  }

  dispose() { this.gone = true; this.spores?.dispose(); this.coming.dispose(); for (const sheet of this.sheets) this.drop(sheet); this.card.dispose(); }
}

const swingOf = (s: Scenery): Swing => {
  const { key, tall } = GRANDS[s.look!]!, foot = FEET[key]?.[0]?.[2] ?? 0;
  return { x: s.x, z: s.z, reach: (isBloom(s) ? NEARBY : 0) + foot * s.size + TOUCH, most: BUMPED / Math.max(1.6, tall * s.size), leanX: 0, leanZ: 0, speedX: 0, speedZ: 0, still: true };
};

type Circle = readonly [x: number, y: number, z: number, r: number];
const FEET = solid as unknown as Record<string, readonly (readonly [number, number, number])[]>;
/** What throws its shadow on the ground, from its foot, at size 1. */
export const shadesOf = (look: number): readonly Circle[] => SHADES[look]!;
const SHADES = GRANDS.map(({ key, area, foot }, look): readonly Circle[] => {
  if (area === 'giants' && foot > 0) return [[0, 0.8, 0, 3.3]];
  if (key.startsWith('step')) return [[0, 0.1, 0, 0.6]];
  if (isDeck(key)) return floorOf(turnOf(key)).map(([x, z]) => [x, 0.4, z, 1.1]);
  if (key.includes('ruin')) return FEET[key]!.map(([x, z, r]) => [x, 0.4, z, r + 0.15]);
  if (key === 'log') return Array.from({ length: 12 }, (_, i): Circle => { const t = i / 11, r = -6.2 + 12.7 * t, u = 1 - 2.1 * t; return [r * 0.7431 - u * 0.6691, 0.7, -r * 0.6691 - u * 0.7431, 1]; });
  if (key.startsWith('bloom-')) return FEET[key]!.map(([x, z, r]) => [x, r > 1 ? 0.5 : 0.7, z, r > 1 ? r * 0.98 : r * 1.25]);
  if (area === 'birches') return [[0, 4.6, 0, 1.1], [0, 6.1, 0, 0.9], [0, 0.6, 0, 0.45]];
  const [[, , , , left, , right, top] = [0, 0, 0, 0, -1, 0, 1, 1]] = cardsOf(look) as readonly [Card?], half = (right - left) / 2;
  if (area === 'shelves' && foot > 1) return [[0, 0.6, 0, foot + 0.4], [0, 1.8, 0, foot], [0, 3, 0, foot * 0.85]];
  if (area === 'puffs') return [[0, half * 0.6, 0, half * 0.95]];
  return [[0, 0.2, 0, foot + 0.15], [0, Math.max(0.5, (top - half * 0.75) / RISE), 0, half * 0.86]];
});
/** Where no plants grow around one of them, at size 1. The floors of the larger ruins stay clear too. */
export function groundOf(look: number): readonly (readonly [x: number, z: number, r: number])[] {
  const { key, foot, tall } = GRANDS[look]!, own = FEET[key]!, heap = heapCovers(key);
  if (heap) return [...own.map(([x, z, r]) => [x, z, r + 0.1] as const), ...heap];
  if (key.startsWith('step')) return [[0, 0, 0.6]];
  if (isDeck(key)) return floorOf(turnOf(key)).map(([x, z]) => [x, z, 1.35]);
  if (key.includes('ruin')) return [...own, ...(PAVED.has(key) ? [[0.2, 0.2, 2.7] as const] : [])];
  // No grass grows through petals that lie on it.
  if (key.startsWith('bloom-')) return own.map(([x, z, r]) => [x, z, r > 1 ? r * 1.08 : 0.2]);
  // Under the cap of a small mushroom something may still grow.
  return foot > 2 || foot === 0 ? own.map(([x, z, r]) => [x, z, r + 0.1]) : foot < 0.35 && tall < 1.7 && tall > 1 ? own.map(([x, z, r]) => [x, z, r * 0.45]) : [[0, 0, Math.min(own[0]![2], foot) + 0.05]];
}
const PAVED = new Set(['giants-ruin1', 'flowers-ruin1', 'caps-ruin1', 'puffs-ruin1']);
