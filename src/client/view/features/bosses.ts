// The fight with the Seamantis: her silk before it, where she will hit, and everything that flies and falls around her.
import * as THREE from 'three';
import type { BossNews } from '../../../rules/features/bosses';
import { ahead, cross, type Spot } from '../../../rules/features/bosses/marks';
import { MANTIS } from '../../../rules/features/bosses/seamantis';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { explorer, JOINTS, outfitOf } from '../explorer';
import { Batch } from '../ink';
import { COLORS } from '../palette';
import { join, put } from '../shapes';
import { BlowSparks, HOT, PALE } from './blow-sparks';
import { flat, Marks } from './boss-marks';
import type { FeatureView, Scene } from './scene';
import { button, needle, SeamantisFigure } from './seamantis-figure';
import { scrap, SilkFigure } from './seamantis-silk';
import { ember } from './toad-figure';

const { golds, stones } = COLORS;
type Boss = Extract<BossNews, { t: 'boss' }>;
type Hit = Extract<BossNews, { t: 'hit' }>;
interface Bit { x: number; y: number; z: number; dx: number; dy: number; dz: number; age: number; life: number; size: number; kind: 'ember' | 'dust' | 'silk' | 'petal' }
interface Seam { from: Spot; way: number; at: number; shown: number }
interface Thread { a: number; b: number; button: Spot | null; left: number }
interface Shade extends Spot { facing: number; age: number; swing: number }

/** How wide she is down where the plants are, and how far out and how high a blow lands on her. */
const WIDE = 1.3, OUT = 1.05, HIGH_UP = 1.2;
/** The silk bursts this long after she has begun to move in it, in seconds. */
const BURSTS = 0.35, SEEN = 40;
const painted = (shape: THREE.BufferGeometry, color: number) => { const c = shape.getAttribute('color'), to = new THREE.Color(color); for (let i = 0; i < c.count; i++) c.setXYZ(i, to.r, to.g, to.b); return shape; };
/** Someone's shadow that stands up: the shape of a player, all dark but for pale eyes. */
function shadeShape() {
  const dark = { cloak: 0x4a3c66, rim: 0x5d4d7c, scarf: 0x3f3358, ends: 0x3f3358, skin: 0x332a4a, eye: 0xf3e4ff, blush: 0x332a4a, nose: 0x332a4a, hood: outfitOf(0).hood } as const, parts = explorer(dark);
  return join((['left', 'right', 'body', 'armL', 'armR', 'head'] as const).map(name => put(parts[name], JOINTS[name]))).scale(0.031, 0.031, 0.031);
}
/** How high each jump goes, in tiles. */
const HIGH: Record<string, number> = { pounce: 4.3, hop: 1.6 };

