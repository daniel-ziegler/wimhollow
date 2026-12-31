// One body of fire out of everything that burns on a weapon: the flames on the blade and what they leave behind in a swing. Each of them only says how hot it is.
// That heat is added up in a picture of its own, and the colors and the outline are painted over the sum. So they grow into each other like drops, and there is never an edge inside the fire.
import * as THREE from 'three';
import { BOX_VERTEX, FlameBox } from '../view/flame-box';
import { ADDS } from '../view/flames';
import { drawsWithin } from '../view/shaders';

/** Heat is added up as e to the power of this many times the heat, which is a rounded maximum: the lower, the wider two flames melt together. */
const MELTS = 6;
/** The picture of heat is at most this many points high. */
const TALLEST = 900;
/** For whatever is hot. x: 0 is the edge of the fire, 1 its middle, and below 0 it is outside but still draws other fire closer. solid: how much hides what is behind. */
export const HEAT = /* glsl */`void heat(float x, float solid, float under) { if (x < -.6) discard; float e = exp(${MELTS.toFixed(1)}*min(x, 1.05)); o = vec4(e, e*(gl_FragCoord.z + min(under, 0.) - .5), e*solid, 0.); }`;
/** For the vertex shader of whatever is hot: how much closer to the eye each point has to be drawn so that the ground doesn't cut the fire off in a straight line. y: its height. moved: how much closer it was drawn already, in tiles. Above the ground nothing changes. */
export const UNDER = /* glsl */`out float vUnder; float under(float y, float moved) { return .5*projectionMatrix[2][2]*((.04 - y)/max(viewMatrix[1][2], .2) - moved); }`;
/** It adds to the picture of heat. */
export const HEATS = ADDS;
/** Needs `paint` from the head of the elements' shaders (edge.ts). */
export const ONE_FLAME = /* glsl */`in vec2 vUv; uniform sampler2D uHeat;
void main() { vec4 t = texture(uHeat, vUv); float x = log(max(t.r, 1e-4))/${MELTS.toFixed(1)}, soft = min(fwidth(x), .1)*.75 + 1e-5; if (x <= -soft) discard; paint(.09 + x); o.a = t.b/t.r*smoothstep(-soft, soft, x); gl_FragDepth = clamp(t.g/t.r + .5, 0., 1.); }`;
export { BOX_VERTEX };

export class OneFlame {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  /** Put what is hot in here, with its `matrixWorld` already right. */
  readonly scene = new THREE.Scene();
  /** Each says which part of the picture it needs. */
  readonly burning = new Set<(box: FlameBox) => void>();
  /** The way toward whoever looks. The camera never turns, so that of the picture before will do. */
  readonly eye = new THREE.Vector3(0, 0.7, 0.7);
  private heat: THREE.WebGLRenderTarget | null = null; private readonly box = new FlameBox(); private readonly size = new THREE.Vector2(); private readonly color = new THREE.Color();
  constructor(paint: THREE.ShaderMaterial) {
    this.scene.matrixWorldAutoUpdate = false;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), paint); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6.9; this.mesh.visible = false;
    this.mesh.onBeforeRender = (renderer, _, camera) => this.draw(renderer, camera as THREE.OrthographicCamera);
    const things: THREE.Object3D[] = [], like = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    drawsWithin(this.mesh, () => { things.length = 0; this.scene.traverse(o => { if (o !== this.scene) things.push(o); }); return [{ things, scene: this.scene, target: like, whole: false }]; });
  }
  private draw(renderer: THREE.WebGLRenderer, camera: THREE.OrthographicCamera) {
    const { size, color, box } = this, u = this.mesh.material.uniforms; renderer.getDrawingBufferSize(size); this.eye.setFromMatrixColumn(camera.matrixWorld, 2);
    const less = Math.min(1, TALLEST / size.y), w = Math.ceil(size.x * less), h = Math.ceil(size.y * less);
    if (this.heat?.width !== w || this.heat.height !== h) { this.heat?.dispose(); this.heat = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false }); }
    box.begin(camera); for (const add of this.burning) add(box); box.to(u.uBox!.value as THREE.Vector4);
    const was = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(), shadows = renderer.shadowMap.autoUpdate; renderer.getClearColor(color);
    renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(this.heat); renderer.setClearColor(0, 0); renderer.clear();
    renderer.render(this.scene, camera);
    renderer.setRenderTarget(was); renderer.setClearColor(color, alpha); renderer.shadowMap.autoUpdate = shadows;
    u.uHeat!.value = this.heat.texture;
  }
}
