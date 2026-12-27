// What the mouse points at gets a soft line around it and a small card at the top that says what it is: enemies, friends, animals, characters and things.
// Nothing here changes the game. What can be pointed at and what the card says is in info.ts, and the line is in line.ts.
import * as THREE from 'three';
import { Fused } from '../view/fused';
import { inkFill, inkLine } from '../view/ink';
import { fightOf } from '../fight';
import type { Game } from '../game';
import type { Mouse } from '../mouse';
import type { Adventuring } from '../adventuring';
import type { View } from '../view/view';
import { picture } from '../ui/pictures';
import { Around, type Target, type Told } from './info';
import { Lines, type Lined } from './line';
import './hover.css';

/** In points of the screen: how far beside something still counts as on it, for a mouse and for a finger, and the smallest that anything is. */
const SPARE = 9, FINGER = 26, LEAST = 19;
/** The same for a finger that taps something to walk there and gather it. Less, because a tap beside it means the ground. */
const TAP = 14;
/** In points: so much better another one has to be before it takes over. */
const HOLDS = 7;
/** In milliseconds: how long a target stays after the mouse slid off or left the picture, how long after a tap, and how long the line and the card take to go. */
const LINGERS = 160, LEAVES = 60, TAPPED = 2500, GOES = 65;

/** The part of a picture that has something in it. Of someone tall and thin, such as the heron, only the top. */
function closer(from: HTMLCanvasElement, { data, width, height }: ImageData): HTMLCanvasElement {
  let l = width, r = 0, t = height, b = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3]! > 40) { l = Math.min(l, x); r = Math.max(r, x + 1); t = Math.min(t, y); b = Math.max(b, y + 1); }
  if (r <= l) return from;
  const side = Math.max(r - l, (b - t) * 0.72) * 1.12, to = document.createElement('canvas'); to.width = to.height = 112;
  const x = (l + r - side) / 2, y = b - t > side ? t - side * 0.06 : (t + b - side) / 2;
  to.getContext('2d')!.drawImage(from, x, y, side, side, 0, 0, 112, 112);
  return to;
}
/** How a portrait is drawn: a little from above, like everything else. */
const PORTRAIT = { lookFrom: new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(66), THREE.MathUtils.degToRad(42)), fill: inkFill(), line: inkLine() };

/** The card. It keeps its parts, so that health glides and only a new target pops up. */
class Card {
  private readonly root = document.createElement('div');
  private key = ''; private said = ''; private readonly part;
  constructor(home: HTMLElement) {
    this.root.id = 'hovered'; this.root.hidden = true;
    this.root.innerHTML = '<div class="face"></div><div class="body"><p class="name"><b></b><small></small><span class="has"></span></p><div class="well"><i></i></div><p class="text"></p></div>';
    const find = (q: string) => this.root.querySelector<HTMLElement>(q)!;
    this.part = { face: find('.face'), name: find('b'), what: find('small'), has: find('.has'), well: find('.well'), bar: find('.well i'), text: find('.text') };
    home.append(this.root);
  }
  /** brief: only the name and the health, for a fight. */
  show(target: Target | null, told: Told | null, face: string, brief: boolean) {
    const { root, part } = this;
    if (!target || !told) { if (this.key) { this.key = ''; root.classList.remove('on'); } return; }
    root.hidden = false;
    if (this.key !== target.key) {
      this.key = target.key; this.said = '';
      root.dataset.side = target.side; root.toggleAttribute('data-boss', !!target.boss); root.classList.toggle('light', !!target.shape && 'soft' in target.shape);
      root.classList.remove('on'); root.classList.add('still'); void root.offsetWidth; root.classList.add('on');
      requestAnimationFrame(() => root.classList.remove('still'));
    }
    const share = Math.max(0, Math.min(1, told.health ?? 0)), words = JSON.stringify([told, face.length]);
    root.classList.toggle('brief', brief); root.classList.toggle('low', share < 0.35);
    if (words === this.said) return;
    this.said = words;
    part.face.innerHTML = face; part.name.textContent = told.name; part.what.textContent = told.what; part.text.textContent = told.text;
    // Lines of even length leave the box as wide as one long line, so it is drawn in to what they really take.
    part.text.style.width = ''; const lines = document.createRange(); lines.selectNodeContents(part.text); const wide = lines.getBoundingClientRect().width;
    if (wide) part.text.style.width = `${Math.ceil(wide) + 1}px`;
    part.has.innerHTML = told.has ? picture(told.has, false, true) : '';
    part.well.hidden = told.health === null; part.bar.style.width = `${share * 100}%`;
  }
}

