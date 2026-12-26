// Planters and garden plots with their soil, dry or wet, what grows in them, and the drops when someone waters.
import * as THREE from 'three';
import { clamp } from '../../../rules/numbers';
import { cropOf, isWet, RIPE, wildCrop, type CropId } from '../../../rules/crops';
import type { FarmingNews } from '../../../rules/features/farming';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { CROP_STAGES } from '../crops';
import { Batch } from '../ink';
import { aboveYou } from '../mountain/ground';
import { earth, planterBox, plotCorner, SOIL } from '../planter';
import { rattleOf } from '../rattle';
import { bare, part } from '../shapes';
import { growing, type Growing } from './plants';
import type { FeatureView, Scene } from './scene';

/** In milliseconds: a scoop with the pail, from when to when it is in the water, and how long the splash and a ripple take. */
const SCOOP = 1150, IN = 330, OUT = 640, SPLASH = 520, RIPPLE = 800;
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** The way to the nearest water from here. */
function toWater(game: Game, { x, z, facing }: { x: number; z: number; facing: number }): number {
  const { wild } = game.land.map;
  let best = facing, least = Infinity;
  if (wild) for (let i = 0; i < 24; i++) { const way = facing + i / 24 * Math.PI * 2, far = wild.shore(x + Math.sin(way) * 0.9, z + Math.cos(way) * 0.9); if (far < least - 0.01) { least = far; best = way; } }
  return best;
}
const DROPS = 9, FALL_MS = 420, POUR_MS = 1100;

