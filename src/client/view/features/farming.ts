// Planters and garden plots with their soil, dry or wet, what grows in them, and the drops when someone waters.
import * as THREE from 'three';
import { clamp, mix } from '../../../rules/numbers';
import { cropOf, CROPS, isCovered, isRipe, isWet, lovesShade, RIPE, WILD_KINDS, wildCrop, type CropId, type SickleId, type WildKind } from '../../../rules/crops';
import { isChoose, isReap, isSharp, type FarmingNews, type ReapNews } from '../../../rules/features/farming';
import { fightOf } from '../../fight';
import { gardenSounds } from '../../garden-sounds';
import type { Thing } from '../../../rules/things';
import type { Blade, Game, Person, Pose } from '../../game';
import { Batch } from '../ink';
import { aboveYou } from '../mountain/ground';
import { Moonshine } from '../moonshine';
import { RipeGlow, tallOfRipe } from '../ripe-glow';
import { Sowing } from '../sowing';
import { takesOut } from '../../mining/swing';
import { Sweeps } from '../sweeps';
import { between, CARRY } from '../people';
import { DOWN_ROW, hasCorner, homeOf, isTrinket, type HomeId } from '../../../rules/planters';
import { framedPlanter, goldenWreath, starlit } from '../planter-kinds';
import { earth, inShade, planterBox, plotCorner, rowPart, shadeCover, SOIL } from '../planter';
import { pullsOf } from '../../pulls';
import { rattleOf } from '../rattle';
import { bare, part } from '../shapes';
import { Bits } from './bits';
import { SOUPS } from './cooking';
import { poseOf, type Stance } from './combat';
import { chainWater } from './rain-chain';
import { rainChain } from '../rain-chain';
import { growing, NEXT_MS, turnOf, type Growing } from './plants';
import type { FeatureView, Scene, ThingShape } from './scene';

/** In milliseconds: a scoop with the pail, when it goes into the water and comes out again, and how long the splash and the ripple take. */
export const SCOOP = 1200;
/** In tiles: how close someone stands to what they pick. */
const PICKS = 3.2;
const IN = 330, OUT = 700, SPLASH = 520, RIPPLE = 900;
const isPail = (item: string | null | undefined) => item === 'pail' || item === 'pail_lily';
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
/** One cut through a plant with the sickle, in milliseconds: how long it is, until when they draw back, and when the blade is through. */
const REAP = 620, BACK = 170, THROUGH = 310;
/** How they stand when it is drawn back and when it is through, and where the blade is: low, from their side across the plant. */
const WOUND: Stance = [-0.8, 0.12, 2.6, 0.4, 0, 0, 0.7, 0.3], LOW: Stance = [0.7, 0.42, 3.6, 0.9, 0, 0, 0.4, -0.8];
const SWEEP: readonly [Blade, Blade] = [{ yaw: -1.7, elev: -0.1, wrist: 0, roll: 0, far: 1.1 }, { yaw: 1.3, elev: -0.35, wrist: 0, roll: 0, far: 1.35 }];
/** What falls when it is cut, and the glint of a sharper blade. */
const CUT_LEAVES = [0x86a84a, 0xa9c561, 0x5f8a45], GLINTS = { harvest_sickle: null, whet_amber: [0xffcf62, 0xffe9ae], whet_silver: [0xffffff, 0xe6def5] } as const;
/** The color of what someone picks, the same as in the pot. */
const JUICE = { ...SOUPS, glow_gem: [0x2f86a8, 0x7fe0e8, 0xe0fbff], rose_truffle: [0x8a3f5c, 0xd98aa6, 0xf8d3da] };
/** And what flies up from a mushroom, which has no leaves. */
const SPORES = [0xf4ecff, 0xcfd8f8, 0xe9dcc4];
const STARDUST = [0xffe27a, 0xfff6cf, 0xffb84a];
/** The things that crops grow in, and those that grow wild. */
const FIELDS = ['planter', ...WILD_KINDS] as const;
/** How much larger a farmer's giant plants are drawn. */
const HUGE = 1.55;
const DROPS = 9, FALL_MS = 420, POUR_MS = 1100, /** How long whoever walks off takes to put the pail away. */ LOWERS = 160;
/** Watering with the pail: how long it tips before the first water leaves it and rights itself after the last, in milliseconds, how much of it falls on each square, and how far away the pail may be, in tiles. */
const TIPS = 220, RIGHTS = 260, STREAM = 22, WATERS = 4.5;
/** Where the lip of the tipped pail is: how far ahead of the person and how high, in tiles. */
const LIP = { far: 0.72, up: 0.72 } as const;

