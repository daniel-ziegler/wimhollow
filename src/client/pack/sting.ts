// How any enemy takes an element, on top of its own poses. Fire leaves it sooty and shivering, a small shock makes it twitch, and a stun locks every muscle.
import * as THREE from 'three';
import type { Ail } from '../elements';
import { others } from '../others';
import type { SeenImp } from '../fight';
import type { Figure } from '../view/features/figures';
import { cover, flashesOf, type Fused } from '../view/fused';
import { PARTS } from '../view/ink';
import { ZAP } from './arc';
import { linear, NOISE } from './field';
import { LOOK } from './look';
import { clamp, smooth } from '../../rules/numbers';

/** In milliseconds: the face of a small shock, whose other numbers are in ZAP, the flare when fire hits, and how long a stun takes to let go. */
const FACE = 220, FLARE = 260, FRIZZ = 420;
/** Whoever is beaten loses their color, all of them alike, so that nobody takes them for a target any more: from when to when, how much of it, and what is left in the shade, in the middle and in the light. */
const DRAINS = { from: 30, to: 140, much: 0.86, colors: ['#5f5872', '#9a92ab', '#cfc8da'].map(linear) };
const VERTEX = /* glsl */`${PARTS.place}
out vec3 vAt; out vec3 vN; void main() { mat4 place = PLACE; vec4 w = place*vec4(position, 1.); vAt = w.xyz; vN = mat3(place)*normal; gl_Position = projectionMatrix*viewMatrix*w; }`;
const FRAGMENT = /* glsl */`precision highp float; in vec3 vAt; in vec3 vN; out vec4 o; ${NOISE} uniform int uZap; uniform float uLevel, uSeed, uSolid; uniform vec3 uColors[4]; uniform vec2 uFrom;
void main() {
  float lit = dot(normalize(vN), normalize(vec3(-.45, .8, .4))); vec2 q = vec2(atan(vAt.x - uFrom.x, vAt.z - uFrom.y)*1.5, vAt.y*2.2); vec3 c;
  if (uZap == 1) { // One or two sparks over a body that is a little darker, not a net of them. At the first moment it is all light.
    float l = abs(ns(q*.95 + uSeed*vec2(3.7, 5.3)) - .5) + (ns(q*.8 + uSeed*vec2(-4.1, 2.9)) > .5 ? 1. : 0.);
    c = l < .02 ? uColors[3] : l < .042 ? uColors[2] : lit > .35 ? uColors[0] : uColors[0]*.4; float solid = l < .042 ? 1. : .3;
    c = mix(c, lit > -.1 ? uColors[3] : uColors[2], uLevel); o = vec4(screen(c), mix(solid, .97, uLevel)*uSolid); return;
  }
  if (uZap == 2) { o = vec4(screen(lit > .45 ? uColors[2] : lit > -.1 ? uColors[1] : uColors[0]), uLevel); return; }
  // Soot from the feet up, with a glowing edge.
  float over = uLevel - vAt.y - (cell(q*2.).z*.22 + ns(q*3.5)*.12); if (over < 0.) discard;
  c = over < .05 ? uColors[2] : lit > .3 ? uColors[1] : uColors[0]; o = vec4(screen(c), uSolid);
}`;
const paint = () => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4, defines: { ...PARTS.define }, uniforms: { ...PARTS.uniform(), uZap: { value: 0 }, uLevel: { value: 0 }, uSeed: { value: 0 }, uSolid: { value: 1 }, uColors: { value: [0, 0, 0, 0].map(() => new THREE.Vector3()) }, uFrom: { value: new THREE.Vector2() } } });
/** For the loading screen, so that the first enemy that burns is no surprise for the graphics chip. */
export const sample = () => new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.01), paint());

/** A number from -1 to 1 that is the same for the same `n`. */
const jump = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };

export class Sting {
  private readonly paint = paint();
  private readonly coats: readonly Fused[]; private readonly faces: readonly Fused[]; private readonly flashes: readonly THREE.MeshBasicMaterial[];
  /** What the last picture added to the figure, to be taken off before the next. Some figures set their size only once. */
  private readonly own = new THREE.Vector3(1, 1, 1); private roll = 0;
  private freed = -1e9; private was = false;

  constructor(private readonly figure: Figure) {
    // The coat goes over the same shapes that flash.
    const bare = new Set<THREE.Object3D>(); for (const face of figure.bare ?? []) face.traverse(o => bare.add(o));
    this.flashes = flashesOf(figure.group);
    this.coats = cover(figure.group, this.paint, part => !bare.has(part)); this.faces = cover(figure.group, this.paint, part => bare.has(part));
  }
  dispose() { this.paint.dispose(); }

  private flash(color: string, power: number) { for (const f of this.flashes) { f.color.set(color); f.opacity = power; f.visible = true; } }

