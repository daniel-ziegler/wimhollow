// Draws people on a screen instead of in the world: always in daylight, from where the game's camera is, on a clear background.
import * as THREE from 'three';
import type { OutfitId } from '../../rules/features/outfits';
import type { ItemId } from '../../rules/items';
import type { Person } from '../game';
import { STRONG } from '../speed';
import { INK_VALUES } from './ink';
import { PeopleView } from './people';
import { LIGHT } from './palette';
import { finish } from './wear';

/** null is the player's own clothes. */
export type Clothes = OutfitId | null;
/** A name for someone who is drawn with things in their hands, see `arm`. */
export type Posed = `as-${string}`;
/** Whoever is drawn. */
export type Model = Pick<Person, 'look' | 'outfit'>;
/** How a small picture of somebody is taken. */
export interface Shot { readonly tall: number; readonly middle: number; readonly turn: number; readonly down: number }
const FROM = new THREE.Vector3(1, 0.72, 1).normalize(), AHEAD = Math.PI / 4, APART = 20;
/** How many tiles of height a picture shows, and how far below its middle the feet are, as a share of that. */
const TALL = 1.92, FEET = 0.31;

export class Studio {
  private renderer: THREE.WebGLRenderer | null = null;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
  private readonly line = { value: 0.01 };
  private readonly view: PeopleView;
  private readonly people = new Map<number, Person>();
  private readonly ids = new Map<Clothes | Posed, number>();

