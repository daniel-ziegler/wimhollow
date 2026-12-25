// Shows what would stop you close by while leaves hide it: a pale shape with a thin rim, much calmer than the one of a person.
import * as THREE from 'three';
import type { Land } from '../../../rules/land';
import type { Scenery } from '../../../rules/map';
import { INK_VALUES, PERSON, SOLID } from '../ink';
import { GRAIN_GLSL, SKY_GLSL } from '../sky';
import { STYLE } from './style';

/** How far you are from its edge, in tiles, when it begins to show and when it shows fully. */
const FROM = 2.4, FULL = 1.1;
const MOST = 12; // of one shape at once
const ORDER = 2.5; // after everything that can hide them, and after people's own pale shape
/** Marks where such a shape is already in the picture, whether you see the real one or this one. */
const DRAWN = 32;
/** Grass always hides the lowest part a little, which nobody needs to be told. Of a trunk it leaves out the roots, which you can walk over. */
const LOWEST = 0.16, ABOVE_ROOTS = 0.55;
/** Only what is this far in front of it counts, in tiles. Grass and flowers right at its foot don't. */
const CLEAR = 0.5;

const VERTEX = /* glsl */`precision highp float; uniform sampler2D uMap; uniform vec4 uMapBox;${SKY_GLSL}
in vec4 aAt; in vec2 aShow; uniform float uLine; out float vShow, vUp; flat out float vLow; out vec3 vLight;
void main() { bool line = aAt.w > 2.5; vec3 w = (instanceMatrix*vec4(aAt.xyz, 1.)).xyz; vShow = aShow.x; vLow = aShow.y; vUp = w.y; vLight = lightOn(w);
#ifdef RIM
  bool mine = line; w += normalize(mat3(instanceMatrix)*position)*uLine*2.2;
#else
  bool mine = !line;
#endif
  gl_Position = mine ? projectionMatrix*viewMatrix*vec4(w, 1.) : vec4(2., 2., 2., 1.);
#ifdef SEEN
  gl_Position.z -= .0004*gl_Position.w;
#else
  gl_Position.z += projectionMatrix[2][2]*${CLEAR};
#endif
}`;
const FRAGMENT = /* glsl */`${GRAIN_GLSL}precision highp float; uniform sampler2D uMap; uniform vec4 uMapBox;${SKY_GLSL}
in float vShow, vUp; flat in float vLow; in vec3 vLight; uniform vec3 uColor; uniform float uStrength; out vec4 o;
void main() {
#ifndef SEEN
  if (vUp < vLow) discard;
#endif
  vec3 c = clamp(inLight(uColor, vLight), 0., 1.); o = vec4(mix(c*12.92, 1.055*pow(max(c, 1e-4), vec3(1./2.4)) - .055, step(.0031, c)) + GRAIN, uStrength*vShow*(1. - smoothstep(1.1, 1.9, vUp))); }`;

const paint = (part: 'SEEN' | 'INSIDE' | 'RIM', color: number, strength: number, extra: THREE.ShaderMaterialParameters) => new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3, defines: { [part]: '' }, vertexShader: VERTEX, fragmentShader: FRAGMENT,
  uniforms: { ...INK_VALUES, uColor: { value: new THREE.Color(color) }, uStrength: { value: strength } },
  transparent: true, depthWrite: false, stencilWrite: true, stencilWriteMask: DRAWN, ...extra });
/** Only behind leaves and trunks: never over people, creatures or things, and never twice. */
const BEHIND = { depthFunc: THREE.GreaterDepth, stencilRef: 0, stencilFuncMask: SOLID | PERSON | DRAWN, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.InvertStencilOp } as const;

/** What to draw for a piece of scenery, or null for one that needs no help. `place` puts it exactly where the forest has it. */
export type LooksLike = (item: Scenery) => { shape: THREE.BufferGeometry; place: (out: THREE.Matrix4) => void } | null;
interface Kind { show: THREE.InstancedBufferAttribute; meshes: THREE.InstancedMesh[]; count: number }

export class Unseen {
  readonly group = new THREE.Group();
  private readonly paints = [
    paint('SEEN', 0, 0, { colorWrite: false, stencilRef: DRAWN, stencilZPass: THREE.ReplaceStencilOp }),
    paint('INSIDE', STYLE.rock[0], 0.4, BEHIND),
    paint('RIM', 0xf3ead6, 0.9, BEHIND),
  ];
  private readonly kinds = new Map<THREE.BufferGeometry, Kind>();
  private readonly spot = new THREE.Matrix4();

  constructor(private readonly looksLike: LooksLike) {}

  private kind(shape: THREE.BufferGeometry): Kind {
    const known = this.kinds.get(shape);
    if (known) return known;
    // The same corners as the real one, with a number of its own for each copy.
    const own = new THREE.BufferGeometry(), show = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2), 2);
    own.index = shape.index;
    for (const name of ['position', 'aAt']) own.setAttribute(name, shape.getAttribute(name));
    own.setAttribute('aShow', show);
    const meshes = this.paints.map((paint, i) => {
      const mesh = new THREE.InstancedMesh(own, paint, MOST);
      mesh.frustumCulled = false; mesh.renderOrder = ORDER + i / 10;
      this.group.add(mesh);
      return mesh;
    });
    for (const mesh of meshes) mesh.instanceMatrix = meshes[0]!.instanceMatrix;
    const kind = { show, meshes, count: 0 };
    this.kinds.set(shape, kind);
    return kind;
  }

  frame(land: Land, me: { x: number; z: number } | null) {
    for (const kind of this.kinds.values()) kind.count = 0;
    if (me) {
      const reach = Math.ceil(FROM) + 1, tx = Math.floor(me.x), tz = Math.floor(me.z);
      for (let z = tz - reach; z <= tz + reach; z++) for (let x = tx - reach; x <= tx + reach; x++) for (const item of land.standing(x, z)) {
        const gap = Math.hypot(item.x - me.x, item.z - me.z) - item.radius;
        if (gap >= FROM) continue;
        const looks = this.looksLike(item);
        if (!looks) continue;
        const kind = this.kind(looks.shape);
        if (kind.count === MOST) continue;
        looks.place(this.spot);
        kind.meshes[0]!.setMatrixAt(kind.count, this.spot);
        kind.show.setXY(kind.count++, THREE.MathUtils.smoothstep(FROM - gap, 0, FROM - FULL), item.kind === 'rock' ? LOWEST : ABOVE_ROOTS);
      }
    }
    for (const { show, meshes, count } of this.kinds.values()) {
      for (const mesh of meshes) { mesh.count = count; mesh.visible = count > 0; }
      if (count) show.needsUpdate = meshes[0]!.instanceMatrix.needsUpdate = true;
    }
  }

  dispose() {
    for (const { meshes } of this.kinds.values()) { meshes[0]!.geometry.dispose(); for (const mesh of meshes) mesh.dispose(); }
    for (const paint of this.paints) paint.dispose();
  }
}