export class Hover {
  private readonly around; private readonly lines = new Lines(); private readonly card;
  private readonly bars;
  private current: Target | null = null;
  /** When the mouse was last on it, or when it was tapped. */
  private seen = 0; private tapped = false; private away = false;
  private tap: { x: number; y: number } | null = null;
  /** Where the last press or tap was, and where the mouse was when it last came to a new target. */
  private pressed = { x: 0, y: 0 }; private came: { x: number; y: number } | null = null;
  /** Where the mouse was in the last picture. */
  private was: { x: number; y: number } | null = null;
  private targets: Target[] = [];
  private readonly drawn = new Map<string, Lined>();
  private readonly faces = new Map<string, string>(); private wanted: Target[] = [];

  constructor(private readonly game: Game, private readonly view: View, links: Adventuring, private readonly mouse: Mouse, canvas: HTMLElement) {
    const hud = document.getElementById('hud')!;
    this.around = new Around(game, view, links); this.card = new Card(hud);
    this.bars = ['toad-bar', 'boss-bar'].map(id => document.getElementById(id));
    view.over = { see: batch => this.lines.see(batch), draw: (renderer, camera, width, height) => { this.portraits(renderer); this.lines.draw(renderer, camera, width, height, performance.now()); } };
    canvas.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') this.tap = { x: e.clientX, y: e.clientY }; });
    for (const type of ['pointerdown', 'pointerup'] as const) window.addEventListener(type, e => { this.pressed = { x: e.clientX, y: e.clientY }; }, true);
    canvas.addEventListener('pointerleave', () => { this.away = true; }); canvas.addEventListener('pointermove', () => { this.away = false; });
  }

  // ---- which one the mouse means ----
  /** How far the mouse is from something in points, less than 0 inside it. The shape is a rounded post from its feet to its head. */
  private gap(t: Pick<Target, 'x' | 'z' | 'tall' | 'wide' | 'low'>, at: { x: number; y: number }, perTile: number) {
    const r = Math.max(LEAST - SPARE, t.wide * perTile), a = this.view.onScreen({ x: t.x, y: t.low, z: t.z }), b = this.view.onScreen({ x: t.x, y: t.tall, z: t.z });
    const from = a.y - r * 0.55, to = Math.min(from, b.y + r * 0.7), y = Math.max(to, Math.min(from, at.y));
    return { gap: Math.hypot(at.x - a.x, at.y - y) - r, r, front: a.y };
  }
  private pick(at: { x: number; y: number }, within: number): Target | null {
    const perTile = innerHeight / this.view.zoomed; let best: Target | null = null, least = Infinity;
    const inside = this.targets.map(t => ({ t, ...this.gap(t, at, perTile) })).filter(o => o.gap < within);
    const front = Math.max(...inside.filter(o => o.gap <= 0).map(o => o.front));
    for (const { t, gap, r, front: mine } of inside) {
      // On something, the one in front wins, unless the mouse is much nearer the middle of the one behind.
      let far = gap <= 0 ? (1 + gap / r) * 8 + Math.min(10, (front - mine) * 0.2) : 10 + gap;
      if (t.side === 'item') far += 5; // creatures come before what lies at their feet
      if (t.key === this.current?.key) far -= HOLDS;
      if (far < least) { least = far; best = t; }
    }
    return best;
  }

