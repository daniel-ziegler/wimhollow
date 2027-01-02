// Draws the cook in the Mushroom Hollow with the fire under its pot, the steam, and a warm trail of smell that drifts toward you once Wim has smelled the soup.
import * as THREE from 'three';
import type { Game } from '../../game';
import { cookIn, pourOf, POURS, showCook, smellSince, smellsSoup, tasteOf } from '../../cook';
import { hasWonHere } from '../../goals';
import { footingAt } from '../forest/soil';
import { ITEM_SHAPES } from '../items';
import { Batch } from '../ink';
import { MushroomCook, POT, sample } from '../mushroom-cook';
import { bare } from '../shapes';
import { LAMPLIGHT, type Lamp } from '../sky';
import { soft, type Tones } from '../soft';
import { underPot, WorldFires } from '../world-fires';
import { SOUPS } from './cooking';
import type { FeatureView, Near, Scene } from './scene';
import type { FromLarder } from '../../../rules/cook';

/** How close someone is when its shape begins to be made, in tiles, and for how many milliseconds of each picture. */
const COMES = 45, MAKES_MS = 4;
/** It looks down the screen. */
const SIN = 0.6691, COS = 0.7431, FACING = Math.atan2(SIN, COS), REACH = 4;
/** How much of the smell is drawn, in tiles, how far away people smell it, and how many puffs of it there are. */
const SMELL = { long: 11, from: 3.5, far: 40, puffs: 18, grows: 0.22 } as const;
/** How high a food flies over the line from hand to pot, and how long its splash is up, in milliseconds. */
const THROWS = { up: 1.15, splash: 420, drops: 7 } as const;
const puff = (tones: Tones) => bare(soft(new THREE.IcosahedronGeometry(1, 2), tones));

class CookScene implements Scene {
  readonly group = new THREE.Group();
  readonly grounded = true;
  lamps: readonly Lamp[] = [];
  private readonly figure = new MushroomCook();
  private readonly steam = new Batch(puff([0xd9d3e4, 0xfffaf2, 0xffffff])); private readonly smell = new Batch(puff([0xf0b765, 0xffdc94, 0xfff1c9]), true);
  private readonly fire = new WorldFires();
  /** Each food of the larder as it flies, and the drops that it throws up. Made when the first one is thrown. */
  private readonly foods = new Map<FromLarder, { batches: Batch[]; drops: Batch }>();
  constructor(private readonly game: Game) { const { group } = this.figure; group.rotation.y = FACING; group.visible = false; this.group.add(group, this.steam.group, this.smell.group, this.fire.mesh); showCook(game, group); }
  first() { return sample(); }
  frame(now: number, _elapsedMs: number, near?: Near) {
    const { game, figure } = this, at = cookIn(game), me = game.position, away = at ? Math.hypot(at.x - me.x, at.z - me.z) : Infinity;
    if (at && !figure.whole && away < COMES) figure.make(MAKES_MS);
    const shows = at !== null && figure.whole && (near?.(at.x, at.z, REACH) ?? true), steam: THREE.Matrix4[] = [], smell: THREE.Matrix4[] = [];
    let burns: ReturnType<typeof underPot> = [];
    figure.group.visible = shows;
    this.lamps = [];
    if (at && figure.whole && away < SMELL.far) {
      const y = footingAt(game.land.map, at.x, at.z), pot = { x: at.x + POT.x * COS + POT.z * SIN, z: at.z + POT.z * COS - POT.x * SIN }, s = now / 1000, put = (x: number, up: number, z: number, size: number) => new THREE.Matrix4().makeScale(size, size, size).setPosition(x, up, z);
      if (shows) {
        const answer = tasteOf(game), ms = answer && performance.now() >= answer.at ? performance.now() - answer.at : Infinity, glad = answer?.right && ms < 2600;
        figure.group.position.set(at.x, y, at.z);
        figure.frame(now, answer && ms < Infinity ? { right: answer.right, ms } : null);
        this.throws(pot, y);
        for (let i = 0; i < (glad ? 12 : 5); i++) { const t = (s * (glad ? 0.7 : 0.33) + i * 0.29) % 1, a = i * 2.1; steam.push(put(pot.x + Math.sin(a) * 0.2 + 0.1 * Math.sin(t * 5 + i), y + POT.soup + 0.15 + t * (glad ? 1.5 : 0.95), pot.z + Math.cos(a) * 0.2, (glad ? 0.11 : 0.075) * Math.sin(Math.PI * t) ** 0.7 * (1 + t * 0.4))); }
        burns = underPot(pot.x, y + 0.03, pot.z, 0.42, 0.57, 0.5);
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
    if (!shows) this.throws(null, 0);
    this.fire.place(burns, now);
    this.steam.place(steam); this.smell.place(smell);
  }
  /** What somebody put in the pot hops in, one after the other in a high arc, and each throws up drops of its own color. */
  private throws(pot: { x: number; z: number } | null, y: number) {
    const last = pot && pourOf(this.game), ms = last ? performance.now() - last.at : Infinity, flying = last !== null && ms < POURS.every * last.mix.length + POURS.flies + THROWS.splash;
    if (!flying && !this.foods.size) return;
    const places = new Map<Batch, THREE.Matrix4[]>();
    if (flying && pot) last.mix.forEach((food, i) => {
      let mine = this.foods.get(food);
      if (!mine) {
        const { solid, glow } = ITEM_SHAPES[food]();
        this.foods.set(food, mine = { batches: [...(solid ? [new Batch(solid)] : []), ...(glow ? [new Batch(glow, true)] : [])], drops: new Batch(puff(SOUPS[food])) });
        this.group.add(...mine.batches.map(b => b.group), mine.drops.group);
      }
      const t = (ms - POURS.every * i) / POURS.flies, over = y + POT.soup, { from } = last, wet = (ms - POURS.every * i - POURS.flies) / THROWS.splash;
      if (t > 0 && t < 1) {
        const at = new THREE.Matrix4().compose(
          new THREE.Vector3(from.x + (pot.x - from.x) * t, y + 0.7 + (over - y - 0.7) * t + Math.sin(Math.PI * t) * THROWS.up, from.z + (pot.z - from.z) * t),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(t * 5, i, t * 3)), new THREE.Vector3().setScalar(0.95 * Math.min(1, 0.4 + t * 3) * (1 - 0.25 * t)));
        for (const b of mine.batches) places.set(b, [at]);
      }
      // No two drops go equally far or high.
      if (wet > 0 && wet < 1) places.set(mine.drops, Array.from({ length: THROWS.drops }, (_, n) => {
        const a = (n + 0.35 * Math.sin(n * 7 + i)) / THROWS.drops * Math.PI * 2, far = 0.16 + (0.2 + 0.16 * ((n * 5 + i) % 4) / 3) * wet, size = (0.045 + 0.03 * ((n * 3 + i) % 3) / 2) * (1 - wet * 0.75);
        return new THREE.Matrix4().makeScale(size, size * 1.25, size).setPosition(pot.x + Math.sin(a) * far, over + 0.04 + Math.sin(Math.PI * Math.min(1, wet * 1.15)) * (0.28 + 0.24 * ((n * 2 + i) % 3) / 2), pot.z + Math.cos(a) * far);
      }));
    });
    for (const { batches, drops } of this.foods.values()) for (const b of [...batches, drops]) b.place(places.get(b) ?? []);
  }
}

const unseen = { look: () => null, draw: () => ({}) };
export const cook = { shapes: { mushroom_cook: unseen, cook_pot: unseen }, live: game => new CookScene(game) } satisfies FeatureView;
