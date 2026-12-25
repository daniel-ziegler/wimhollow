// Thistlehogs: small friendly animals that wander the forest. They harm nobody and nothing harms them.
// They live only in memory, because they move all the time. After a restart there are new ones.
import type { Adventure } from '../adventure';
import { PLAYER_RADIUS, STEP_MS, WALK_SPEED } from '../config';
import type { Player } from '../world';
import type { Feature } from './feature';
import { gardenAt, gardensIn, wrap, type GardenSpot } from './imps';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. */
export const HOG = {
  count: 4, radius: 0.32, speed: 0.95,
  /** They begin this far from where people start, and this far from each other. */
  nearest: 4, farthest: 15, apart: 5,
  /** The first one stays closer, so that newcomers meet it. */
  first: 6,
  /** How far they wander from where they began. */
  roam: 5,
  /** Someone this close is greeted for `greet`, and again after `shy`. */
  notice: 1.9, greet: 3200, shy: 9000,
  /** Someone walks right into it: it curls up for `curl`. */
  bump: PLAYER_RADIUS + 0.2, curl: 2200,
} as const;
/** The browser gets the place in this list, so add new ones at the end. */
export const HOG_STATES = ['walk', 'sniff', 'greet', 'curl'] as const;
export type HogState = (typeof HOG_STATES)[number];
/** What the browser hears. `at` and `since` are times on the server's clock. */
export interface HogNews { at: number; hogs: [id: number, x: number, z: number, facing: number, state: number, since: number][] }

export interface Hog {
  readonly id: number; readonly home: { x: number; z: number };
  x: number; z: number; facing: number;
  state: HogState; since: number; until: number;
  /** Where it walks to. */
  to: { x: number; z: number };
  /** It greets nobody before this. */
  shyUntil: number;
}

const STEP = STEP_MS / 1000, STRIDE = WALK_SPEED * STEP, SEE = 30, SHARE_EVERY = 2;
const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const tidy = (n: number) => Math.round(n * 100) / 100;

class Hogs {
  readonly all: Hog[] = [];
  private steps = 0;
  private gardens: GardenSpot[] = [];
  /** Who was last told that no hog is near, so they aren't told again. */
  private readonly alone = new Set<number>();
  constructor(private readonly adventure: Adventure) {}

  joined(player: Player) { this.alone.delete(player.id); }

  step() {
    this.gardens = gardensIn(this.adventure.thingsOf('garden'));
    if (this.all.length < HOG.count) this.settle();
    for (const hog of this.all) this.live(hog);
    if (++this.steps % SHARE_EVERY === 0) this.share();
  }

  private may(at: { x: number; z: number }) { return this.adventure.land.isFree(at.x, at.z, HOG.radius) && !gardenAt(this.gardens, at); }

  /** Tries one place for a new one. */
  private settle() {
    const { adventure } = this, { land, now } = adventure, { spawn } = land.map;
    const a = adventure.random() * Math.PI * 2, r = HOG.nearest + adventure.random() * ((this.all.length ? HOG.farthest : HOG.first) - HOG.nearest), spot = { x: spawn.x + Math.sin(a) * r, z: spawn.z + Math.cos(a) * r };
    if (!this.may(spot) || this.all.some(o => far(o.home, spot) < HOG.apart)) return;
    this.all.push({ id: this.all.length + 1, home: spot, ...spot, facing: a, state: 'sniff', since: now, until: now + 1000, to: spot, shyUntil: 0 });
  }

  private set(hog: Hog, state: HogState, lasts: number) { const { now } = this.adventure; hog.state = state; hog.since = now; hog.until = now + lasts; }

  private live(hog: Hog) {
    const { adventure } = this, { now } = adventure;
    let near: Player | null = null, gap = Infinity;
    for (const p of adventure.players.values()) { const g = far(p, hog); if (g < gap) { near = p; gap = g; } }
    const turn = (to: { x: number; z: number }, rate: number) => { hog.facing = wrap(hog.facing + wrap(Math.atan2(to.x - hog.x, to.z - hog.z) - hog.facing) * Math.min(1, STEP * rate)); };
    if (near && gap < HOG.bump) {
      if (hog.state !== 'curl') this.set(hog, 'curl', HOG.curl);
      hog.until = Math.max(hog.until, now + HOG.curl / 2);
      // It rolls out from under them.
      const away = gap > 1e-6 ? Math.atan2(hog.x - near.x, hog.z - near.z) : hog.facing;
      this.go(hog, away, 1.6);
      return;
    }
    if (near && gap < HOG.notice && now >= hog.shyUntil && (hog.state === 'walk' || hog.state === 'sniff')) { this.set(hog, 'greet', HOG.greet); hog.shyUntil = now + HOG.greet + HOG.shy; }
    switch (hog.state) {
      case 'greet': if (near) turn(near, 9); if (now >= hog.until || gap > HOG.notice * 1.6) this.set(hog, 'sniff', 900); break;
      case 'curl': if (now >= hog.until) this.set(hog, 'sniff', 1200); break;
      case 'sniff': {
        if (now < hog.until) break;
        const a = adventure.random() * Math.PI * 2, r = adventure.random() * HOG.roam, to = { x: hog.home.x + Math.sin(a) * r, z: hog.home.z + Math.cos(a) * r };
        if (this.may(to)) { hog.to = to; this.set(hog, 'walk', 9000); } else hog.until = now + 200;
        break;
      }
      case 'walk': {
        const { x, z } = hog;
        turn(hog.to, 5);
        this.go(hog, hog.facing, HOG.speed);
        // There, or something is in the way.
        if (far(hog, hog.to) < 0.25 || now >= hog.until || far(hog, { x, z }) < HOG.speed * STEP * 0.2) this.set(hog, 'sniff', 1500 + adventure.random() * 3500);
        break;
      }
    }
  }

  /** By the same rules as people, so trees, water and walls stop it. It also keeps out of the fence puzzles. */
  private go(hog: Hog, angle: number, speed: number) {
    const body = { x: hog.x, z: hog.z, facing: 0 }, k = (speed * STEP) / STRIDE;
    this.adventure.land.walk(body, { dx: Math.sin(angle) * k, dz: Math.cos(angle) * k });
    if (gardenAt(this.gardens, body)) return;
    hog.x = body.x; hog.z = body.z;
  }

  private share() {
    const { adventure } = this, { now } = adventure;
    for (const player of adventure.players.values()) {
      const near = this.all.filter(h => far(h, player) < SEE);
      if (!near.length && this.alone.has(player.id)) continue;
      if (near.length) this.alone.delete(player.id); else this.alone.add(player.id);
      adventure.news('hogs', { at: now, hogs: near.map(h => [h.id, tidy(h.x), tidy(h.z), tidy(h.facing), HOG_STATES.indexOf(h.state), h.since]) }, player);
    }
  }
}

// One server can run several worlds, so each has hogs of its own.
const herds = new WeakMap<Adventure, Hogs>();
function hogsIn(adventure: Adventure): Hogs {
  let herd = herds.get(adventure);
  if (!herd) herds.set(adventure, herd = new Hogs(adventure));
  return herd;
}
/** The hogs of a world, for other features and tests. */
export const allHogs = (adventure: Adventure): readonly Hog[] => hogsIn(adventure).all;

export const hogs: Feature = {
  step(adventure) { hogsIn(adventure).step(); },
  joined(adventure, player) { hogsIn(adventure).joined(player); },
};
