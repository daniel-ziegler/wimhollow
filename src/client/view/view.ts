// Draws what Game believes. Nothing in view/ changes the world.
import * as THREE from 'three';
import type { WorldMap } from '../../rules/map';
import type { Game } from '../game';
import { drawLand } from './land';
import { ObjectsView } from './objects';
import { COLORS } from './palette';
import { PeopleView } from './people';

const LOOK_FROM = new THREE.Vector3(1, 0.95, 1).normalize(); // the corner-on view from above
const DISTANCE = 60, SHADOW_REACH = 17;
const SUN = new THREE.Vector3(-0.52, 0.86, 0.5).normalize();

export class View {
  readonly renderer: THREE.WebGLRenderer;
  readonly objects = new ObjectsView();
  private readonly people: PeopleView;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, DISTANCE * 2);
  private readonly sun = new THREE.DirectionalLight(COLORS.sun, 2.7);
  private readonly focus = new THREE.Vector3();
  private readonly ray = new THREE.Raycaster();
  private readonly floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private tall = 13; // tiles of height in view
  private width = 1;
  private height = 1;

  constructor(private readonly canvas: HTMLCanvasElement, labels: HTMLElement, map: WorldMap) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color(COLORS.sky);
    this.people = new PeopleView(labels);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.normalBias = 0.04;
    Object.assign(this.sun.shadow.camera, { left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH, near: 1, far: 90 });
    this.scene.add(new THREE.HemisphereLight(COLORS.skyLight, COLORS.groundLight, 1.5), this.sun, this.sun.target, drawLand(map), this.objects.group, this.people.group);
    this.focus.set(map.spawn.x, 0, map.spawn.z);
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
  }

  private resize() {
    this.width = this.canvas.clientWidth || 1;
    this.height = this.canvas.clientHeight || 1;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(this.width, this.height, false);
    this.aim();
  }

  zoom(factor: number) { this.tall = Math.min(22, Math.max(7, this.tall * factor)); this.aim(); }

  private aim() {
    const half = this.tall / 2, side = half * (this.width / this.height);
    Object.assign(this.camera, { left: -side, right: side, top: half, bottom: -half });
    this.camera.position.copy(this.focus).addScaledVector(LOOK_FROM, DISTANCE);
    this.camera.lookAt(this.focus);
    this.camera.updateMatrixWorld();
    this.camera.updateProjectionMatrix();
  }

  ground(clientX: number, clientY: number) {
    const box = this.canvas.getBoundingClientRect(), hit = new THREE.Vector3();
    this.ray.setFromCamera(new THREE.Vector2(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2), this.camera);
    this.ray.ray.intersectPlane(this.floor, hit);
    return { x: hit.x, z: hit.z };
  }

  draw(game: Game | null, now: number, elapsedMs: number) {
    const me = game?.me;
    if (me) {
      const far = Math.hypot(me.shown.x - this.focus.x, me.shown.z - this.focus.z) > 8;
      const share = far ? 1 : 1 - Math.exp(-elapsedMs / 110);
      this.focus.x += (me.shown.x - this.focus.x) * share;
      this.focus.z += (me.shown.z - this.focus.z) * share;
    }
    this.aim();
    // Moves in whole tiles, so shadow edges don't shimmer as you walk.
    this.sun.target.position.set(Math.round(this.focus.x), 0, Math.round(this.focus.z));
    this.sun.position.copy(this.sun.target.position).addScaledVector(SUN, 45);
    this.objects.light(this.focus.x, this.focus.z, now / 1000);
    if (game) this.people.update(game.people, game.you, Math.min(elapsedMs, 100) / 1000, this.camera, this.width, this.height);
    this.renderer.render(this.scene, this.camera);
  }
}