function live(game: Game): Scene {
  const group = new THREE.Group(), marks = new Marks(), sparks = new BlowSparks(), fight = fightOf(game), calm = matchMedia('(prefers-reduced-motion: reduce)'), nudge = { x: 0, z: 0 };
  group.add(marks.group, sparks.mesh);
  let figure: SeamantisFigure | null = null, silk: SilkFigure | null = null, open = false, news: Boss | null = null, heard = 0, at = { x: 0, z: 0, facing: 0 }, clock = 0, clocked = '';
  // News comes ten times a second. In between it goes from where it was said to be last to where it is now, at an even speed.
  let before = { x: 0, z: 0, facing: 0 }, gap = 100;
  let shove = { x: 0, z: 0, size: 0 }, thump = 9, hard = 0, fell = false, shown = '';
  const nearest = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
  const between = (now: number) => { const t = Math.min(1, (now - heard) / gap), to = news ?? before; return { x: before.x + (to.x - before.x) * t, z: before.z + (to.z - before.z) * t, facing: before.facing + nearest(to.facing - before.facing) * t }; };
  const bits: Bit[] = [], waves: { mesh: THREE.Mesh; age: number; size: number; lasts: number }[] = [], seams: Seam[] = [], needles: (Spot & { age: number; turn: number })[] = [], blows: { m: Hit; at: number }[] = [];
  let thread: Thread | null = null, tied = 0, shade: Shade | null = null, shadeAt: Shade | null = null, shadeHurt = 9;

  // Its shadow on the ground while it is up in the air.
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), flat(0x3a2c4a, 0.35)); shadow.visible = false; shadow.renderOrder = -1; group.add(shadow);

  const batches = new Map<string, Batch>();
  /** Draws all copies of one shape, which is only made once there is something to draw. */
  const place = (name: string, make: () => THREE.BufferGeometry, list: THREE.Matrix4[], bright = false) => {
    let batch = batches.get(name);
    if (!batch) { if (!list.length) return; batches.set(name, batch = new Batch(make(), bright)); group.add(batch.group); }
    batch.place(list);
  };
  const matrix = (x: number, y: number, z: number, way: number, size: number | [number, number, number], lean = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, way, 0, 'YXZ')), typeof size === 'number' ? new THREE.Vector3().setScalar(size) : new THREE.Vector3(...size));
  const burst = (kind: Bit['kind'], x: number, y: number, z: number, count: number, fast: number, size = 1) => {
    for (let i = 0; i < count; i++) {
      const way = (i / count) * 6.283 + Math.random(), speed = fast * (0.6 + Math.random() * 0.7);
      bits.push({ kind, x, y, z, dx: Math.sin(way) * speed, dy: 1.5 + Math.random() * 2.5, dz: Math.cos(way) * speed, age: 0, life: (kind === 'silk' ? 0.8 : 0.4) + Math.random() * 0.4, size: size * (0.7 + Math.random() * 0.8) });
    }
  };
  const roundShape = new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), sweep = (from: number, arc: number) => new THREE.RingGeometry(from, 1, 40, 1, Math.PI / 2 - arc, arc * 2).rotateX(Math.PI / 2);
  const swatSweep = sweep(0.62, MANTIS.swat.arc), shadeSweep = sweep(0.5, MANTIS.shade.arc), sliceSweeps = [sweep(0.6, MANTIS.slash.arc[0]), sweep(0.55, MANTIS.slash.arc[2])];
  const wave = (shape: THREE.BufferGeometry, color: number, x: number, y: number, z: number, size: number, turn = 0, lasts = 0.28) => {
    const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
    mesh.position.set(x, y, z); mesh.rotation.y = turn; mesh.renderOrder = 3; group.add(mesh); waves.push({ mesh, age: 0, size, lasts });
  };
  /** The two cuts of the scissors: a thin bright sliver along each line. */
  const cutShape = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.09, 0, 0.45, -0.09, 0, 0.45, 0.09, 0, 0.45, 0, 0, 1, -0.09, 0, 0.45], 3));
  const shake = (strong: number) => { thump = 0; hard = strong; };

  // ---- The red thread ----
  const cord = (color: number, order: number) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color })); m.renderOrder = order; m.visible = false; m.frustumCulled = false; group.add(m); return m; };
  const line = cord(0xe23a42, 0), edge = cord(0x5d1c2e, 0), RED = new THREE.Color(0xe23a42), GOLD = new THREE.Color(golds[2]), RED_EDGE = new THREE.Color(0x5d1c2e), GOLD_EDGE = new THREE.Color(0x8a5a1c);
  (edge.material as THREE.MeshBasicMaterial).side = THREE.BackSide;
  const personAt = (id: number) => game.people.get(id)?.shown ?? null;
  const ends = (): [THREE.Vector3, THREE.Vector3] | null => {
    if (!thread) return null;
    const a = personAt(thread.a), b = thread.b ? personAt(thread.b) : thread.button;
    return a && b ? [new THREE.Vector3(a.x, 0.52, a.z), new THREE.Vector3(b.x, thread.b ? 0.52 : 0.26, b.z)] : null;
  };
  /** Whether her scissors will cut it where it is now. */
  const caught = (a: Spot, b: Spot) => [...marks.all.values()].some(m => m.look === 'stitch' && m.off < 0 && m.mark.shape === 'lane' && cross(a, b, at, ahead(at, at.facing + m.mark.way, m.mark.long)));

  const clear = () => {
    if (figure) group.remove(figure.group);
    if (silk) group.remove(silk.group);
    if (fight.boss?.name === 'seamantis') fight.boss = null;
    figure = null; silk = null; open = false; news = null; shown = ''; thread = shade = shadeAt = null; blows.length = seams.length = needles.length = 0; marks.clear();
    shadow.visible = false;
    nudge.x = nudge.z = 0; thump = 9; line.visible = edge.visible = false;
  };
  const blow = (m: Hit) => {
    if (!news) return;
    const out = OUT, high = HIGH_UP, heavy = m.big || fight.isHeavy(m.by), who = personAt(m.by) ?? { x: m.x + Math.sin(at.facing), z: m.z + Math.cos(at.facing) }, way = Math.atan2(who.x - at.x, who.z - at.z), x = at.x + Math.sin(way) * out, z = at.z + Math.cos(way) * out, mine = m.by === game.you;
    fight.struck(m.by, x, z, way + Math.PI, m.blocked, heavy);
    if (!open) { silk?.hurt(0.8, 0); burst('silk', x, high, z, 3, 1.6, 0.7); fight.note({ t: 'boss', sound: 'soft', x, z }); return; }
    if (m.blocked) { burst('dust', x, high, z, 5, 2.2, 0.8); if (!m.far) sparks.throw(x, high, z, way, 7, 0.6, PALE); return; }
    // Only your own blows light it up fully, or it would be white all the time with several people around it.
    figure?.hurt(heavy ? 1.6 : 1, calm.matches ? 0.2 : mine ? 1 : 0.25); shove = { x: -Math.sin(way), z: -Math.cos(way), size: heavy ? 0.45 : 0.28 };
    burst('petal', x, high, z, heavy ? 10 : 5, 3, 1.1); burst('ember', x, high, z, heavy ? 8 : 4, 3.4, 1);
    if (!m.far) sparks.throw(x, high, z, way, (heavy ? 34 : 20) * (mine ? 1 : 0.4), (heavy ? 1.35 : 1) * (mine ? 1 : 0.75), HOT);
  };

  const did = ({ what, x, z, way = 0 }: Extract<BossNews, { t: 'did' }>) => {
    const note = (sound: string) => fight.note({ t: 'boss', sound, x, z });
    switch (what) {
      case 'jump': note('leap'); burst('dust', x, 0.12, z, 22, 3.2, 1.7); wave(roundShape, stones[4], x, 0.1, z, 2.2); break;
      case 'slice': case 'sweep': { const n = what === 'sweep' ? 2 : 0; wave(sliceSweeps[n ? 1 : 0]!, 0xfff8ee, x, 0.85, z, MANTIS.slash.radius[n]!, at.facing, n ? 0.4 : 0.3); note('swoosh'); if (n) { burst('petal', x, 0.9, z, 14, 3.4, 1.2); burst('dust', x, 0.15, z, 14, 3, 1.4); } break; }
      case 'pounce': shake(0.18); note('thud'); note('snip'); burst('dust', x, 0.15, z, 26, 4, 1.8); burst('petal', x, 0.6, z, 14, 3, 1.3); wave(roundShape, 0xfff8ee, x, 0.1, z, MANTIS.pounce.radius + 0.4, 0, 0.32); break;
      case 'hop': note('swoosh'); burst('petal', x, 0.5, z, 7, 2, 1.1); burst('dust', x, 0.12, z, 8, 2, 1.2); break;
      case 'swat': wave(swatSweep, 0xfff8ee, x, 0.8, z, MANTIS.swat.radius, at.facing); note('swoosh'); break;
      case 'snip': {
        note('snip');
        const side = news?.more.side === -1 ? -1 : 1;
        for (const w of [at.facing, at.facing + side * MANTIS.snip.apart]) wave(cutShape, 0xfff8ee, x + Math.sin(w) * 0.9, 0.5, z + Math.cos(w) * 0.9, MANTIS.snip.long - 0.9, w, 0.24);
        break;
      }
      case 'seam': seams.push({ from: { x, z }, way, at: MANTIS.sew.from, shown: MANTIS.sew.from }); note('stitch'); break;
      case 'tie': tied = 0; note('thread'); break;
      case 'jam': note('jam'); shake(0.08); burst('ember', at.x + Math.sin(at.facing) * 1.8, 1.4, at.z + Math.cos(at.facing) * 1.8, 16, 3, 1.4); break;
      case 'untied': note('untied'); break;
      case 'shade': note('shade'); burst('dust', x, 0.3, z, 14, 1.8, 1.3); break;
      case 'slash': wave(shadeSweep, 0xcdb4ec, x, 0.6, z, MANTIS.shade.reach, way); note('swoosh'); break;
      case 'shadehit': shadeHurt = 0; note('soft'); sparks.throw(x, 0.8, z, Math.random() * 6, 12, 0.7, PALE); break;
      case 'faded': burst('dust', x, 0.6, z, 20, 2.2, 1.4); note('untied'); break;
    }
  };

  return {
    group, nudge,
    get walkers() {
      const all = (figure?.group.visible || silk?.group.visible) && news ? [{ x: at.x, z: at.z, r: WIDE }] : [];
      return shadeAt ? [...all, { x: shadeAt.x, z: shadeAt.z, r: 0.35 }] : all;
    },
    welcome() { clear(); },
    news(message) {
      const m = message as BossNews;
      switch (m.t) {
        case 'boss': {
          if (!figure) { clear(); figure = new SeamantisFigure(); group.add(figure.group); at = { x: m.x, z: m.z, facing: m.facing }; before = { ...at }; gap = 100; } else if (news) { before = between(performance.now()); gap = Math.min(150, Math.max(60, gap + (performance.now() - heard - gap) * 0.2)); }
          news = m; heard = performance.now();
          if (m.act === 'silk') { open = false; if (!silk) { silk = new SilkFigure(); group.add(silk.group); } } else if (m.act !== 'rise') open = true;
          thread = (m.more.thread ?? null) as Thread | null; if (thread) { const spot = thread.button as unknown as [number, number] | null; thread = { ...thread, button: spot && { x: spot[0], z: spot[1] } }; }
          shade = (m.more.shade ?? null) as Shade | null;
          break;
        }
        case 'gone': if (news && news.act !== 'beaten' && news.act !== 'silk') burst('dust', news.x, 0.5, news.z, 26, 3, 2); clear(); break;
        case 'mark': marks.add(m.id, m.mark, m.lands, m.turns, m.look); break;
        case 'off': marks.off(m.ids); break;
        // It shows when the fist or blade gets there, which is a moment after the server decided.
        case 'hit': blows.push({ m, at: performance.now() + fight.untilContact(m.by, performance.now()) }); break;
        case 'did': did(m); break;
        case 'beaten': fell = false; break;
      }
    },
    frame(now, elapsed) {
      const seconds = Math.min(elapsed, 100) / 1000, seen = figure !== null && news !== null && Math.hypot(news.x - game.position.x, news.z - game.position.z) < SEEN;
      if (figure) figure.group.visible = seen && open;
      if (silk) silk.group.visible = seen && !open;
      if (!seen && fight.boss?.name === 'seamantis') fight.boss = null;
      if (figure && news && seen) {
        const { act } = news, share = fight.frozen ? 0 : 1 - Math.exp(-seconds * (news.more.air ? 60 : 18)), was = { ...at }, goal = between(now);
        // Its own clock, so that news which comes a little early or late doesn't make a move jump.
        const told = news.age + Math.min(0.3, (now - heard) / 1000), key = `${act} ${news.more.again === true}`, still = fight.frozen; if (!still) clock += seconds;
        if (key !== clocked || Math.abs(told - clock) > 0.3) { clocked = key; clock = told; } else if (!still) clock += (told - clock) * Math.min(1, seconds * 7);
        const age = clock;
        at.x += (goal.x - at.x) * share; at.z += (goal.z - at.z) * share;
        // Beaten, it turns to the camera, so that its face shows as it goes down.
        const facing = act === 'beaten' ? 0.75 : goal.facing;
        at.facing += nearest(facing - at.facing) * (act === 'beaten' ? 1 - Math.exp(-seconds * 3) : share);
        if (act === 'beaten' && !fell && age >= 1.05) { fell = true; shake(0.16); fight.dropped(at.x, at.z, 1); burst('dust', at.x, 0.2, at.z, 30, 3.6, 2); burst('petal', at.x, 0.8, at.z, 26, 2.6, 1.4); }
        fight.boss = act === 'beaten' ? null : { name: 'seamantis', x: at.x, z: at.z, radius: MANTIS.radius, resting: act === 'silk' };
        while (blows[0] && blows[0].at <= now) blow(blows.shift()!.m);
        if (!fight.frozen) shove.size *= Math.exp(-seconds * 9);
        const trembles = fight.frozen ? 0.05 * Math.sin(now * 0.4) : 0;
        const air = news.more.air as [number, number] | null | undefined, t = air ? Math.min(1, Math.max(0, (age - air[0]) / (air[1] - air[0]))) : 0;
        // Up fast, a moment at the top, and down faster.
        const high = (act === 'pounce' && air && air[0] > 0.3 && air[1] - air[0] < 0.82 ? 2.9 : HIGH[act] ?? 0) * Math.sin(Math.PI * t ** 1.25) ** 0.8;
        shadow.visible = high > 0.05; shadow.position.set(at.x, 0.06, at.z); shadow.scale.setScalar(WIDE * (1 - high * 0.07)); (shadow.material as THREE.MeshBasicMaterial).opacity = 0.4 * Math.min(1, high);
        figure.group.position.set(at.x + shove.x * shove.size + trembles, high, at.z + shove.z * shove.size); figure.group.rotation.y = at.facing;
        if (act !== shown) {
          if (act === 'rise' && age < 1) fight.note({ t: 'boss', sound: 'snips', x: at.x, z: at.z });
          shown = act;
        }
        figure.shine(elapsed);
        if (!fight.frozen) figure.pose(act, age, Math.hypot(at.x - was.x, at.z - was.z), seconds, news.more);
        if (silk && !open) {
          // It shakes while she wakes up in it, and then she cuts her way out.
          silk.group.position.set(at.x, 0, at.z); silk.group.rotation.y = at.facing; silk.shine(elapsed); silk.pose(act, age, 0, seconds, news.more);
          if (act === 'rise' && age >= BURSTS) {
            open = true; figure.group.visible = true; silk.group.visible = false;
            shake(0.1); fight.note({ t: 'boss', sound: 'snip', x: at.x, z: at.z });
            for (const high of [0.6, 1.3, 2]) burst('silk', at.x, high, at.z, 12, 3.4, 1.3);
            burst('petal', at.x, 1.3, at.z, 22, 3.2, 1.3); burst('dust', at.x, 0.15, at.z, 16, 3, 1.5);
          }
        }
      }
      marks.frame(seconds, figure ? at : null);
      thump += seconds;
      const push = calm.matches || thump > 0.5 || Math.hypot(game.position.x - at.x, game.position.z - at.z) > 14 ? 0 : hard * Math.exp(-thump * 9) * Math.cos(thump * 38);
      nudge.x = nudge.z = push * 0.7;

      // The seam: a needle every so often, up and back down, and a stitch of thread between them.
      const { sew } = MANTIS;
      for (let i = seams.length - 1; i >= 0; i--) {
        const s = seams[i]!; s.at += sew.speed * seconds;
        while (s.shown < s.at && s.shown < sew.long) { const p = ahead(s.from, s.way, s.shown), side = needles.length % 2 ? 0.22 : -0.22; needles.push({ x: p.x + Math.cos(s.way) * side, z: p.z - Math.sin(s.way) * side, age: 0, turn: s.way }); burst('dust', p.x, 0.1, p.z, 3, 1.4, 1); s.shown += sew.every; }
        if (s.shown >= sew.long) seams.splice(i, 1);
      }
      const up: THREE.Matrix4[] = [];
      for (let i = needles.length - 1; i >= 0; i--) { const n = needles[i]!, t = (n.age += seconds); if (t > 0.85) { needles.splice(i, 1); continue; } const high = t < 0.1 ? t / 0.1 : t > 0.6 ? 1 - (t - 0.6) / 0.25 : 1; up.push(matrix(n.x, (high - 1) * 1.45, n.z, n.turn, 1.15, 0.22)); }
      place('needle', needle, up);

      const spots = ends();
      line.visible = edge.visible = spots !== null;
      if (spots) {
        tied += seconds;
        // It flies out from her spool, and then sags between the two, less the further they are apart.
        const [a, b] = spots, grown = Math.min(1, tied / 0.18), from = figure && grown < 1 ? figure.spool(new THREE.Vector3()) : b, end = from.clone().lerp(b, grown), long = a.distanceTo(end), sag = Math.min(0.42, 2.2 / Math.max(2, long)), golden = caught(a, b);
        const curve = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => { const t = i / 8, p = a.clone().lerp(end, t); p.y = Math.max(0.06, p.y - Math.sin(Math.PI * t) * sag); return p; }));
        for (const [mesh, thick] of [[line, golden ? 0.06 : 0.045], [edge, golden ? 0.09 : 0.07]] as const) { mesh.geometry.dispose(); mesh.geometry = new THREE.TubeGeometry(curve, 22, thick, 7); }
        const paint = line.material as THREE.MeshBasicMaterial, rim = edge.material as THREE.MeshBasicMaterial;
        // Gold: her scissors would cut it here. It blinks shortly before it lets go by itself.
        paint.color.copy(golden ? GOLD : RED); rim.color.copy(golden ? GOLD_EDGE : RED_EDGE);
        if (thread!.left < 1.5 && Math.sin(now * 0.03) > 0.3) line.visible = edge.visible = false;
      }
      place('button', button, thread?.button ? [matrix(thread.button.x, 0, thread.button.z, 0.4, Math.min(1, 0.3 + tied * 5))] : []);

      if (shade) {
        shadeAt ??= { ...shade };
        const share = 1 - Math.exp(-seconds * 12); shadeAt.x += (shade.x - shadeAt.x) * share; shadeAt.z += (shade.z - shadeAt.z) * share; shadeAt.facing += Math.atan2(Math.sin(shade.facing - shadeAt.facing), Math.cos(shade.facing - shadeAt.facing)) * share;
        shadeAt.age = shade.age + Math.min(0.3, (now - heard) / 1000); shadeAt.swing = shade.swing < 0 ? -1 : shade.swing + Math.min(0.3, (now - heard) / 1000);
      } else shadeAt = null;
      shadeHurt += seconds;
      if (shadeAt) {
        // It gets up from the ground, and winds up before it strikes.
        const { lands } = MANTIS.shade, rise = Math.min(1, shadeAt.age / 0.5), s = shadeAt.swing, wind = s < 0 ? 0 : s < lands ? -Math.min(1, s / (lands * 0.8)) * 0.75 : Math.max(0, 1 - (s - lands) / 0.3) * 0.95, squash = Math.max(0, 1 - shadeHurt / 0.2) * 0.18;
        place('shade', shadeShape, [matrix(shadeAt.x, Math.sin(now * 0.004) * 0.03, shadeAt.z, shadeAt.facing + wind, [1 + squash, Math.max(0.03, rise) * (1 - squash), 1 + squash], s >= 0 && s < lands ? -0.12 * Math.min(1, s / lands) : 0)]);
      } else place('shade', shadeShape, []);

      const loose: Record<Bit['kind'], THREE.Matrix4[]> = { ember: [], dust: [], silk: [], petal: [] };
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i]!;
        b.age += seconds; b.dy -= (b.kind === 'petal' || b.kind === 'silk' ? 3.5 : 8) * seconds; b.x += b.dx * seconds; b.z += b.dz * seconds; b.y = Math.max(0.05, b.y + b.dy * seconds);
        if (b.age > b.life) { bits.splice(i, 1); continue; }
        loose[b.kind].push(matrix(b.x, b.y, b.z, b.age * 9, Math.max(0.01, 1 - b.age / b.life) * b.size));
      }
      place('ember', () => painted(ember(), golds[2]), loose.ember, true); place('dust', () => painted(ember(), stones[3]), loose.dust); place('silk', scrap, loose.silk); place('petal', () => painted(ember(), 0xf2adc4).scale(1.5, 0.4, 1), loose.petal);
      sparks.frame(seconds);

      for (let i = waves.length - 1; i >= 0; i--) {
        const w = waves[i]!, t = (w.age += seconds) / w.lasts, paint = w.mesh.material as THREE.MeshBasicMaterial;
        w.mesh.scale.setScalar(w.size * (0.75 + 0.25 * (1 - (1 - Math.min(1, t)) ** 2))); paint.opacity = 0.9 * Math.max(0, 1 - t);
        if (t > 1) { group.remove(w.mesh); paint.dispose(); waves.splice(i, 1); }
      }
    },
  };
}

export const bosses = { live } satisfies FeatureView;
