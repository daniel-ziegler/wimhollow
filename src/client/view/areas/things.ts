// The giant trunks, flowers and mushrooms of the areas. Each was painted ahead from its real shape, exactly as the camera sees it, with a second picture that says how near every point is (scripts/areas).
// So one flat card stands for it, and still people walk in front of it, behind it and between its roots.
import * as THREE from 'three';
import feet from '../../../rules/area-feet.json';
import { GRANDS, type AreaId } from '../../../rules/areas-map';
import type { Scenery } from '../../../rules/map';
import { custom, marks, TREE } from '../ink';
import type { Look } from '../land';
import { LAMPLIGHT, type Lamp } from '../sky';
import sheets from './sheets.json';

const PICTURES = import.meta.glob('./*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
/** Where it lies on the sheet, its edges on the screen measured in tiles from its foot, and how near its points are at the least and the most. */
type Card = readonly [x: number, y: number, wide: number, high: number, left: number, bottom: number, right: number, top: number, least: number, most: number];
const cardsOf = (look: number) => { const { key, area } = GRANDS[look]!; return (sheets[area].cards as unknown as Record<string, readonly Card[]>)[key] ?? []; };
const RISE = 0.7660444; // how much of a height shows on the screen
/** Someone who walks past makes none of these move, but the wind does: how far, at the top. */
const SWAYS: { readonly [A in AreaId]?: number } = { birches: 0.1, flowers: 0.16 };
const HIGHEST = 30; // where the giant trunks end, above any picture
const NUMBERS = 16, SOON = 30, FAR = 90; // tiles around the picture where an area's sheet is fetched, and where it is let go

const VERTEX = /* glsl */`in vec4 aSpot, aFrame, aAt, aNear; uniform vec3 uRight; uniform vec2 uSheet; uniform float uTime; out vec3 vAt, vPlain; out vec2 vUv, vDepth; flat out vec4 vOwn; flat out float vShown; out float vUp;
float wave(float t) { return sin(t) + .5*sin(t*1.7 + 1.); }
void main() { vec2 k = position.xy + .5; vec2 s = mix(aFrame.xy, aFrame.zw, k)*aSpot.z; vUv = vec2(mix(aAt.x + 1., aAt.z - 1., k.x), mix(aAt.w - 1., aAt.y + 1., k.y))/uSheet; vUp = s.y;
  float lean = max(s.y, 0.)*max(s.y, 0.)*.022*aNear.z*(.4 + wave(uTime*.9 + aSpot.x*.35 + aSpot.y*.2));
  vPlain = vec3(aSpot.x, 0., aSpot.y) + uRight*s.x + vec3(0., s.y/${RISE}, 0.); vAt = vPlain; vOwn = vec4(aNear.xy*aSpot.z, step(1.5, aNear.w), aSpot.w); vShown = aNear.w > 1.5 ? 1. : aNear.w;
  gl_Position = projectionMatrix*viewMatrix*vec4(vPlain + uRight*lean, 1.); vDepth = vec2(gl_Position.z, projectionMatrix[2][2]); }`;
const FRAGMENT = /* glsl */`in vec3 vAt, vPlain; in vec2 vUv, vDepth; flat in vec4 vOwn; flat in float vShown; in float vUp; uniform sampler2D uPicture, uNear; uniform vec3 uFrom, uRight, uUp, uMe; uniform float uOpen;
float rough(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(mistHash(i), mistHash(i + vec2(1, 0)), f.x), mix(mistHash(i + vec2(0, 1)), mistHash(i + 1.), f.x), f.y); }
void main() { vec4 c = texture(uPicture, vUv); if (c.a < .5) discard;
  // A giant trunk comes and goes in fine dots.
  if (vShown < .999 && fract(52.9829189*fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) >= vShown) discard;
  float near = mix(vOwn.x, vOwn.y, texture(uNear, vUv).r); vec3 at = vPlain + uFrom*near;
  // It opens around you while it hides you, with an uneven edge.
  if (uOpen > 0.) { vec3 d = at - uMe - vec3(0., .5, 0.); if (dot(d, uFrom) > .35) { vec2 q = vec2(dot(d, uRight), dot(d, uUp)); float r = length(q*vec2(1., .9)) + (rough(q*2.6 + 40.) - .5)*.75; if (r < uOpen) discard; if (r < uOpen + .07) c.rgb *= .62; } }
  gl_FragDepth = (vDepth.x + (near + .1)*vDepth.y)*.5 + .5;
  vec3 k = lightOn(at); if (vOwn.z > 0.) k = mix(k, vec3(1.02, 1.06, 1.1), uDark*vOwn.z*smoothstep(.15, .6, vUp/vOwn.w));
  o = vec4(screen(inMist(inLight(c.rgb/pow(c.a, 2.2), k), mistOn(at))), 1.); }`;

interface Sheet { readonly area: AreaId; readonly all: Scenery[]; mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> | null; asked: boolean; readonly box: readonly [west: number, east: number, north: number, south: number] }
const load = async (area: string) => {
  const [color, near] = await Promise.all([`./${area}.webp`, `./${area}-near.webp`].map(name => new THREE.TextureLoader().loadAsync(PICTURES[name]!)));
  color!.colorSpace = THREE.SRGBColorSpace; color!.premultiplyAlpha = true; color!.anisotropy = 2;
  near!.generateMipmaps = false; near!.minFilter = THREE.LinearFilter;
  return { color: color!, near: near! };
};

export class AreaThings {
  readonly group = new THREE.Group();
  readonly lamps: readonly Lamp[];
  private readonly sheets: Sheet[];
  private readonly shared;
  private readonly card = new THREE.PlaneGeometry(1, 1);
  private readonly there = new Set<Scenery>();
  private open = 0;
  private drawnAt = { x: 1e9, z: 1e9, wide: 0, tall: 0 };
  private gone = false;
  /** How much shows of the giant trunks that are coming or going. */
  private readonly fading = new Map<Scenery, number>();

  constructor(scenery: readonly Scenery[], private readonly axes: { right: THREE.Vector3; up: THREE.Vector3; from: THREE.Vector3 }) {
    const byArea = new Map<AreaId, Scenery[]>();
    for (const s of scenery) if (s.kind === 'grand') { const { area } = GRANDS[s.look!]!, list = byArea.get(area); if (list) list.push(s); else byArea.set(area, [s]); }
    this.sheets = [...byArea].map(([area, all]) => ({ area, all, mesh: null, asked: false, box: [Math.min(...all.map(s => s.x)), Math.max(...all.map(s => s.x)), Math.min(...all.map(s => s.z)), Math.max(...all.map(s => s.z))] }));
    this.shared = { uRight: { value: axes.right }, uUp: { value: axes.up }, uFrom: { value: axes.from }, uTime: { value: 0 }, uMe: { value: new THREE.Vector3() }, uOpen: { value: 0 } };
    this.lamps = (byArea.get('glow') ?? []).flatMap((s): Lamp[] => {
      const { key, tall, foot } = GRANDS[s.look!]!, color = key.startsWith('mint') || key === 'shine1' ? LAMPLIGHT.mint : key.startsWith('blue') || key === 'shine2' ? LAMPLIGHT.blue : LAMPLIGHT.violet;
      return foot > 0 ? [{ x: s.x, y: Math.min(1.6, tall * 0.4), z: s.z, wide: tall > 2 ? 2.6 + tall * 0.42 : 1.7, color }] : [];
    });
  }

  private async make(sheet: Sheet) {
    sheet.asked = true;
    const { area } = sheet, { color, near } = await load(area).catch(error => { sheet.asked = false; throw error; }), { size } = sheets[area];
    if (this.gone) { color.dispose(); near.dispose(); return; }
    const shape = new THREE.InstancedBufferGeometry(), paint = custom(VERTEX, FRAGMENT, { ...this.shared, uSheet: { value: new THREE.Vector2(...size) }, uPicture: { value: color }, uNear: { value: near } }, marks(TREE));
    color.flipY = near.flipY = false; color.needsUpdate = near.needsUpdate = true;
    shape.index = this.card.index; shape.setAttribute('position', this.card.getAttribute('position')); shape.instanceCount = 0;
    const mesh = sheet.mesh = new THREE.Mesh(shape, paint);
    mesh.frustumCulled = false; mesh.renderOrder = -2; mesh.matrixAutoUpdate = false;
    this.group.add(mesh);
    this.drawnAt.x = 1e9;
  }
  private drop(sheet: Sheet) {
    const { mesh } = sheet;
    if (!mesh) return;
    this.group.remove(mesh); mesh.geometry.deleteAttribute('position'); mesh.geometry.index = null; mesh.geometry.dispose();
    for (const name of ['uPicture', 'uNear']) (mesh.material.uniforms[name]!.value as THREE.Texture).dispose();
    mesh.material.dispose(); sheet.mesh = null; sheet.asked = false;
  }

  /** Whether one of them stands between you and the camera. */
  private covers(me: { x: number; z: number }) {
    const { right, up } = this.axes;
    for (const { all, mesh } of this.sheets) if (mesh) for (const s of all) {
      const dx = s.x - me.x, dz = s.z - me.z;
      if (Math.abs(dx) + Math.abs(dz) > 26) continue;
      const across = -(dx * right.x + dz * right.z), high = -(dx * up.x + dz * up.z), { foot, tall } = GRANDS[s.look!]!;
      if (high < 0.3 || tall < 2.2) continue;
      for (const [, , , , left, , wide, top] of cardsOf(s.look!)) { const slack = foot > 2 && top > 9 ? 0.2 : 0.1; if (across > (left + slack) * s.size && across < (wide - slack) * s.size && high + 0.45 < top * s.size && high + 0.9 > (foot > 1 ? 0 : top * 0.35) * s.size) return true; }
    }
    return false;
  }

  frame({ focus, wide, tall, seconds, elapsed, me }: Look, opens: number) {
    const { x, z } = focus, d = this.drawnAt;
    this.shared.uTime.value = seconds % 1000;
    if (me) this.shared.uMe.value.set(me.x, 0, me.z);
    this.open = Math.min(1, Math.max(0, this.open + (me && opens > 0 && this.covers(me) ? elapsed / 0.25 : -elapsed / 0.4)));
    this.shared.uOpen.value = opens * 0.62 * this.open * this.open * (3 - 2 * this.open);
    for (const sheet of this.sheets) {
      const [west, east, north, south] = sheet.box, off = Math.hypot(Math.max(0, west - x, x - east), Math.max(0, north - z, z - south)) - tall;
      if (!sheet.asked && off < SOON) void this.make(sheet).catch(error => console.error(`Couldn't draw the ${sheet.area}`, error)); else if (sheet.mesh && off > FAR) this.drop(sheet);
    }
    if (!this.fading.size && Math.abs(d.x - x) + Math.abs(d.z - z) < 1 && d.wide === wide && d.tall === tall) return;
    const jumped = Math.abs(d.x - x) + Math.abs(d.z - z) > 12;
    this.drawnAt = { x, z, wide, tall };
    const { right, up } = this.axes;
    for (const { all, mesh, area } of this.sheets) {
      if (!mesh) continue;
      const cards: number[] = [], size = 1.5;
      for (const s of all) {
        const dx = s.x - x, dz = s.z - z, across = dx * right.x + dz * right.z, high = dx * up.x + dz * up.z;
        if (Math.abs(across) > wide / 2 + 14 || high > tall / 2 + 6 || high < -tall / 2 - 32) continue;
        // A giant whose foot lies below the picture would hide most of it, so it isn't there until you see where it stands.
        let shown = 1;
        if (area === 'giants' && GRANDS[s.look!]!.foot > 0 && GRANDS[s.look!]!.key.startsWith('trunk')) {
          const wanted = high > -tall / 2 - (this.there.has(s) ? 1.6 : 0.6) ? 1 : 0, before = this.fading.get(s) ?? (this.there.has(s) ? 1 : 0);
          shown = jumped ? wanted : Math.min(1, Math.max(0, before + (wanted ? elapsed : -elapsed) / 0.45));
          if (Math.abs(shown - wanted) < 0.01) { shown = wanted; this.fading.delete(s); } else this.fading.set(s, shown);
          if (wanted) this.there.add(s); else this.there.delete(s);
          if (!shown) continue;
        }
        for (const [ax, ay, w, h, l, b, r, top, least, most] of cardsOf(s.look!)) {
          const t = top > 15 ? HIGHEST : top;
          if (across + r * s.size < -wide / 2 - size || across + l * s.size > wide / 2 + size || high + t * s.size < -tall / 2 - size || high + b * s.size > tall / 2 + size) continue;
          const own = GRANDS[s.look!]!, glows = area === 'glow' && own.foot > 0;
          cards.push(s.x, s.z, s.size, t * s.size, l, b, r, t, ax, ay, ax + w, ay + h, least, most, own.foot > 0 ? SWAYS[area] ?? 0 : 0, glows ? 2 : shown);
        }
      }
      const { geometry: shape } = mesh, count = cards.length / NUMBERS;
      let held = (shape.getAttribute('aSpot') as THREE.InterleavedBufferAttribute | undefined)?.data as THREE.InstancedInterleavedBuffer | undefined;
      if (!held || held.count < count) {
        shape.dispose(); held = new THREE.InstancedInterleavedBuffer(new Float32Array(Math.max(64, count * 2) * NUMBERS), NUMBERS);
        ['aSpot', 'aFrame', 'aAt', 'aNear'].forEach((name, i) => shape.setAttribute(name, new THREE.InterleavedBufferAttribute(held!, 4, i * 4)));
      }
      (held.array as Float32Array).set(cards); held.needsUpdate = true;
      shape.instanceCount = count; mesh.visible = count > 0;
    }
  }

  dispose() { this.gone = true; for (const sheet of this.sheets) this.drop(sheet); this.card.dispose(); }
}

type Circle = readonly [x: number, y: number, z: number, r: number];
const FEET = feet as unknown as Record<string, readonly (readonly [number, number, number])[]>;
/** What throws its shadow on the ground, from its foot, at size 1. */
export const shadesOf = (look: number): readonly Circle[] => SHADES[look]!;
const SHADES = GRANDS.map(({ key, area, foot }, look): readonly Circle[] => {
  if (area === 'giants' && foot > 0) return [[0, 0.8, 0, 3.3]];
  if (FEET[key]) return FEET[key]!.map(([x, z, r]) => [x, 0.4, z, r + 0.15]);
  if (key === 'log') return Array.from({ length: 12 }, (_, i): Circle => { const t = i / 11, r = -6.2 + 12.7 * t, u = 1 - 2.1 * t; return [r * 0.7431 - u * 0.6691, 0.7, -r * 0.6691 - u * 0.7431, 1]; });
  if (area === 'birches') return [[0, 4.6, 0, 1.1], [0, 6.1, 0, 0.9], [0, 0.6, 0, 0.45]];
  const [[, , , , left, , right, top] = [0, 0, 0, 0, -1, 0, 1, 1]] = cardsOf(look) as readonly [Card?], half = (right - left) / 2;
  if (area === 'shelves' && foot > 1) return [[0, 0.6, 0, foot + 0.4], [0, 1.8, 0, foot], [0, 3, 0, foot * 0.85]];
  if (area === 'puffs') return [[0, half * 0.6, 0, half * 0.95]];
  return [[0, 0.2, 0, foot + 0.15], [0, Math.max(0.5, (top - half * 0.75) / RISE), 0, half * 0.86]];
});
/** Where no plants grow around one of them, at size 1. The floors of the larger ruins stay clear too. */
export function groundOf(look: number): readonly (readonly [x: number, z: number, r: number])[] {
  const { key, foot } = GRANDS[look]!, own = FEET[key];
  if (own) return [...own, ...(PAVED.has(key) ? [[0.2, 0.2, 2.7] as const] : [])];
  return key === 'log' ? SHADES[look]!.map(([x, , z]) => [x, z, 0.8]) : [[0, 0, foot > 2 ? foot * 1.12 : foot + 0.05]];
}
const PAVED = new Set(['giants-ruin1', 'flowers-ruin1', 'caps-ruin1', 'puffs-ruin1']);