  constructor() {
    const sunny = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1), color = (c: readonly number[]) => ({ value: new THREE.Vector3(...c as [number, number, number]) });
    sunny.needsUpdate = true;
    const old = INK_VALUES as unknown as Record<string, THREE.IUniform>;
    this.view = new PeopleView(document.createElement('div'), {
      uMap: { value: sunny }, uLateMap: { value: sunny }, uMapBox: { value: new THREE.Vector4() }, uLine: this.line,
      uToSun: { value: DAY.clone() }, uSun: color(LIGHT.sun), uShade: color(LIGHT.shade), uTint: { value: color([1, 1, 1]).value }, uTop: old.uTop!, uDark: { value: 0 }, uMist: { value: 0 }, uLate: { value: 0 }, uLampCount: { value: 0 },
    });
    this.scene.add(this.view.group);
  }
  /** Call once for each picture of the screen, before `draw`. turns: which way each one looks, in radians from the camera. */
  pose({ look, outfit }: Model, turns: ReadonlyMap<Clothes, number>, seconds: number) {
    for (const [wears, turn] of turns) {
      if (wears) finish(wears);
      let id = this.ids.get(wears);
      if (!id) this.ids.set(wears, id = this.ids.size + 1);
      let person = this.people.get(id);
      if (!person) this.people.set(id, person = { id, name: '', look, wears, samples: [], shown: { x: id * APART, z: 0, facing: 0 }, walking: false, pose: null, hand: null, holds: null, drawn: 0, flash: 0, aims: false, shield: null, off: null, quiver: null, well: 1 });
      if (outfit) person.outfit = outfit; else delete person.outfit;
      // A figure keeps its first cloak, and a new name brings a new one: each face of a group is drawn by the same person here.
      person.look = look; person.name = outfit ? '' : `cloak ${look}`;
      person.shown = { x: id * APART, z: 0, facing: AHEAD + turn };
    }
    this.view.update(this.people, 0, seconds, this.camera, 1, 1);
  }
  /** The same for you as you are, each time with other things in hand. */
  arm({ look, outfit }: Model, wears: Clothes, all: ReadonlyMap<Posed, { turn: number; holds: ItemId | null; /** How far to the right in the picture, in tiles, so that something long fits. */ aside: number }>, seconds: number) {
    if (wears) finish(wears);
    for (const [name, { turn, holds, aside }] of all) {
      let id = this.ids.get(name);
      if (!id) this.ids.set(name, id = this.ids.size + 1);
      let person = this.people.get(id);
      if (!person) this.people.set(id, person = { id, name: '', look, wears, samples: [], shown: { x: id * APART, z: 0, facing: 0 }, walking: false, pose: null, hand: null, holds, drawn: 1, flash: 0, aims: false, shield: null, off: null, quiver: null, well: 1 });
      if (outfit) person.outfit = outfit; else delete person.outfit;
      Object.assign(person, { look, wears, holds, name: outfit ? '' : `cloak ${look}`, shown: { x: id * APART + aside * Math.SQRT1_2, z: -aside * Math.SQRT1_2, facing: AHEAD + turn } });
    }
    this.view.update(this.people, 0, seconds, this.camera, 1, 1);
  }
  /** Draws one of those who were posed onto a canvas, as big as the page shows it. */
  draw(wears: Clothes | Posed, onto: HTMLCanvasElement, w = onto.clientWidth, h = onto.clientHeight, least = TALL) {
    if (!w || !h) return;
    const tall = Math.max(least, 1.35 * h / w);
    this.take(wears, onto, w, h, tall, FEET * tall / Math.sqrt(1 - FROM.y ** 2) - (TALL - least) * 0.1, FROM);
  }
  /** You from close up and more from the front, for a small picture. tall: how many tiles it shows. middle: how high its middle is. down: how much it looks down. */
  portrait(model: Model, wears: Clothes, onto: HTMLCanvasElement, { tall, middle, turn, down }: Shot, w = onto.clientWidth, h = onto.clientHeight) {
    // Long enough for the colors of a look to change over, which takes a third of a second: the last face here may have been somebody else's.
    this.pose(model, new Map([[wears, turn]]), 0.5);
    this.take(wears, onto, w, h, tall, middle, new THREE.Vector3(1, down, 1).normalize());
  }
  /** Gets its paints ready while nobody waits for a picture. The first face at the top right held the world up for over half a second. */
  async warm(shot: Shot) {
    const model: Model = { look: 0 };
    this.pose(model, new Map([[null, shot.turn]]), 0.5);
    await this.pen.compileAsync(this.scene, this.camera);
    this.portrait(model, null, document.createElement('canvas'), shot, 32, 32);
  }
  private get pen() { return this.renderer ??= new THREE.WebGLRenderer({ antialias: true, alpha: true, ...STRONG }); }
  private take(wears: Clothes | Posed, onto: HTMLCanvasElement, w: number, h: number, tall: number, middle: number, from: THREE.Vector3) {
    const id = this.ids.get(wears), dpr = Math.min(2, devicePixelRatio), W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (!id || !W || !H) return;
    const { camera } = this, r = this.pen;
    const size = r.getSize(new THREE.Vector2());
    if (size.x < W || size.y < H) r.setSize(Math.max(size.x, W), Math.max(size.y, H), false);
    const all = r.getSize(size);
    Object.assign(camera, { left: -tall * W / H / 2, right: tall * W / H / 2, top: tall / 2, bottom: -tall / 2 });
    camera.position.set(id * APART, middle, 0).addScaledVector(from, 20); camera.lookAt(id * APART, middle, 0); camera.updateProjectionMatrix();
    this.line.value = tall / h * 0.875;
    r.setViewport(0, 0, W, H); r.setScissor(0, 0, W, H); r.setScissorTest(true);
    r.setClearColor(0, 0); r.render(this.scene, camera);
    if (onto.width !== W || onto.height !== H) { onto.width = W; onto.height = H; }
    const c = onto.getContext('2d')!;
    c.clearRect(0, 0, W, H); c.drawImage(r.domElement, 0, all.y - H, W, H, 0, 0, W, H);
  }
  /** A still of someone in these clothes, for a pocket of the bag. */
  still(model: Model, wears: Clothes, size = 224): string {
    const canvas = document.createElement('canvas');
    this.pose(model, new Map([[wears, 0.2]]), 0.5);
    this.draw(wears, canvas, size / Math.min(2, devicePixelRatio), size / Math.min(2, devicePixelRatio), 1.74);
    return canvas.toDataURL();
  }
}
const DAY = (INK_VALUES as unknown as { uToSun: { value: THREE.Vector3 } }).uToSun.value.clone();
/** One for the whole page, made when it is first needed. */
let only: Studio | null = null;
export const studio = () => (only ??= new Studio());