  /** The friend that it is on, or yourself. You get no line and no card, but healing can mean you. */
  get person(): number | null {
    const { current, game } = this, at = this.away ? null : this.mouse.at;
    if (current) return current.side === 'friend' ? current.id : null;
    if (!at || this.view.look) return null;
    const { x, z } = game.position, me: Pick<Target, 'x' | 'z' | 'tall' | 'wide' | 'low'> = { x, z, tall: 1.35, wide: 0.36, low: 0 };
    return this.gap(me, at, innerHeight / this.view.zoomed).gap < SPARE ? game.you : null;
  }

  /** What the press or tap that is being handled right now is on. */
  under(finger: boolean): Target | null {
    if (this.view.look) return null;
    this.targets = this.around.targets();
    return this.pick(this.pressed, finger ? TAP : SPARE);
  }
  /** What the mouse is on. meant: the mouse went there, and it didn't just pass under a mouse that lay still while you walked. */
  get pointing(): { target: Target; meant: boolean } | null {
    const { current, came } = this, { at } = this.mouse;
    if (!current || !at || this.away || this.tapped) return null;
    return { target: current, meant: !came || Math.hypot(at.x - came.x, at.y - came.y) > 3 };
  }

  /** Call for each picture, after the game's own. */
  frame(now: number, elapsed: number) {
    const { mouse, tap } = this, at = this.away ? null : mouse.at, busy = this.view.look !== null; // close to a puzzle, for example
    if (busy || (!at && !tap && !this.current)) { this.targets = []; this.current = null; }
    else {
      this.targets = this.around.targets(); const { current } = this;
      this.current = current && (this.targets.find(t => t.key === current.key) ?? null);
      if (tap) { this.current = this.pick(tap, FINGER); this.seen = now; this.tapped = true; }
      else if (at) { const found = this.pick(at, SPARE); this.tapped = false; if (found) {
        // A mouse that moved since the last picture came here by itself.
        if (found.key !== current?.key) this.came = this.was && Math.hypot(at.x - this.was.x, at.y - this.was.y) < 1 ? { ...at } : null;
        this.seen = now; this.current = found;
      } }
      if (now - this.seen > (this.tapped ? TAPPED : at ? LINGERS : LEAVES)) this.current = null;
    }
    this.tap = null; this.was = at && { ...at };
    this.tell(); this.outline(now, elapsed);
  }

  private tell() {
    const { current, game } = this, me = game.position, fight = fightOf(game), bar = current?.boss ? this.bars.find(b => b && !b.hidden) : undefined;
    for (const b of this.bars) b?.classList.toggle('hover-aimed', b === bar);
    const shown = bar ? null : current, told = shown?.tell() ?? null;
    this.card.show(shown, told, told ? this.face(shown!, told) : '', fight.nearest(me.x, me.z, 6, true) !== null || !!(fight.boss && !fight.boss.resting));
  }
  private outline(now: number, elapsed: number) {
    const { current, drawn, lines } = this, shape = current?.shape;
    if (current && shape) { const had = drawn.get(current.key); if (had) { had.shape = shape; had.stays = 1; } else drawn.set(current.key, { shape, side: current.side, since: now, stays: 1 }); }
    for (const [key, line] of drawn) if (key !== current?.key && (line.stays -= elapsed / GOES) <= 0) drawn.delete(key);
    lines.all = [...drawn.values()]; lines.begin();
    // The game's own white line around what E uses makes room.
    if (shape && !('soft' in shape)) this.view.outline.hush(shape);
  }

