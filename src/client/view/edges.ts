// Keeps edges from looking like stairs.
import * as THREE from 'three';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';

/** Only clear edges, and hardly any blending of single points. Otherwise fine lines and the drawing on the leaves would blur. */
const CRISP = Object.entries({ _ContrastThreshold: ['0.0312', '0.09'], _RelativeThreshold: ['0.063', '0.2'], _SubpixelBlending: ['1.0', '0.2'] }).reduce((shader, [name, [theirs, ours]]) => shader.replace(`${name} = ${theirs}`, `${name} = ${ours}`), FXAAShader.fragmentShader);

/** Smooths the finished picture: it takes a copy of it, looks for edges there and blends along them (fast approximate antialiasing).
 * The browser's own smoothing (`antialias`) keeps four versions of every point. That was the biggest single cost on a laptop's built-in graphics chip. */
export class Edges {
  private copy: THREE.FramebufferTexture | null = null;
  private readonly size = new THREE.Vector2();
  private readonly paint = new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, resolution: { value: new THREE.Vector2() } }, vertexShader: FXAAShader.vertexShader, fragmentShader: CRISP, depthTest: false, depthWrite: false });
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  constructor() { const all = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.paint); all.frustumCulled = false; this.scene.add(all); }

  /** Call right after the picture was drawn to the page. */
  smooth(renderer: THREE.WebGLRenderer) {
    const { x, y } = renderer.getDrawingBufferSize(this.size);
    if (this.copy?.image.width !== x || this.copy.image.height !== y) { this.copy?.dispose(); this.copy = new THREE.FramebufferTexture(x, y); this.copy.minFilter = this.copy.magFilter = THREE.LinearFilter; }
    renderer.copyFramebufferToTexture(this.copy);
    this.paint.uniforms.tDiffuse!.value = this.copy; this.paint.uniforms.resolution!.value.set(1 / x, 1 / y);
    const shadows = renderer.shadowMap.autoUpdate, clear = renderer.autoClear, { info } = renderer;
    renderer.shadowMap.autoUpdate = renderer.autoClear = info.autoReset = false; // F2 should still count the whole picture
    renderer.render(this.scene, this.camera);
    renderer.shadowMap.autoUpdate = shadows; renderer.autoClear = clear; info.autoReset = true;
  }
}
