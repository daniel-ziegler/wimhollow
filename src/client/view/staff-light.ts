// The light of the Wooden Staff: its beam while no life is in it, which flows like the one of life but in the colors of its wood or of its element, and the glow at its tip for as long as it is on.
import * as THREE from 'three';
import { LOOK, type Element, type Paint } from '../pack/look';
import { MoonBeam, type Shine } from '../pack/moon';
import { isQuiet } from '../others';
import { tuned } from '../tune';

const LIGHT = tuned('bloom_staff', 'Light', { thick: 0.8, light: 0.5, around: 0.42, tip: 0.55, sparkles: 10, size: 0.12 }, {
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
/** A small round cloud with a firm edge, lighter at its top, so that it shows on grass as well as on sand. */
const cloud = () => dot(pen => { pen.fillStyle = '#6d6a60'; pen.beginPath(); pen.arc(32, 32, 27, 0, 7); pen.fill(); pen.fillStyle = '#c9c4b4'; pen.beginPath(); pen.arc(32, 31, 23, 0, 7); pen.fill(); pen.fillStyle = '#ebe6d6'; pen.beginPath(); pen.arc(27, 25, 12, 0, 7); pen.fill(); });
/** Four thin points, which end a little before the border, so that a big one isn't cut off there. */
const star = () => dot(pen => { pen.fillStyle = '#fff'; pen.beginPath(); pen.moveTo(32, 4); for (const [x, y, a, b] of [[36, 28, 60, 32], [36, 36, 32, 60], [28, 36, 4, 32], [28, 28, 32, 4]] as const) { pen.lineTo(x, y); pen.lineTo(a, b); } pen.fill(); });

type At = { x: number; y: number; z: number };
/** A staff that finds nobody: so many small dull puffs, how big they get in tiles, how long they last in milliseconds, how far they rise, and how much of the glow is left between them. */
const FIZZLE = tuned('bloom_staff', 'Nobody in reach', { puffs: 5, big: 0.34, lasts: 700, rises: 0.6, glow: 0.12 }, {
  puffs: ['Puffs', 1, 12], big: ['Size of a puff', 0.1, 1], lasts: ['How long a puff lasts, ms', 200, 1500], rises: ['How far they rise', 0, 1.5], glow: ['Glow that is left', 0, 1],
});
const DULL = ['#ffffff', '#d8d4c8'];
interface Puff { sprite: THREE.Sprite; at: number; lasts: number; size: number; from: At; way: At }
interface Sparkle { sprite: THREE.Sprite; at: number; lasts: number; size: number; from: At; way: At }
const MOST = 48;

export class StaffLight {
  readonly group = new THREE.Group();
  private readonly beams = new Map<number, MoonBeam>();
  /** Which of them are somebody else's, and so fainter. A beam that goes over to you begins anew. */
  private readonly quiet = new Map<MoonBeam, boolean>();
  private readonly tips = new Map<number, THREE.Sprite>();
  private readonly seen = new Set<number>();
  private readonly halo = soft();
  private readonly point = star();
  private readonly smoke = cloud();
  /** One paint for all sparkles of a color, because each only grows and shrinks. */
  private readonly paints = new Map<string, THREE.SpriteMaterial>();
  private readonly sparkles: Sparkle[] = [];
  private readonly puffs: Puff[] = [];
  /** When each staff last fizzled. */
  private readonly fizzled = new Map<number, number>();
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
  first() { return [new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smoke, color: DULL[0]!, transparent: true, depthWrite: false })), new THREE.Sprite(this.paint(WOOD.bright)), new THREE.Sprite(new THREE.SpriteMaterial({ map: this.halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))]; }
  /** One picture of the light at the tip. much: 0 to 1. */
  glow(who: number, e: Element | null, at: At, much: number, now: number, passed: number) {
    const tip = this.tipOf(who), c = colorsOf(e), size = 2 * LIGHT.tip * much * (1 + 0.08 * Math.sin(now / 130) + 0.05 * Math.sin(now / 57)); this.seen.add(who);
    tip.visible = size > 0.01; tip.position.set(at.x, at.y, at.z); tip.scale.set(size, size, 1); tip.material.color.set(c.glow);
    if (this.calm.matches) return;
    for (let n = LIGHT.sparkles * much * Math.min(passed, 100) / 1000 + Math.random(); n >= 1; n--) {
      if (this.sparkles.length >= MOST) break;
      // They drift up from the tip, and none along the beam: Tobias wants no trails of stars.
      const a = Math.random() * 6.283;
      const from = { x: at.x + Math.sin(a) * 0.2, y: at.y + Math.cos(a) * 0.2, z: at.z };
      const way = { x: Math.sin(a) * 0.2, y: 0.4, z: Math.cos(a) * 0.2 };
      const sprite = new THREE.Sprite(this.paint(Math.random() < 0.5 ? c.bright : c.middle)); sprite.renderOrder = 14; this.group.add(sprite);
      this.sparkles.push({ sprite, at: now, lasts: 350 + Math.random() * 350, size: LIGHT.size * (0.6 + Math.random() * 0.9), from, way });
    }
  }
  /** What is left of the glow of a staff that finds nobody: it catches for a moment and goes out again. */
  sputter(who: number, now: number) { const since = now - (this.fizzled.get(who) ?? -1e9); return FIZZLE.glow + (since < 260 ? 0.35 * (1 - since / 260) * (Math.sin(since / 14) > -0.2 ? 1 : 0.35) : 0); }
  /** It tries, and nothing comes. part: how much of a whole one. */
  fizzle(who: number, at: At, now: number, part = 1) {
    this.fizzled.set(who, now);
    const many = Math.max(1, Math.round(FIZZLE.puffs * part)), turn = Math.random() * 6.283;
    for (let i = 0; i < many; i++) {
      const a = turn + i / many * 6.283, sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smoke, color: DULL[i % DULL.length]!, transparent: true, depthWrite: false })); sprite.renderOrder = 13; this.group.add(sprite);
      const still = this.calm.matches ? 0 : 1;
      this.puffs.push({ sprite, at: now + i * 25, lasts: FIZZLE.lasts * (0.75 + 0.5 * Math.random()), size: FIZZLE.big * (0.7 + 0.6 * Math.random()) * (0.6 + 0.4 * part), from: { x: at.x + 0.1 * Math.sin(a), y: at.y + 0.08 * Math.cos(a), z: at.z }, way: { x: 0.22 * Math.sin(a) * still, y: FIZZLE.rises * (0.6 + 0.5 * Math.random()) * still, z: 0.12 * Math.cos(a) * still } });
    }
  }
  /** One picture of a beam. */
  beam(who: number, e: Element | null, from: At, to: At, shine: Shine, now: number, facing: THREE.Quaternion) {
    let beam = this.beams.get(who); if (beam && this.quiet.get(beam) !== isQuiet()) { this.group.remove(beam.group); beam.dispose(); this.quiet.delete(beam); beam = undefined; }
    if (!beam) { this.beams.set(who, beam = new MoonBeam()); this.quiet.set(beam, isQuiet()); this.group.add(beam.group); }
    const paint = paintOf(e); beam.group.visible = true;
    beam.show(paint, new THREE.Vector3(from.x, from.y, from.z), new THREE.Vector3(to.x, to.y, to.z), shine, 0.17 * paint.size * paint.thick * LIGHT.thick, LIGHT.around, now / 1000 * paint.speed, facing);
  }
  /** Before the others of a picture. */
  begin() { this.seen.clear(); for (const b of this.beams.values()) b.group.visible = false; }
  /** After them. */
  end(now: number) {
    for (const [who, tip] of this.tips) if (!this.seen.has(who)) { this.group.remove(tip); tip.material.dispose(); this.tips.delete(who); }
    for (const [who, b] of this.beams) if (!b.group.visible) { this.group.remove(b.group); b.dispose(); this.quiet.delete(b); this.beams.delete(who); }
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i]!, t = (now - p.at) / p.lasts;
      if (t >= 1) { this.group.remove(p.sprite); p.sprite.material.dispose(); this.puffs.splice(i, 1); continue; }
      const k = Math.max(0, t), out = 1 - (1 - k) ** 2, size = Math.max(0.001, p.size * (0.35 + 0.65 * out));
      p.sprite.visible = t >= 0; p.sprite.material.opacity = 0.9 * (1 - k ** 3);
      p.sprite.position.set(p.from.x + p.way.x * out, p.from.y + p.way.y * out, p.from.z + p.way.z * out); p.sprite.scale.set(size, size, 1);
    }
    for (const who of this.fizzled.keys()) if (!this.seen.has(who) && now - this.fizzled.get(who)! > 1000) this.fizzled.delete(who);
    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const s = this.sparkles[i]!, t = (now - s.at) / s.lasts;
      if (t >= 1) { this.group.remove(s.sprite); this.sparkles.splice(i, 1); continue; }
      const k = Math.max(0, (now - s.at) / 1000), size = Math.max(0.001, s.size * Math.sin(Math.PI * t) * 2);
      s.sprite.position.set(s.from.x + s.way.x * k, s.from.y + s.way.y * k, s.from.z + s.way.z * k); s.sprite.scale.set(size, size, 1);
    }
  }
}
