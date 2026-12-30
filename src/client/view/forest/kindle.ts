// What an element does to the plants that it goes through: they light up from within and let its fire be seen, and what was in fire has scorched tips for a moment, with embers along the edge, until it is green again.
// Only for looks: nothing burns down, spreads or is picked. It is a small map of the ground beside that of tread.ts, which every plant reads once, so it costs the same however many plants stand there.
import * as THREE from 'three';
import { clamp } from '../../../rules/numbers';
import type { Element } from '../../pack/look';
import { tuned } from '../../tune';

export const KINDLE = tuned('fire_patch', 'Plants that fire goes through', { light: 1, through: 1, lasts: 420, scorched: 0.75, heals: 3200, around: 1.1 }, {
  light: ['How brightly they glow', 0, 2.5], through: ['How far fire shows through them', 0, 1], lasts: ['How long they glow, ms', 80, 2500], scorched: ['How far they are scorched', 0, 1], heals: ['How long they stay scorched, ms', 0, 12000], around: ['How far past the blade, in tiles', 0, 2],
});
/** The sliders as the shaders get them: the light, how far things show through, and how far they are scorched. */
export const kindles = { get x() { return KINDLE.light; }, get y() { return KINDLE.through; }, get z() { return KINDLE.scorched; } };
/** As the shaders of plants count: like on the screen. */
const seen = (hex: number) => new THREE.Color(hex).convertLinearToSRGB();
/** The light of each element in a leaf, and how long it stays, as a part of `lasts`. */
export const LIGHT: Record<Element, { color: THREE.Color; stays: number }> = {
  fire: { color: seen(0xffb640), stays: 0.72 }, lightning: { color: seen(0x7fd0ff), stays: 0.45 }, frost: { color: seen(0x9fe4ff), stays: 1 }, wind: { color: seen(0x8fcfbb), stays: 0.5 },
  shadow: { color: seen(0x8a4fd0), stays: 1.1 }, radiance: { color: seen(0xffd45e), stays: 1.1 }, life: { color: seen(0x74e04a), stays: 1.3 },
};
const DOTS = 5, TILES = 64, SIDE = DOTS * TILES; // as in tread.ts
const wrap = (i: number) => ((i % SIDE) + SIDE) % SIDE;
interface Dot { r: number; g: number; b: number; heat: number; stays: number; burnt: number }

