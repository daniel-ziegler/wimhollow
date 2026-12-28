// Planters and garden plots with their soil, dry or wet, what grows in them, and the drops when someone waters.
import * as THREE from 'three';
import { clamp } from '../../../rules/numbers';
import { cropOf, isWet, RIPE, WILD_KINDS, wildCrop, type CropId, type WildKind } from '../../../rules/crops';
import type { FarmingNews } from '../../../rules/features/farming';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { Batch } from '../ink';
import { aboveYou } from '../mountain/ground';
import { Moonshine } from '../moonshine';
import { planterKind, type Kind, type Charm } from '../planter-kinds';
import { earth, planterBox, plotCorner, SOIL } from '../planter';
import { rattleOf } from '../rattle';
import { bare, part } from '../shapes';
import { growing, turnOf, type Growing } from './plants';
import type { FeatureView, Scene, ThingShape } from './scene';

/** In milliseconds: a scoop with the pail, when it goes into the water and comes out again, and how long the splash and the ripple take. */
export const SCOOP = 1200;
const IN = 330, OUT = 700, SPLASH = 520, RIPPLE = 900;
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** The way to the nearest water from here, and how far it is. */
function toWater(game: Game, { x, z, facing }: { x: number; z: number; facing: number }): { way: number; far: number } {
  const { wild } = game.land.map;
  if (wild) for (let far = 0.5; far < 1.8; far += 0.1) for (let i = 0; i < 32; i++) {
    // First where they look, then further and further to both sides.
    const way = facing + (i % 2 ? 1 : -1) * Math.ceil(i / 2) / 16 * Math.PI;
    if (wild.shore(x + Math.sin(way) * far, z + Math.cos(way) * far) < -0.12) return { way, far: Math.max(0.75, far + 0.2) };
  }
  return { way: facing, far: 0.8 };
}
const DROPS = 9, FALL_MS = 420, POUR_MS = 1100;