const UP = new THREE.Vector3(0, 1, 0), LONG_DROP = new THREE.Vector3(0.85, 1.9, 0.85);
/** Which square of which planter this is, or the one so many further along its row. */
const squareOf = ({ id, state }: Thing, further = 0) => (state.long ? `${state.bed}/${Number(state.nth) + further}` : `${id}`);

function live(game: Game): Scene {
  const group = new THREE.Group(), rattle = rattleOf(game), plants = growing<CropId>(group, rattle, pullsOf(game), who => game.people.get(who)?.shown, pickedBy);
  const soils = new Map([false, true].flatMap(wet => [false, true].flatMap(whole => [false, true].map(dim => { const soil = earth(wet, whole), batch = new Batch(dim ? inShade(soil) : soil); group.add(batch.group); return [`${wet}/${whole}/${dim}`, batch]; }))));
  const drops = new Batch(bare(part(new THREE.SphereGeometry(0.035, 7, 6).scale(1, 1.7, 1), 0xa8e4ee)), true);
  /** When each planter's soil dries, and when someone poured. */
  let wets = new Map<number, number>(), poured = new Map<number, number>(), arrived = true;
  /** Which planters had a starlit fruit in the last picture. */
  let lit = new Set<number>();
  /** What was ripe in the last picture, and when a sickle cut something, which has leaves of its own. */
  let ripe = new Set<number>();
  /** The wild plants of the last picture, which are gone for good once somebody picks them. */
  let wilds = new Map<number, Thing>();
  const reaped = new Map<number, number>(), grew = new Map<number, CropId>();
  /** Who has the Lily Pail, everyone's water, and who scoops some up right now. */
  const lilies = new Set<number>(), sharps = new Map<number, SickleId | null>(), chains = chainWater(game);
  const water = new Map<number, number>(), scoops = new Map<number, { at: number; way: number; far: number; had: number }>(), fight = fightOf(game);
  /** Who empties their pail over something right now: the squares one after the other, and how far to turn to each. */
  const spent = new Map<number, { at: number; had: number }>();
  let pours: { who: number; at: number; had: number; x: number; y: number; z: number; facing: number; over: { x: number; y: number; z: number; way: number }[]; /** When they walked off. */ ended: number; /** Ends its sound. */ hush: () => void }[] = [];
  const ripples = new Batch(bare(part(new THREE.TorusGeometry(1, 0.07, 5, 40).rotateX(Math.PI / 2).scale(1, 0.3, 1), 0xb4ece6)), true);
  const wreaths = new Batch(goldenWreath()), lights = new Batch(starlit(), true), covers = new Map<string, Batch>(), moonshine = new Moonshine(), sweeps = new Sweeps(game), glow = new RipeGlow(), CLOSE = 16; // tiles
  const cuts = new Map<number, ReapNews & { at: number; done: boolean; /** How far the sickle is out. */ out?: number; /** They walked on, and only put it away. */ ends?: boolean; /** How each plant looked before, which it does until the blade is through. */ stood: Map<number, Thing> }>(), bits = new Bits();
  let before = 0;
  const sows = new Sowing(game, fight);
  group.add(wreaths.group, lights.group, bits.mesh, drops.group, ripples.group, moonshine.mesh, sweeps.group, glow.mesh);
  /** How each pail was last held, and since when they have been walking off with it: it goes down and away on the way, and not within one picture. */
  const held = new Map<number, { turn: number; lean: number; drop: number; step: number; both: NonNullable<Pose['both']>; left?: number }>();
  function holds(person: Person, turn: number, lean: number, drop: number, step: number, both: NonNullable<Pose['both']>) {
    held.set(person.id, { turn, lean, drop, step, both });
    person.pose = { ...person.pose, turn: person.shown.facing + turn, lean, drop, step, twist: 0, stride: 0, arms: undefined, both };
  }
  function lowers(now: number) {
    for (const [who, h] of held) {
      if (h.left === undefined) continue;
      const person = game.people.get(who), k = 1 - smooth(0, LOWERS, now - h.left);
      if (!person || k <= 0 || fight.busy(who, now)) { held.delete(who); if (person && isPail(person.shows)) person.shows = null; continue; }
      const { pose } = person;
      person.pose = { ...pose, turn: (pose?.turn ?? person.shown.facing) + h.turn * k, lean: (pose?.lean ?? 0) + h.lean * k, drop: (pose?.drop ?? 0) + h.drop * k, step: h.step * k, both: { ...h.both, much: h.both.much * k } };
    }
  }
  /** Whoever walks off or is hit while they hold the pail. */
  const leaves = (person: Person, now: number) => { const h = held.get(person.id); if (h && !fight.busy(person.id, now)) h.left ??= now; else { held.delete(person.id); if (isPail(person.shows)) person.shows = null; } };
  /** Down into the water with the pail, and up again with the water in it. */
  function scoop(now: number, falling: THREE.Matrix4[]) {
    const rings: THREE.Matrix4[] = [];
    for (const person of game.people.values()) {
      const s = scoops.get(person.id), ms = s ? now - s.at : 0;
      if (s && (ms > SCOOP + RIPPLE || person.walking || fight.busy(person.id, now))) { scoops.delete(person.id); leaves(person, now); }
      person.water = s && ms < OUT - 90 ? s.had : water.get(person.id) ?? 0;
      if (!s || !scoops.has(person.id)) continue;
      const { x, z } = person.shown, y = aboveYou(x, z), ax = x + Math.sin(s.way) * s.far, az = z + Math.cos(s.way) * s.far;
      if (ms < SCOOP) {
        // One sweep that never stops, with both hands on the pail: down, through the water and up again. It points into the water and rights itself on the way out.
        const down = smooth(0, IN + 60, ms) * (1 - smooth(OUT - 60, SCOOP - 120, ms)), through = smooth(IN - 60, OUT + 60, ms), dip = smooth(60, IN, ms) * (1 - smooth(IN + 40, OUT + 20, ms)), ends = 1 - smooth(SCOOP - 200, SCOOP, ms), begins = smooth(0, 160, ms), wrap = Math.atan2(Math.sin(s.way - person.shown.facing), Math.cos(s.way - person.shown.facing)), step = Math.min(0.5, s.far - 0.6);
        const reach = (s.far - step) / 0.03 - 5 + 7 * through;
        person.shows = lilies.has(person.id) ? 'pail_lily' : 'pail';
        holds(person, wrap * begins * ends, 0.55 * down, 3.6 * down, step * down, { ahead: 12 + (reach - 12) * down, high: 14 - 11 * down, tip: 1.35 * dip, much: Math.min(smooth(0, 130, ms), ends) });
      } else { held.delete(person.id); if (isPail(person.shows)) person.shows = null; }
      // One splash and one ring, where it comes out full.
      const t = (ms - OUT + 60) / SPLASH, r = (ms - OUT + 60) / RIPPLE, many = 16;
      if (t > 0 && t < 1) for (let i = 0; i < many; i++) { const a = i * 2.4, out = (0.1 + 0.26 * ((i * 0.618) % 1)) * (0.4 + t), up = 0.85 * (0.6 + 0.4 * ((i * 0.38) % 1)); falling.push(new THREE.Matrix4().makeTranslation(ax + Math.sin(a) * out, y + 4 * up * t * (1 - t), az + Math.cos(a) * out)); }
      if (r > 0 && r < 1) { const wide = 0.1 + 0.32 * Math.sqrt(r); rings.push(new THREE.Matrix4().makeScale(wide, 1 - r, wide).setPosition(ax, y + 0.02, az)); }
    }
    ripples.place(rings);
  }
  /** Somebody has just used water, so these squares got it from their pail and not from the sky. Each gets wet when the water is there. */
  function pour(wetted: readonly { id: number; x: number; y: number; z: number }[], now: number) {
    if (!wetted.length) return;
    for (const [who, { at, had }] of spent) {
      const person = game.people.get(who);
      if (now - at > 500 || !person) { spent.delete(who); continue; }
      const { x, z, facing } = person.shown, near = wetted.filter(s => Math.hypot(s.x - x, s.z - z) < WATERS);
      if (!near.length) continue;
      spent.delete(who); scoops.delete(who);
      // From one side to the other, without turning back.
      const over = near.map(s => { const way = Math.atan2(s.x - x, s.z - z) - facing; return { ...s, way: Math.atan2(Math.sin(way), Math.cos(way)) }; }).sort((a, b) => a.way - b.way);
      over.forEach((s, i) => poured.set(s.id, now + TIPS + i / over.length * POUR_MS));
      for (const s of over) byHand.add(s.id);
      pours.push({ who, at: now, had, x, y: aboveYou(x, z), z, facing, over, ended: Infinity, hush: gardenSounds.play('pour', game, { x, z }, TIPS) });
      return;
    }
  }
  /** Which squares got their last water from a pail. */
  const byHand = new Set<number>();
  function empty(now: number, falling: THREE.Matrix4[]) {
    const all = TIPS + POUR_MS + RIGHTS;
    pours = pours.filter(p => now - p.at < all + FALL_MS * 2);
    for (const p of pours) {
      const person = game.people.get(p.who), ms = now - p.at, n = p.over.length;
      /** How far they have turned this long after the beginning: steadily from the first square to the last. */
      const turned = (at: number) => { const k = clamp((at - TIPS) / POUR_MS) * (n - 1), i = Math.min(n - 1, Math.floor(k)), a = p.over[i]!.way, b = p.over[Math.min(n - 1, i + 1)]!.way; return a + (b - a) * (k - i); };
      if (person && ms < all && p.ended === Infinity) {
        if (person.walking || fight.busy(p.who, now) || scoops.has(p.who)) { p.ended = ms; p.hush(); if (!scoops.has(p.who)) leaves(person, now); } else {
          const much = smooth(0, 140, ms) * (1 - smooth(all - 150, all, ms)), tip = smooth(40, TIPS + 60, ms) * (1 - smooth(TIPS + POUR_MS - 40, all - 60, ms));
          person.shows = lilies.has(p.who) ? 'pail_lily' : 'pail';
          if (ms < TIPS + POUR_MS / 2) person.water = p.had;
          holds(person, turned(ms) * much, 0.16 * tip, 0.8 * tip, 0, { ahead: 12 + 4 * tip, high: 14 + 3 * tip, tip: 1.25 * tip, much });
        }
      } else if (person && ms >= all && p.ended === Infinity) { p.ended = all; held.delete(p.who); if (isPail(person.shows)) person.shows = null; }
      // The water leaves the lip, bends down and hops a little where it lands.
      const { facing } = p;
      for (let i = 0; i < n * STREAM; i++) {
        const begins = TIPS + i / (n * STREAM) * POUR_MS, t = (ms - begins) / FALL_MS;
        if (t <= 0 || t > 1.5 || begins > p.ended) continue;
        const to = p.over[Math.floor(i / STREAM)]!, a = i * 2.4, r = 0.3 * Math.sqrt((i * 0.618) % 1), ex = to.x + Math.sin(a) * r, ez = to.z + Math.cos(a) * r, ey = to.y + SOIL;
        if (t > 1) { if (i % 3) continue; const k = (t - 1) * 2; for (const side of [1, -1]) falling.push(new THREE.Matrix4().makeScale(0.6, 0.5, 0.6).setPosition(ex + side * Math.sin(a) * 0.1 * k, ey + 0.3 * k * (1 - k), ez + side * Math.cos(a) * 0.1 * k)); continue; }
        const way = facing + turned(begins), sx = p.x + Math.sin(way) * LIP.far, sz = p.z + Math.cos(way) * LIP.far, sy = p.y + LIP.up, rises = 0.35, drops = sy + rises - ey;
        const along = new THREE.Vector3(ex - sx, rises - 2 * drops * t, ez - sz).normalize();
        falling.push(new THREE.Matrix4().compose(new THREE.Vector3(sx + (ex - sx) * t, sy + rises * t - drops * t * t, sz + (ez - sz) * t), new THREE.Quaternion().setFromUnitVectors(UP, along), LONG_DROP));
      }
    }
  }
  /** Leaves fly up from everything that was cut, away from whoever did it. */
  function fall({ cut, reaps }: ReapNews, x: number, z: number, stood?: Map<number, Thing>) {
    const glint = GLINTS[reaps];
    if (cut.length) gardenSounds.play('reap', game, { x, z });
    for (const id of cut) {
      const plant = game.land.things.get(id) ?? stood?.get(id); // wild ones are gone by now
      if (!plant) continue;
      const y = aboveYou(plant.x, plant.z) + SOIL, way = Math.atan2(plant.x - x, plant.z - z);
      bits.throw('leaf', 9, plant.x, plant.z, way, 1.6, 1.5, CUT_LEAVES, y + 0.25, 0.2);
      if (glint) bits.throw('spore', 7, plant.x, plant.z, way, 1.6, 1.2, glint, y + 0.35, 0.25);
    }
  }
  /** Someone picked this by hand: leaves or spores and a little of the fruit's color fly up all around it. */
  /** What a sickle has just cut, which falls over and isn't picked. */
  const mown = new Set<number>();
  /** In which planters something grew in the last picture. */
  let full = new Set<number>();
  /** When the last ones were picked, and how many in that picture: they come out one after the other, and so do their sounds. */
  let pickedAt = -Infinity, picks = 0;
  /** Whoever stands closest picked it. It comes out of the soil and into their arms, as wild plants do. */
  function pickedBy({ id, x, z }: Growing<CropId>): number | undefined {
    if (mown.has(id)) return undefined;
    let who: number | undefined, close = PICKS;
    for (const person of game.people.values()) { const far = Math.hypot(person.shown.x - x, person.shown.z - z); if (far < close) { close = far; who = person.id; } }
    return who;
  }
  function plucked({ id, x, z }: Thing, crop: CropId, now: number) {
    const cut = reaped.get(id);
    reaped.delete(id);
    if (cut !== undefined && now - cut < 2000) { mown.add(id); return; }
    // Plants that are pulled have a sound of their own.
    if (pullsOf(game).handOn(id) === undefined) { picks = pickedAt === now ? picks + 1 : 0; pickedAt = now; gardenSounds.play('reap', game, { x, z }, NEXT_MS * picks); }
    const y = aboveYou(x, z) + 0.35;
    bits.throw('spore', 10, x, z, 0, Math.PI, 2.6, JUICE[CROPS[crop].fruit].slice(1), y, 0.3);
    if (lovesShade(crop)) bits.throw('spore', 8, x, z, 0, Math.PI, 2, SPORES, y, 0.3); else bits.throw('leaf', 12, x, z, 0, Math.PI, 2.4, CUT_LEAVES, y, 0.3);
  }
  /** Whoever harvests with a sickle swings it once, low through the plant, whatever they hold otherwise. A walk or a fight goes on at once. */
  function reap(now: number) {
    const seconds = Math.min(0.1, (now - before) / 1000);
    for (const [who, s] of cuts) {
      const person = game.people.get(who), ms = now - s.at;
      if (!person || fight.busy(who, now)) { cuts.delete(who); continue; }
      if (ms > REAP || person.walking) { s.ends = true; s.done = true; }
      s.out = takesOut(s.out ?? person.drawn, !s.ends && ms < THROUGH + 90, seconds);
      if (s.ends && s.out <= 0) { cuts.delete(who); person.drawn = 0; continue; }
      person.holds = 'harvest_sickle'; person.drawn = s.out; person.off = null; person.empty = false;
      if (s.ends) continue;
      const { x, z, facing } = person.shown, way = Math.atan2(s.x - x, s.z - z), wrap = Math.atan2(Math.sin(way - facing), Math.cos(way - facing));
      const drawn = smooth(0, BACK, ms), through = smooth(BACK, THROUGH, ms), rests = smooth(THROUGH + 90, REAP, ms);
      person.pose = poseOf(LOW.map((_, i) => mix(mix(mix(0, WOUND[i]!, drawn), LOW[i]!, through), 0, rests)) as unknown as Stance, between(between(between(CARRY, SWEEP[0], drawn), SWEEP[1], through), CARRY, rests), facing + wrap * drawn * (1 - rests));
      if (s.done || ms < THROUGH) continue;
      s.done = true;
      fall(s, x, z, s.stood);
    }
    bits.frame(Math.min(0.1, (now - before) / 1000)); before = now;
  }
  return {
    group,
    news(news) {
      if (isChoose(news)) return;
      if (typeof news === 'object' && news && 'starred' in news) { const t = game.land.things.get(Number(news.starred)); if (t) bits.throw('spore', 26, t.x, t.z, 0, Math.PI, 2.4, STARDUST, aboveYou(t.x, t.z) + SOIL + 0.7, 0.35); return; }
      if (isSharp(news)) { sharps.set(news.who, news.sharp); return; }
      if (isReap(news)) {
        for (const id of news.cut) reaped.set(id, performance.now());
        const by = game.people.get(news.who)?.shown;
        // The blade of a real swing is through already.
        if (news.swung) { fall(news, by?.x ?? news.x, by?.z ?? news.z); return; }
        cuts.set(news.who, { ...news, at: performance.now(), done: false, stood: new Map(news.cut.flatMap(id => { const plant = game.land.things.get(id); return plant ? [[id, { ...plant, state: { ...plant.state } }]] : []; })) });
        return;
      }
      const { who, water: now, fills, lily } = news as FarmingNews, person = game.people.get(who);
      if (lily) lilies.add(who); else lilies.delete(who);
      if (fills && person) scoops.set(who, { at: performance.now(), ...toWater(game, person.shown), had: water.get(who) ?? 0 });
      const had = water.get(who) ?? 0;
      if (!fills && now < had) spent.set(who, { at: performance.now(), had });
      water.set(who, now);
    },
    welcome() { full.clear(); lit.clear(); ripe.clear(); wilds.clear(); reaped.clear(); chains.welcome(); lilies.clear(); sharps.clear(); water.clear(); scoops.clear(); cuts.clear(); spent.clear(); pours = []; byHand.clear(); plants.welcome(); wets = new Map(); poured = new Map(); arrived = true; },
    frame(now) {
      const lists = new Map<string, THREE.Matrix4[]>([...soils.keys()].map(key => [key, []])), here: Growing<CropId>[] = [], falling: THREE.Matrix4[] = [], clock = Date.now(), still = new Map<number, number>(), covered = new Map<string, { at: THREE.Matrix4[]; ids: number[] }>(), cloths = new Map<string, Thing>(), golden: THREE.Matrix4[] = [], shining: THREE.Matrix4[] = [];
      chains.frame(now, falling);
      const ripeNow = new Set<number>(), stood = new Map([...cuts.values()].filter(s => !s.done).flatMap(s => [...s.stood]));
      for (const person of game.people.values()) person.sharp = sharps.get(person.id) ?? null;
      const fullNow = new Set<number>(); let sown: Thing | null = null;
      const wildNow = new Map<number, Thing>(), wetted: { id: number; x: number; y: number; z: number }[] = [];
      for (const kind of FIELDS) for (const real of game.land.ofKind(kind)) {
        const thing = stood.get(real.id) ?? real, wild = wildCrop(thing);
        if (wild ? !real.state.gone : isRipe(real)) { ripeNow.add(real.id); grew.set(real.id, wild ?? cropOf(real)!); }
        else if (ripe.has(real.id)) plucked(real, grew.get(real.id)!, now);
        if (wild && !real.state.gone) wildNow.set(real.id, real);
        if (wild) here.push({ id: thing.id, crop: wild, stage: !thing.state.gone ? RIPE : wild === 'moonmorel' ? RIPE - 2 : RIPE - 1, x: thing.x, y: aboveYou(thing.x, thing.z) - 0.02, z: thing.z, wild: true });
        if (thing.kind !== 'planter') continue;
        const { id, x, z, state } = thing, y = aboveYou(x, z), crop = cropOf(thing), wet = Number(state.wet);
        if (!arrived && wet > (wets.get(id) ?? 0) && wet > clock) { poured.set(id, now); byHand.delete(id); wetted.push({ id, x, y, z }); }
        still.set(id, wet);
        if (crop) { fullNow.add(id); if (!arrived && !full.has(id)) sown = thing; }
        const dim = isCovered(thing);
        // Every cover has its open corner at the same side, also in a plot, whose corners are turned.
        if (dim) cloths.set(squareOf(thing), thing);
        if (state.golden && crop) golden.push(new THREE.Matrix4().makeTranslation(x, y + SOIL, z));
        if (state.lit && crop) { const k = 1 + 0.08 * Math.sin(now / 260 + id); shining.push(new THREE.Matrix4().makeScale(k, k, k).setPosition(x, y + SOIL * 0.6 + 0.04 * Math.sin(now / 700 + id), z)); }
        // Someone picked a starlit fruit: gold flies up from where it was.
        else if (lit.has(id)) { bits.throw('spore', 26, x, z, 0, Math.PI, 2.4, STARDUST, y + SOIL + 0.7, 0.35); }
        const since = now - (poured.get(id) ?? -Infinity);
        // It turns dark when the first drops are down.
        lists.get(`${isWet(thing, clock) && since > FALL_MS}/${!state.bed}/${dim}`)!.push(rattle.apply(new THREE.Matrix4().makeTranslation(x, y, z), id, 'stiff'));
        if (crop) here.push({ id, crop, stage: Number(state.stage), x, y: y + SOIL - 0.03, z, dim, big: state.giant ? HUGE : 1 });
        // What a rain chain gives comes from its bowl, see rain-chain.ts.
        if (since < POUR_MS + FALL_MS && !byHand.has(id) && !chains.pours(Number(state.bed), now)) for (let i = 0; i < DROPS * 2; i++) {
          const t = (since - i / (DROPS * 2) * POUR_MS) / FALL_MS, a = i * 2.4 + id, r = 0.38 * Math.sqrt((i * 0.618) % 1);
          if (t > 0 && t < 1) falling.push(new THREE.Matrix4().makeTranslation(x + Math.sin(a) * r, y + SOIL + 1.15 * (1 - t * t), z + Math.cos(a) * r));
        }
      }
      for (const [id, thing] of wilds) {
        if (game.land.things.has(id)) continue;
        // It stands until the sickle is through.
        if (stood.has(id)) { here.push({ id, crop: wildCrop(thing)!, stage: RIPE, x: thing.x, y: aboveYou(thing.x, thing.z) - 0.02, z: thing.z, wild: true }); wildNow.set(id, thing); }
        else if (Math.hypot(thing.x - game.position.x, thing.z - game.position.z) < CLOSE) plucked(thing, wildCrop(thing)!, now);
      }
      wilds = wildNow;
      if (sown && !sows.strewed(now)) gardenSounds.play('sow', game, sown);
      full = fullNow; wets = still; ripe = ripeNow; arrived = false; lit = new Set();
      for (const t of game.land.ofKind('planter')) if ((stood.get(t.id) ?? t).state.lit) lit.add(t.id);
      wreaths.place(golden); lights.place(shining);
      for (const [key, batch] of soils) batch.place(lists.get(key)!);
      // Covers side by side in a row are one long cloth.
      for (const thing of cloths.values()) {
        const { id, x, z, state } = thing, down = Number(state.turn) === DOWN_ROW;
        if (state.long && Number(state.nth) > 0 && cloths.has(squareOf(thing, -1))) continue;
        let long = 1;
        while (state.long && cloths.has(squareOf(thing, long))) long++;
        const size = down ? `1/${long}` : `${long}/1`, all = covered.get(size) ?? covered.set(size, { at: [], ids: [] }).get(size)!, on = (long - 1) / 2;
        all.at.push(rattle.apply(new THREE.Matrix4().makeTranslation(x + (down ? 0 : on), aboveYou(x, z), z + (down ? on : 0)), id, 'stiff')); all.ids.push(id);
      }
      for (const size of covered.keys()) if (!covers.has(size)) { const [wide, deep] = size.split('/').map(Number), batch = new Batch(shadeCover(wide, deep)); covers.set(size, batch); group.add(batch.group); }
      for (const [size, batch] of covers) { const { at, ids } = covered.get(size) ?? { at: [], ids: [] }; batch.place(at, ids); }
      pour(wetted, now);
      scoop(now, falling);
      empty(now, falling);
      lowers(now);
      reap(now);
      drops.place(falling);
      plants.frame(now, here); mown.clear();
      sweeps.frame(); sows.frame(now);
      const { x, z } = game.position;
      // Only what someone grows. Wild plants are always ripe, and a starlit or golden one shines in its own way.
      glow.place(now, here.filter(p => { const t = game.land.things.get(p.id); return p.stage >= RIPE && t?.kind === 'planter' && !t.state.lit && !t.state.golden; }).map(p => ({ ...p, tall: tallOfRipe(p.crop) })));
      moonshine.place(here.filter(p => p.crop === 'elderberry' && p.stage >= RIPE && Math.hypot(p.x - x, p.z - z) < CLOSE).map(p => new THREE.Matrix4().makeRotationY(turnOf(p.id)).setPosition(p.x, p.y, p.z)));
    },
  };
}

