// The light of the Wooden Staff: its beam while no life is in it, which flows like the one of life but in the colors of its wood or of its element, and the glow at its tip for as long as it is on.
import * as THREE from 'three';
import { LOOK, type Element, type Paint } from '../pack/look';
import { MoonBeam, type Shine } from '../pack/moon';
import { tuned } from '../tune';

const LIGHT = tuned('bloom_staff', 'Light', { thick: 0.8, light: 0.5, around: 0.42, tip: 0.55, sparkles: 26, size: 0.12 }, {
  thick: ['Beam without Life: thickness', 0.2, 2], light: ['Beam without Life: glow', 0, 2], around: ['Light around whoever it hits', 0, 1.2], tip: ['Glow at the tip', 0, 1.5], sparkles: ['Sparkles a second', 0, 100], size: ['Size of a sparkle', 0.03, 0.4],
});
/** Light like sap in fresh wood: near the green of life, and far from fire. From the edge in and then the light around it. */
const WOOD = { deep: '#a9a336', middle: '#e3d964', bright: '#fbf6ac', core: '#fffff0', glow: '#dfe878' };
const colorsOf = (e: Element | null) => (e ? LOOK[e] : WOOD);
const paintOf = (e: Element | null): Paint => { const { deep, middle, bright, core, glow } = colorsOf(e); return { ...LOOK.life, deep, middle, bright, core, glow, light: LIGHT.light }; };

function dot(draw: (pen: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = c.height = 64; draw(c.getContext('2d')!);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; return map;
}
const soft = () => dot(pen => { const g = pen.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.25, 'rgba(255,255,255,.5)'); g.addColorStop(0.6, 'rgba(255,255,255,.13)'); g.addColorStop(1, 'rgba(255,255,255,0)'); pen.fillStyle = g; pen.fillRect(0, 0, 64, 64); });
/** Four thin points, which end a little before the border, so that a big one isn't cut off there. */
const star = () => dot(pen => { pen.fillStyle = '#fff'; pen.beginPath(); pen.moveTo(32, 4); for (const [x, y, a, b] of [[36, 28, 60, 32], [36, 36, 32, 60], [28, 36, 4, 32], [28, 28, 32, 4]] as const) { pen.lineTo(x, y); pen.lineTo(a, b); } pen.fill(); });

type At = { x: number; y: number; z: number };
interface Sparkle { sprite: THREE.Sprite; at: number; lasts: number; size: number; from: At; way: At }
const MOST = 48;

export class StaffLight {
  readonly group = new THREE.Group();
  private readonly beams = new Map<number, MoonBeam>();
  private readonly tips = new Map<number, THREE.Sprite>();
  private readonly seen = new Set<number>();
  private readonly halo = soft();
  private readonly point = star();
  /** One paint for all sparkles of a color, because each only grows and shrinks. */
  private readonly paints = new Map<string, THREE.SpriteMaterial>();
  private readonly sparkles: Sparkle[] = [];
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  private paint(color: string) {
    let p = this.paints.get(color);
    if (!p) this.paints.set(color, p = new THREE.SpriteMaterial({ map: this.point, color, transparent: true, depthWrite: false }));
    return p;
  }
  private tipOf(who: number) {
    let tip = this.tips.get(who);
    if (!tip) { this.tips.set(who, tip = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))); tip.renderOrder = 12; this.group.add(tip); }
    return tip;
  }
  first() { return [new THREE.Sprite(this.paint(WOOD.bright)), new THREE.Sprite(new THREE.SpriteMaterial({ map: this.halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))]; }
  /** One picture of the light at the tip. much: 0 to 1. `to` is where a beam goes, for the sparkles that ride along. */
  glow(who: number, e: Element | null, at: At, much: number, to: At | null, now: number, passed: number) {
    const tip = this.tipOf(who), c = colorsOf(e), size = 2 * LIGHT.tip * much * (1 + 0.08 * Math.sin(now / 130) + 0.05 * Math.sin(now / 57)); this.seen.add(who);
    tip.visible = size > 0.01; tip.position.set(at.x, at.y, at.z); tip.scale.set(size, size, 1); tip.material.color.set(c.glow);
    if (this.calm.matches) return;
    for (let n = LIGHT.sparkles * much * Math.min(passed, 100) / 1000 + Math.random(); n >= 1; n--) {
      if (this.sparkles.length >= MOST) break;
      // Most ride along the beam, the others drift up from the tip.
      const rides = to !== null && Math.random() < 0.6, t = rides ? Math.random() * 0.85 : 0, a = Math.random() * 6.283, off = rides ? 0.16 : 0.2;
      const from = { x: at.x + (to ? (to.x - at.x) * t : 0) + Math.sin(a) * off, y: at.y + (to ? (to.y - at.y) * t : 0) + Math.cos(a) * off, z: at.z + (to ? (to.z - at.z) * t : 0) };
      const way = rides ? { x: (to!.x - at.x) * 0.25, y: 0.2, z: (to!.z - at.z) * 0.25 } : { x: Math.sin(a) * 0.2, y: 0.4, z: Math.cos(a) * 0.2 };
      const sprite = new THREE.Sprite(this.paint(Math.random() < 0.5 ? c.bright : c.middle)); sprite.renderOrder = 14; this.group.add(sprite);
      this.sparkles.push({ sprite, at: now, lasts: 350 + Math.random() * 350, size: LIGHT.size * (0.6 + Math.random() * 0.9), from, way });
    }
  }
  /** One picture of a beam. fat: how much wider than usual. */
  beam(who: number, e: Element | null, from: At, to: At, shine: Shine, fat: number, now: number, facing: THREE.Quaternion) {
    let beam = this.beams.get(who); if (!beam) { this.beams.set(who, beam = new MoonBeam()); this.group.add(beam.group); }
    const paint = paintOf(e); beam.group.visible = true;
    beam.show(paint, new THREE.Vector3(from.x, from.y, from.z), new THREE.Vector3(to.x, to.y, to.z), shine, 0.17 * paint.size * paint.thick * LIGHT.thick * fat, LIGHT.around, now / 1000 * paint.speed, facing);
  }
  /** Before the others of a picture. */
  begin() { this.seen.clear(); for (const b of this.beams.values()) b.group.visible = false; }
  /** After them. */
  end(now: number) {
    for (const [who, tip] of this.tips) if (!this.seen.has(who)) { this.group.remove(tip); tip.material.dispose(); this.tips.delete(who); }
    for (const [who, b] of this.beams) if (!b.group.visible) { this.group.remove(b.group); b.dispose(); this.beams.delete(who); }
    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const s = this.sparkles[i]!, t = (now - s.at) / s.lasts;
      if (t >= 1) { this.group.remove(s.sprite); this.sparkles.splice(i, 1); continue; }
      const k = Math.max(0, (now - s.at) / 1000), size = Math.max(0.001, s.size * Math.sin(Math.PI * t) * 2);
      s.sprite.position.set(s.from.x + s.way.x * k, s.from.y + s.way.y * k, s.from.z + s.way.z * k); s.sprite.scale.set(size, size, 1);
    }
  }
}
