// The Wartlock's fight: where its claw will land, its fireballs, and what flies around when something is hit.
import * as THREE from 'three';
import { CHASE, SWINGS } from '../../../rules/features/bosses/alike';
import { actName, GREAT, HUNT, isTucked, LOB, TOAD, type ToadNews, toadLies } from '../../../rules/features/toad';
import { fightOf, type WartlockSound } from '../../fight';
import type { Game } from '../../game';
import { Fire } from '../fire';
import { Batch } from '../ink';
import { tintOfBody } from '../wind/looks';
import { airOf } from '../wind/wind';
import { BlowSparks, HOT, PALE } from './blow-sparks';
import { FlatBall, shed, slivers as pieces, Sparks } from './fireball-looks';
import { elementsOf } from '../../elements';
import { legible, YOU } from '../../legible';
import { actor, moves, whitens } from '../../others';
import { hitLook, hitsOf } from './hit-looks';
import { drivenBy } from './hit-marks';
import { acrossOf } from '../../makings/ways';
import { DazedStars } from './boss-stunned';
import { coresOf } from './cores';
import { burnSpots, burntGround, coolDown, frontOf, type BurntGround } from './burnt-ground';
import { fillMark, landMark, type LandLook } from './land-marks';
import { stretch, stripMesh } from './strip';
import type { FeatureView, Scene } from './scene';
import { PLOPS, shard } from './toad-fall';
import { Settle } from '../settle';
import { hasToad, ToadFigure } from './toad-figure';
import { lastBlow, lingers } from './last-blow';

interface Bit { x: number; y: number; z: number; dx: number; dy: number; dz: number; age: number; life: number; size: number; }
interface Ball { x: number; y: number; z: number; way: number; age: number; /** How far away it comes down. */ far: number; /** From its path to the staff that it left, and how long it takes to get onto its path. */ off: THREE.Vector3; marks: ReturnType<typeof landMark>[]; flat: FlatBall }
/** Burning ground, and what it leaves behind for a moment. */
interface Burn { x: number; z: number; age: number; lasts: number; radius: number; ground: BurntGround; /** Where it eats into the ground, and most flames stand. */ spots: ReturnType<typeof burnSpots> }
/** How much bigger its fireballs are than the ones that people throw, and those of the rain. */
const BIG = 2, SMALL = 1.5, STAFF = 0.72;
/** Its rain grows out of the glow on its staff: a ball swells at the tip for the share `rests` of its way, is as big as it gets at `grown`, and is thrown over by then. */
const SPROUT = { rests: 0.2, grown: 0.55 };
/** The great fire pours out of its staff all at once, `falls` seconds before it bursts, over its whole circle: so many balls on each ring, this far out. */
const POUR = { falls: 0.6, rings: [[1, 0], [5, 0.42], [10, 0.82]] } as const;
/** The ring that a smash sends out along the ground. */
interface Shock { x: number; z: number; radius: number; marks: ReturnType<typeof landMark>[] }
interface Drop { /** How big it gets, and whether it is only a part of the great fire, which burns nothing by itself. */ size: number; over: boolean; x: number; y: number; z: number; from: { x: number; y: number; z: number }; to: [number, number]; age: number; marks: ReturnType<typeof landMark>[]; flat: FlatBall; /** How far it reaches, how long the ground burns, and how full its circle was already when it was thrown. */ radius: number; burns: number; from0: number }
/** How high it flies. */
const FLIES = 0.8;
/** The legs, in the order they come down. */
const ORDER = PLOPS.map((_, i) => i).sort((a, b) => PLOPS[a]! - PLOPS[b]!);
/** Which way it looks as it goes down: at you. */
const FALLS = 0.75;
/** Further away than this it can't be on the screen, in tiles. */
/** The world tells of it in its first moment. This close, in tiles, it is made if it isn't there yet: well before anybody sees it. */
const NEARS = 70;
const SEEN = 40;

/** How far its body reaches from its middle, down where the plants are. */
const WIDE = 1.45;

