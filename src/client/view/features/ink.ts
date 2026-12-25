// Draws creatures as the official art style asks: flat color in clean steps, and a thin dark line around every part.
import * as THREE from 'three';

/** Collects smooth parts of different colors into one shape. */
export class Parts {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly color: number[] = [];
  add(shape: THREE.BufferGeometry, color: number, at: THREE.Matrix4 = new THREE.Matrix4()): this {
    const plain = (shape.index ? shape.toNonIndexed() : shape).applyMatrix4(at), c = new THREE.Color(color);
    // A mirrored part would be inside out.
    this.position.push(...plain.getAttribute('position').array); this.normal.push(...plain.getAttribute('normal').array);
    for (let i = 0; i < plain.getAttribute('position').count; i++) this.color.push(c.r, c.g, c.b);
    return this;
  }
  shape(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    for (const [name, list] of [['position', this.position], ['normal', this.normal], ['color', this.color]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
    return g;
  }
}
/** Where a part goes: moved, turned and stretched. */
export const place = (x: number, y: number, z: number, [rx, ry, rz] = [0, 0, 0], [sx, sy, sz] = [1, 1, 1]) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));

export interface Ink { paint: THREE.ShaderMaterial; line: THREE.ShaderMaterial; flash: THREE.Vector4 }

const SUN = new THREE.Vector3(-0.6, 0.86, 0.42).normalize();
/** Anything drawn here hides the see-through outline of people behind it, like people do. */
const STENCIL = { stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp } as const;

/** One per creature, because each flashes by itself. flash: a color, and how much of it. */
export function ink(): Ink {
  const flash = new THREE.Vector4(1, 1, 1, 0), uniforms = { uFlash: { value: flash }, uSun: { value: SUN }, uPixel: { value: new THREE.Vector2() } };
  const paint = new THREE.ShaderMaterial({
    uniforms, vertexColors: true, ...STENCIL,
    vertexShader: 'varying vec3 vC, vN; void main() { vC = color; vN = mat3(modelMatrix)*normal; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: `varying vec3 vC, vN; uniform vec3 uSun; uniform vec4 uFlash;
void main() { vec3 n = normalize(vN); float d = dot(n, uSun), w = fwidth(d);
  float b = .12 + .55*smoothstep(-w, w, d) + .33*smoothstep(.55 - w, .55 + w, d);
  vec3 c = vC*mix(vec3(.46, .50, .68)*(.85 + .35*n.y), vec3(1.16, 1.09, .93), b);
  gl_FragColor = vec4(mix(c, uFlash.rgb, uFlash.a), 1.);
  #include <colorspace_fragment>
}`,
  });
  const line = new THREE.ShaderMaterial({
    uniforms, vertexColors: true, side: THREE.BackSide,
    vertexShader: `uniform vec2 uPixel; varying vec3 vC; void main() { vC = color; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.);
  vec2 n = (projectionMatrix*vec4(normalize(normalMatrix*normal), 0.)).xy/uPixel; gl_Position.xy += n/max(length(n), 1e-5)*uPixel; }`,
    fragmentShader: `varying vec3 vC; void main() { gl_FragColor = vec4(mix(vec3(.0123, .0091, .0296), vC, .12), 1.);
  #include <colorspace_fragment>
}`,
  });
  return { paint, line, flash };
}

const size = new THREE.Vector2();
/** A shape with its line. Keep both by moving or hiding the mesh that this returns. */
export function inked(shape: THREE.BufferGeometry, { paint, line }: Ink): THREE.Mesh {
  const mesh = new THREE.Mesh(shape, paint), edge = new THREE.Mesh(shape, line);
  // The same width at any size: about 1.3 points of an ordinary screen.
  edge.onBeforeRender = renderer => {
    renderer.getDrawingBufferSize(size);
    const wide = 2 * 1.3 * renderer.getPixelRatio();
    line.uniforms.uPixel!.value.set(wide / size.x, wide / size.y);
    line.uniformsNeedUpdate = true;
  };
  mesh.renderOrder = 1; edge.renderOrder = 1;
  mesh.add(edge);
  return mesh;
}
