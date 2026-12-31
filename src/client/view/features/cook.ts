// Draws the cook in the Mushroom Hollow with the fire under its pot, the steam, and a warm trail of smell that drifts toward you once Wim has smelled the soup.
import * as THREE from 'three';
import type { Game } from '../../game';
import { cookIn, showCook, smellSince, smellsSoup, tasteOf } from '../../cook';
import { hasWonHere } from '../../goals';
import { Field } from '../../pack/field';
import { some } from '../flames';
import { footingAt } from '../forest/soil';
import { Batch } from '../ink';
import { MushroomCook, POT, sample } from '../mushroom-cook';
import { bare } from '../shapes';
import { LAMPLIGHT, type Lamp } from '../sky';
import { soft, type Tones } from '../soft';
import type { FeatureView, Near, Scene } from './scene';

/** How close someone is when its shape begins to be made, in tiles, and for how many milliseconds of each picture. */
const COMES = 45, MAKES_MS = 4;
/** It looks down the screen. */
const SIN = 0.6691, COS = 0.7431, FACING = Math.atan2(SIN, COS), REACH = 4;
/** How much of the smell is drawn, in tiles, how far away people smell it, and how many puffs of it there are. */
const SMELL = { long: 11, from: 3.5, far: 40, puffs: 18, grows: 0.22 } as const;
/** As in features/cooking.ts: flames are drawn half a tile closer than they are, and this puts them back. */
const AWAY = { x: 0.5125, y: 0.643, z: 0.569 }, BEHIND = 0.53;
const puff = (tones: Tones) => bare(soft(new THREE.IcosahedronGeometry(1, 2), tones));

class CookScene implements Scene {
  readonly group = new THREE.Group();
  readonly grounded = true;
  lamps: readonly Lamp[] = [];
  private readonly figure = new MushroomCook();
  private readonly steam = new Batch(puff([0xd9d3e4, 0xfffaf2, 0xffffff])); private readonly smell = new Batch(puff([0xf0b765, 0xffdc94, 0xfff1c9]), true);
  private field: Field | null = null;
  constructor(private readonly game: Game) { const { group } = this.figure; group.rotation.y = FACING; group.visible = false; this.group.add(group, this.steam.group, this.smell.group); showCook(game, group); }
  first() { return sample(); }
  frame(now: number, elapsedMs: number, near?: Near) {
    const { game, figure } = this, at = cookIn(game), me = game.position, away = at ? Math.hypot(at.x - me.x, at.z - me.z) : Infinity;
    if (at && !figure.whole && away < COMES) figure.make(MAKES_MS);
    const shows = at !== null && figure.whole && (near?.(at.x, at.z, REACH) ?? true), steam: THREE.Matrix4[] = [], smell: THREE.Matrix4[] = [];
    figure.group.visible = shows;
    this.lamps = [];
    if (at && figure.whole && away < SMELL.far) {
      const y = footingAt(game.land.map, at.x, at.z), pot = { x: at.x + POT.x * COS + POT.z * SIN, z: at.z + POT.z * COS - POT.x * SIN }, s = now / 1000, put = (x: number, up: number, z: number, size: number) => new THREE.Matrix4().makeScale(size, size, size).setPosition(x, up, z);
      if (shows) {
        const answer = tasteOf(game), ms = answer ? performance.now() - answer.at : Infinity, glad = answer?.right && ms < 2600;
        figure.group.position.set(at.x, y, at.z);
        figure.frame(now, answer ? { right: answer.right, ms } : null);
        for (let i = 0; i < (glad ? 12 : 5); i++) { const t = (s * (glad ? 0.7 : 0.33) + i * 0.29) % 1, a = i * 2.1; steam.push(put(pot.x + Math.sin(a) * 0.2 + 0.1 * Math.sin(t * 5 + i), y + POT.soup + 0.15 + t * (glad ? 1.5 : 0.95), pot.z + Math.cos(a) * 0.2, (glad ? 0.11 : 0.075) * Math.sin(Math.PI * t) ** 0.7 * (1 + t * 0.4))); }
        this.burn(pot, y, s, elapsedMs);
        this.lamps = [{ x: pot.x, y: 0.7, z: pot.z, wide: 3.4, color: LAMPLIGHT.gold }];
      }
      const since = smellSince(game);
      if (since !== null && away > SMELL.from && smellsSoup(game, hasWonHere(game))) {
        // It drifts along the whole way from the pot, and only its last part, which ends beside you, is drawn. So it leads there from far away too.
        const way = { x: (me.x - pot.x) / away, z: (me.z - pot.z) / away }, end = away - 1.5, long = Math.min(SMELL.long, end), from = end - long, there = (performance.now() - since) / 1000 * SMELL.grows, apart = SMELL.long / SMELL.puffs, moved = s % apart;
        for (let i = Math.ceil((from - moved) / apart); i * apart + moved < end; i++) {
          const d = i * apart + moved, t = (d - from) / long, off = Math.sin(d * 0.82 - s * 1.1) * 0.05 * Math.min(d, SMELL.long);
          if (t < there) smell.push(put(pot.x + way.x * d - way.z * off, y + 1.3 + 0.35 * Math.sin(d * 0.27) + 0.12 * Math.sin(d * 1.27 + s * 2), pot.z + way.z * d + way.x * off, 0.095 * Math.sin(Math.PI * t) ** 0.6));
        }
      }
    }
    if (this.field) { this.field.mesh.visible = shows; this.field.update(Math.min(0.05, elapsedMs / 1000)); this.field.settle(); }
    this.steam.place(steam); this.smell.place(smell);
  }
  private burn(pot: { x: number; z: number }, y: number, s: number, elapsedMs: number) {
    if (!this.field) { this.field = new Field(); this.group.add(this.field.mesh); }
    this.field.mesh.position.y = y - AWAY.y * BEHIND;
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + 0.4, from = { x: pot.x - AWAY.x * BEHIND + Math.sin(a) * 0.36, y: 0.14, z: pot.z - AWAY.z * BEHIND + Math.cos(a) * 0.36 }, size = 0.5 + 0.1 * Math.sin(s * 2.3 + i * 2.1);
      for (let n = some(60 * Math.min(0.05, elapsedMs / 1000)); n > 0; n--) this.field.jet(from, 0, 0.35, 0, size, size);
    }
    this.field.glow({ x: pot.x, y: 0.25, z: pot.z }, 0.22);
  }
}

const unseen = { look: () => null, draw: () => ({}) };
export const cook = { shapes: { mushroom_cook: unseen, cook_pot: unseen }, live: game => new CookScene(game) } satisfies FeatureView;
