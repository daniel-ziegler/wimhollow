// Treetops, trunks, rocks, small plants and the ground, drawn ahead into a picture of their own that slides along as you walk.
// They were most of what the graphics chip had to do, and hardly change from one picture to the next: the camera never turns, and leaves and grass only sway slowly.
// So each picture draws just a share of them, for the next backdrop, while the last finished one is shown.
// What a blow or a gust moves can't wait for that. The small piece around it is drawn again into the finished one, with every picture.
import * as THREE from 'three';
import { marks, TREE } from './ink';
import type { Shaders } from './shaders';
import { COLORS } from './palette';

/** How long one backdrop takes to draw, in milliseconds, spread over the pictures shown meanwhile.
 * There are always a few of those. With fewer shares a slow game would do more for each picture, and stay slow. */
const TAKES = 90, FEWEST_SHARES = 4, MOST_SHARES = 6;
/** How much it shows past the picture's edge, in tiles, so that it still covers the picture after a few steps. Each is drawn and then shown for about 0.3 seconds in all where the game is slow. */
const SPARE = 1.4;
/** The same where pictures are slow, and people walk further before the next one is done. With too little, all of it had to be drawn at once in every second or third picture. */
const SPARE_SLOW = 3.2;
/** Pictures count as slow from so many milliseconds on, and until they are this quick again. */
const SLOW = { from: 45, until: 30 };

/** A place where something moves faster than leaves in the wind: how far around it, and how high, in tiles. */
export interface Stirred { x: number; y: number; z: number; reach: number; tall: number }
/** What it draws. Trees come first, so that nothing below them is painted, and then plants, for the same reason. */
export interface Behind { trees: readonly THREE.Object3D[]; plants: readonly THREE.Object3D[]; ground: readonly THREE.Object3D[]; stirred: readonly Stirred[]; /** Another number each time that trees were put in other places. */ arranged: number; /** The places and reach around you and around Wim where it leaves out treetops, with a reach of 0 for none, where its paint reads them, and who draws what the one that shows has left out. */ holes: Holes; leaveOut: Holes; left(holes: Holes): void }
/** Around you, and around Wim. */
export type Holes = readonly [THREE.Vector4, THREE.Vector4];
export const noHoles = (): Holes => [new THREE.Vector4(), new THREE.Vector4()];
export const copyHoles = (to: Holes, from: Holes) => to.forEach((hole, i) => hole.copy(from[i]!));
interface Drawn { holes: Holes; camera: THREE.OrthographicCamera; seconds: number; target: THREE.WebGLRenderTarget; at: THREE.Vector3; tall: number; near: number; wide: number; high: number; /** Tiles past the picture's edge. */ spare: number }

export class Backdrop {
  /** Lie behind everything: one has its colors and hides what is behind trees or below the ground, and one marks where trees are. */
  readonly group = new THREE.Group();
  private readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private shown: Drawn = this.empty();
  private next: Drawn = this.empty();
  private shares: THREE.Object3D[][] = [];
  /** How many shares still have trees in them, and where trees stood for the first. */
  private trees = 0; private arranged = 0;
  /** Whether some trees are in the next one already and others are still to come. */
  get halfway() { return this.shares.length > 0 && !this.fresh && this.trees > 0; }
  /** How many of its points there are for each point of the page, at most 1. Where that is less, all that is drawn on top stays sharper than the land. */
  fine = 1;
  private fresh = false;
  private pace = 16;
  /** How many tiles past the edge the next one shows. */
  spare = SPARE;
  private readonly was = new THREE.Color();
  private readonly stage = new THREE.Scene();
  private readonly sight = new THREE.OrthographicCamera();
  private readonly right = new THREE.Vector3(); private readonly up = new THREE.Vector3(); private readonly away = new THREE.Vector3(); private readonly step = new THREE.Vector3();
  private readonly frustum = new THREE.Frustum(); private readonly toScreen = new THREE.Matrix4();