function live(game: Game): Scene {
  const group = new THREE.Group(), rattle = rattleOf(game), plants = growing<CropId>(group, rattle);
  const soils = new Map([[false, true], [false, false], [true, true], [true, false]].map(([wet, whole]) => { const batch = new Batch(earth(wet!, whole!)); group.add(batch.group); return [`${wet}/${whole}`, batch]; }));
  const drops = new Batch(bare(part(new THREE.SphereGeometry(0.035, 7, 6).scale(1, 1.7, 1), 0xa8e4ee)), true);
  /** When each planter's soil dries, and when someone poured. */
  let wets = new Map<number, number>(), poured = new Map<number, number>(), arrived = true;
  /** Everyone's water, and who scoops some up right now. */
  const water = new Map<number, number>(), scoops = new Map<number, { at: number; way: number; far: number; had: number }>(), fight = fightOf(game);
  const ripples = new Batch(bare(part(new THREE.TorusGeometry(1, 0.07, 5, 40).rotateX(Math.PI / 2).scale(1, 0.3, 1), 0xb4ece6)), true);
  const moonshine = new Moonshine(), CLOSE = 16; // tiles
  group.add(drops.group, ripples.group, moonshine.mesh);
  /** Down into the water with the pail, and up again with the water in it. */
  function scoop(now: number, falling: THREE.Matrix4[]) {
    const rings: THREE.Matrix4[] = [];
    for (const person of game.people.values()) {
      const s = scoops.get(person.id), ms = s ? now - s.at : 0;
      if (s && (ms > SCOOP + RIPPLE || person.walking || fight.busy(person.id, now))) { scoops.delete(person.id); if (person.shows === 'pail') person.shows = null; }
      person.water = s && ms < OUT - 90 ? s.had : water.get(person.id) ?? 0;
      if (!s || !scoops.has(person.id)) continue;
      const { x, z } = person.shown, y = aboveYou(x, z), ax = x + Math.sin(s.way) * s.far, az = z + Math.cos(s.way) * s.far;
      if (ms < SCOOP) {
        // One sweep that never stops, with both hands on the pail: down, through the water and up again. It points into the water and rights itself on the way out.
        const down = smooth(0, IN + 60, ms) * (1 - smooth(OUT - 60, SCOOP - 120, ms)), through = smooth(IN - 60, OUT + 60, ms), dip = smooth(60, IN, ms) * (1 - smooth(IN + 40, OUT + 20, ms)), ends = 1 - smooth(SCOOP - 200, SCOOP, ms), begins = smooth(0, 160, ms), wrap = Math.atan2(Math.sin(s.way - person.shown.facing), Math.cos(s.way - person.shown.facing)), step = Math.min(0.5, s.far - 0.6);
        const reach = (s.far - step) / 0.03 - 5 + 7 * through;
        person.shows = 'pail';
        person.pose = { ...person.pose, turn: person.shown.facing + wrap * begins * ends, lean: 0.55 * down, drop: 3.6 * down, step: step * down, twist: 0, stride: 0, arms: undefined, both: { ahead: 12 + (reach - 12) * down, high: 14 - 11 * down, tip: 1.35 * dip, much: Math.min(smooth(0, 130, ms), ends) } };
      } else if (person.shows === 'pail') person.shows = null;
      // One splash and one ring, where it comes out full.
      const t = (ms - OUT + 60) / SPLASH, r = (ms - OUT + 60) / RIPPLE, many = 16;
      if (t > 0 && t < 1) for (let i = 0; i < many; i++) { const a = i * 2.4, out = (0.1 + 0.26 * ((i * 0.618) % 1)) * (0.4 + t), up = 0.85 * (0.6 + 0.4 * ((i * 0.38) % 1)); falling.push(new THREE.Matrix4().makeTranslation(ax + Math.sin(a) * out, y + 4 * up * t * (1 - t), az + Math.cos(a) * out)); }
      if (r > 0 && r < 1) { const wide = 0.1 + 0.32 * Math.sqrt(r); rings.push(new THREE.Matrix4().makeScale(wide, 1 - r, wide).setPosition(ax, y + 0.02, az)); }
    }
    ripples.place(rings);
  }
  return {
    group,
    news(news) {
      const { who, water: now, fills } = news as FarmingNews, person = game.people.get(who);
      if (fills && person) scoops.set(who, { at: performance.now(), ...toWater(game, person.shown), had: water.get(who) ?? 0 });
      water.set(who, now);
    },
    welcome() { water.clear(); scoops.clear(); plants.welcome(); wets = new Map(); poured = new Map(); arrived = true; },
    frame(now) {
      const lists = new Map<string, THREE.Matrix4[]>([...soils.keys()].map(key => [key, []])), here: Growing<CropId>[] = [], falling: THREE.Matrix4[] = [], clock = Date.now(), still = new Map<number, number>();
      for (const thing of game.land.things.values()) {
        const wild = wildCrop(thing);
        if (wild) here.push({ id: thing.id, crop: wild, stage: !thing.state.gone ? RIPE : wild === 'moonmorel' || wild === 'moon_truffle' ? RIPE - 2 : RIPE - 1, x: thing.x, y: aboveYou(thing.x, thing.z), z: thing.z });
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
      const { x, z } = game.position;
      moonshine.place(here.filter(p => p.crop === 'elderberry' && p.stage >= RIPE && Math.hypot(p.x - x, p.z - z) < CLOSE).map(p => new THREE.Matrix4().makeRotationY(turnOf(p.id)).setPosition(p.x, p.y, p.z)));
    },
  };
}

export const farming = {
  // A plot's planters say with `turn` which corner they are.
  shapes: {
    // Drawn below, because they pop up when they are back.
    ...(Object.fromEntries(WILD_KINDS.map(kind => [kind, { look: () => null, draw: () => ({}) }])) as unknown as Record<WildKind, ThingShape>),
    planter: { look: ({ bed, style }) => (style ? String(style) : bed ? 'plot' : 'one'), draw: look => { const [kind, step, ...charms] = look.split('/'); return step ? planterKind(kind as Kind, Number(step), charms.filter(p => p !== 'lit' && p !== 'cover') as Charm[], charms.includes('lit'), charms.includes('cover')) : { solid: look === 'plot' ? plotCorner() : planterBox() }; } },
  },
  live,
} satisfies FeatureView;