  pose(imp: SeenImp, now: number, seconds: number, ail: Ail | undefined, /** Lightning stunned it, if anything did. */ shocked = true, /** Fire shows on it as a look of its own, see worn.ts. */ worn = false, /** How much shows of what is on it: less if only others hit it (others.ts). */ much = 1) {
    const { group } = this.figure, stunned = imp.state === 'stunned', dead = imp.state === 'dead';
    group.scale.divide(this.own); group.rotation.z -= this.roll; this.own.set(1, 1, 1); this.roll = 0;
    if (this.was && !stunned) this.freed = now;
    this.was = stunned;
    const twitch = ail && !dead ? now - ail.twitch : 1e9, burning = ail && !dead ? now - ail.burn : 1e9, flare = !stunned && burning < FLARE, faint = stunned ? 0 : 1 - clamp(twitch / ZAP.shakes);
    const seen: SeenImp = stunned ? { ...imp, state: 'hurt', t: 1e6, speed: 0, hitAt: -1e9, litAt: -1e9, mad: false } : imp.gentle || flare || faint ? { ...imp, ...(imp.gentle && { hitAt: -1e9, litAt: -1e9 }), wince: flare && much === 1 || twitch < FACE && !ail?.still } : imp;
    this.figure.pose(seen, now, seconds);
    for (const c of this.coats) c.on = false;
    for (const c of this.faces) c.on = false;
    if (dead) {
      const drained = DRAINS.much * smooth(clamp((imp.t - DRAINS.from) / (DRAINS.to - DRAINS.from))), u = this.paint.uniforms;
      if (drained <= 0) return;
      u.uZap!.value = 2; u.uLevel!.value = drained; DRAINS.colors.forEach((c, i) => { (u.uColors!.value as THREE.Vector3[])[i] = c; });
      for (const c of [...this.coats, ...this.faces]) c.on = true;
      return;
    }

    const { own } = this, n = Math.floor(now / 34) + imp.id * 13;
    if (faint > 0) { // Only a twitch, on top of whatever it is doing.
      const hard = ail?.still ? 0 : faint * ZAP.shake * (imp.soft ?? 1);
      this.roll += jump(n) * 0.06 * hard; own.set(1 + 0.04 * hard, 1 + jump(n + 0.4) * 0.03 * hard, 1 + 0.04 * hard);
      group.position.x += jump(n + 0.1) * 0.025 * hard; group.position.z += jump(n + 0.6) * 0.025 * hard;
    }
    if (flare) {
      const k = much < 1 ? 0 : (1 - burning / FLARE) * (imp.soft ?? 1); this.roll += Math.sin(burning / 24) * 0.05 * k; own.y *= 1 - 0.06 * k;
      if (burning < 90) this.flash(LOOK.fire.bright, 0.6 * much);
    }
    const u = this.paint.uniforms, l = LOOK.lightning, f = LOOK.fire;
    let shown = false;
    if (stunned && !shocked) { // Dizzy: it sinks a little and sways in a circle, with stars over its head (view/features/elements.ts).
      const sunk = clamp(imp.t / 120), a = now / 170 + imp.id * 2; own.set(1 + 0.05 * sunk, 1 - 0.09 * sunk, 1 + 0.05 * sunk); this.roll = Math.sin(a) * 0.13 * sunk; group.position.x += Math.cos(a) * 0.035 * sunk;
    } else if (stunned) { // Every muscle at once: stiff, on its toes, and it rattles.
      const beat = Math.floor(now / 55) + imp.id * 17, hard = 0.3 * (1 - 0.5 * clamp(imp.t / 1300)), down = 1 - clamp(imp.t / 110), tall = (1.1 + jump(beat + 0.2) * 0.025) * (1 - 0.35 * down), wide = 0.96 / Math.sqrt(tall) + 0.15 * down;
      group.position.x += jump(beat) * 0.045 * hard; group.position.z += jump(beat + 0.5) * 0.045 * hard; group.position.y += 0.04 * (1 - down);
      own.set(wide, tall, wide); this.roll = jump(beat + 0.7) * 0.13 * hard;
      shown = true; u.uZap!.value = 1; u.uSolid!.value = 1; u.uLevel!.value = imp.t < 60 ? 1 : 0; u.uSeed!.value = Math.floor(now / 260) % 97 + imp.id; u.uColors!.value = [l.deep, l.middle, l.bright, l.core].map(linear);
    } else if (now - this.freed < FRIZZ) { // It lets go, and sags.
      const q = (now - this.freed) / FRIZZ; own.y *= 1 - 0.15 * Math.sin(q * Math.PI); this.roll += Math.sin((now - this.freed) / 62) * 0.09 * (1 - q);
    }
    if (faint > 0 && twitch < ZAP.current) { // The current runs over it once.
      shown = true; u.uZap!.value = 1; u.uSolid!.value = ail?.still ? others.strength : 1; u.uLevel!.value = twitch < ZAP.flashes ? ZAP.flash : 0; u.uSeed!.value = Math.floor(now / 90) % 97 + imp.id; u.uColors!.value = [l.deep, l.middle, l.bright, l.core].map(linear);
    } else if (!stunned && !worn && ail && now < ail.burnt) { // It smolders, and shivers a little.
      const long = ail.burnt - ail.burn, q = clamp(burning / long), k = clamp((burning - 110) / 90) * (1 - smooth(q)) * (much < 1 ? 0 : 1);
      this.roll += Math.sin(burning / 58) * 0.03 * k;
      shown = true; u.uZap!.value = 0; u.uSolid!.value = 0.88 * much; u.uLevel!.value = 0.95 * Math.min(1, burning / 110) * (1 - clamp((q - 0.45) / 0.55) ** 1.4); u.uColors!.value = ['#2a1722', '#4a2a2e', f.middle, f.bright].map(linear);
    }
    group.scale.multiply(own); group.rotation.z += this.roll;
    if (!shown) return;
    u.uFrom!.value.set(imp.x, imp.z);
    for (const c of this.coats) c.on = true;
    // In the first moment of a shock it is all light, its face too.
    for (const c of this.faces) c.on = stunned && shocked && imp.t < 60;
  }
}