function live(game: Game): Scene {
  const group = new THREE.Group();
  coresOf(game).bosses.push(() => (toad?.group.visible ? toad.core : null));
  let settle: Settle | null = null;
  let toad: ToadFigure | null = null, news: Extract<ToadNews, { t: 'toad' }> | null = null, heard = 0, at = { x: 0, z: 0, facing: 0 }, clock = 0, clocked = '';
  const fire = new Fire(), splinters = new Sparks(), parts = pieces().map(shape => new Batch(shape, true)), burns = new Map<number, Burn>(), balls = new Map<number, Ball>(), drops: Drop[] = [], shocks: Shock[] = [], shell: Bit[] = [];
  const staffAt = new THREE.Vector3();
  group.add(fire.mesh, ...parts.map(p => p.group));
  let splintering = false;
  const throwOne = (x: number, y: number, z: number, way: number, size: number) => { const flat = new FlatBall(way, size); flat.show(x, y, z, 0); group.add(flat.mesh); return flat; };
  const douse = (flat: FlatBall | undefined) => { if (flat) { group.remove(flat.mesh); flat.dispose(); } };
  let shards: Batch | null = null;
  /** Whether it has hit the ground yet, once it is beaten. */
  let landed = false, plopped = 0;
  /** Seconds since the thump, and how far it moves the picture. */
  let thump = 9;
  const nudge = { x: 0, z: 0 };


  const claw = stripMesh(); claw.renderOrder = -3; group.add(claw);
  /** Where fire comes down. */
  const mark = (look: LandLook, x: number, z: number, radius: number) => { const m = landMark(look, x, z, radius); group.add(m); return [m]; };
  /** Where the smash that is coming will land, and how far its wave will go. */
  let smash: { x: number; z: number; marks: ReturnType<typeof landMark>[] } | null = null;
  const endSmash = () => { if (smash) lift(smash.marks); smash = null; };
  const lift = (marks: ReturnType<typeof landMark>[]) => { for (const m of marks) { group.remove(m); m.material.dispose(); } };
  // What it does to groups: circles that follow everybody, a great fire over it with the ring that it will reach, and the lane that it will run along.
  let circles: ReturnType<typeof landMark>[] = [], great: { marks: ReturnType<typeof landMark>[]; poured: boolean } | null = null;
  const lane = stripMesh(); lane.renderOrder = -3; group.add(lane);
  const endGreat = () => { if (great) lift(great.marks); great = null; };
  const forGroup = (act: string, age: number, seconds: number) => {
    const at = news!.circles ?? [], since = (news!.since ?? 0) + Math.min(0.3, (performance.now() - heard) / 1000);
    while (circles.length < at.length) { const [x, z] = at[circles.length]!; circles.push(...mark('scorch', x, z, LOB.radius)); }
    // Those that were thrown went over to their fireballs already, so what is left here has nobody any more.
    if (!at.length) { if (!news!.circles) { lift(circles); circles = []; } }
    circles.forEach((m, i) => { const to = at[i]; if (!to) return; const share = 1 - Math.exp(-seconds * 20); m.position.x += (to[0] - m.position.x) * share; m.position.z += (to[1] - m.position.z) * share; fillMark(m, since / (LOB.throws + LOB.falls), Math.min(1, since / 0.2), since); });
    if (act === 'great' && age < GREAT.lands + (great ? 0.15 : -0.2)) {
      if (!great) great = { marks: mark('scorch', news!.x, news!.z, GREAT.radius), poured: false };
      if (!great.poured && age >= GREAT.lands - POUR.falls) {
        great.poured = true;
        const { x, z } = news!;
        for (const [many, out] of POUR.rings) for (let i = 0; i < many; i++) { const a = (i / many) * 6.283 + out * 2; pour(x + Math.sin(a) * out * GREAT.radius, z + Math.cos(a) * out * GREAT.radius, { size: BIG, over: true }); }
      }
      for (const m of great.marks) fillMark(m, age / GREAT.lands, Math.min(1, age / 0.3), age);
    } else endGreat();
    lane.visible = act === 'hunt' && age < HUNT.aims + 0.15;
    if (lane.visible) { lane.position.set(at0().x, 0.03, at0().z); lane.rotation.y = at0().facing; stretch(lane, HUNT.long, HUNT.wide, age / HUNT.aims, Math.min(1, age / 0.15), { look: 'charge', age }); }
  };
  const at0 = () => at;
  // The ball that grows on its staff, and the ground around you that it aims at. Both are handed on to the ball that flies.
  let growing: FlatBall | null = null, aimed: ReturnType<typeof landMark>[] = [], spent = false;
  const tipWas = new THREE.Vector3(), tipWay = new THREE.Vector3(), spotOf = new THREE.Vector3();
  /** How close it is to coming down, from 0 to 1. age: since it began to charge. */
  const dueAt = (age: number, far: number) => age / (TOAD.fire.lands + far / TOAD.fire.speed);
  /** age: how far its charge is, or null when it doesn't throw. three: whether it throws three. */
  const charge = (age: number | null, three: boolean, seconds: number) => {
    const { aims, lands, spread, blast } = TOAD.fire;
    if (age === null || age < lands - 0.3) spent = false;
    if (age === null || spent || !toad || !news) { if (growing) { douse(growing); growing = null; } lift(aimed); aimed = []; return; }
    if (!growing) { growing = throwOne(staffAt.x, staffAt.y, staffAt.z, at.facing, 0.1); tipWas.copy(staffAt); }
    // It swells in jolts, and sits still for the moment before it flies. Its flames trail behind the swing.
    const q = Math.min(1, Math.max(0, age - toad.charges) / (aims - 0.15 - toad.charges)), jolts = q < 1 ? 0.1 * Math.sin(age * 38) * q : 0.03 * Math.sin(age * 90);
    growing.grow(BIG * (0.12 + 0.88 * q * (2 - q) + jolts));
    tipWay.lerp(tipWas.subVectors(staffAt, tipWas).multiplyScalar(0.25 / Math.max(seconds, 0.004)).add({ x: 0, y: 1, z: 0 }), 1 - Math.exp(-seconds * 25)); tipWas.copy(staffAt);
    growing.show(staffAt.x, staffAt.y, staffAt.z, 0.4 + age, spotOf.copy(tipWay).normalize());
    growing.tail(Math.min(1, 0.3 + tipWay.length() * 0.12));
    fire.glow({ x: staffAt.x, y: staffAt.y, z: staffAt.z }, 1.2 + 1.6 * q);
    const dx = news.aim[0] - at.x, dz = news.aim[1] - at.z, far = Math.hypot(dx, dz), sides = three ? [-1, 0, 1] : [0], { aims: apart } = news;
    // Its first news come before it has looked at anybody.
    if (far < 2) return;
    const fresh = !aimed.length;
    if (fresh) aimed = sides.flatMap(() => mark('scorch', at.x, at.z, blast));
    const each = aimed.length / sides.length;
    aimed.forEach((m, i) => {
      const a = Math.atan2(dx, dz) + sides[Math.floor(i / each)]! * spread, own = apart?.[Math.floor(i / each)], to = own ? { x: own[0], z: own[1] } : { x: at.x + Math.sin(a) * far, z: at.z + Math.cos(a) * far }, share = fresh ? 1 : 1 - Math.exp(-seconds * 20);
      m.position.x += (to.x - m.position.x) * share; m.position.z += (to.z - m.position.z) * share;
      fillMark(m, dueAt(age, own ? Math.hypot(to.x - at.x, to.z - at.z) : far), Math.min(1, (age - toad!.charges) / 0.2), age);
    });
  };
  /** One that flies takes over the ball on the staff and one of the marks on the ground, so that it all stays one thing. */
  const launch = (m: Extract<ToadNews, { t: 'ball' }>) => {
    toad?.flameAt(staffAt);
    const start = toad ? staffAt : spotOf.set(m.x, FLIES + 1, m.z), flat = growing ?? throwOne(start.x, start.y, start.z, m.way, BIG);
    growing = null; flat.grow(BIG);
    const marks = aimed.length ? aimed.splice(0, 1) : mark('scorch', ...m.to, TOAD.fire.blast);
    for (const one of marks) { one.position.x = m.to[0]; one.position.z = m.to[1]; }
    balls.set(m.id, { x: m.x, y: start.y, z: m.z, way: m.way, age: 0, flat, far: Math.max(0.1, Math.hypot(m.to[0] - m.x, m.to[1] - m.z)), off: new THREE.Vector3(start.x - m.x, start.y - FLIES, start.z - m.z), marks });
    spent = !aimed.length;
  };
  const dropBall = (id: number) => { lift(balls.get(id)?.marks ?? []); douse(balls.get(id)?.flat); balls.delete(id); };
  /** One ball of its rain begins as a spark in the glow of its staff. */
  const pour = (x: number, z: number, { size, over = false, marks = [], radius = 0, burns = 0, from0 = 0 }: { size: number; over?: boolean; marks?: ReturnType<typeof landMark>[]; radius?: number; burns?: number; from0?: number }) => {
    if (toad) toad.flameAt(staffAt); else staffAt.set(x, 3, z);
    const from = { x: staffAt.x, y: staffAt.y, z: staffAt.z };
    drops.push({ ...from, from, to: [x, z], age: 0, flat: throwOne(from.x, from.y, from.z, 0, 0.1), marks, radius, burns, from0, size, over });
  };
  const dropRain = () => { for (const d of drops) { lift(d.marks); douse(d.flat); } drops.length = 0; };
  const quench = ({ ground }: Burn) => { group.remove(ground); ground.material.dispose(); };
  /** The small fires of the rain, which count down so that they never share a number with a big one. */
  let small = 0;
  const light = (id: number, x: number, z: number, age: number, r: number = TOAD.burn.radius, lasts: number = TOAD.burn.lasts) => {
    const old = burns.get(id), spots = burnSpots(r), ground = burntGround(x, z, r, spots);
    if (old) quench(old);
    group.add(ground); burns.set(id, { x, z, age, lasts, radius: r, ground, spots });
    if (age < 0.05) fire.splash(x, z, r);
  };

  /** Pieces of the shell are solid. All else is the same small stuff that flies off when anything is hit (bits.ts). */
  const burst = (kind: 'ember' | 'dust' | 'shard', x: number, y: number, z: number, count: number, fast: number, size = 1) => {
    if (kind !== 'shard') { air.bits?.scatter(kind === 'ember' ? 'fire' : 'dust', x, y, z, count, fast, size); return; }
    for (let i = 0; i < count; i++) {
      const way = (i / count) * 6.283 + Math.random(), speed = fast * (0.6 + Math.random() * 0.7);
      shell.push({ x, y, z, dx: Math.sin(way) * speed, dy: 1.5 + Math.random() * 2.5, dz: Math.cos(way) * speed, age: 0, life: 0.4 + Math.random() * 0.4, size: size * (0.7 + Math.random() * 0.8) });
    }
  };
  // His claws and landings are the same torn air as that of weapons, in his color (view/wind/).
  const air = airOf(game), gust = (x: number, z: number, far: number, lasts = 300) => { const now = performance.now(); air.burst({ body: 'wartlock', x, z, from: 0.6, far, at: now, ends: now + lasts, air: 0.8, things: 0.7 }); };
  const slivers = new BlowSparks();
  group.add(slivers.mesh);
  /** Which way the last blow pushed it, and how far. It only looks so: by the rules it stands its ground. */
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let shove = { x: 0, z: 0, size: 0 };
  const fight = fightOf(game), blows: { m: Extract<ToadNews, { t: 'hit' }>; at: number }[] = [];
  /** Where the last blow went, and whether that was the very last. */
  let went = 0, ends = false;
  const blow = (m: Extract<ToadNews, { t: 'hit' }>) => {
    const heavy = m.big || fight.isHeavy(m.by), who = game.people.get(m.by)?.shown ?? { x: m.x + Math.sin(at.facing), z: m.z + Math.cos(at.facing) }, way = Math.atan2(who.x - m.x, who.z - m.z), x = m.x + Math.sin(way) * 1.45, z = m.z + Math.cos(way) * 1.45;
    went = way + Math.PI;
    fight.struck(m.by, x, z, way + Math.PI, m.blocked, heavy, m.extra);
    fight.harm('boss', m.by, m.did ?? 0, m, m.far === true, m.extra === true, m.from ?? 'swing');
    // A blow that its armor stops only knocks off a few pale chips, and it doesn't flinch.
    if (m.blocked) { burst('dust', x, 0.95, z, 5, 2.2, 0.8); if (!m.far) slivers.throw(x, 1.05, z, way, 4, 0.6, PALE, 2); return; }
    // Only your own blows light it up fully, or it would be white all the time with several people around it.
    toad?.hurt(heavy ? 1.6 : 1, (calm.matches ? 0.2 : 1) * whitens(m.by) * (m.extra ? 0.3 : 1), moves(m.by) && !m.extra); const driven = m.far ? way + Math.PI : drivenBy(way + Math.PI, acrossOf(fight.weaponOf(m.by), fight.swings.get(m.by)?.move ?? 0, fight.swings.get(m.by)?.turned)); if (moves(m.by) && !m.extra) shove = { x: Math.sin(driven), z: Math.cos(driven), size: heavy ? 0.5 : 0.32 };
    const mine = m.by === game.you;
    // A fireball brings its own sparks.
    if (hitLook.now === 'star') { burst('ember', x, 1.1, z, heavy ? 12 : 6, 3.6, 1.1); burst('dust', x, 0.8, z, heavy ? 10 : 5, 3, 1.1); if (!m.far) slivers.throw(x, 1.1, z, way, (heavy ? 34 : 20) * (mine ? 1 : 0.4), (heavy ? 1.35 : 1) * (mine ? 1 : 0.75), HOT); }
    else hitsOf(game).onBoss(fight, m, { x, y: 1.1, z }, way + Math.PI, heavy, elementsOf(game).edges.get(m.by), who);
  };
  /** What it mumbles in its shell, written in the air above it. */
  const words = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false }));
  words.visible = false; words.renderOrder = 6; words.rotation.set(-0.7, 0.733, 0, 'YXZ'); group.add(words);
  const write = (text: string) => {
    const c = document.createElement('canvas'), pen = c.getContext('2d')!; c.width = 512; c.height = 128;
    pen.font = '800 76px Nunito, sans-serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.lineJoin = 'round';
    pen.lineWidth = 18; pen.strokeStyle = '#1c2340'; pen.strokeText(text, 256, 64); pen.fillStyle = '#fff8e4'; pen.fillText(text, 256, 64);
    const paint = words.material as THREE.MeshBasicMaterial; paint.map?.dispose(); paint.map = new THREE.CanvasTexture(c); paint.map.colorSpace = THREE.SRGBColorSpace; paint.needsUpdate = true;
  };
  const MUMBLES = ['Grrmbl…', 'Hrrmpf!', 'Mrrrgh…'];
  /** The last of its acts that was shown, and whether it has burst out of its shell. */
  let shown = '', mumbled = 0, burstOut = false;
  /** What it does, for the ear. Several of the same at once make one sound. */
  const heardAt = new Map<string, number>(), sounds = (sound: WartlockSound, x: number, z: number) => { const now = performance.now(); if (now - (heardAt.get(sound) ?? -1e9) < 70) return; heardAt.set(sound, now); fight.note({ t: 'wartlock', sound, x, z }); };
  /** What drifts off it while it is stunned. */
  const dazed = new DazedStars(); group.add(dazed.mesh);
  /** What the world last said of it, while it is far away and its shapes are still being made. */
  let waits: Extract<ToadNews, { t: 'toad' }> | null = null;
  const leave = () => { waits = null; dazed.clear(); charge(null, false, 0); lift(circles); circles = []; endGreat(); lane.visible = false; nudge.x = nudge.z = 0; thump = 9; if (toad) group.remove(toad.group); toad = null; news = null; endSmash(); fight.boss = null; shown = ''; words.visible = false; blows.length = 0; };
  const place = (batch: Batch, list: THREE.Matrix4[]) => { if (!batch.group.parent) group.add(batch.group); batch.place(list); };
  const matrix = (x: number, y: number, z: number, way: number, size: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), way), new THREE.Vector3().setScalar(size));

  return {
    group, nudge,
    get walkers() { return toad?.group.visible ? [{ x: at.x, z: at.z, r: WIDE }] : []; },
    welcome() { leave(); for (const id of [...balls.keys()]) dropBall(id); dropRain(); for (const s of shocks) lift(s.marks); shocks.length = 0; for (const b of burns.values()) quench(b); burns.clear(); },
    news(message) {
      const m = message as ToadNews;
      switch (m.t) {
        case 'toad':
          if (!toad && !hasToad() && Math.hypot(m.x - game.position.x, m.z - game.position.z) > NEARS) { waits = m; break; }
          waits = null;
          if (!toad) { toad = new ToadFigure(); settle = new Settle(toad.group, false); group.add(toad.group); at = { x: m.x, z: m.z, facing: m.facing }; burst('dust', m.x, 0.2, m.z, 18, 2.6, 1.6); }
          news = m; heard = performance.now();
          break;
        case 'gone': if (news && actName(news.act) !== 'beaten') { burst('dust', news.x, 0.5, news.z, 26, 3, 2); burst('ember', news.x, 0.8, news.z, 14, 2.4); } leave(); break;
        case 'ball': launch(m); sounds('throws', m.x, m.z); break;
        case 'burst': sounds('bursts', m.x, m.z); splinters.burst(m.x, 0.7, m.z, balls.get(m.id)?.way ?? 0, BIG); dropBall(m.id); light(m.id, m.x, m.z, 0); fire.wink({ x: m.x, y: 0.6, z: m.z }, 2.2); burst('dust', m.x, 0.2, m.z, 12, 3.6, 1.5);
          if (m.hit) fire.wrap(() => game.people.get(m.hit)?.shown ?? null);
          break;
        case 'burn': light(m.id, m.x, m.z, TOAD.burn.lasts - m.left); break;
        case 'drop': {
          const r = m.r ?? TOAD.rain.radius;
          // One for everyone takes over the circle that followed its person.
          const own = m.r ? circles.map((c, i) => ({ i, off: Math.hypot(c.position.x - m.x, c.position.z - m.z) })).sort((a, b) => a.off - b.off)[0] : undefined, took = own ? circles.splice(own.i, 1) : null;
          for (const c of took ?? []) { c.position.x = m.x; c.position.z = m.z; }
          sounds('pours', at.x, at.z); pour(m.x, m.z, { size: m.r ? BIG : SMALL, marks: took ?? mark('scorch', m.x, m.z, r), radius: r, burns: m.burns ?? TOAD.rain.burns, from0: took ? LOB.throws / (LOB.throws + LOB.falls) : 0 });
          break;
        }
        case 'calm': for (const d of drops) fire.wink(d, 0.8); dropRain(); break;
        case 'out': dropRain(); for (const id of [...balls.keys()]) dropBall(id); for (const b of burns.values()) b.age = Math.max(b.age, b.lasts - 0.4); for (const s of shocks) lift(s.marks); shocks.length = 0; break;
        case 'quenched': sounds('quenched', m.x, m.z); endGreat(); for (const d of drops) fire.wink(d, 0.8); dropRain(); burst('dust', m.x, 2.6, m.z, 26, 3, 2.2); burst('ember', m.x, 2.8, m.z, 22, 4, 1.5); gust(m.x, m.z, 3.4); break;
        case 'land':
          if (actName(m.act) === 'great') { sounds('great', m.x, m.z); endGreat(); fire.splash(m.x, m.z, GREAT.radius); fire.wink({ x: m.x, y: 1, z: m.z }, 5); burst('ember', m.x, 0.6, m.z, 60, 9, 2); burst('dust', m.x, 0.2, m.z, 40, 8, 2.4); gust(m.x, m.z, GREAT.radius, 450); thump = 0; break; }
          sounds(actName(m.act) === 'smash' ? 'smash' : 'claw', m.x, m.z);
          if (actName(m.act) === 'smash') { gust(m.x, m.z, TOAD.smash.radius); burst('dust', m.x, 0.15, m.z, 22, 3.4, 1.7); shocks.push({ x: m.x, z: m.z, radius: TOAD.smash.radius, marks: mark('front', m.x, m.z, TOAD.smash.radius) }); }
          else if (actName(m.act) === 'swing') { air.sweep({ x: m.x, z: m.z, y: 0.7, dir: at.facing, arc: CHASE.arc, far: SWINGS.wartlock.reach, deep: 0.55, back: toad?.swungBack ?? false, tint: tintOfBody('wartlock', 'fire') }, performance.now()); const tip = { x: m.x + Math.sin(at.facing) * 2.4, z: m.z + Math.cos(at.facing) * 2.4 }; burst('dust', tip.x, 0.15, tip.z, 7, 2.6, 1.2); }
          else air.sweep({ x: m.x, z: m.z, y: 0.7, dir: at.facing, arc: TOAD.slash.arc, far: TOAD.slash.radius, deep: 0.5, back: !(news !== null && actName(news.act) === 'double' && news.age > (TOAD.double.lands[0] + TOAD.double.lands[1]) / 2), tint: tintOfBody('wartlock', 'fire') }, performance.now());
          break;
        // It shows when the fist or blade gets there, which is a moment after the server decided.
        case 'hit': blows.push({ m, at: performance.now() + fight.untilContact(m.by, performance.now()) }); break;
        // Bits of its shell fly off as it cracks.
        case 'beaten': landed = false; plopped = 0; ends = true; burst('shard', m.x, 1.9, m.z, 7, 1.7); break;
      }
    },
    frame(now, elapsed) {
      if (waits && (hasToad() || Math.hypot(waits.x - game.position.x, waits.z - game.position.z) < NEARS)) this.news!(waits);
      const seconds = Math.min(elapsed, 100) / 1000;
      claw.visible = false;
      // It lives in one place, so most of the time nobody sees it.
      const seen = toad !== null && news !== null && Math.hypot(news.x - game.position.x, news.z - game.position.z) < SEEN;
      if (toad) toad.group.visible = seen;
      if (!seen) fight.boss = null;
      if (toad && news && seen) {
        const act = actName(news.act), told = news.age + Math.min(0.3, (now - heard) / 1000);
        // Its own clock, as in bosses.ts: when the picture goes on after a hit, it catches up instead of jumping ahead.
        if (!fight.frozen) clock += seconds;
        if (act !== clocked || Math.abs(told - clock) > 0.3) { clocked = act; clock = told; } else if (!fight.frozen) clock += (told - clock) * Math.min(1, seconds * 7);
        const age = act === 'beaten' ? lingers(clock) : clock, share = 1 - Math.exp(-seconds * (act === 'dash' || act === 'hunt' ? 22 : 12)), was = { ...at };
        at.x += (news.x - at.x) * share; at.z += (news.z - at.z) * share;
        // Beaten, it staggers round to you, so that you see its face and the cracks above it.
        const facing = act === 'beaten' ? FALLS : news.facing;
        at.facing += Math.atan2(Math.sin(facing - at.facing), Math.cos(facing - at.facing)) * (act === 'beaten' ? 1 - Math.exp(-seconds * 3) : share);
        if (act === 'beaten') {
          // The thump: dust all around it, and the picture shakes a little. Then each leg comes down with a puff of its own.
          if (!landed && age >= TOAD.falls) {
            landed = true; thump = 0; fight.dropped(at.x, at.z, 1);
            for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; burst('dust', at.x + Math.sin(a) * 1.25, 0.15, at.z + Math.cos(a) * 1.25, 3, 2.2, 1.9); }
            gust(at.x, at.z, 2.7);
          }
          for (; plopped < ORDER.length && age >= TOAD.falls + PLOPS[ORDER[plopped]!]!; plopped++) {
            const leg = ORDER[plopped]!, a = at.facing + (leg < 3 ? -1 : 1) * [1.1, 1.57, 2.05][leg % 3]!, x = at.x + Math.sin(a) * 1.6, z = at.z + Math.cos(a) * 1.75;
            burst('dust', x, 0.12, z, 6, 1.2, 1.4); fight.dropped(x, z, 0.3);
          }
        }
        thump += seconds;
        const push = calm.matches || thump > 0.5 || Math.hypot(game.position.x - at.x, game.position.z - at.z) > 14 ? 0 : 0.16 * Math.exp(-thump * 9) * Math.cos(thump * 38);
        nudge.x = nudge.z = push * 0.7;
        fight.boss = act === 'beaten' ? null : { name: 'wartlock', x: at.x, z: at.z, radius: TOAD.radius, resting: isTucked(act), act };
        while (blows[0] && blows[0].at <= now) { const { m } = blows.shift()!; actor(m.by); blow(m); actor(null); }
        if (ends && !blows.length) { ends = false; if (act === 'beaten' && clock < 0.6) { shove = { x: Math.sin(went), z: Math.cos(went), size: 0.75 }; lastBlow(fight, air.bits, 'dust', at.x, at.z, 1.1, went, calm.matches); } }
        // The picture holds still for a moment when a blow lands, and it only trembles.
        if (!fight.frozen) shove.size *= Math.exp(-seconds * 9);
        const shake = fight.frozen ? 0.05 * Math.sin(now * 0.4) : 0;
        toad.group.position.set(at.x + shove.x * shove.size + shake, 0, at.z + shove.z * shove.size); toad.group.rotation.y = at.facing;
        if (act !== shown) {
          if (act === 'grumble') { fight.note({ t: 'grumble', x: at.x, z: at.z }); write(MUMBLES[mumbled++ % MUMBLES.length]!); burst('dust', at.x, 0.1, at.z, 10, 1.6, 1.2); }
          if (act === 'dash' || act === 'hunt') sounds('rush', at.x, at.z);
          if (act === 'fire' || act === 'great') sounds('gathers', at.x, at.z);
          if (act === 'rise') burstOut = age > TOAD.rise.bursts + 0.3;
          shown = act;
        }
        if (act === 'rise') {
          if (age < TOAD.rise.bursts) { if (Math.random() < seconds * 30) burst('dust', at.x, 0.1, at.z, 2, 2, 1.3); }
          else if (!burstOut) {
            burstOut = true; fight.note({ t: 'roar', x: at.x, z: at.z });
            burst('dust', at.x, 0.2, at.z, 34, 4.6, 2.1); burst('ember', at.x, 1.4, at.z, 26, 4, 1.7);
            gust(at.x, at.z, 4.6, 420);
          }
        }
        words.visible = act === 'grumble' && age < TOAD.grumble.lasts;
        if (words.visible) { const t = age / TOAD.grumble.lasts, paint = words.material as THREE.MeshBasicMaterial; words.position.set(at.x, 2.5 + t * 0.5, at.z); words.scale.setScalar(Math.min(1, 0.5 + t * 4)); paint.opacity = Math.min(1, (1 - t) * 4); }
        toad.shine(elapsed); toad.wears(act === 'beaten' ? undefined : elementsOf(game).wears.get(0), now);
        dazed.frame(toad.crown, act === 'dizzy' ? age : null, toadLies(), now);
        if (!fight.frozen) { const walks = act === 'walk' || act === 'dash' || act === 'double' || act === 'hunt' || act === 'chase' || act === 'swing' ? Math.hypot(at.x - was.x, at.z - was.z) : 0, { pose } = toad; settle!.pose(act, age * 1000, 34, seconds, () => pose.call(toad, act, age, walks, seconds)); }
        if (smash && (act !== 'smash' || age >= TOAD.smash.lands)) endSmash();
        if (act === 'smash' && age < TOAD.smash.lands) {
          const { radius, lands } = TOAD.smash, { reach } = TOAD.shock, [x, z] = news.aim;
          if (!smash) { smash = { x, z, marks: [landMark('smash', x, z, radius), landMark('outer', x, z, reach, { from: radius })] }; group.add(...smash.marks); }
          for (const m of smash.marks) { m.position.set(x, 0.06, z); fillMark(m, age / lands, Math.min(1, age / 0.15), age); }
        }
        if ((act === 'dash' && age > TOAD.dash.aims) || (act === 'hunt' && age > HUNT.aims)) { if (Math.random() < seconds * 45) burst('dust', at.x, 0.15, at.z, 2, 1.6, 1.5); }
        // How far the sweep that is coming has got, from 0 to 1. The second of two starts as soon as the first is over.
        const [one, two] = TOAD.double.lands, second = act === 'double' && age >= one + 0.1, coming = act === 'slash' ? age / TOAD.slash.lands : act !== 'double' ? 1 : age < one ? age / one : age < one + 0.1 ? 1 : (age - one - 0.1) / (two - one - 0.1);
        claw.visible = false;
        if (coming < 1) { claw.visible = coming > 0.02; claw.position.set(at.x, 0.03, at.z); claw.rotation.y = at.facing; stretch(claw, TOAD.slash.radius, 0, coming, Math.min(1, coming * 5), { look: 'claw', arc: TOAD.slash.arc, side: second ? 1 : -1 }); }
        // For all that rains out of it the staff only glows: its flame stays small, and its light grows. Blows at the Wartlock take the glow of the great fire down.
        const wells = act === 'rain' ? Math.min(1, age / TOAD.rain.starts) * Math.min(1, Math.max(0, TOAD.rain.starts + TOAD.rain.pours + TOAD.rain.ends - age) / TOAD.rain.ends) : act === 'lob' ? Math.min(1, (news.since ?? age) / LOB.throws) : act === 'great' ? Math.min(1, age / GREAT.lands) * (news.left ?? 1) : 0;
        fire.hold(toad.flameAt(staffAt), seconds, STAFF * toad.fire * (act === 'great' ? 0.5 + 0.5 * (news.left ?? 1) : 1));
        if (wells) fire.glow({ x: staffAt.x, y: staffAt.y, z: staffAt.z }, 1.8 * wells);
        forGroup(act, age, seconds);
        // The news of a ball can be a little late, and until then it stays on the staff.
        charge(act === 'fire' && age < TOAD.fire.lands + 0.25 ? age : null, news.health * 2 <= news.full, seconds);
        if (act === 'fire' && age < TOAD.fire.lands + 0.3 && Math.random() < seconds * 26) { const p = toad.flameAt(new THREE.Vector3()), a = Math.random() * 6.28; air.bits?.scatter('fire', p.x + Math.sin(a) * 0.7, p.y, p.z + Math.cos(a) * 0.7, 1, 1.2, 0.8); }
      }

      for (const [id, ball] of balls) {
        const from = { x: ball.x, y: ball.y, z: ball.z };
        ball.age += seconds;
        ball.x += Math.sin(ball.way) * TOAD.fire.speed * seconds; ball.z += Math.cos(ball.way) * TOAD.fire.speed * seconds;
        if (ball.age > 3) { dropBall(id); continue; }
        // It leaves the staff up high and comes down to where people are.
        const { off } = ball, still = Math.max(0, 1 - ball.age / 0.22) ** 2, x = ball.x + off.x * still, z = ball.z + off.z * still;
        ball.y = FLIES + off.y * still;
        fillMark(ball.marks[0]!, dueAt(TOAD.fire.lands + ball.age, ball.far), 1, TOAD.fire.lands + ball.age);
        const dir = new THREE.Vector3(ball.x - from.x, ball.y - from.y, ball.z - from.z).normalize();
        ball.flat.show(x, ball.y, z, 0.4 + ball.age, dir.lengthSq() ? dir : undefined); fire.glow({ x, y: ball.y, z }, 1.8); shed(fire, { x, y: ball.y, z }, dir, TOAD.fire.speed, seconds, BIG);
      }
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i]!, t = (d.age += seconds) / TOAD.rain.falls, was = { x: d.x, y: d.y, z: d.z };
        // It swells at the tip of the staff, wherever that swings, and then goes up out of it and down on its spot.
        const goes = Math.max(0, (t - SPROUT.rests) / (1 - SPROUT.rests)), grown = Math.min(1, t / SPROUT.grown);
        if (!goes && toad?.group.visible) d.from = { ...toad.flameAt(spotOf) };
        d.x = d.from.x + (d.to[0] - d.from.x) * goes; d.z = d.from.z + (d.to[1] - d.from.z) * goes; d.y = d.from.y * (1 - goes) + 0.2 * goes + 7 * goes * (1 - goes);
        if (d.marks[0]) fillMark(d.marks[0], d.from0 + (1 - d.from0) * t, d.from0 ? 1 : Math.min(1, d.age / 0.1), d.age);
        if (t < 1) {
          const dir = new THREE.Vector3(d.x - was.x, d.y - was.y, d.z - was.z), long = dir.length(); dir.normalize();
          d.flat.grow(d.size * (0.12 + 0.88 * grown * (2 - grown)));
          d.flat.show(d.x, d.y, d.z, d.age, goes && long ? dir : { x: 0, y: 1, z: 0 }); if (!d.over) fire.glow(d, 0.9 * grown); if (goes) shed(fire, d, dir, long / Math.max(seconds, 0.001), seconds * 0.5, SMALL);
          continue;
        }
        if (d.over) { douse(d.flat); drops.splice(i, 1); continue; }
        sounds('bursts', d.to[0], d.to[1]); splinters.burst(d.to[0], 0.3, d.to[1], 0, d.from0 ? BIG : SMALL); douse(d.flat);
        fire.wink({ x: d.to[0], y: 0.3, z: d.to[1] }, 1.4); light(--small, d.to[0], d.to[1], 0, d.radius * 0.8, d.burns);
        lift(d.marks); drops.splice(i, 1);
      }
      for (let i = shocks.length - 1; i >= 0; i--) {
        const s = shocks[i]!, { reach, speed } = TOAD.shock, gone = (s.radius += speed * seconds) - reach;
        if (gone > 0.5) { lift(s.marks); shocks.splice(i, 1); continue; }
        fillMark(s.marks[0]!, 1, Math.min(1, 1 - gone / 0.5), 0, Math.min(reach, s.radius));
        // Earth thrown up along the front.
        if (gone < 0) for (let n = Math.ceil(seconds * 130); n > 0; n--) { const a = Math.random() * 6.283; air.bits?.scatter('dust', s.x + Math.sin(a) * s.radius, 0.1, s.z + Math.cos(a) * s.radius, 1, 1.6, 1.4); }
      }
      const you = legible.you ? game.me?.shown : null, me = you && { x: you.x, z: you.z, low: YOU.flames };
      for (const [id, b] of burns) {
        const left = 1 - (b.age += seconds) / b.lasts;
        if (!coolDown(b.ground, b.age, b.lasts)) { quench(b); burns.delete(id); continue; }
        if (left > 0) fire.ground(b.x, b.z, b.radius, frontOf(b.age, b.radius), seconds, Math.min(1, left * 4), b.spots, Math.max(0, 1 - b.age / Math.min(0.9, b.lasts * 0.5)), me);
      }
      fire.update(seconds);
      const flown = splinters.step(seconds), some = flown.some(p => p.length > 0);
      if (some || splintering) parts.forEach((p, i) => { p.place(flown[i]!); p.group.children[1]!.visible = p.group.children[2]!.visible = false; }); // They shine, so they have no line and cast no shadow.
      splintering = some;

      const flying: THREE.Matrix4[] = [];
      for (let i = shell.length - 1; i >= 0; i--) {
        const b = shell[i]!;
        b.age += seconds; b.dy -= 8 * seconds; b.x += b.dx * seconds; b.z += b.dz * seconds; b.y = Math.max(0.05, b.y + b.dy * seconds);
        if (b.age > b.life) { shell.splice(i, 1); continue; }
        flying.push(matrix(b.x, b.y, b.z, b.age * 9, Math.max(0.01, 1 - b.age / b.life) * b.size));
      }
      if (flying.length || shards) place(shards ??= new Batch(shard()), flying);

      slivers.frame(seconds);
    },
  };
}

export const toad = { live } satisfies FeatureView;