export class Kindle {
  /** Red, green and blue: the light in the plants there. Alpha: how far they are scorched. */
  readonly map: THREE.DataTexture;
  private readonly source: THREE.DataTexture;
  private readonly data = new Uint8Array(SIDE * SIDE * 4);
  private readonly changed = new THREE.Box2();
  private readonly dots = new Map<number, Dot>();
  private sent = false;
  constructor() {
    this.map = new THREE.DataTexture(this.data, SIDE, SIDE); this.map.wrapS = this.map.wrapT = THREE.RepeatWrapping; this.map.minFilter = this.map.magFilter = THREE.LinearFilter;
    this.map.onUpdate = () => { this.sent = true; }; this.map.needsUpdate = true;
    this.source = new THREE.DataTexture(this.data, SIDE, SIDE);
  }
  renew() { this.sent = false; this.map.needsUpdate = true; }
  /** As in tread.ts. */
  send(renderer: THREE.WebGLRenderer) {
    if (this.changed.isEmpty()) return;
    if (this.sent) renderer.copyTextureToTexture(this.source, this.map, this.changed, this.changed.min);
    this.changed.makeEmpty();
  }
  /** These elements go through the plants around a place. much: how strongly, from 0 to 1, from the place and how far that is. scorches: whether fire leaves them brown. */
  touch(es: readonly Element[], x: number, z: number, reach: number, much: (dx: number, dz: number, away: number) => number, scorches = true) {
    if (!es.length) return;
    const n = es.length, light = { r: 0, g: 0, b: 0, stays: 0 }, burns = scorches && es.includes('fire');
    for (const e of es) { const { color, stays } = LIGHT[e]; light.r += color.r / n; light.g += color.g / n; light.b += color.b / n; light.stays += stays / n; }
    for (let j = Math.floor((z - reach) * DOTS); j <= (z + reach) * DOTS; j++) for (let i = Math.floor((x - reach) * DOTS); i <= (x + reach) * DOTS; i++) {
      const dx = (i + 0.5) / DOTS - x, dz = (j + 0.5) / DOTS - z, away = Math.hypot(dx, dz), heat = away < reach ? clamp(much(dx, dz, away)) : 0;
      if (heat < 0.02) continue;
      const at = wrap(j) * SIDE + wrap(i), dot = this.dots.get(at);
      if (!dot) this.dots.set(at, { ...light, heat, burnt: burns ? heat : 0 });
      else { if (heat >= dot.heat) Object.assign(dot, light, { heat }); if (burns) dot.burnt = Math.max(dot.burnt, heat); }
    }
  }
  frame(elapsed: number) {
    if (!this.dots.size) return;
    const ms = Math.min(elapsed, 0.1) * 1000, { min, max } = this.changed;
    for (const [at, dot] of this.dots) {
      const i = at * 4, column = at % SIDE, row = Math.floor(at / SIDE);
      dot.heat = Math.max(0, dot.heat * Math.exp(-ms / (KINDLE.lasts * dot.stays)) - ms / 6000); dot.burnt = Math.max(0, dot.burnt - ms / Math.max(1, KINDLE.heals));
      const k = 255 * Math.min(1, dot.heat);
      this.data[i] = dot.r * k; this.data[i + 1] = dot.g * k; this.data[i + 2] = dot.b * k; this.data[i + 3] = 255 * dot.burnt;
      if (!dot.heat && !dot.burnt) this.dots.delete(at);
      min.x = Math.min(min.x, column); min.y = Math.min(min.y, row); max.x = Math.max(max.x, column + 1); max.y = Math.max(max.y, row + 1);
    }
  }
  dispose() { this.map.dispose(); this.source.dispose(); }
}
/** For the vertex shader of plants. x: how much glows there, from 0 to 1. While it does, a plant hides nothing that is behind it, as beside a body. */
export const KINDLED_GLSL = /* glsl */`uniform sampler2D uKindle; uniform vec3 uKindles;
float alight(vec4 k) { return uKindles.y*smoothstep(.02, .14, max(k.r, max(k.g, k.b))); }`;
/** How tall a plant stands next to its own height: it rises while something green (Life) goes through it, and sinks while something violet (Shadow) does. */
export const RISEN_GLSL = /* glsl */`
float risen(vec4 k) { return 1. + .5*smoothstep(.06, .34, k.g - max(k.r, k.b)) - .3*smoothstep(.05, .22, min(k.r, k.b) - k.g); }`;
/** For water. An element over it shines in it, in broken streaks that sway: the light of the plants beside it, from the same map. */
export const SHINING_GLSL = /* glsl */`uniform sampler2D uKindle;
vec3 shining(vec3 c, vec2 p) { vec3 k = texture(uKindle, p*${1 / TILES}).rgb; float most = max(k.r, max(k.g, k.b)); if (most < .015) return c;
  vec2 q = vec2(dot(p, uRight.xz), dot(p, uUp.xz)*1.55); float wave = ns(vec2(q.x*1.6, q.y*7. - uTime*1.1)) - .5;
  k = texture(uKindle, (p + uRight.xz*wave*.7)*${1 / TILES}).rgb; most = max(k.r, max(k.g, k.b)); if (most < .015) return c;
  float light = min(.85, (.3*most + .75*smoothstep(-.02, .06, wave + (most - .55)*.5)*smoothstep(.05, .4, most))); vec3 hue = k/most; return mix(c, mix(hue, hue*hue, .7), light); }`;
/** For their fragment shader. c: the plant as it is lit. leaf: its own color before light. up: how high on the plant, from 0 to 1. n: some noise. */
export const KINDLE_GLSL = /* glsl */`uniform vec3 uKindles;
vec3 kindled(vec3 c, vec3 leaf, vec4 k, float up, float n) {
  float burnt = smoothstep(.45, .9, k.a)*uKindles.z;
  if (burnt > .01) { float over = up - (1.02 - .5*burnt + (n - .5)*.3); c = mix(c, (.35 + c.g)*vec3(.72, .42, .16), smoothstep(-.12, .12, over)*min(1., burnt*1.5)); c += vec3(1., .34, .05)*smoothstep(.05, .0, abs(over))*smoothstep(.86, 1., k.a)*.7; }
  float most = max(k.r, max(k.g, k.b)); if (most > .004) { float light = uKindles.x*pow(most, 1.5)*(.7 + .5*up)*(.85 + .3*n); c = mix(c, leaf, .6*min(1., light)); c = 1. - (1. - clamp(c, 0., 1.))*(1. - k.rgb/most*min(.85, (.16 + .95*leaf.g)*light)); } return c; }`;
