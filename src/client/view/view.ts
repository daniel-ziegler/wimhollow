// Draws what Game believes. Nothing in view/ changes the world.
import * as THREE from 'three';
import { timedNow } from '../keep-clear';
import { mayFlicker, type DarkWatch } from './dark';
import { APART as TESTING_ONE } from '../address';
import { lap } from '../laps';
import { Backdrop } from './backdrop';
import { Edges } from './edges';
import { PLAYER_RADIUS } from '../../rules/config';
import type { Land } from '../../rules/land';
import type { WorldMap } from '../../rules/map';
import { boundFor, drew, isVeiled } from '../bound';
import { isPerched, landingOn, perchHigh, revivedOn } from '../../rules/waterfall';
import { companionOf } from '../companion';
import { fightOf } from '../fight';
import type { Game, Person } from '../game';
import { drawsSimply, FINEST, onChip, type Level } from '../quality';
import { bigRootHigh } from './areas/heaps';
import { footingAt } from './forest/soil';
import { bridgeHigh, youAre } from './decks';
import { hasGround, heightAt, yours } from './mountain/ground';
import { renewComing, sendComing } from './decoded';
import { ForestView } from './forest/forest';
import { type Batch, bridgesNear, cullBatches, measureShapes, lightFrom, setLine, showLines, INK_VALUES } from './ink';
import { ValleyView, type LandView, type Walker } from './land';
import { shareOf } from './areas/flora';
import { ObjectsView } from './objects';
import { Outline } from './outline';
import { Shaders } from './shaders';
import { COLORS } from './palette';
import { PARTS_SEEN, PeopleView } from './people';
import { PICTURE, FADE, LAMPLIGHT, lightLamps, moment, shine, weather, showMoons, type Lamp } from './sky';
import { putInPlace } from './placing';
import { standOn } from './decks';
import { ThingsView } from './things';
import { landingsOf } from './landing';
import { rattleOf } from './rattle';
import { AROUND, clearing, LINGERS, ROOM, type Fighter } from './clearing';
import { STRONG } from '../speed';
import { kept } from '../ui/pane';

/** This close, an enemy opens what hides it from you, in tiles. */
const FOE_NEAR = 4;
/** So long the same thing has to be in reach before the trees in front of it make way, in milliseconds. */
const TAKES_MS = 350;
const DISTANCE = 60, SHADOW_REACH = 17;
/** Tiles beyond the edge of the picture that still count as near: a few seconds of walking, and room for zooming out. */
const SOON = 20;
/** How many tiles of height people can have in view: the closest, and the furthest. Further out costs more to draw, and names and signs cover more of the world. */
const CLOSEST = 7, FURTHEST = 24, usualTall = () => (innerWidth < innerHeight ? 14 : 16);
const inReach = (tall: number) => Math.min(FURTHEST, Math.max(CLOSEST, tall));
const RIGHT = new THREE.Vector3(), UP = new THREE.Vector3(), TOWARD = new THREE.Vector3();
const SUN = new THREE.Vector3(-0.52, 0.86, 0.5).normalize();

/** Somewhere to look other than at yourself: its middle, and its size across and down the screen, in tiles along the ground. */
export interface Look { x: number; z: number; wide: number; deep: number; /** Milliseconds it takes to get most of the way there. */ pace?: number; /** Hides everyone, so that nobody stands in front of what you look at. */ alone?: boolean; /** Opens treetops in front of its middle, as they do in front of you. */ opens?: boolean }

/** What the speed test can leave out, to see what it costs. 'page' is everything that lies over the picture. */
export type Part = 'plants' | 'trees' | 'ground' | 'things' | 'lines' | 'sharpness' | 'page';

/** How far down the screen a pin stays, in points, so that it never leaves at the top. */
const PIN_ROOM = 84;
/** A point of the world that an element stays over. free: also at the very top of the screen, where others keep their distance. Whoever gives one may move it. */
export interface Pin { /** How wide it is, for one that stays inside the picture at its sides. */ wide?: number; x: number; y: number; z: number; free?: boolean }

/** Where something that is at `at` and moves at `v` a second is a moment later on its way to `to`, and how fast it is then. It sets off softly and never goes past. slow: how far it is behind something that moves evenly, in milliseconds. */
function glides(at: number, v: number, to: number, slow: number, ms: number): [at: number, v: number] { const firm = 2000 / slow, t = ms / 1000, off = at - to, push = (v + firm * off) * t, left = Math.exp(-firm * t); return [to + (off + push) * left, (v - firm * push) * left]; }

