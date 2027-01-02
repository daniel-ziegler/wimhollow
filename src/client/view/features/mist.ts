// Draws the mist along the edge of the world: flat sheets with billowing edges, one above the other. Each begins a little
// farther out than the one below, so the mist gets thicker and taller toward the edge, and trees stand in it up to their tops.
import * as THREE from 'three';
import { MIST, TO_SEA } from '../../../rules/features/mist';
import { GATE, onMountain } from '../../../rules/mountain';
import type { Game, Person } from '../../game';
import { mistOf } from '../../mist';
import { Batch } from '../ink';
import { COLORS } from '../palette';
import { join, part, put } from '../shapes';
import { SKY } from '../sky';
import { ClosingMist, MIST_GLSL } from './mist-close';
import { TempleLight } from './temple-light';
import { Veil } from './veil';
import type { FeatureView, Scene } from './scene';
import { between as smooth } from '../../../rules/numbers';

const SHEETS = 9, LOWEST = 0.25, HIGHEST = 8.5;
/** Tiles that it reaches past the edge. The forest ends there too, see MARGIN in forest.ts. */
const PAST = 34;
/** The way to the mountain: from how far, in tiles, the mist begins to draw aside for you and when it is wide open, and how wide a gap shows by itself and then, to each side. */
const PARTS = { from: 27, open: 10, narrow: 0.5, wide: 5.6 };
/** Drawn after everything else in the world. */
const LAST = 60;