function live(game: Game): Scene {
  const group = new THREE.Group(), rattle = rattleOf(game), plants = growing<CropId>(group, crop => CROP_STAGES[crop], rattle);
  const soils = new Map([[false, true], [false, false], [true, true], [true, false]].map(([wet, whole]) => { const batch = new Batch(earth(wet!, whole!)); group.add(batch.group); return [`${wet}/${whole}`, batch]; }));
  const drops = new Batch(bare(part(new THREE.SphereGeometry(0.035, 7, 6).scale(1, 1.7, 1), 0xa8e4ee)), true);
  /** When each planter's soil dries, and when someone poured. */
  let wets = new Map<number, number>(), poured = new Map<number, number>(), arrived = true;
  /** Everyone's water, and who scoops some up right now. */
  const water = new Map<number, number>(), scoops = new Map<number, { at: number; way: number; had: number }>(), fight = fightOf(game);
  const ripples = new Batch(bare(part(new THREE.TorusGeometry(1, 0.035, 4, 40).rotateX(Math.PI / 2), 0xd8f6f2)), true);
  group.add(drops.group, ripples.group);
  /** Down into the water with the pail, and up again with the water in it. */
  function scoop(now: number, falling: THREE.Matrix4[]) {
    const rings: THREE.Matrix4[] = [];
    for (const person of game.people.values()) {
      const s = scoops.get(person.id), ms = s ? now - s.at : 0;
      if (s && (ms > SCOOP + RIPPLE || person.walking || fight.busy(person.id, now))) { scoops.delete(person.id); if (person.shows === 'pail') person.shows = null; }
      person.water = s && ms < OUT - 90 ? s.had : water.get(person.id) ?? 0;
      if (!s || !scoops.has(person.id)) continue;
      const { x, z } = person.shown, y = aboveYou(x, z), far = 0.78, ax = x + Math.sin(s.way) * far, az = z + Math.cos(s.way) * far;
      if (ms < SCOOP) {
        const down = smooth(0, IN, ms) * (1 - smooth(OUT, SCOOP - 120, ms)), dip = smooth(80, IN, ms) * (1 - smooth(IN + 60, OUT, ms)), was = person.pose, ends = 1 - smooth(SCOOP - 200, SCOOP, ms), begins = smooth(0, 160, ms), wrap = Math.atan2(Math.sin(s.way - person.shown.facing), Math.cos(s.way - person.shown.facing));
        person.shows = 'pail';
        person.pose = { ...was, turn: person.shown.facing + wrap * begins * ends, lean: 0.62 * down, drop: 3.4 * down, twist: 0.3 * down, stride: -0.8 * down, tip: 1.25 * dip, arms: [{ up: 0.35 * down, out: 0 }, { up: 0.3 * down + 0.35 * smooth(OUT - 80, OUT + 120, ms) * ends, out: 0.55 * down }] };
      } else if (person.shows === 'pail') person.shows = null;
      // Drops fly up where it goes in and comes out, and rings run over the water.
      for (const [begin, many, high] of [[IN - 60, 8, 0.5], [OUT - 60, 14, 0.85]] as const) {
        const t = (ms - begin) / SPLASH, r = (ms - begin) / RIPPLE;
        if (t > 0 && t < 1) for (let i = 0; i < many; i++) { const a = i * 2.4 + begin, out = (0.12 + 0.3 * ((i * 0.618) % 1)) * (0.4 + t), up = high * (0.6 + 0.4 * ((i * 0.38) % 1)); falling.push(new THREE.Matrix4().makeTranslation(ax + Math.sin(a) * out, y + 4 * up * t * (1 - t), az + Math.cos(a) * out)); }
        if (r > 0 && r < 1) { const wide = 0.15 + 0.5 * Math.sqrt(r); rings.push(new THREE.Matrix4().makeScale(wide, 1 - r, wide).setPosition(ax, y - 0.02, az)); }
      }
    }
    ripples.place(rings);
  }
  return {
    group,
    news(news) {
      const { who, water: now, fills } = news as FarmingNews, person = game.people.get(who);
      if (fills && person) scoops.set(who, { at: performance.now(), way: toWater(game, person.shown), had: water.get(who) ?? 0 });
      water.set(who, now);
    },
    welcome() { water.clear(); scoops.clear(); plants.welcome(); wets = new Map(); poured = new Map(); arrived = true; },
    frame(now) {
      const lists = new Map<string, THREE.Matrix4[]>([...soils.keys()].map(key => [key, []])), here: Growing<CropId>[] = [], falling: THREE.Matrix4[] = [], clock = Date.now(), still = new Map<number, number>();
      for (const thing of game.land.things.values()) {
        const wild = wildCrop(thing);
        if (wild) here.push({ id: thing.id, crop: wild, stage: !thing.state.gone ? RIPE : wild === 'moonmorel' ? RIPE - 2 : RIPE - 1, x: thing.x, y: aboveYou(thing.x, thing.z), z: thing.z });
        if (thing.kind !== 'planter') continue;
        const { id, x, z, state } = thing, y = aboveYou(x, z), crop = cropOf(thing), wet = Number(state.wet);
        if (!arrived && wet > (wets.get(id) ?? 0) && wet > clock) poured.set(id, now);
        still.set(id, wet);
        const since = now - (poured.get(id) ?? -Infinity);
        // It turns dark when the first drops are down.
        lists.get(`${isWet(thing, clock) && since > FALL_MS}/${!state.bed}`)!.push(rattle.apply(new THREE.Matrix4().makeTranslation(x, y, z), id, 'stiff'));
        if (crop) here.push({ id, crop, stage: Number(state.stage), x, y: y + SOIL - 0.03, z });
        if (since < POUR_MS + FALL_MS) for (let i = 0; i < DROPS * 2; i++) {
          const t = (since - i / (DROPS * 2) * POUR_MS) / FALL_MS, a = i * 2.4 + id, r = 0.38 * Math.sqrt((i * 0.618) % 1);
          if (t > 0 && t < 1) falling.push(new THREE.Matrix4().makeTranslation(x + Math.sin(a) * r, y + SOIL + 1.15 * (1 - t * t), z + Math.cos(a) * r));
        }
      }
      wets = still; arrived = false;
      for (const [key, batch] of soils) batch.place(lists.get(key)!);
      scoop(now, falling);
      drops.place(falling);
      plants.frame(now, here);
    },
  };
}

export const farming = {
  // A plot's planters say with `turn` which corner they are.
  shapes: {
    // Drawn below, because they pop up when they are back.
    wild_dewberry: { look: () => null, draw: () => ({}) }, wild_bellsquash: { look: () => null, draw: () => ({}) }, wild_moonmorel: { look: () => null, draw: () => ({}) }, wild_cloudberry: { look: () => null, draw: () => ({}) }, wild_starberry: { look: () => null, draw: () => ({}) },
    planter: { look: ({ bed }) => (bed ? 'plot' : 'one'), draw: look => ({ solid: look === 'plot' ? plotCorner() : planterBox() }) },
  },
  live,
} satisfies FeatureView;