  // ---- portraits ----
  private face(t: Target, told: Told): string {
    if (t.boss) return ''; // it is much too big for one
    if (told.item) return picture(told.item, false, true);
    const had = this.faces.get(`${t.side} ${told.name}`);
    if (had === undefined && !this.wanted.some(w => w.key === t.key)) this.wanted.push(t);
    return had ? `<img src="${had}" alt="">` : '';
  }
  /** Draws whoever has no portrait yet, alone and once. */
  private portraits(renderer: THREE.WebGLRenderer) {
    for (const t of this.wanted.splice(0, 1)) {
      const { shape } = t; if (!shape) continue;
      const scene = new THREE.Scene(), size = t.side === 'folk' ? 256 : 160, { lookFrom } = PORTRAIT, tall = Math.max(0.5, t.tall - t.low);
      let subject: THREE.Object3D | null = null, home: THREE.Object3D | null = null;
      if ('figure' in shape) { subject = shape.figure; home = subject.parent; }
      else if ('thing' in shape) { const parts = this.lines.shapeOf(shape.thing); if (!parts) { continue; } subject = new THREE.Group(); for (const p of parts) for (const paint of [PORTRAIT.fill, PORTRAIT.line]) { const m = new THREE.Mesh(p.shape, paint); m.matrixAutoUpdate = false; m.matrix.copy(p.place); subject.add(m); } }
      else { subject = new THREE.Group(); for (const s of shape.soft) { const m = new THREE.Mesh(s.geometry, s.material); m.renderOrder = s.renderOrder; m.matrixAutoUpdate = false; m.matrix.copy(s.matrixWorld); subject.add(m); } }
      const facing = subject.rotation.y;
      if ('figure' in shape) subject.rotation.y = 0.5;
      scene.add(subject); scene.updateMatrixWorld(true);
      // Animals and characters come in all sizes, so they are measured. A flame reaches further up than its height for the mouse.
      const around = new THREE.Box3(), middle = new THREE.Vector3(t.x, t.side === 'friend' ? t.tall * 0.74 : t.low + tall * 0.5, t.z); let half = Math.max(tall, t.wide * 1.7) * (t.side === 'friend' ? 0.36 : 0.56);
      if (t.side === 'folk') { subject.traverseVisible(o => { if (o instanceof THREE.Mesh && ('soft' in shape || (o.material.side === THREE.BackSide && !(o instanceof Fused)))) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); around.union(o.geometry.boundingBox!.clone().applyMatrix4(o.matrixWorld)); } }); }
      if (!around.isEmpty()) { around.getCenter(middle); const s = around.getSize(new THREE.Vector3()); half = Math.max(s.y, Math.max(s.x, s.z) * 0.8) * 0.54; }
      const eye = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 60);
      // Where it is drawn right now, which on the mountain is not on the flat ground.
      eye.position.copy(middle).addScaledVector(lookFrom, 20); eye.lookAt(middle);
      const buffer = new THREE.WebGLRenderTarget(size, size, { samples: 4, stencilBuffer: true }), shadows = renderer.shadowMap.autoUpdate, color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), clear = renderer.autoClear;
      renderer.shadowMap.autoUpdate = false; renderer.autoClear = true; renderer.setClearColor(0, 0); renderer.setRenderTarget(buffer);
      renderer.render(scene, eye);
      if ('figure' in shape) { subject.rotation.y = facing; home?.add(subject); subject.updateMatrixWorld(true); }
      const data = new Uint8Array(size * size * 4); renderer.readRenderTargetPixels(buffer, 0, 0, size, size, data);
      renderer.setRenderTarget(null); renderer.setClearColor(color, alpha); renderer.shadowMap.autoUpdate = shadows; renderer.autoClear = clear; buffer.dispose();
      const c = document.createElement('canvas'), pen = c.getContext('2d')!, image = pen.createImageData(size, size); c.width = c.height = size;
      for (let y = 0; y < size; y++) image.data.set(data.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
      // Light has no body of its own, so how bright it is says how much of it there is.
      if ('soft' in shape) for (let i = 0; i < image.data.length; i += 4) image.data[i + 3] = Math.max(image.data[i]!, image.data[i + 1]!, image.data[i + 2]!);
      pen.putImageData(image, 0, 0);
      this.faces.set(`${t.side} ${t.tell().name}`, (t.side === 'folk' ? closer(c, image) : c).toDataURL());
    }
  }
}
/** Portraits look a little more from the front than the game does. */