// ---- people asleep outside it ----
/** Turned toward the camera, as the forest is seen. */
const FACING = new THREE.Quaternion().setFromEuler(new THREE.Euler(-THREE.MathUtils.degToRad(40), THREE.MathUtils.degToRad(42), 0, 'YXZ'));
const TO_CAMERA = THREE.MathUtils.degToRad(42), ACROSS = TO_CAMERA + Math.PI / 2;
/** In milliseconds after falling asleep: when they begin to get up, and how long they then look around. */
const STIRS = MIST.sleep - 1100, WONDERS = 1900;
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
    uHalf: { value: 0 },
    /** Half as wide as the gap in it, or below 0 on land without the mountain. */
    uGap: { value: -1 },
    /** 1 while you are up on the mountain: from there the mist beside the forest ends in clouds. */
    uUp: { value: 0 },
    uIsland: { value: 0 },
  };
  private readonly sheets = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: this.values, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */`out vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }`,
    fragmentShader: /* glsl */`${MIST_GLSL} uniform float uHalf, uGap, uUp, uIsland; in vec3 vAt; out vec4 o;
      void main() {
        vec2 d = abs(vAt.xz - uHalf) - (uHalf - ${MIST.begins.toFixed(2)});
        float deep = (d.x > 0. && d.y > 0. ? length(d) : max(d.x, d.y))/${(MIST.begins - MIST.turns).toFixed(2)}, high = (vAt.y - ${LOWEST})/${(HIGHEST - LOWEST).toFixed(2)};
        // Its sheets reach over the clear land too. Where nothing below can bring any mist, it is done: billows add at most .27, an island's ragged edge .5, and the rest keeps the soft line clear of it.
        if (deep - high*1.7 < -1.17) discard;
        // It draws aside before the bridge to the mountain, and lies as a bank of clouds along the end of the forest there.
        if (uGap >= 0.) {
          vec2 g = vAt.xz - vec2(${GATE.x.toFixed(2)}, ${GATE.z.toFixed(2)}); float u = dot(g, vec2(.7431, -.6691)), v = dot(g, vec2(.6691, .7431)), wave = (ns(vec2(v*.35 + uTime*.12, uTime*.16 + step(0., u)*7.)) - .5)*2.6;
          deep = mix(deep, -1., max((1. - smoothstep(0., 3.4, abs(u) - uGap + wave))*smoothstep(0., 1.4, uGap), 1. - smoothstep(-7.5, -1.5, v + wave*.6 - uUp*6.*smoothstep(6., 18., u))));
          deep = mix(deep, -1., uUp*smoothstep(-15., -30., vAt.z + wave));
        }
        // An island ends in the sea, so the mist lies only beside the mountain there, and its bank breaks up along the shore.
        if (uIsland > 0.) { float near = clamp(min((170. - vAt.x)/60., (100. - vAt.z)/60.), 0., 1.) + (ns(vAt.xz*.12 + uTime*.05) - .5)*.1; deep = mix(-1., deep, smoothstep(${TO_SEA.to.toFixed(2)}, ${TO_SEA.from.toFixed(2)}, near)); }
        // Its edge comes and goes over the land beside the mountain, so that it is no straight line.
        if (uIsland > 0. && deep > -.9) deep += (ns(vAt.xz*.055) - .55)*1.1;
        float c = deep + (billow(vAt.xz + high*17.) - .62)*.7 - high*1.7, e = fwidth(c) + 1e-4, a = smoothstep(-e, e, c);
        if (a < .01) discard;
        // A bright rim, then the body in two flat steps.
        vec3 color = mix(uPale[0], uPale[1], smoothstep(.12 - e, .12 + e, high + (.2 - c)*.35)); color = mix(uPale[2], color, smoothstep(.035 - e, .035 + e, c));
        o = vec4(screen(dim(color)), a*mix(.13, .5, smoothstep(.1, 1.3, deep))); }`,
  }));
  private readonly close = new ClosingMist();
  private readonly veil = new Veil();
  readonly lamps = this.veil.lamps;
  private readonly found = new TempleLight();

  constructor(private readonly game: Game) {
    this.sheets.renderOrder = LAST;
    this.sheets.frustumCulled = false;
    this.group.add(this.sheets, this.veil.group, this.found.mesh, this.snores.group, this.questions.group);
  }

  /** Four strips around the world for each sheet, from the lowest to the highest, with nothing over the clear middle. */
  private lay(size: number) {
    this.size = size;
    this.values.uHalf.value = size / 2;
    const at: number[] = [], index: number[] = [], a = -PAST, d = size + PAST;
    for (let i = 0; i < SHEETS; i++) {
      // The higher a sheet, the farther out its mist begins, so it reaches inward only as far as the paint below can show any (the same limit as there, with a little to spare).
      const up = i / (SHEETS - 1), y = LOWEST + (HIGHEST - LOWEST) * up, b = Math.min(size / 2, MIST.begins + Math.min(4, (MIST.begins - MIST.turns) * (1.17 - up * 1.7))), c = size - b;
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

  /** How wide the way to the mountain is open for you. */
  private gap() {
    const { land: { map }, me } = this.game;
    if (!map.mountain || map.mountain === 'climb') return -1;
    if (!me) return 0;
    const { u, v } = onMountain(me.shown.x, me.shown.z), far = v < GATE.v ? 0 : Math.hypot((u - GATE.u) * 0.8, v - GATE.v);
    return PARTS.narrow + (PARTS.wide - PARTS.narrow) * (1 - smooth(PARTS.open, PARTS.from, far));
  }

  frame(now: number) {
    const { size } = this.game.land.map, mine = mistOf(this.game);
    if (size !== this.size) this.lay(size);
    mine.frame(now);
    this.values.uTime.value = now / 1000 % 5000;
    this.sheets.visible = !this.game.land.map.wild?.apron; this.values.uGap.value = this.gap(); this.values.uIsland.value = this.game.land.map.wild?.coast ? 1 : 0;
    const at = this.game.me?.shown; this.values.uUp.value = at && this.game.land.beyond(at.x, at.z) && !this.game.land.inMarket(at.x, at.z) ? 1 : 0;
    this.veil.frame(this.game, mine, now); this.found.frame(this.game, mine, now, this.lamps);
    this.close.frame(this.values.uTime.value, mine.cover);
    const snores: THREE.Matrix4[] = [], questions: THREE.Matrix4[] = [];
    for (const [id, at] of mine.asleep) { const person = this.game.people.get(id); if (!person || !this.sleeper(person, now - at, snores, questions)) mine.asleep.delete(id); }
    this.snores.place(snores); this.questions.place(questions);
  }
}

export const mist: FeatureView = { live: game => new MistScene(game) };
