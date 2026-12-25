// Draws the mist along the edge of the world: flat sheets with billowing edges, one above the other. Each begins a little
// farther out than the one below, so the mist gets thicker and taller toward the edge, and trees stand in it up to their tops.
import * as THREE from 'three';
import { MIST } from '../../../rules/features/mist';
import type { Game } from '../../game';
import { mistOf } from '../../mist';
import { COLORS } from '../palette';
import type { FeatureView, Scene } from './scene';

const SHEETS = 9, LOWEST = 0.25, HIGHEST = 8.5;
/** Tiles that it reaches past the edge. The forest ends there too, see MARGIN in forest.ts. */
const PAST = 34;
/** Drawn after everything else in the world. */
const LAST = 60;

const SHARED = /* glsl */`precision highp float; uniform float uTime; uniform vec3 uMist[3];
float hash(vec2 p) { return fract(sin(dot(mod(p, 289.), vec2(12.9898, 78.233)))*43758.5453); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
/** Round billows from 0 to 1 that drift slowly. */
float billow(vec2 p) { float a = ns(p*.33 + vec2(uTime*.05, -uTime*.03)), b = abs(ns(p*.8 - vec2(uTime*.06, uTime*.02))*2. - 1.), c = abs(ns(p*1.9 + uTime*.05)*2. - 1.); return a*.6 + (1. - b)*.28 + (1. - c)*.12; }
vec3 screen(vec3 c) { return mix(c*12.92, 1.055*pow(max(c, 1e-4), vec3(1./2.4)) - .055, step(.0031, c)); }`;

export class MistScene implements Scene {
  readonly group = new THREE.Group();
  private size = 0;
  private readonly values = {
    uTime: { value: 0 }, uMist: { value: COLORS.mist.map(c => new THREE.Color(c)) },
    uHalf: { value: 0 }, uCover: { value: 0 }, uWide: { value: 1 },
  };
  private readonly sheets = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: this.values, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */`out vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }`,
    fragmentShader: /* glsl */`${SHARED} uniform float uHalf; in vec3 vAt; out vec4 o;
      void main() {
        vec2 d = abs(vAt.xz - uHalf) - (uHalf - ${MIST.begins.toFixed(2)});
        float deep = (d.x > 0. && d.y > 0. ? length(d) : max(d.x, d.y))/${(MIST.begins - MIST.turns).toFixed(2)}, high = (vAt.y - ${LOWEST})/${(HIGHEST - LOWEST).toFixed(2)};
        float c = deep + (billow(vAt.xz + high*17.) - .62)*.7 - high*1.7, e = fwidth(c) + 1e-4, a = smoothstep(-e, e, c);
        if (a < .01) discard;
        // A bright rim, then the body in two flat steps.
        vec3 color = mix(uMist[0], uMist[1], smoothstep(.12 - e, .12 + e, high + (.2 - c)*.35)); color = mix(uMist[2], color, smoothstep(.035 - e, .035 + e, c));
        o = vec4(screen(color), a*mix(.13, .5, smoothstep(.1, 1.3, deep))); }`,
  }));
  /** What closes around you once you are deep in it: it covers the picture from its edges to the middle. */
  private readonly close = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: this.values, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: /* glsl */`out vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: /* glsl */`${SHARED} uniform float uCover, uWide; in vec2 vAt; out vec4 o;
      void main() {
        float near = 1. - min(1., length(vAt)*.8), c = uCover*1.75 - near*.95 - billow(vAt*vec2(uWide, 1.)*5.)*.75, e = fwidth(c) + 1e-4;
        float a = smoothstep(-e, e, c)*.55 + smoothstep(.13 - e, .13 + e, c)*.3; a = mix(a, 1., smoothstep(.93, 1., uCover)); if (a < .01) discard;
        o = vec4(screen(mix(uMist[1], uMist[2], smoothstep(.13 - e, .13 + e, c)*.6)), a); }`,
  }));

  constructor(private readonly game: Game) {
    this.sheets.renderOrder = LAST; this.close.renderOrder = LAST + 1;
    this.sheets.frustumCulled = this.close.frustumCulled = false;
    this.group.add(this.sheets, this.close);
    this.close.onBeforeRender = renderer => { const { x, y } = renderer.getSize(new THREE.Vector2()); this.values.uWide.value = x / y; };
  }

  /** Four strips around the world for each sheet, from the lowest to the highest, with nothing over the clear middle. */
  private lay(size: number) {
    this.size = size;
    this.values.uHalf.value = size / 2;
    const at: number[] = [], index: number[] = [], a = -PAST, b = MIST.begins + 4, c = size - b, d = size + PAST;
    for (let i = 0; i < SHEETS; i++) {
      const y = LOWEST + (HIGHEST - LOWEST) * i / (SHEETS - 1);
      for (const [x0, z0, x1, z1] of [[a, a, d, b], [a, c, d, d], [a, b, b, c], [c, b, d, c]] as const) {
        const n = at.length / 3;
        at.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1);
        index.push(n, n + 1, n + 2, n, n + 2, n + 3);
      }
    }
    this.sheets.geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    this.sheets.geometry.setIndex(index);
  }

  frame(now: number) {
    const { size } = this.game.land.map, mine = mistOf(this.game);
    if (size !== this.size) this.lay(size);
    mine.frame(now);
    this.values.uTime.value = now / 1000 % 5000;
    this.values.uCover.value = mine.cover;
    this.close.visible = mine.cover > 0;
  }
}

export const mist: FeatureView = { live: game => new MistScene(game) };
