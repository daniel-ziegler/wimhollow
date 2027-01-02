// Shows what would stop you close by while leaves hide it, also the solid middle of a bush: a soft shade in the color of stone, without an outline, so that it doesn't look like something to find.
import * as THREE from 'three';
import { PLAYER_RADIUS } from '../../../rules/config';
import type { Land } from '../../../rules/land';
import type { Scenery } from '../../../rules/map';
import { INK_VALUES, PERSON, SOLID } from '../ink';
import { GRAIN_GLSL, SKY_GLSL } from '../sky';
import { Builder, WOOD } from './shapes';
import { STYLE } from './style';

/** How far you are from touching it, in tiles, when it begins to show. From there it grows steadily, until it shows fully when it stops you. */
const FROM = 1.6;
const MOST = 12; // of one shape at once
const ORDER = 2.5; // after everything that can hide them, and after people's own pale shape
/** Marks where such a shape is already in the picture, whether you see the real one or this one. */
const DRAWN = 32;
/** Grass always hides the lowest part a little, which nobody needs to be told. Of a trunk it leaves out the roots, which you can walk over. */
const LOWEST = 0.16, ABOVE_ROOTS = 0.55;
/** Only what is this far in front of it counts, in tiles. Grass and flowers right at its foot don't. A bush's own leaves are close around its middle. */
const CLEAR = 0.5, IN_LEAVES = 0.02;
/** A bush stops you a little inside its leaves. This is that part of it, for a radius and height of 1. */
const BUSH_TALL = 0.3;
function middle() {
  const b = new Builder(), white = new THREE.Color(1, 1, 1);
  const mound = new THREE.SphereGeometry(1, 30, 8, 0, Math.PI * 2, 0, Math.PI / 2), at = mound.getAttribute('position');
  for (let i = 0; i < at.count; i++) { // a little uneven, so that it looks grown
    const a = Math.atan2(at.getX(i), at.getZ(i)), wide = 1 + 0.06 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 5);
    at.setXYZ(i, at.getX(i) * wide, at.getY(i), at.getZ(i) * wide);
  }
  b.solid(mound, WOOD, () => white, true);
  return b.build();
}

const VERTEX = /* glsl */`precision highp float; uniform sampler2D uMap; uniform vec4 uMapBox;${SKY_GLSL}
in vec4 aAt; in vec3 aShow; out float vShow, vUp; flat out float vLow; out vec3 vLight;
void main() { bool line = aAt.w > 2.5; vec3 w = (instanceMatrix*vec4(aAt.xyz, 1.)).xyz; vShow = aShow.x; vLow = aShow.y; vUp = w.y; vLight = lightOn(w);
  gl_Position = line ? vec4(2., 2., 2., 1.) : projectionMatrix*viewMatrix*vec4(w, 1.);
#ifdef SEEN
  gl_Position.z -= .0004*gl_Position.w;
#else
  gl_Position.z += projectionMatrix[2][2]*aShow.z;
#endif
}`;
const FRAGMENT = /* glsl */`${GRAIN_GLSL}precision highp float; uniform sampler2D uMap; uniform vec4 uMapBox;${SKY_GLSL}
in float vShow, vUp; flat in float vLow; in vec3 vLight; uniform vec3 uColor; uniform float uStrength; out vec4 o;
void main() {
#ifndef SEEN
  if (vUp < vLow) discard;
#endif
  vec3 c = clamp(inLight(uColor, vLight), 0., 1.); o = vec4(mix(c*12.92, 1.055*pow(max(c, 1e-4), vec3(1./2.4)) - .055, step(.0031, c)) + GRAIN, uStrength*vShow*(1. - smoothstep(1.1, 1.9, vUp))); }`;

const paint = (part: 'SEEN' | 'HIDDEN', color: number, strength: number, extra: THREE.ShaderMaterialParameters) => new THREE.ShaderMaterial({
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
    paint('HIDDEN', STYLE.rock[2], 0.6, BEHIND),
    // Takes its marks away again. People mark their own shape with the same one (SHAPE in ink.ts), and the line around you would be missing in front of the trunk that hides you.
    paint('SEEN', 0, 0, { colorWrite: false, depthTest: false, stencilRef: 0, stencilZPass: THREE.ReplaceStencilOp }),
  ];
  private readonly kinds = new Map<THREE.BufferGeometry, Kind>();
  private readonly spot = new THREE.Matrix4();
  private readonly bush = middle();

  // The first is made at once, so that its paint is ready before anyone comes near a tree.
  constructor(private readonly looksLike: LooksLike) { this.kind(this.bush); }

  private kind(shape: THREE.BufferGeometry): Kind {
    const known = this.kinds.get(shape);
    if (known) return known;
    // The same corners as the real one, with a number of its own for each copy.
    const own = new THREE.BufferGeometry(), show = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3);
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
      const reach = Math.ceil(FROM + PLAYER_RADIUS) + 1, tx = Math.floor(me.x), tz = Math.floor(me.z);
      for (let z = tz - reach; z <= tz + reach; z++) for (let x = tx - reach; x <= tx + reach; x++) for (const item of land.standing(x, z)) {
        const gap = Math.hypot(item.x - me.x, item.z - me.z) - item.radius - PLAYER_RADIUS;
        if (gap >= FROM) continue;
        const bush = item.kind === 'bush', looks = bush ? null : this.looksLike(item);
        if (!bush && !looks) continue;
        const kind = this.kind(looks?.shape ?? this.bush);
        if (kind.count === MOST) continue;
        if (looks) looks.place(this.spot); else this.spot.makeScale(item.radius, BUSH_TALL * item.size, item.radius).setPosition(item.x, 0, item.z);
        kind.meshes[0]!.setMatrixAt(kind.count, this.spot);
        kind.show.setXYZ(kind.count++, Math.min(1, 1 - gap / FROM), bush ? 0 : item.kind === 'rock' ? LOWEST : ABOVE_ROOTS, bush ? IN_LEAVES : CLEAR);
      }
    }
    for (const { show, meshes, count } of this.kinds.values()) {
      for (const mesh of meshes) { mesh.count = count; mesh.visible = count > 0; }
      if (count) show.needsUpdate = meshes[0]!.instanceMatrix.needsUpdate = true;
    }
  }

  dispose() {
    this.bush.dispose();
    for (const { meshes } of this.kinds.values()) { meshes[0]!.geometry.dispose(); for (const mesh of meshes) mesh.dispose(); }
    for (const paint of this.paints) paint.dispose();
  }
}