export const farming = {
  // A plot's planters say with `turn` which corner they are.
  shapes: {
    // Drawn below, because they pop up when they are back.
    ...(Object.fromEntries(WILD_KINDS.map(kind => [kind, { look: () => null, draw: () => ({}) }])) as unknown as Record<WildKind, ThingShape>),
    rain_chain: { look: ({ water }) => String(water), draw: look => ({ solid: rainChain(Number(look)) }) },
    planter: {
      look: state => {
        const planter = { state } as Thing, home = homeOf(planter), { left, right } = state, row = state.long ? `${state.long}.${state.nth}` : '', l = hasCorner(planter, 'left'), r = hasCorner(planter, 'right');
        return home ? [home, state.arch ? 1 : 0, state.bed ? Number(state.turn) : '', l ? left ?? '' : '-', r ? right ?? '' : '-', row].join('/') : row || (state.bed ? 'plot' : 'one');
      },
      draw(look) {
        const [home, arch, turn, left, right, row = home!] = look.split('/'), [long, nth] = row.includes('.') ? row.split('.').map(Number) : [];
        if (arch === undefined) return { solid: long ? rowPart(long, nth!) : look === 'plot' ? plotCorner() : planterBox() };
        return framedPlanter({ home: home as HomeId, arch: arch === '1', turn: turn ? Number(turn) : null, row: long ? { long, nth: nth! } : undefined, left: isTrinket(left) ? left : undefined, right: isTrinket(right) ? right : undefined, corners: { left: left !== '-', right: right !== '-' } });
      },
    },
  },
  live,
} satisfies FeatureView;
