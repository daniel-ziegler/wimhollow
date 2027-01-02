// Treetops, trunks, rocks, small plants and the ground, drawn ahead into a picture of their own that slides along as you walk.
// They were most of what the graphics chip had to do, and hardly change from one picture to the next: the camera never turns, and leaves and grass only sway slowly.
// So each picture draws just a share of them, for the next backdrop, while the last finished one is shown.
// What a blow or a gust moves can't wait for that. The small piece around it is drawn again into the finished one, with every picture.
import * as THREE from 'three';
import { marks, TREE } from './ink';
import type { Shaders } from './shaders';
import { COLORS } from './palette';
import { FADES_GLSL, keepLights, MOST_LAMPS, MOST_MOVED, movedLights, noLights, SKY, useLights, type Lit } from './sky';

/** How long one backdrop takes to draw, in milliseconds, spread over the pictures shown meanwhile.
 * There are always a few of those. With fewer shares a slow game would do more for each picture, and stay slow. */
const TAKES = 90, FEWEST_SHARES = 4, MOST_SHARES = 6;
/** How much it shows past the picture's edge, in tiles, so that it still covers the picture after a few steps. Each is drawn and then shown for about 0.3 seconds in all where the game is slow. */
const SPARE = 1.4;
/** The same where pictures are slow, and people walk further before the next one is done. With too little, all of it had to be drawn at once in every second or third picture. */
const SPARE_SLOW = 3.2;
/** The same in a closer view of one place, such as a puzzle, where the camera stands still and each tile has many more points. */
const SPARE_STILL = 0.6;
/** Points: its picture's size goes up and down by this much at a time. */
const STEP = 128;
/** Pictures count as slow from so many milliseconds on, and until they are this quick again. */
const SLOW = { from: 45, until: 30 };

/** A place where something moves faster than leaves in the wind: how far around it, and how high, in tiles. */
export interface Stirred { x: number; y: number; z: number; reach: number; tall: number }
/** What it draws. Trees come first, so that nothing below them is painted, and then plants, for the same reason. */
export interface Behind { trees: readonly THREE.Object3D[]; plants: readonly THREE.Object3D[]; ground: readonly THREE.Object3D[]; stirred: readonly Stirred[]; /** Another number each time that trees were put in other places. */ arranged: number; /** The places and reach around you and around Wim where it leaves out treetops, with a reach of 0 for none, where its paint reads them, and who draws what the one that shows has left out. */ holes: Holes; leaveOut: Holes; /** Trees that make way for a fight, by id. It leaves out all of their leaves. */ cleared: ReadonlySet<number>; left(holes: Holes, cleared: ReadonlySet<number>): void }
/** Around you, and around Wim. */
export type Holes = readonly [THREE.Vector4, THREE.Vector4];
export const noHoles = (): Holes => [new THREE.Vector4(), new THREE.Vector4()];
export const copyHoles = (to: Holes, from: Holes) => to.forEach((hole, i) => hole.copy(from[i]!));
interface Drawn { holes: Holes; cleared: ReadonlySet<number>; /** The lights it was drawn in, the same for all its shares. */ lights: Lit; camera: THREE.OrthographicCamera; seconds: number; target: THREE.WebGLRenderTarget; at: THREE.Vector3; tall: number; near: number; wide: number; high: number; /** Of its points, for each of the picture it was drawn for. */ fine: number; /** Tiles past the picture's edge. */ spare: number }

