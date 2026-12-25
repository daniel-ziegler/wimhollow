// Draws the mist along the edge of the world: flat sheets with billowing edges, one above the other. Each begins a little
// farther out than the one below, so the mist gets thicker and taller toward the edge, and trees stand in it up to their tops.
import * as THREE from 'three';
import { MIST } from '../../../rules/features/mist';
import type { Game, Person } from '../../game';
import { mistOf } from '../../mist';
import { Batch } from '../ink';
import { COLORS } from '../palette';
import { join, part, put } from '../shapes';
import { SKY } from '../sky';
import type { FeatureView, Scene } from './scene';

const SHEETS = 9, LOWEST = 0.25, HIGHEST = 8.5;
/** Tiles that it reaches past the edge. The forest ends there too, see MARGIN in forest.ts. */
const PAST = 34;
/** Drawn after everything else in the world. */
const LAST = 60;

const SHARED = /* glsl */`precision highp float; uniform float uTime; uniform vec3 uPale[3], uTint;
/** The mist takes on the color of the time of day, but stays paler than the land around it. */
vec3 dim(vec3 c) { return c*mix(uTint, vec3(1.), .16); }
float hash(vec2 p) { return fract(sin(dot(mod(p, 289.), vec2(12.9898, 78.233)))*43758.5453); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
/** Round billows from 0 to 1 that drift slowly. */
float billow(vec2 p) { float a = ns(p*.33 + vec2(uTime*.05, -uTime*.03)), b = abs(ns(p*.8 - vec2(uTime*.06, uTime*.02))*2. - 1.), c = abs(ns(p*1.9 + uTime*.05)*2. - 1.); return a*.6 + (1. - b)*.28 + (1. - c)*.12; }
vec3 screen(vec3 c) { return mix(c*12.92, 1.055*pow(max(c, 1e-4), vec3(1./2.4)) - .055, step(.0031, c)); }`;

// ---- people asleep outside it ----
/** Turned toward the camera, as the forest is seen. */
const FACING = new THREE.Quaternion().setFromEuler(new THREE.Euler(-THREE.MathUtils.degToRad(40), THREE.MathUtils.degToRad(42), 0, 'YXZ'));
const TO_CAMERA = THREE.MathUtils.degToRad(42), ACROSS = TO_CAMERA + Math.PI / 2;
/** In milliseconds after falling asleep: when they begin to get up, and how long they then look around. */
const STIRS = MIST.sleep - 1100, WONDERS = 1900;
const smooth = (from: number, to: number, at: number) => { const k = Math.min(1, Math.max(0, (at - from) / (to - from))); return k * k * (3 - 2 * k); };
const bar = (x: number, y: number, wide: number, turn = 0) => part(put(new THREE.BoxGeometry(wide, 0.07, 0.07), [x, y, 0], [0, 0, turn]), COLORS.golds[3]);
const letterZ = () => join([bar(0, 0.13, 0.28), bar(0, 0, 0.36, 0.82), bar(0, -0.13, 0.28)]);
const question = () => join([
  part(put(new THREE.TorusGeometry(0.13, 0.045, 8, 18, Math.PI * 1.3), [0, 0.18, 0], [0, 0, -Math.PI * 0.35]), COLORS.golds[1]),
  part(put(new THREE.CylinderGeometry(0.045, 0.045, 0.13, 8), [0, -0.02, 0]), COLORS.golds[1]), part(put(new THREE.SphereGeometry(0.06, 10, 8), [0, -0.19, 0]), COLORS.golds[1]),
]);