export class View {
  look: Look | null = null;
  /** For something very tall that you fight: shows at least this many tiles of height, around a place `up` tiles further up the picture than you. Whoever has zoomed out further keeps that. */
  room: { readonly tall: number; readonly up: number } | null = null;
  /** Works out each picture but doesn't draw it, for while something covers it and the ground still grows. */
  blind = false;
  /** Something covers the whole world, such as the open bag. Everything goes on, but the graphics chip doesn't draw what nobody sees. */
  covered = false;
  /** The height in view while it moves toward `look` or back. */
  private easing: number | null = null;
  /** How fast the view moves right now, in tiles a second, and how fast its height changes, so that it goes on from there when it is to look somewhere else. lasts: for how long after that it still does, in milliseconds. slow: see `Look.pace`. */
  private readonly glide = { x: 0, z: 0, tall: 0, lasts: 0, slow: 110 };
  /** A close view of yourself: your feet are at x, y on the screen, and a tile is `tile` points tall. share: from 0, the usual view, to 1. unseen: without you in it. */
  portrait: { x: number; y: number; tile: number; share: number; unseen?: boolean } | null = null;
  readonly renderer: THREE.WebGLRenderer;
  readonly objects = new ObjectsView();
  readonly things = new ThingsView();
  readonly outline = new Outline();
  /** Ground that features add, painted like the land. */
  readonly earth: THREE.Mesh[] = [];
  /** Leafy shapes that features add, painted like the treetops. */
  readonly leafy: THREE.Mesh[] = [];
  /** Elements that stay over a point of the world, see `App.pin`. */
  readonly pins = new Map<HTMLElement, Pin>();
  /** The line around what the mouse points at (client/hover/): hears of every batch, and draws over the finished picture before its edges are smoothed. */
  over: { see(batch: Batch): void; draw(renderer: THREE.WebGLRenderer, camera: THREE.OrthographicCamera, width: number, height: number): void } | null = null;
  /** Looks for dark moments, for the team only. */
  dark: DarkWatch | null = null;
  /** How someone is drawn right now. */
  figureOf(who: number): THREE.Object3D | null { return this.people.figureOf(who); }
  private readonly people: PeopleView;
  private readonly scene = new THREE.Scene();
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, DISTANCE * 2);
  private readonly sun = new THREE.DirectionalLight(COLORS.sun, 2.7);
  private readonly focus = new THREE.Vector3();
  private readonly ray = new THREE.Raycaster();
  private readonly floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private land!: LandView;
  private map: WorldMap | null = null;
  /** How far you are in the Mushroom Hollow, from 0 to 1. It follows slowly, so that the light doesn't jump at its edge. */
  private inHollow: number | null = null;
  /** The same for the Glowing Deeps. */
  private deeps: number | null = null;
  private readonly edges = new Edges();
  private readonly backdrop = new Backdrop();
  readonly shaders: Shaders;
  /** Everything that shows in this picture. */
  private readonly shows: THREE.Object3D[] = [];
  private sharpness = 1;
  /** How finely it draws. Phones have more points than the finest shows, but nobody tells them apart in motion, and each one costs. */
  private level: Level = FINEST;
  /** Tiles of height in view, on its way to what people `chose`. */
  private tall = inReach(kept.read<number>('zoom') || usualTall());
  private chosen = this.tall;
  private width = 1;
  private height = 1;

  constructor(private readonly canvas: HTMLCanvasElement, labels: HTMLElement, land: Land) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: true, ...STRONG });
    onChip(this.renderer.getContext() as WebGL2RenderingContext);
    this.shaders = new Shaders(this.renderer);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color(COLORS.sky);
    this.people = new PeopleView(labels);
    if (!TESTING_ONE) this.people.weapons();
    this.sun.castShadow = true;
    this.scene.matrixWorldAutoUpdate = false; // `draw` does it itself, before it leaves out what is off the picture
    this.sun.shadow.mapSize.setScalar(drawsSimply() ? 1024 : 2048);
    this.sun.shadow.normalBias = 0.04;
    Object.assign(this.sun.shadow.camera, { left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH, near: 1, far: 90 });
    this.scene.add(new THREE.HemisphereLight(COLORS.skyLight, COLORS.groundLight, 1.5), this.sun, this.sun.target, this.objects.group, this.things.group, this.people.group, this.outline.group);
    this.showLand(land);
    const start = landingOn(land.map);
    this.focus.set(start.x, 0, start.z);
    // Set here too, not only in the style sheet. Without a fixed size, each resize would make the canvas bigger, which calls for the next one.
    Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%' });
    canvas.addEventListener('webglcontextlost', () => { this.forest?.renew(); renewComing(); });
    canvas.addEventListener('webglcontextrestored', () => { this.backdrop.renew(); this.shaders.renew(); this.dark?.renew(); });
    canvas.addEventListener('draw-whole', () => this.backdrop.renew()); // from scripts/look.mjs, which leaves out the pictures that the backdrop is drawn in
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize(); this.fitCanvas();
  }

  /** The land you can fell and clear, if this is it. */
  get forest(): ForestView | null { return this.land instanceof ForestView ? this.land : null; }

  showLand(land: Land) {
    standOn(land);
    this.people.wading = (x, z) => land.wading(x, z);
    this.people.footing = (x, z, story) => footingAt(land.map, x, z, story);
    const top = landingOn(land.map), high = perchHigh(land.map, top.x, top.z);
    INK_VALUES.uPerch.value.set(top.x, top.z, high > 0 ? 1 : 0);
    this.people.perch = (x, z) => (isPerched(land.map, x, z) ? high : null);
    if (this.map === land.map) { this.land.reset(land); return; }
    if (this.map) { this.scene.remove(this.land.group); this.land.dispose(); }
    this.map = land.map;
    this.land = land.map.wild ? new ForestView(land) : new ValleyView(land.map);
    this.sun.castShadow = this.renderer.shadowMap.enabled = this.land.shadows;
    lightFrom(this.forest?.sunMap ?? null, this.forest?.kindled ?? null);
    this.people.hollowAt = land.map.wild?.hollowAt;
    this.scene.add(this.land.group);
    if (this.forest) this.scene.add(this.backdrop.group); else this.scene.remove(this.backdrop.group);
    this.paintEarth();
    if (this.forest) { this.forest.draws(this.level.plants); for (const call of this.followers) call(this.forest); }
  }

  /** Call when `earth`, `leafy` or the land changed. */
  paintEarth() {
    if (!this.forest) return;
    for (const mesh of this.earth) mesh.material = this.forest.groundPaint;
    for (const mesh of this.leafy) mesh.material = this.forest.treePaint;
  }

  /** Calls this with the forest there is, and again with each new one. */
  follow(call: (land: ForestView) => void) { this.followers.push(call); if (this.forest) call(this.forest); }
  private readonly followers: ((land: ForestView) => void)[] = [];

  /** Draws finer or plainer from now on, see client/quality.ts. */
  fit(level: Level) { this.level = level; this.forest?.draws(level.plants); this.resize(); }

  /** 1 is as sharp as its level goes. Lower draws fewer points, which is faster. */
  sharpen(sharpness: number) { this.sharpness = sharpness; this.resize(); }

  private softness = 1;
  /** The same, for the world behind an open window (`Behind` in quality.ts). */
  soften(share: number) { this.softness = share; this.resize(); }

  /** Leaves out one part of the picture until you call it with another, or with null. */
  leaveOut(part: Part | null) {
    for (const p of ['plants', 'trees', 'ground'] as const) this.forest?.show(p, part !== p);
    this.things.group.visible = this.objects.group.visible = part !== 'things';
    showLines(part !== 'lines');
    this.sharpen(part === 'sharpness' ? 0.5 : 1);
    document.body.classList.toggle('bare-page', part === 'page');
  }

  /** Makes everything ready that drawing this takes, before it is first seen. */
  prepare(group: THREE.Object3D) { this.preparing.push(this.renderer.compileAsync(group, this.camera, this.scene)); }
  private preparing: Promise<unknown>[] = [];
  /** Done once the graphics chip is ready to draw everything there is so far, or after `most` milliseconds. Browsers prepare that beside the page, so it goes on moving. */
  async ready(most: number) {
    this.prepare(this.scene);
    if (this.forest) this.preparing.push(this.backdrop.prepare(this.shaders, this.forest.behindFirst(), this.camera));
    await Promise.race([Promise.allSettled(this.preparing), new Promise(done => setTimeout(done, most))]);
    this.preparing = [];
  }
  /** Samples of what people get only later, see `Scene.first`. */
  first() { return [...this.people.first(), ...(this.land.first?.() ?? [])]; }
  /** Draws these and one of everything else once, tiny, while something covers the picture, so that the graphics chip has done it all before it is first seen. pause: lets the loading screen go on, and hears how much is done, from 0 to 1. */
  async glimpse(groups: readonly THREE.Object3D[], pause: (share: number) => Promise<unknown>, most: number) {
    const all = new THREE.Group(), size = this.renderer.getSize(new THREE.Vector2());
    all.add(...groups); all.position.copy(this.focus);
    this.scene.add(all); this.scene.updateMatrixWorld();
    const until = performance.now() + most;
    // All shaders first, a few at a time. The picture after that would otherwise wait for every one of them at once.
    await this.shaders.catchUp(this.scene, this.camera, until);
    await this.shaders.meet(this.scene, share => pause(share * 0.4), until);
    await this.shaders.lay(this.scene, this.camera, () => pause(0.4), until);
    cullBatches(this.scene, this.camera, () => {});
    this.renderer.setViewport(0, 0, 32, 32);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setViewport(0, 0, size.x, size.y);
    await pause(0.4);
    await this.shaders.catchUp(this.scene, this.camera, until);
    await this.shaders.rehearse(this.scene, this.camera, share => pause(0.4 + share * 0.6), until);
    this.scene.remove(all);
    if (this.forest) await this.backdrop.rehearse(this.shaders, this.forest.behindFirst(), this.camera, until);
  }

  private resize() {
    this.width = this.canvas.clientWidth || 1;
    this.height = this.canvas.clientHeight || 1;
    const { points, ratio, land } = this.level, most = Math.min(devicePixelRatio, ratio, Math.sqrt(points / (this.width * this.height)));
    this.wanted = { ratio: most * this.sharpness * this.softness, fine: Math.min(1, land / most) };
    this.aim();
  }
  /** How many points the next picture has for each one of the page, and the backdrop for each of those. Null while that stays as it is. */
  private wanted: { ratio: number; fine: number } | null = null;
  /** A new size wipes the canvas. So it only changes right before something is drawn onto it, or the world would be gone until the next picture. Meanwhile the browser stretches the last one. */
  private fitCanvas() {
    if (!this.wanted) return;
    const { renderer, wanted: { ratio, fine } } = this, { width, height } = this.canvas;
    this.wanted = null; this.backdrop.fine = fine;
    renderer.setPixelRatio(ratio); renderer.setSize(this.width, this.height, false);
    if (this.canvas.width !== width || this.canvas.height !== height) mayFlicker(`the picture went from ${width}×${height} to ${this.canvas.width}×${this.canvas.height}`);
  }

  /** Animals and enemies, for the plants to give way to. */
  walkers: readonly Walker[] = [];
  /** Lights of things that move, for the dark. */
  lamps: readonly Lamp[] = [];

  /** Moves the picture a little for a moment, in tiles, such as when a hit lands. */
  readonly nudge = { x: 0, z: 0 };

  /** How many tiles of height are in view. */
  get zoomed() { return this.tall; }
  /** Closer or further for good, above 1 further. It gets there within a few pictures, and this browser remembers it. */
  zoom(factor: number) { this.chosen = inReach(this.chosen * factor); kept.write('zoom', this.chosen); }
  /** The same at once, and not remembered. */
  zoomTo(tall: number) { this.tall = this.chosen = inReach(tall); this.aim(); }

  /** near: how far from the camera the picture begins. */
  private aim(near = 1) {
    const half = this.tall / 2, side = half * (this.width / this.height);
    Object.assign(this.camera, { left: -side, right: side, top: half, bottom: -half });
    const { x, y, z } = this.focus;
    this.camera.position.set(x + this.nudge.x, y, z + this.nudge.z).addScaledVector(this.land.lookFrom, DISTANCE);
    this.camera.lookAt(x + this.nudge.x, y, z + this.nudge.z);
    // It moves by whole points of the screen, so that the backdrop, which does too, never shivers behind what stands on it.
    const points = this.renderer.domElement.height / this.tall;
    this.camera.updateMatrixWorld(); this.camera.matrixWorld.extractBasis(RIGHT, UP, TOWARD);
    for (const way of [RIGHT, UP]) { const at = this.camera.position.dot(way) * points; this.camera.position.addScaledVector(way, (Math.round(at) - at) / points); }
    PICTURE.uAt.value.set(x + this.nudge.x, y, z + this.nudge.z); PICTURE.uAcross.value.copy(RIGHT); PICTURE.uUpward.value.copy(UP); PICTURE.uWide.value.set(side * 2, this.tall);
    this.camera.near = near;
    this.camera.updateMatrixWorld();
    this.camera.updateProjectionMatrix();
  }

  /** Puts the pins where their points are in this picture. */
  private movePins() {
    for (const [pin, { x, y, z, free, wide = 0 }] of this.pins) {
      const at = new THREE.Vector3(x, y + heightAt(x, z), z).project(this.camera);
      pin.hidden = Math.abs(at.x) > 1 || Math.abs(at.y) > 1.1;
      if (!pin.hidden) pin.style.transform = `translate(${Math.max(wide / 2 + 6, Math.min(this.width - wide / 2 - 6, (at.x + 1) / 2 * this.width)).toFixed(1)}px, ${Math.max(free ? 0 : PIN_ROOM, (1 - at.y) / 2 * this.height).toFixed(1)}px) translate(-50%, -100%)`;
    }
  }

  /** The middle of Wim, if it is there, and tells it whether it is on the screen. */
  private wimAt(game: Game) { const { here, at } = companionOf(game); return here ? { x: at.x, y: at.y + this.lift, z: at.z } : null; }
  private wimIn(game: Game) {
    const wim = companionOf(game), at = { x: wim.at.x, y: wim.at.y + this.lift, z: wim.at.z }, on = new THREE.Vector3(at.x, at.y, at.z).project(this.camera);
    wim.inView = this.look !== null || this.portrait !== null || (Math.abs(on.x) < 0.95 && Math.abs(on.y) < 0.93);
    return wim.here ? at : null;
  }

  private turnOfFoe = 0;
  /** An enemy near you that is after you, another each time. */
  private foeNear(game: Game, me: { x: number; z: number }) {
    const fight = fightOf(game);
    if (!fight.inCombat) return null;
    const near = [...fight.imps.values()].filter(imp => imp.hp > 0 && imp.after === game.you && Math.hypot(imp.x - me.x, imp.z - me.z) < FOE_NEAR);
    return near[++this.turnOfFoe % near.length] ?? null;
  }

  private fought = -1e9;
  /** What E would take right now, from adventuring.ts, and since when it has been the same. */
  takes: { id: number; x: number; z: number } | null = null;
  private taking: { id: number | undefined; since: number } = { id: undefined, since: 0 };
  /** Everyone in your fight, for the trees in front of them, and the way to enemies further off. */
  private fightersIn(game: Game, me: { x: number; z: number }, people: readonly { x: number; z: number }[], now: number): Fighter[] {
    const fight = fightOf(game), near = (at: { x: number; z: number }, far: number) => Math.hypot(at.x - me.x, at.z - me.z) < far, out: Fighter[] = [];
    if (fight.inCombat) this.fought = now;
    if (!clearing.on) return out;
    if (now - this.fought > LINGERS * 1000) {
      // Before a fight: an enemy beside you, unless it lies in wait, and what E would take, once it has been so for a moment. Otherwise every twig you run past would move a tree.
      for (const imp of fight.imps.values()) if (imp.hp > 0 && imp.state !== 'lurk' && near(imp, FOE_NEAR)) out.push({ x: imp.x, z: imp.z, room: ROOM.beside });
      const { takes } = this;
      if (takes?.id !== this.taking.id) this.taking = { id: takes?.id, since: now };
      if (takes && now - this.taking.since > TAKES_MS) out.push({ x: takes.x, z: takes.z, room: ROOM.beside });
      return out;
    }
    out.push({ x: me.x, z: me.z, room: ROOM.you });
    for (const { x, z } of people) if (near({ x, z }, AROUND.friends)) out.push({ x, z, room: ROOM.others });
    const foes: { x: number; z: number }[] = [...fight.imps.values()].filter(imp => imp.hp > 0 && imp.after);
    if (fight.boss && !fight.boss.resting) foes.push(fight.boss);
    for (const foe of foes) if (near(foe, AROUND.foes)) {
      out.push({ x: foe.x, z: foe.z, room: ROOM.others });
      if (!near(foe, AROUND.line)) out.push({ x: (foe.x + me.x) / 2, z: (foe.z + me.z) / 2, room: ROOM.between });
    }
    return out;
  }

  /** Where a point of the world is on the screen, in points from the top left. */
  onScreen({ x, y, z }: { x: number; y: number; z: number }) {
    const at = new THREE.Vector3(x, y + heightAt(x, z), z).project(this.camera);
    return { x: (at.x + 1) / 2 * this.width, y: (1 - at.y) / 2 * this.height };
  }

  /** How high the ground is that you stand on: 0 everywhere but on the mountain. What features draw is lifted as far, so that they need not know, except for a `grounded` one. */
  lift = 0;
  /** Whether it was known how high the mountain is when things were last put in their places. */
  private known = false;

  /** Which way right and down on the screen point along the ground. */
  get axes() {
    const { x, z } = this.land.lookFrom, l = Math.hypot(x, z);
    return { right: { x: z / l, z: -x / l }, down: { x: x / l, z: z / l } };
  }

  /** high: how high the ground is there, if not as high as where you stand. */
  ground(clientX: number, clientY: number, high = this.lift) {
    // The canvas always fills the page, see the constructor. Asking the browser for its place would make it lay out the page once more in every picture.
    const hit = new THREE.Vector3();
    this.ray.setFromCamera(new THREE.Vector2((clientX / this.width) * 2 - 1, 1 - (clientY / this.height) * 2), this.camera);
    this.floor.constant = -high;
    this.ray.ray.intersectPlane(this.floor, hit);
    return { x: hit.x, z: hit.z };
  }

  /** The light of this time of day, and at night the lights around you. */
  private light(people: readonly { x: number; z: number; story?: number }[], elapsedMs: number) {
    const { forest, focus: { x, z } } = this, hollow = this.map?.wild?.hollow?.(x, z) ?? 0;
    this.inHollow = this.inHollow === null ? hollow : hollow + (this.inHollow - hollow) * Math.exp(-elapsedMs / 1500);
    const deeps = shareOf(this.map?.wild, 'glow', x, z);
    this.deeps = this.deeps === null ? deeps : deeps + (this.deeps - deeps) * Math.exp(-elapsedMs / 1500);
    weather(elapsedMs, forest !== null);
    shine(forest ? moment() : null, this.inHollow, this.deeps);
    if (!forest) return;
    const reach = Math.hypot(this.tall * this.width / this.height, this.tall * 1.6) / 2, far = (l: Lamp) => Math.hypot(l.x - x, l.z - z) - l.wide * FADE;
    const lit: { lamp: Lamp; away: number }[] = [];
    for (const all of [forest.lamps(), this.objects.lamps, this.things.lamps, this.lamps]) for (const lamp of all) { const away = far(lamp); if (away < reach) lit.push({ lamp, away }); }
    const lamps = lit.sort((a, b) => a.away - b.away).map(({ lamp }) => forest.inWind(lamp));
    // On a bridge it lights the floor there, and hardly the cliff and the water far below.
    lightLamps([...people.map(p => { const up = bridgeHigh(p.x, p.z); return { x: p.x, y: 0.5 + heightAt(p.x, p.z, p.story ?? 0) + up, z: p.z, wide: 2.6 - 0.45 * up, color: LAMPLIGHT.person }; }).filter(l => far(l) < reach), ...lamps]);
    showMoons(forest.moonsNear(x, z));
  }

  /** The middle of the last picture, and how far from it the ground still showed. Until the first one nobody knows, so everything counts as near for whoever doesn't say where you are. */
  private readonly seen = { x: 0, z: 0, far: Infinity };
  /** From the middle of the picture to its corners, in tiles on the ground. */
  private get farthest() { return Math.hypot(this.tall * this.width / this.height, this.tall / this.land.lookFrom.y) / 2; }
  /** Whether something this wide around a place shows in this picture, or could within a few steps. */
  near(x: number, z: number, radius: number, me?: { x: number; z: number }) {
    // Until the first picture there is only the place where you begin. What is further off is made as you come near.
    if (this.seen.far === Infinity && me) return Math.hypot(me.x - x, me.z - z) < this.farthest + radius + SOON;
    // The picture jumps at once to a place that is far off, so where it goes counts too.
    const { seen } = this, to = this.look ?? me, reach = seen.far + radius + SOON;
    return Math.hypot(seen.x - x, seen.z - z) < reach || (to !== undefined && Math.hypot(to.x - x, to.z - z) < reach);
  }

  /** tour: somewhere else to look and how many tiles to show, for the speed test. */
  /** Measures the shapes of all that is there, in small steps. */
  measures() { return measureShapes(this.scene); }
  /** Looks there from now on, before anybody is in the world. */
  goesTo({ x, z }: { x: number; z: number }) { this.focus.set(x, 0, z); }
  /** Goes on with the land around where a new world begins, while the first screen covers it, and says whether all of it is there. shown: all that the screen shows is enough. */
  settles(shown = false): boolean { this.draw(null, performance.now(), 0, { x: this.focus.x, z: this.focus.z, tall: this.tall }); return !this.forest?.regrows && !(shown ? this.forest?.lacks : this.forest?.missing); }

  draw(game: Game | null, now: number, elapsedMs: number, tour: { x: number; z: number; tall: number } | null = null) {
    const me = game?.me;
    if (!this.blind && !this.covered) this.fitCanvas();
    // While it changes at all, the backdrop has to be drawn whole each time, so the last bit is one step.
    if (this.tall !== this.chosen) { const next = this.chosen + (this.tall - this.chosen) * Math.exp(-elapsedMs / 80); this.tall = Math.abs(next / this.chosen - 1) < 0.004 ? this.chosen : next; }
    if (me) {
      bridgesNear(this.map?.wild?.decks, this.focus.x, this.focus.z);
      const { room } = this, l = room ? Math.hypot(this.land.lookFrom.x, this.land.lookFrom.z) : 1, to = this.look ?? (room ? { x: me.shown.x - this.land.lookFrom.x / l * room.up, z: me.shown.z - this.land.lookFrom.z / l * room.up } : me.shown);
      const away = this.look !== null || (this.easing !== null && !room), slow = away ? this.look?.pace ?? 260 : 110;
      const far = Math.hypot(to.x - this.focus.x, to.z - this.focus.z) > (away ? 45 : 16);
      const share = far ? 1 : 1 - Math.exp(-elapsedMs / slow), { glide, focus } = this, was = { x: focus.x, z: focus.z };
      glide.lasts = far || room ? 0 : away ? 900 : Math.max(0, glide.lasts - elapsedMs); glide.slow = away || !glide.lasts ? slow : slow + (glide.slow - slow) * Math.exp(-elapsedMs / 220);
      // To somewhere else and back it sets off gently and keeps what speed it has. It stays as far behind whoever moves as it would without.
      if (glide.lasts) for (const way of ['x', 'z'] as const) [focus[way], glide[way]] = glides(focus[way], glide[way], to[way], glide.slow, elapsedMs);
      else { for (const way of ['x', 'z'] as const) { focus[way] += (to[way] - focus[way]) * share; glide[way] = far ? 0 : (focus[way] - was[way]) / Math.max(elapsedMs, 1) * 1000; } }
      const high = me.shown, under = (youAre(high), heightAt(high.x, high.z, high.story ?? 0));
      this.lift += (under - this.lift) * (far ? 1 : 1 - Math.exp(-elapsedMs / 70)); yours.lift = this.lift;
      this.focus.y += ((this.look ? heightAt(to.x, to.z) : this.lift) - this.focus.y) * share;
    }
    const { tall } = this, { look } = this, least = Math.max(tall, this.room?.tall ?? 0);
    if (look || this.easing !== null || least > tall) {
      const goal = look ? Math.max(look.deep * this.land.lookFrom.y + 0.6, look.wide * this.height / this.width) : least;
      if (this.easing === null) this.glide.tall = 0;
      [this.easing, this.glide.tall] = glides(this.easing ?? tall, this.glide.tall, goal, look?.pace ?? 260, elapsedMs);
      if (Math.abs(this.easing - goal) < 0.005) { this.easing = goal; this.glide.tall = 0; } // Less than a point of the screen. While it changes at all, the backdrop has to be drawn whole each time.
      this.tall = this.easing;
      if (!look && least === tall && Math.abs(this.easing - tall) < 0.02) this.easing = null;
    }
    if (tour) { this.focus.set(tour.x, 0, tour.z); this.tall = tour.tall; }
    const usual = this.focus.clone();
    let near = 1, people = game?.people;
    if (this.portrait && me) {
      const { x, y, tile, share } = this.portrait, { right, down } = this.axes;
      this.tall = tall * (this.height / tile / tall) ** share;
      const perchOf = this.map ? perchHigh(this.map, me.shown.x, me.shown.z) : 0;
      const across = (x - this.width / 2) / this.height * this.tall * share, along = (y - this.height / 2) / this.height * this.tall * share / this.land.lookFrom.y;
      this.focus.set(me.shown.x - right.x * across - down.x * along, this.lift + perchOf * share, me.shown.z - right.z * across - down.z * along);
      // Treetops and anything else in front of you are cut away: the picture begins where the ground does at its lower edge. Nobody else is in it.
      const { lookFrom } = this.land;
      near = 1 + share * (DISTANCE - 1 - (this.tall / 2 / lookFrom.y) * Math.hypot(lookFrom.x, lookFrom.z) - 0.5);
      if (share > 0.5) people = new Map(this.portrait.unseen ? [] : [[game.you, me]]);
    }
    this.aim(near);
    setLine(this.tall / this.height);
    // Moves in whole tiles, so shadow edges don't shimmer as you walk.
    // The place on the flat ground that shows in the middle, behind the mountain where you stand high up.
    const { lookFrom } = this.land, middle = { x: this.focus.x - lookFrom.x / lookFrom.y * this.focus.y, z: this.focus.z - lookFrom.z / lookFrom.y * this.focus.y };
    if (me) { this.seen.x = middle.x; this.seen.z = middle.z; this.seen.far = this.farthest; }
    this.sun.target.position.set(Math.round(this.focus.x), 0, Math.round(this.focus.z));
    this.sun.position.copy(this.sun.target.position).addScaledVector(SUN, 45);
    this.objects.light(this.focus.x, this.focus.z, now / 1000);
    if (this.known !== hasGround()) { this.known = hasGround(); this.things.stale = true; }
    if (game) { const rattle = rattleOf(game), landings = landingsOf(game); rattle.frame(now); landings.frame(now); game.justPut ??= thing => landings.begin(thing, game.position); game.justGone ??= thing => landings.leave(thing, game.position, [...game.people.values()].map(p => p.shown)); this.things.frame(game.land, rattle, landings, me ? me.shown : null, this.wimAt(game), this.land.lookFrom, elapsedMs, this.forest?.hurried); this.forest?.mountain?.prints.frame(Math.min(elapsedMs, 100) / 1000, game.people); }
    if (game && people) this.people.update(people, game.you, Math.min(elapsedMs, 100) / 1000, this.camera, this.width, this.height, (x, z) => this.near(x, z, 2, me?.shown), timedNow(game));
    this.people.group.visible = !this.look?.alone;
    lap('people and things');
    this.movePins();
    // Where the body is, which can be thrown a little way off (`Pose.step`). It lies on its back, or face down with `lie` below 0.
    const bodyOf = ({ shown, pose }: Person) => { const { step = 0, turn = shown.facing } = pose ?? {}; return step ? { ...shown, x: shown.x + Math.sin(turn) * step, z: shown.z + Math.cos(turn) * step } : shown; };
    // In the close view nobody else counts either: plants would make way for a friend whom you can't see, and come and go behind the rocks.
    const here = this.portrait && this.portrait.share > 0.5 && me ? [me] : [...(game?.people.values() ?? [])];
    const others = here.map(person => ({ ...bodyOf(person), afloat: !!person.pose?.afloat })), mine = me && bodyOf(me);
    const beds = here.flatMap(person => {
      const { lie = 0, turn = person.shown.facing } = person.pose ?? {}, { x, z } = bodyOf(person);
      return Math.abs(lie) > 0.01 ? [{ x: x - Math.sin(turn) * 0.5 * Math.sign(lie), z: z - Math.cos(turn) * 0.5 * Math.sign(lie), lie: Math.abs(lie) }] : [];
    });
    if (me) others.sort((a, b) => Math.hypot(a.x - me.shown.x, a.z - me.shown.z) - Math.hypot(b.x - me.shown.x, b.z - me.shown.z));
    this.light(tour ? [] : [...(me ? [me.shown] : []), ...others], elapsedMs);
    if (this.forest) { this.forest.halfway = this.backdrop.halfway; this.forest.beyond = this.backdrop.spare; this.forest.veiled = !!game && isVeiled(game); this.forest.ahead = game && this.map && fightOf(game).down.has(game.you) ? fightOf(game).wakes ?? revivedOn(this.map) : game ? boundFor(game) : null; }
    const stands = tour || !game || !me || this.look?.opens ? 0 : bigRootHigh(game.land.map, me.shown.x, me.shown.z) && footingAt(game.land.map, me.shown.x, me.shown.z);
    this.land.frame({ high: stands, focus: middle, wide: (this.tall * this.width) / this.height, tall: this.tall, me: tour ? null : this.look?.opens ? this.look : mine ?? null, wim: tour || !game ? null : this.wimIn(game), fighting: !!game && fightOf(game).inCombat, foe: game && mine && !tour ? this.foeNear(game, mine) : null, fighters: game && mine && !tour ? this.fightersIn(game, mine, others, now) : [], people: others, beds, walkers: [...others.map(({ x, z }) => ({ x, z, r: PLAYER_RADIUS, person: true })), ...this.walkers], seconds: now / 1000, elapsed: elapsedMs / 1000 });
    if (game && me) drew(game, me.shown, !this.forest?.lacking);
    lap('land');
    putInPlace(this.scene);
    this.outline.begin(elapsedMs);
    this.shows.length = 0;
    cullBatches(this.scene, this.camera, batch => { this.outline.see(batch); this.over?.see(batch); }, this.shows);
    lap('sorting');
    this.forest?.sendMore(this.renderer); sendComing(this.renderer, this.forest?.hurried ?? false);
    if (!this.blind && !this.covered) {
      const { info } = this.renderer; info.autoReset = false; info.reset(); // F2 counts the backdrop too
      this.forest?.send(this.renderer);
      lap('sending pictures');
      if (this.forest) { this.backdrop.still = this.look !== null; this.backdrop.frame(this.renderer, this.shaders, this.camera, this.forest.backdrop, this.forest.clock, elapsedMs); }
      lap('backdrop');
      this.shaders.wait(this.scene, this.camera, now, this.shows);
      lap('shaders');
      this.renderer.render(this.scene, this.camera);
      // For scripts/cut-off.mjs, which draws each effect once more by itself and looks at its edges.
      (window as { drawnFor?: (all: object) => void }).drawnFor?.({ limbs: PARTS_SEEN, renderer: this.renderer, scene: this.scene, camera: this.camera, ShaderMaterial: THREE.ShaderMaterial, WebGLRenderTarget: THREE.WebGLRenderTarget });
      this.shaders.show();
      lap('drawing');
      this.over?.draw(this.renderer, this.camera, this.width, this.height); info.autoReset = false;
      if (this.level.smooth) this.edges.smooth(this.renderer);
      this.dark?.drawn({ x: this.focus.x, z: this.focus.z, gap: elapsedMs, late: this.shaders.late, draws: info.render.calls });
      lap('edges');
    }
    this.tall = tall;
    this.focus.copy(usual);
  }
}