/** Those closest to the camera first, over all shares, so that what they hide is left out before its color is worked out. */
const nearest = (all: THREE.Object3D[], away: THREE.Vector3) => { const far = ({ matrixWorld: { elements: m } }: THREE.Object3D) => m[12]! * away.x + m[13]! * away.y + m[14]! * away.z; return all.sort((a, b) => far(a) - far(b)); };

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
  /** Whether the camera looks at one place and doesn't follow anybody. */
  still = false;
  private readonly was = new THREE.Color();
  private readonly stage = new THREE.Scene();
  private readonly sight = new THREE.OrthographicCamera();
  private readonly right = new THREE.Vector3(); private readonly up = new THREE.Vector3(); private readonly away = new THREE.Vector3(); private readonly step = new THREE.Vector3();
  private readonly frustum = new THREE.Frustum(); private readonly toScreen = new THREE.Matrix4();

  constructor() {
    const vectors = () => Array.from({ length: MOST_MOVED }, () => new THREE.Vector4()), none = this.shown.lights.lamps;
    this.stage.matrixWorldAutoUpdate = false; // and no background, for which Three.js would wipe away the earlier shares
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: { uColor: { value: null }, uDepth: { value: null }, uFrom: { value: new THREE.Vector2() }, uCloser: { value: 0 }, uFine: { value: 1 }, uSlope: { value: 0 },
        uTint: SKY.uTint, uTop: SKY.uTop, uDark: SKY.uDark, uLamps: { value: none }, uLampColors: { value: none }, uLampCount: { value: 0 },
        uGone: { value: vectors() }, uGoneColors: { value: vectors() }, uCame: { value: vectors() }, uCameColors: { value: vectors() }, uMoved: { value: new THREE.Vector2() },
        uCorner: { value: new THREE.Vector3() }, uRight: { value: this.right }, uUp: { value: this.up }, uAway: { value: this.away }, uPoint: { value: 0 }, uDeep: { value: 0 } }, depthFunc: THREE.AlwaysDepth,
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `precision highp float; precision highp sampler2D; uniform sampler2D uColor, uDepth; uniform vec2 uFrom; uniform float uCloser, uFine, uSlope; out vec4 o;
uniform vec4 uLamps[${MOST_LAMPS}], uLampColors[${MOST_LAMPS}], uGone[${MOST_MOVED}], uGoneColors[${MOST_MOVED}], uCame[${MOST_MOVED}], uCameColors[${MOST_MOVED}];
uniform vec3 uTint, uTop, uCorner, uRight, uUp, uAway; uniform vec2 uMoved; uniform float uDark, uPoint, uDeep; uniform int uLampCount;
${FADES_GLSL}vec3 from(vec4 lamp, vec4 color, vec3 p) { vec3 d = (p - lamp.xyz)*vec3(1., .75, 1.); float f = 1. - dot(d, d)/(lamp.w*lamp.w); return f > 0. ? color.rgb*fades(f, color.w) : vec3(0.); }
/** The land was drawn a few pictures ago. This moves the light of whoever walks along with them, or it would jump behind them, most of all where the game is slow. The same light as in SKY_GLSL. */
vec3 moved(vec3 c, vec3 p) {
  vec3 gone = vec3(0.), came = vec3(0.); int n = int(uMoved.x), m = int(uMoved.y);
  for (int i = 0; i < ${MOST_MOVED}; i++) { if (i < n) gone += from(uGone[i], uGoneColors[i], p); if (i < m) came += from(uCame[i], uCameColors[i], p); }
  if (gone == came) return c;
  vec3 glow = vec3(0.); for (int i = 0; i < ${MOST_LAMPS}; i++) { if (i >= uLampCount) break; glow += from(uLamps[i], uLampColors[i], p); }
  float dark = uDark*uDark; vec3 was = uTint*mix(vec3(1.), uTop, smoothstep(1.8, 1.83, p.y)*.4 + smoothstep(3.4, 3.43, p.y)*.6) + glow*dark;
  c = mix(c/12.92, pow((c + .055)/1.055, vec3(2.4)), step(.0405, c))*max(vec3(0.), was + (came - gone)*dark)/max(was, vec3(.001));
  c = clamp(c, 0., 1.); return mix(c*12.92, 1.055*pow(max(c, 1e-4), vec3(1./2.4)) - .055, step(.0031, c)); }
void main() { vec2 at = gl_FragCoord.xy*uFine + uFrom; ivec2 n = ivec2(at), by = ivec2(step(.5, fract(at)))*2 - 1; float d = texelFetch(uDepth, n, 0).r; vec3 c = texture(uColor, at/vec2(textureSize(uColor, 0))).rgb;
  // Past the edge of the land nothing is drawn. A point right at it must not mix with that, or a dark line shows where a river meets the sea.
  if (d < 1. && max(texelFetch(uDepth, n + ivec2(by.x, 0), 0).r, max(texelFetch(uDepth, n + ivec2(0, by.y), 0).r, texelFetch(uDepth, n + by, 0).r)) >= 1.) c = texelFetch(uColor, n, 0).rgb;
  if (uMoved.x + uMoved.y > 0. && d < 1.) c = moved(c, uCorner + uRight*(gl_FragCoord.x*uPoint) + uUp*(gl_FragCoord.y*uPoint) + uAway*((d + uCloser)*uDeep));
  // Its depth is that of the middle of its point, and this one lies up to half a point beside it. On the ground that is further away or closer, which was more than what lies just on the ground is above it: the ground came through rock steps in thin stripes.
  o = vec4(c, 1.); gl_FragDepth = d >= 1. ? 1. : d + uCloser + (fract(at.y) - .5)*uSlope; }`,
    }));
    const trees = new THREE.Mesh(this.mesh.geometry, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.mesh.material.uniforms, vertexShader: this.mesh.material.vertexShader, colorWrite: false, depthWrite: false, depthTest: false, ...marks(TREE),
      fragmentShader: 'precision highp float; uniform sampler2D uColor; uniform vec2 uFrom; uniform float uFine; out vec4 o; void main() { if (texelFetch(uColor, ivec2(gl_FragCoord.xy*uFine + uFrom), 0).a > .75) discard; o = vec4(1.); }' }));
    this.mesh.renderOrder = -100; trees.renderOrder = -99; this.mesh.frustumCulled = trees.frustumCulled = false;
    this.group.add(this.mesh, trees);
  }
  private empty(): Drawn {
    const target = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) });
    return { holes: noHoles(), cleared: new Set(), lights: noLights(), camera: new THREE.OrthographicCamera(), seconds: 0, target, at: new THREE.Vector3(1e9, 0, 0), tall: 0, near: 0, wide: 0, high: 0, fine: 1, spare: SPARE };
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

  /** Whether it was drawn for a picture with as many points. */
  private fits(of: Drawn, wide: number, high: number) { return of.wide === wide && of.high === high && of.fine === this.fine; }
  /** Where in a finished one the picture's corner is now, in its points, or null where it doesn't cover the picture any more. fine: how many of its points there are for each of the picture. The picture may have become sharper or less sharp since, as long as it shows the same: then the next one is drawn in shares too, and nothing stops for it. */
  private moved(of: Drawn, camera: THREE.OrthographicCamera, wide: number, high: number, tall: number) {
    if (of.tall !== tall || of.near !== camera.near || !of.high || Math.abs(of.wide / of.high - wide / high) > (this.fits(of, wide, high) ? 0 : 3 / Math.min(of.high, high))) return null;
    const { step } = this, fine = of.fine * of.high / high, points = of.high / tall, spare = Math.ceil(of.spare * points), { width, height } = of.target;
    step.copy(camera.position).sub(of.at);
    const x = step.dot(this.right) * points, y = step.dot(this.up) * points;
    return Math.abs(x) <= spare && Math.abs(y) <= spare ? { x: width / 2 + x * of.fine - wide / 2 * fine, y: height / 2 + y * of.fine - high / 2 * fine, fine, closer: -step.dot(this.away) / (camera.far - camera.near) } : null;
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
      const lights = useLights(to.lights);
      renderer.setRenderTarget(to.target); renderer.autoClear = false;
      if (fresh) { const alpha = renderer.getClearAlpha(); renderer.getClearColor(this.was); renderer.setClearColor(COLORS.sky, 1); renderer.clear(); renderer.setClearColor(this.was, alpha); }
      renderer.render(this.stage, to.camera);
      useLights(lights); renderer.setRenderTarget(null); renderer.autoClear = clear; time.value = now; this.stage.children = [];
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
      const opening = land.holes.map((hole, i) => hole.w > 0 && !this.shown.holes[i]!.w), opens = opening.includes(true) || land.cleared !== this.shown.cleared; // the treetops above you or Wim, which should not wait
      if (!this.shares.length || opening.some((is, i) => is && !this.next.holes[i]!.w) || (this.trees > 0 && this.arranged !== land.arranged) || !this.fits(this.next, wide, high) || !this.moved(this.next, camera, wide, high, tall)) this.begin(camera, land, time.value, wide, high, tall, Math.min(opens ? 3 : MOST_SHARES, Math.max(FEWEST_SHARES, Math.round(TAKES / this.pace))));
      draw();
    }
    const at = this.moved(this.shown, camera, wide, high, tall)!, u = this.mesh.material.uniforms;
    if (land.stirred.length) for (const piece of this.pieces(land.stirred, new THREE.Box2(new THREE.Vector2(at.x, at.y), new THREE.Vector2(at.x + wide * at.fine, at.y + high * at.fine)))) {
      const { target } = this.shown, { min, max } = piece;
      target.scissor.set(min.x, min.y, max.x - min.x, max.y - min.y); target.scissorTest = true;
      this.see(this.shown, piece);
      paint(this.shown, [...land.trees, ...land.plants, ...land.ground].filter(this.shows), true);
      target.scissorTest = false;
    }
    u.uColor!.value = this.shown.target.texture; u.uDepth!.value = this.shown.target.depthTexture; (u.uFrom!.value as THREE.Vector2).set(at.x, at.y); u.uCloser!.value = at.closer; u.uFine!.value = at.fine;
    u.uSlope!.value = tall / (high * at.fine) * this.up.y / -this.away.y / (camera.far - camera.near);
    this.follow(camera, tall / high, wide, high);
    land.left(this.shown.holes, this.shown.cleared);
  }

  /** Tells the picture which lights went on since the shown one was drawn. */
  private follow(camera: THREE.OrthographicCamera, point: number, wide: number, high: number) {
    const u = this.mesh.material.uniforms, { lights } = this.shown, moved = u.uMoved!.value as THREE.Vector2;
    if (SKY.uDark.value <= 0) { moved.set(0, 0); return; }
    const now = { lamps: SKY.uLamps.value, colors: SKY.uLampColors.value, count: SKY.uLampCount.value };
    moved.set(movedLights(lights, now, u.uGone!.value, u.uGoneColors!.value), movedLights(now, lights, u.uCame!.value, u.uCameColors!.value));
    u.uLamps!.value = lights.lamps; u.uLampColors!.value = lights.colors; u.uLampCount!.value = lights.count;
    u.uPoint!.value = point; u.uDeep!.value = camera.far - camera.near;
    (u.uCorner!.value as THREE.Vector3).copy(camera.position).addScaledVector(this.right, -wide / 2 * point).addScaledVector(this.up, -high / 2 * point).addScaledVector(this.away, camera.near);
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

  /** Which share of something's place on the picture a camera shows, about, from 0 to 1. */
  private within(o: THREE.Object3D, { position, left, right, top, bottom }: THREE.OrthographicCamera) {
    const shape = (o as THREE.Mesh).geometry; if (!shape.boundingSphere) shape.computeBoundingSphere();
    const { center, radius: r } = shape.boundingSphere!, at = this.step.copy(center).applyMatrix4(o.matrixWorld).sub(position), x = at.dot(this.right), y = at.dot(this.up), shows = (at: number, least: number, most: number) => Math.max(0, Math.min(at + r, most) - Math.max(at - r, least)) / (2 * r);
    return shows(x, left, right) * shows(y, bottom, top);
  }
  private begin(camera: THREE.OrthographicCamera, { trees, plants, ground, arranged, holes, cleared }: Behind, seconds: number, wide: number, high: number, tall: number, parts: number) {
    const { next } = this, { target } = next, points = high / tall * this.fine, most = this.still ? SPARE_STILL : this.spare, needs = [wide, high].map(n => Math.ceil(n * this.fine) + (Math.ceil(most * points) + 1) * 2) as [number, number];
    // A camera that comes closer needs another size for every picture. New ones each time, of some 40 MB, came faster than graphics chips let go of the old, and some lost the picture. So it keeps its size on the way, where the next picture is drawn whole anyway and needs hardly anything past its edge, and gets the right one once the camera rests. That comes in steps too, and one that is a little too large stays.
    const room = Math.min(target.width - wide * this.fine, target.height - high * this.fine) / 2 - 2, onItsWay = this.shown.tall !== tall && this.fits(this.shown, wide, high) && this.fits(next, wide, high) && room > 0;
    const suits = (has: number, need: number) => has >= need && has < need + STEP * 2;
    if (!onItsWay && !(suits(target.width, needs[0]) && suits(target.height, needs[1]))) target.setSize(...needs.map(n => Math.ceil(n / STEP) * STEP) as [number, number]);
    const { width: w, height: h } = target, spare = onItsWay ? Math.min(most, room / points) : most;
    Object.assign(next, { tall, near: camera.near, wide, high, fine: this.fine, spare }); next.at.copy(camera.position); copyHoles(next.holes, holes); next.cleared = cleared; keepLights(next.lights); next.seconds = seconds;
    // Its points always lie on the same places of the land, or edges would shiver with each new one while you walk.
    for (const way of [this.right, this.up]) { const at = next.at.dot(way) * points; next.at.addScaledVector(way, (Math.round(at) - at) / points); }
    next.camera.copy(camera, false); next.camera.position.copy(next.at); next.camera.updateMatrixWorld();
    Object.assign(next.camera, { left: -w / 2 / points, right: w / 2 / points, top: h / 2 / points, bottom: -h / 2 / points });
    next.camera.updateProjectionMatrix(); this.see(next);
    const copies = (o: THREE.Object3D) => (o as THREE.InstancedMesh).count ?? ((o as THREE.Mesh).geometry as THREE.InstancedBufferGeometry).instanceCount ?? 1;
    // Plants and ground cost as much as they cover of it: a piece at the edge, hardly a tenth of one in the middle.
    const work = (o: THREE.Object3D, kind: readonly THREE.Object3D[]) => copies(o) * (kind === trees ? 1 : 0.05 + this.within(o, next.camera));
    this.shares = [[]]; this.fresh = true; this.arranged = arranged; this.trees = 0;
    // How much of the work each kind is, about. Every share gets as much of it as the others.
    let done = 0;
    for (const [kind, much] of [[trees, 0.2], [plants, 0.55], [ground, 0.25]] as const) {
      const seen = kind === plants ? nearest(kind.filter(this.shows), this.away) : kind.filter(this.shows), all = seen.reduce((n, o) => n + work(o, kind), 0);
      for (const o of seen) { if (done > this.shares.length / parts - 0.02 && this.shares.length < parts) this.shares.push([]); this.shares.at(-1)!.push(o); done += much * work(o, kind) / all; }
      if (kind === trees) this.trees = this.shares.length;
    }
  }
  dispose() { for (const { target } of [this.shown, this.next]) { target.depthTexture?.dispose(); target.dispose(); } this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}