  constructor() {
    this.stage.matrixWorldAutoUpdate = false; // and no background, for which Three.js would wipe away the earlier shares
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: { uColor: { value: null }, uDepth: { value: null }, uFrom: { value: new THREE.Vector2() }, uCloser: { value: 0 }, uFine: { value: 1 } }, depthFunc: THREE.AlwaysDepth,
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `precision highp float; precision highp sampler2D; uniform sampler2D uColor, uDepth; uniform vec2 uFrom; uniform float uCloser, uFine; out vec4 o;
void main() { vec2 at = gl_FragCoord.xy*uFine + uFrom; float d = texelFetch(uDepth, ivec2(at), 0).r; o = vec4(texture(uColor, at/vec2(textureSize(uColor, 0))).rgb, 1.); gl_FragDepth = d >= 1. ? 1. : d + uCloser; }`,
    }));
    const trees = new THREE.Mesh(this.mesh.geometry, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.mesh.material.uniforms, vertexShader: this.mesh.material.vertexShader, colorWrite: false, depthWrite: false, depthTest: false, ...marks(TREE),
      fragmentShader: 'precision highp float; uniform sampler2D uColor; uniform vec2 uFrom; uniform float uFine; out vec4 o; void main() { if (texelFetch(uColor, ivec2(gl_FragCoord.xy*uFine + uFrom), 0).a > .75) discard; o = vec4(1.); }' }));
    this.mesh.renderOrder = -100; trees.renderOrder = -99; this.mesh.frustumCulled = trees.frustumCulled = false;
    this.group.add(this.mesh, trees);
  }
  private empty(): Drawn {
    const target = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) });
    return { holes: noHoles(), camera: new THREE.OrthographicCamera(), seconds: 0, target, at: new THREE.Vector3(1e9, 0, 0), tall: 0, near: 0, wide: 0, high: 0, spare: SPARE };
  }
  /** Makes its shaders ready. They differ a little from those that draw to the page. */
  prepare(shaders: Shaders, samples: readonly THREE.Object3D[], camera: THREE.Camera) { return shaders.whenReady('backdrop', samples, camera, this.stage, this.next.target); }
  /** Draws once with each of them, while something covers the picture. */
  async rehearse(shaders: Shaders, samples: readonly THREE.Object3D[], camera: THREE.Camera, until: number) {
    const scene = new THREE.Scene(), small = new THREE.WebGLRenderTarget(8, 8);
    scene.matrixWorldAutoUpdate = false; scene.children = [...samples];
    await shaders.rehearse(scene, camera, async () => {}, until, small);
    scene.children = []; small.dispose();
  }
  /** What has to stay out of it until its shaders are there. */
  private late: ReadonlySet<THREE.Object3D> = new Set();

  /** Where in a finished one the picture's corner is now, in its points, or null where it doesn't cover the picture any more. */
  private moved(of: Drawn, camera: THREE.OrthographicCamera, wide: number, high: number, tall: number) {
    if (of.tall !== tall || of.near !== camera.near || of.wide !== wide || of.high !== high) return null;
    const { step, fine } = this, points = high / tall, spare = Math.ceil(of.spare * points), { width, height } = of.target;
    step.copy(camera.position).sub(of.at);
    const x = step.dot(this.right) * points, y = step.dot(this.up) * points;
    return Math.abs(x) <= spare && Math.abs(y) <= spare ? { x: width / 2 + (x - wide / 2) * fine, y: height / 2 + (y - high / 2) * fine, closer: -step.dot(this.away) / (camera.far - camera.near) } : null;
  }

  /** The graphics chip lost both pictures, so the next one is drawn all at once. */
  renew() { this.shown.at.set(1e9, 0, 0); this.shares = []; }

  /** Draws a share and shows the last finished one. time: the seconds that its paint goes by. */
  frame(renderer: THREE.WebGLRenderer, shaders: Shaders, camera: THREE.OrthographicCamera, land: Behind, time: { value: number }, elapsedMs: number) {
    this.late = shaders.missing('backdrop', [...land.trees, ...land.plants, ...land.ground], camera, this.stage, this.next.target);
    camera.matrixWorld.extractBasis(this.right, this.up, this.away); this.away.negate();
    this.pace += (Math.min(100, Math.max(4, elapsedMs)) - this.pace) * 0.05;
    if (this.pace > SLOW.from) this.spare = SPARE_SLOW; else if (this.pace < SLOW.until) this.spare = SPARE;
    const { width: wide, height: high } = renderer.domElement, tall = camera.top - camera.bottom;
    const paint = (to: Drawn, what: THREE.Object3D[], fresh: boolean) => {
      const now = time.value, clear = renderer.autoClear;
      this.stage.children = what; time.value = to.seconds; copyHoles(land.leaveOut, to.holes);
      renderer.setRenderTarget(to.target); renderer.autoClear = false;
      if (fresh) { const alpha = renderer.getClearAlpha(); renderer.getClearColor(this.was); renderer.setClearColor(COLORS.sky, 1); renderer.clear(); renderer.setClearColor(this.was, alpha); }
      renderer.render(this.stage, to.camera);
      renderer.setRenderTarget(null); renderer.autoClear = clear; time.value = now; this.stage.children = [];
    };
    const draw = () => {
      const share = this.shares.shift();
      if (!share) return;
      this.trees--;
      paint(this.next, share, this.fresh); this.fresh = false;
      if (!this.shares.length) [this.shown, this.next] = [this.next, this.shown];
    };
    // While the picture grows, shrinks or jumps, there is nothing to reuse.
    if (!this.moved(this.shown, camera, wide, high, tall)) { this.begin(camera, land, time.value, wide, high, tall, 1); draw(); }
    else {
      const opening = land.holes.map((hole, i) => hole.w > 0 && !this.shown.holes[i]!.w), opens = opening.includes(true); // the treetops above you or Wim, which should not wait
      if (!this.shares.length || opening.some((is, i) => is && !this.next.holes[i]!.w) || (this.trees > 0 && this.arranged !== land.arranged) || !this.moved(this.next, camera, wide, high, tall)) this.begin(camera, land, time.value, wide, high, tall, Math.min(opens ? 3 : MOST_SHARES, Math.max(FEWEST_SHARES, Math.round(TAKES / this.pace))));
      draw();
    }
    const at = this.moved(this.shown, camera, wide, high, tall)!, u = this.mesh.material.uniforms;
    if (land.stirred.length) for (const piece of this.pieces(land.stirred, new THREE.Box2(new THREE.Vector2(at.x, at.y), new THREE.Vector2(at.x + wide * this.fine, at.y + high * this.fine)))) {
      const { target } = this.shown, { min, max } = piece;
      target.scissor.set(min.x, min.y, max.x - min.x, max.y - min.y); target.scissorTest = true;
      this.see(this.shown, piece);
      paint(this.shown, [...land.trees, ...land.plants, ...land.ground].filter(this.shows), true);
      target.scissorTest = false;
    }
    u.uColor!.value = this.shown.target.texture; u.uDepth!.value = this.shown.target.depthTexture; (u.uFrom!.value as THREE.Vector2).set(at.x, at.y); u.uCloser!.value = at.closer; u.uFine!.value = this.fine;
    land.left(this.shown.holes);
  }

  /** The parts of the shown one, in its points, where something is stirred and that can be seen. Those that touch become one. */
  private pieces(stirred: readonly Stirred[], seen: THREE.Box2) {
    const { camera, target: { width, height } } = this.shown, points = height / (camera.top - camera.bottom), out: THREE.Box2[] = [], flat = Math.sqrt(1 - this.up.y ** 2);
    for (const { x, y, z, reach, tall } of stirred) {
      this.step.set(x, y, z).sub(camera.position);
      const across = this.step.dot(this.right), up = this.step.dot(this.up);
      let box = new THREE.Box2(new THREE.Vector2(across - reach, up - reach * flat), new THREE.Vector2(across + reach, up + reach * flat + tall * this.up.y));
      for (const p of [box.min, box.max]) p.multiplyScalar(points).add(new THREE.Vector2(width / 2, height / 2));
      box.intersect(seen); box.min.floor(); box.max.ceil();
      if (box.isEmpty()) continue;
      for (let i = out.length - 1; i >= 0; i--) if (out[i]!.intersectsBox(box)) { box = box.union(out[i]!); out.splice(i, 1); i = out.length; }
      out.push(box);
    }
    return out;
  }

  /** From now on `shows` tells what is in this piece of one, or in all of it. */
  private see({ camera, target: { width, height } }: Drawn, piece?: THREE.Box2) {
    const { sight } = this, point = (camera.top - camera.bottom) / height;
    sight.copy(camera, false);
    if (piece) Object.assign(sight, { left: (piece.min.x - width / 2) * point, right: (piece.max.x - width / 2) * point, bottom: (piece.min.y - height / 2) * point, top: (piece.max.y - height / 2) * point });
    sight.updateProjectionMatrix();
    this.frustum.setFromProjectionMatrix(this.toScreen.multiplyMatrices(sight.projectionMatrix, sight.matrixWorldInverse));
  }
  private readonly shows = (o: THREE.Object3D) => o.visible && !this.late.has(o) && (!o.frustumCulled || this.frustum.intersectsObject(o));

  private begin(camera: THREE.OrthographicCamera, { trees, plants, ground, arranged, holes }: Behind, seconds: number, wide: number, high: number, tall: number, parts: number) {
    const { next } = this, points = high / tall * this.fine, spare = Math.ceil(this.spare * points) + 1, w = Math.ceil(wide * this.fine) + spare * 2, h = Math.ceil(high * this.fine) + spare * 2;
    if (next.target.width !== w || next.target.height !== h) next.target.setSize(w, h);
    Object.assign(next, { tall, near: camera.near, wide, high, spare: this.spare }); next.at.copy(camera.position); copyHoles(next.holes, holes); next.seconds = seconds;
    // Its points always lie on the same places of the land, or edges would shiver with each new one while you walk.
    for (const way of [this.right, this.up]) { const at = next.at.dot(way) * points; next.at.addScaledVector(way, (Math.round(at) - at) / points); }
    next.camera.copy(camera, false); next.camera.position.copy(next.at); next.camera.updateMatrixWorld();
    Object.assign(next.camera, { left: -w / 2 / points, right: w / 2 / points, top: h / 2 / points, bottom: -h / 2 / points });
    next.camera.updateProjectionMatrix(); this.see(next);
    const copies = (o: THREE.Object3D) => (o as THREE.InstancedMesh).count ?? ((o as THREE.Mesh).geometry as THREE.InstancedBufferGeometry).instanceCount ?? 1;
    this.shares = [[]]; this.fresh = true; this.arranged = arranged; this.trees = 0;
    // How much of the work each kind is, about. Every share gets as much of it as the others.
    let done = 0;
    for (const [kind, much] of [[trees, 0.35], [plants, 0.4], [ground, 0.25]] as const) {
      const seen = kind.filter(this.shows), all = seen.reduce((n, o) => n + copies(o), 0);
      for (const o of seen) { if (done > this.shares.length / parts - 0.02 && this.shares.length < parts) this.shares.push([]); this.shares.at(-1)!.push(o); done += much * copies(o) / all; }
      if (kind === trees) this.trees = this.shares.length;
    }
  }
  dispose() { for (const { target } of [this.shown, this.next]) { target.depthTexture?.dispose(); target.dispose(); } this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}