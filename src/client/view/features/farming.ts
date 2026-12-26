// Planters and garden plots with their soil, dry or wet, what grows in them, and the drops when someone waters.
import * as THREE from 'three';
import { cropOf, isWet, RIPE, wildCrop, type CropId } from '../../../rules/crops';
import type { Game } from '../../game';
import { CROP_STAGES } from '../crops';
import { Batch } from '../ink';
import { aboveYou } from '../mountain/ground';
import { earth, planterBox, plotCorner, SOIL } from '../planter';
import { rattleOf } from '../rattle';
import { bare, part } from '../shapes';
import { growing, type Growing } from './plants';
import type { FeatureView, Scene } from './scene';

const DROPS = 9, FALL_MS = 420, POUR_MS = 1100;

function live(game: Game): Scene {
  const group = new THREE.Group(), rattle = rattleOf(game), plants = growing<CropId>(group, crop => CROP_STAGES[crop], rattle);
  const soils = new Map([[false, true], [false, false], [true, true], [true, false]].map(([wet, whole]) => { const batch = new Batch(earth(wet!, whole!)); group.add(batch.group); return [`${wet}/${whole}`, batch]; }));
  const drops = new Batch(bare(part(new THREE.SphereGeometry(0.035, 7, 6).scale(1, 1.7, 1), 0xa8e4ee)), true);
  /** When each planter's soil dries, and when someone poured. */
  let wets = new Map<number, number>(), poured = new Map<number, number>(), arrived = true;
  group.add(drops.group);
  return {
    group,
    welcome() { plants.welcome(); wets = new Map(); poured = new Map(); arrived = true; },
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
      drops.place(falling);
      plants.frame(now, here);
    },
  };
}

export const farming = {
  // A plot's planters say with `turn` which corner they are.
  shapes: {
    // Drawn below, because they pop up when they are back.
    wild_dewberry: { look: () => null, draw: () => ({}) }, wild_bellsquash: { look: () => null, draw: () => ({}) }, wild_moonmorel: { look: () => null, draw: () => ({}) }, wild_cloudberry: { look: () => null, draw: () => ({}) },
    planter: { look: ({ bed }) => (bed ? 'plot' : 'one'), draw: look => ({ solid: look === 'plot' ? plotCorner() : planterBox() }) },
  },
  live,
} satisfies FeatureView;