export class MistScene implements Scene {
  readonly group = new THREE.Group();
  private size = 0;
  private readonly snores = new Batch(letterZ());
  private readonly questions = new Batch(question());
  private readonly values = {
    uTime: { value: 0 }, uTint: SKY.uTint, uPale: { value: COLORS.mist.map(c => new THREE.Color(c)) },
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
        vec3 color = mix(uPale[0], uPale[1], smoothstep(.12 - e, .12 + e, high + (.2 - c)*.35)); color = mix(uPale[2], color, smoothstep(.035 - e, .035 + e, c));
        o = vec4(screen(dim(color)), a*mix(.13, .5, smoothstep(.1, 1.3, deep))); }`,
  }));
  /** What closes around you once you are deep in it: it covers the picture from its edges to the middle. */
  private readonly close = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: this.values, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: /* glsl */`out vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: /* glsl */`${SHARED} uniform float uCover, uWide; in vec2 vAt; out vec4 o;
      void main() {
        float near = 1. - min(1., length(vAt)*.8), c = uCover*1.75 - near*.95 - billow(vAt*vec2(uWide, 1.)*5.)*.75, e = fwidth(c) + 1e-4;
        float a = smoothstep(-e, e, c)*.55 + smoothstep(.13 - e, .13 + e, c)*.3; if (a < .01) discard;
        // A trace of the world stays to the last, so that all white always means asleep.
        a = uCover >= 1. ? 1. : mix(a, 1., smoothstep(.93, 1., uCover)*.4);
        // All white is white at night too.
        vec3 color = mix(uPale[1], uPale[2], smoothstep(.13 - e, .13 + e, c)*.6);
        o = vec4(screen(mix(dim(color), color, smoothstep(.55, 1., uCover))), a); }`,
  }));

  constructor(private readonly game: Game) {
    this.sheets.renderOrder = LAST; this.close.renderOrder = LAST + 1;
    this.sheets.frustumCulled = this.close.frustumCulled = false;
    this.group.add(this.sheets, this.close, this.snores.group, this.questions.group);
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

  /** Lies flat, breathing, then gets up and looks around. Returns false once it is over. */
  private sleeper(person: Person, ms: number, snores: THREE.Matrix4[], questions: THREE.Matrix4[]): boolean {
    if (ms > MIST.sleep + WONDERS || (ms > MIST.sleep && person.walking)) return false;
    if (ms < 0) return true;
    const { x, z, facing } = person.shown, up = smooth(STIRS, MIST.sleep, ms), over = smooth(MIST.sleep + WONDERS - 350, MIST.sleep + WONDERS, ms);
    const look = Math.sin(Math.max(0, ms - MIST.sleep + 200) / 260) * 0.55 * (1 - over), home = Math.atan2(Math.sin(facing - TO_CAMERA), Math.cos(facing - TO_CAMERA));
    person.pose = { asleep: ms < STIRS + 250, lie: 1 - up, turn: ACROSS + (TO_CAMERA - ACROSS) * up + look * 0.5 + home * over, twist: look * -0.8, lean: 0.35 * up * (1 - smooth(MIST.sleep, MIST.sleep + 400, ms)) };
    const add = (list: THREE.Matrix4[], right: number, high: number, size: number, tilt: number) => {
      if (size > 0.02) list.push(new THREE.Matrix4().compose(new THREE.Vector3(x + Math.cos(TO_CAMERA) * right, high, z - Math.sin(TO_CAMERA) * right), FACING.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), tilt)), new THREE.Vector3().setScalar(size)));
    };
    // Each letter rises from the head and shrinks away.
    if (ms < STIRS) for (let i = 0; i < 3; i++) { const k = (ms / 1900 + i / 3) % 1; add(snores, -0.95 - 0.18 * Math.sin(k * 5), 0.55 + k * 1.3, Math.sin(k * Math.PI) ** 0.6 * (0.8 + 0.6 * k) * smooth(STIRS, STIRS - 250, ms), Math.sin(k * 6) * 0.25); }
    else add(questions, 0.58, 1.75 + Math.sin(ms / 220) * 0.04, 1.25 * smooth(MIST.sleep - 150, MIST.sleep + 100, ms) * (1 - over), Math.sin(ms / 300) * 0.15 - 0.1);
    return true;
  }

  frame(now: number) {
    const { size } = this.game.land.map, mine = mistOf(this.game);
    if (size !== this.size) this.lay(size);
    mine.frame(now);
    this.values.uTime.value = now / 1000 % 5000;
    this.values.uCover.value = mine.cover;
    this.close.visible = mine.cover > 0;
    const snores: THREE.Matrix4[] = [], questions: THREE.Matrix4[] = [];
    for (const [id, at] of mine.asleep) { const person = this.game.people.get(id); if (!person || !this.sleeper(person, now - at, snores, questions)) mine.asleep.delete(id); }
    this.snores.place(snores); this.questions.place(questions);
  }
}

export const mist: FeatureView = { live: game => new MistScene(game) };
