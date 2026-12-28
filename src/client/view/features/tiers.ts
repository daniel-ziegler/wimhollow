// What the second tier of weapons does on top of its blows: the Silver Sword's lance of light, the ring of the Silver Hammer, the waves of light from the Silver Wand, the lightning of the Silver Staff, the light on the Silver Spear while it is charged, and the streak of a stab. See rules/features/tiers.ts.
import * as THREE from 'three';
import type { Element } from '../../../rules/features/build';
import { clamp } from '../../../rules/numbers';
import { rushCharge, stabsAfter } from '../../../rules/features/spear';
import { chargeOf, jumpsOf, STORM } from '../../../rules/features/storm-staff';
import { moveIn, WEAPONS, type Weapon } from '../../../rules/features/combat';
import type { TierNews } from '../../../rules/features/tier-news';
import { wideAt } from '../../../rules/features/cloud-staff';
import { LIGHT_GOES } from '../../../rules/features/healing';
import { FEATHER, TOLL } from '../../../rules/features/tiers';
import { elementsOf } from '../../elements';
import { fightOf, msOf, whenOf } from '../../fight';
import { BossLightning } from './boss-lightning';
import type { Game, Person } from '../../game';
import { mixOf } from '../../makings/mix';
import { LOOK, type Element as Any } from '../../pack/look';
import { DAWN, DAWNLIGHT, GLINTS, LIFE } from '../gear/dawnsilver';
import { tintOf, wind, type Tint } from '../wind/looks';
import { lance, type LanceOf } from '../wind/lance';
import { airOf } from '../wind/wind';
import { windingUp } from '../moves/storm-dance';
import { onBlade, tipOf } from '../people';
import { cutOf, FACING } from './combat';
import { middleOf } from './cores';
import { MagicBolts } from './magic-bolts';
import { knobsFor, tuned } from '../../tune';
import type { FeatureView, Scene } from './scene';

/** The outer and the inner color of each, by element. */
const COLOR: Record<Element, readonly [number, number]> = { fire: [0xff8722, 0xfff0a8], lightning: [0x86b5f4, 0xe4ffff], life: [0x4fc26a, 0xe6ffc8], wind: [0x5cc4b8, 0xf2fffa], shadow: [0x6a35a8, 0xe2b8ff], radiance: [0xf2b93a, 0xfffbe0] };
/** The same as the air that a lance of light is drawn with. */
const HOT = Object.fromEntries(Object.entries(COLOR).map(([name, [shade, light]]) => [name, [new THREE.Color(light), new THREE.Color(shade)]])) as unknown as Record<Element, Tint>;
const colorsOf = (element: Element | null) => (element ? COLOR[element] : DAWNLIGHT);
/** How long each takes to go at the end, in milliseconds. */
const RING_FADES = 220;
const PLUMES = tuned('moonsliver', 'Lance of light', { size: 1, long: 2.1, early: 45, strong: 0.95, high: 0.5, twist: 0.2, strands: 6, opens: 1.3, fades: 460, glints: 6 }, { size: ['Width', 0.3, 3], long: ['Length', 0.5, 5], early: ['Leaves before the hit, ms', 0, 200], strong: ['Strength', 0, 1], high: ['Height', 0.05, 1.5], twist: ['Twist of the strands', 0, 0.8], strands: ['Strands at the end', 0, 14], opens: ['How far they open', 0.1, 2.5], fades: ['Time the end takes, ms', 60, 1200], glints: ['Glints at the end', 0, 30] });
knobsFor('moonsliver', 'Lance of light: how fast', FEATHER, { speed: ['Speed, tiles a second', 8, 60] });
const BELL = tuned('bellringer', 'Ring of the bell', { strong: 0.85, fades: RING_FADES, early: 1.6 }, { strong: ['Strength', 0, 1], fades: ['Time to fade, ms', 40, 1000], early: ['Fast at first', 1, 4] });
const WAND = tuned('cloud_staff', 'Waves of light', { wide: 1, deep: 1, tall: 1, big: 1.5, strong: 1, echo: 0.38, fades: 240 }, { wide: ['Width', 0.3, 3], deep: ['Thickness', 0.2, 3], tall: ['Height', 0, 4], big: ['Second wave: how much thicker', 0.5, 4], strong: ['Strength', 0, 1], echo: ['Softer wave behind', 0, 1], fades: ['Time to fade, ms', 40, 1000] });
knobsFor('cloud_staff', 'Waves of light: how fast', LIGHT_GOES, { speed: ['Speed, tiles a second', 3, 30] });
const MAGIC = tuned('cloud_staff', 'Magic of the wand', { sparkles: 70, size: 0.13, lasts: 520, glow: 0.5, tip: 0.55 }, { sparkles: ['Sparkles a second on a wave', 0, 200], size: ['Size of a sparkle', 0.02, 0.5], lasts: ['How long a sparkle twinkles, ms', 100, 1500], glow: ['Glow around a wave', 0, 1.5], tip: ['Glow of the tip', 0, 1.5] });
const BOLT = tuned('storm_staff', 'Bolt', { thick: 0.85, jagged: 0.3, corners: 3.4, gap: 26, lasts: 280, forks: 2 }, { thick: ['Thickness', 0.3, 6], jagged: ['How jagged', 0, 1], corners: ['Corners', 0.5, 6], gap: ['Time from one to the next, ms', 5, 150], lasts: ['How long you see it, ms', 100, 900], forks: ['Small branches', 0, 6] });
const CRACKLE = tuned('storm_staff', 'Sparks on the staff, with lightning', { every: 45, far: 0.65, size: 1.1 }, { every: ['Time between sparks, ms', 15, 300], far: ['How far they leap', 0.1, 2], size: ['Thickness', 0.2, 4] });
const GLEAM = tuned('storm_staff', 'Glint of the staff', { hits: 0.55, winds: 0.42, strong: 0.95 }, { hits: ['Size where it hits', 0, 2], winds: ['Size on the crystal', 0, 1.5], strong: ['Strength', 0, 1] });
/** Whether what is in the Silver Staff jumps, as lightning does. Then its bolt is there at once. */
const jumpy = (element: Any | null) => mixOf('storm_staff', element, null).item.sorts.some(s => s.jumps > 0.5);
/** What its glints shine in. */
const glintIn = (element: Any | null) => (element ? LOOK[element].bright : DAWN.edge);
const rayOf = (element: Any) => ({ ...BOLT, colors: [LOOK[element].deep, LOOK[element].bright, LOOK[element].core] as const });
const streakOf = (item: 'moonsliver' | 'edelweiss_spear') => tuned(item, 'Streak of a stab', { wide: 1, shoots: 0.22, lasts: 150, strong: 0.9 }, { wide: ['Width', 0, 4], shoots: ['Shoots on past the tip', 0, 1.5], lasts: ['How long you see it, ms', 50, 700], strong: ['Strength', 0, 1] });
const STREAKS = { moonsliver: streakOf('moonsliver'), edelweiss_spear: streakOf('edelweiss_spear') };
const GLINT = tuned('edelweiss_spear', 'Light on the tip, charging', { size: 1, spin: 1 }, { size: ['Size', 0, 4], spin: ['Spin', 0, 5] });

const LAST = WEAPONS.moonsliver.moves.length - 1;
/** What the last stab of the Silver Sword sends. guessed: whose it is, until the server has told how far it flies. */
interface Feather extends Omit<LanceOf, 'from'> { colors: readonly number[]; guessed?: number | undefined; over?: boolean }
interface Wave { x: number; z: number; far: number; soft: number; /** The Silver Hammer's own. */ bell?: true; at: number; ends: number; group: THREE.Group; paints: THREE.MeshBasicMaterial[] }

const shapes = new Map<string, THREE.BufferGeometry>();
/** The light of the Silver Wand: a white edge in front, silver behind it, or the color of its element, that runs out on the ground, and a low curtain that stands up from the edge and fades. It goes toward +z and reaches one tile to each side. */
function lightShape(name: Any | 'silver'): THREE.BufferGeometry {
  const had = shapes.get(name);
  if (had) return had;
  const [deep, body, light, heart] = (name === 'silver' ? [DAWN.body, DAWNLIGHT[0], DAWN.light, 0xffffff] : name === 'life' ? [LIFE.deep, LIFE.body, LIFE.light, 0xffffff] : name in COLOR ? [COLOR[name as Element][0], COLOR[name as Element][0], COLOR[name as Element][1], 0xffffff] : [LOOK[name].deep, LOOK[name].middle, LOOK[name].bright, LOOK[name].core]).map(c => new THREE.Color(c)) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color];
  // How far behind the edge, how high, and what color. Each two make a band.
  const thick = 0.95, rows: readonly (readonly [behind: number, high: number, color: THREE.Color, alpha: number])[] = [
    [0, 0, heart, 1], [0.2, 0, heart, 1], [0.2, 0, light, 1], [0.48, 0, light, 0.95], [0.48, 0, body, 0.8], [0.7, 0, body, 0.55], [0.7, 0, deep, 0.4], [1, 0, deep, 0],
    [0.04, 0, heart, 0.95], [0.1, 0.22, light, 0.75], [0.1, 0.22, light, 0.75], [0.24, 0.8, light, 0]];
  const parts = 28, at: number[] = [], colors: number[] = [], index: number[] = [];
  for (let i = 0; i <= parts; i++) {
    const t = i / parts, u = t * 2 - 1, full = (1 - u * u) ** 0.7;
    for (const [behind, high, color, alpha] of rows) {
      const back = behind * thick * full;
      at.push(u * (1 - back * 0.12), high * full, -0.75 * u * u - back);
      colors.push(color.r, color.g, color.b, alpha);
    }
    if (i < parts) for (let k = 0; k < rows.length; k += 2) { const p = i * rows.length + k, q = p + rows.length; index.push(p, p + 1, q + 1, p, q + 1, q); }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4)); shape.setIndex(index);
  shapes.set(name, shape);
  return shape;
}
/** A soft round light, brightest in its middle, one tile to each side. */
function haloShape() {
  const at = [0, 0, 0], colors = [1, 1, 1, 1], index: number[] = [], parts = 28, rings = [[0.3, 0.55], [0.62, 0.16], [1, 0]] as const;
  for (const [r, alpha] of rings) for (let i = 0; i < parts; i++) { const a = i / parts * Math.PI * 2; at.push(Math.sin(a) * r, Math.cos(a) * r, 0); colors.push(1, 1, 1, alpha); }
  for (let i = 0; i < parts; i++) { const j = (i + 1) % parts; index.push(0, 1 + i, 1 + j); for (let k = 0; k < rings.length - 1; k++) { const p = 1 + k * parts, q = p + parts; index.push(p + i, q + i, q + j, p + i, q + j, p + j); } }
  const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4)); shape.setIndex(index);
  return shape;
}
/** A stab leaves a thin streak, one tile long here. */
function streakShape() {
  const s = new THREE.Shape();
  s.moveTo(0, 0.5); s.lineTo(0.5, 0.12); s.lineTo(0.18, -0.5); s.lineTo(-0.18, -0.5); s.lineTo(-0.5, 0.12);
  return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).scale(1, 1, -1);
}
/** The light on the point of the Silver Spear while it is charged: a star with four thin rays. */
function glintShape() {
  const s = new THREE.Shape();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 0.2 : 1; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
  return new THREE.ShapeGeometry(s);
}

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), rings = [new THREE.RingGeometry(0.8, 1, 56).rotateX(-Math.PI / 2), new THREE.RingGeometry(0.9, 0.97, 56).rotateX(-Math.PI / 2)];
  let lightsOut: { news: Extract<TierNews, { t: 'wave' }>; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; at: number; strong: number; tall: number; /** What its sparkles pick from. The softer wave has none. */ sparks: readonly number[] | null }[] = [], waves: Wave[] = [], feathers: Feather[] = [];
  const flat = (color: number, opacity: number, more: object = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, ...more });
  const drop = (own: THREE.Object3D, paints: readonly THREE.Material[]) => { group.remove(own); for (const paint of paints) paint.dispose(); };

  const send = (element: Element | null, more: Omit<Wave, 'group' | 'paints'>) => {
    // The rings of blows can be wind (view/wind/). The small ones that count how far something is charged stay marks of light.
    if (wind.ring !== 'today' && more.far > 0.8) { const { x, z, far, at, ends, bell } = more; airOf(game).ring({ x, z, far, at, ends, early: bell ? BELL.early : 1.6, tint: tintOf('bellringer', element) }); return; }
    const own = new THREE.Group(), paints = colorsOf(element).map((color, i) => { const paint = flat(color, 1), mesh = new THREE.Mesh(rings[i], paint); mesh.renderOrder = 3 + i; mesh.position.y = i * 0.02; own.add(mesh); return paint; });
    group.add(own); waves.push({ ...more, group: own, paints });
  };
  /** The light of the Silver Sword leaves the blade. */
  const leaves = (by: number, element: Element | null, more: Pick<Feather, 'x' | 'z' | 'dir' | 'far' | 'wide' | 'at' | 'ends' | 'guessed'>) => {
    feathers.push({ ...more, seed: Math.random(), tint: element ? HOT[element] : tintOf('moonsliver', null), colors: element ? COLOR[element] : GLINTS });
    fight.note({ t: 'feather', by, x: more.x + Math.sin(more.dir) * FEATHER.from, z: more.z + Math.cos(more.dir) * FEATHER.from, dir: more.dir, n: 0 });
  };
  // The sparks of the Silver Staff while lightning is in it.
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), storm = new BossLightning(() => calm.matches); group.add(storm.group);
  let was = performance.now(); const crackled = new Map<number, number>();
  /** Whose blow with the Silver Staff has flashed already, and whose stab with the Silver Sword has sent its feather. */
  const struck = new WeakSet<object>();
  const levels = new Map<number, { since: number; level: number }>(), spot = new THREE.Vector3();
  const ahead = (far: number, y: number) => (who: number, dir: number, x: number, z: number) => () => { const at = game.people.get(who)?.shown ?? { x, z }; return { x: at.x + Math.sin(dir) * far, y, z: at.z + Math.cos(dir) * far }; };
  /** Where the back end of someone's Silver Staff is while it points ahead, */
  const backOfStaff = (who: number, dir: number, x: number, z: number) => { const guess = ahead(1.15, 0.6)(who, dir, x, z); return () => { const person = game.people.get(who); if (person?.holds !== 'storm_staff' || !person.pose) return guess(); const { x, y, z } = onBlade(person.shown, person.pose, -0.95, spot); return { x, y, z }; }; };
  const elementIn = (who: number) => elementsOf(game).edges.get(who) ?? null;
  /** Glints that flash and are gone. */
  let flashes: { mesh: THREE.Mesh; paint: THREE.MeshBasicMaterial; at: number; size: number; follow: () => { x: number; y: number; z: number } }[] = [];
  const flashAt = (follow: () => { x: number; y: number; z: number }, size: number, element: Any | null, at: number) => {
    const paint = new THREE.MeshBasicMaterial({ color: glintIn(element), transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide }), mesh = new THREE.Mesh(glint, paint);
    mesh.renderOrder = 6; mesh.visible = false; group.add(mesh); flashes.push({ mesh, paint, at, size, follow });
  };
  /** The light that gathers on the crystal of someone's Silver Staff, or at the point of its back end. much: from 0 to 1. */
  const gather = (person: Person, much: number, now: number, end: 1 | -1 = 1) => {
    const { mesh, paint } = glintOf(person.id), at = onBlade(person.shown, person.pose!, end > 0 ? 0.62 : -0.95, spot);
    paint.color.set(glintIn(elementIn(person.id))); mesh.visible = true; mesh.position.set(at.x, at.y, at.z); mesh.quaternion.copy(FACING); mesh.rotateZ(now / 260); mesh.scale.setScalar(Math.max(0.01, GLEAM.winds * (0.25 + 0.75 * much) * (1 + 0.12 * Math.sin(now / 45)))); paint.opacity = GLEAM.strong * Math.min(1, 0.2 + much);
  };
  /** A spark at an end of someone's staff: 1 for the crystal, and -1 for the back end. */
  const sparkAt = ({ shown, pose }: Person, end: 1 | -1, wide: number, size: number) => {
    const { x, y, z } = onBlade(shown, pose!, end * (end > 0 ? 0.62 : 0.95), spot), a = Math.random() * 6.28, up = (Math.random() - 0.35) * wide;
    storm.spark(() => ({ x, y, z }), () => ({ x: x + Math.sin(a) * wide, y: Math.max(0.05, y + up), z: z + Math.cos(a) * wide }), size, 110, 0.3);
  };
  const streaks = new Map<number, { mesh: THREE.Mesh; paint: THREE.MeshBasicMaterial; /** The stab it belongs to, how far its point got, and where the point and the hand were then, from the feet. */ of: object | null; /** The stab whose wind was sent off. */ blown?: object; far: number; tip: THREE.Vector3; end: THREE.Vector3 }>(), streak = streakShape(), low = new THREE.Vector3();
  const glint = glintShape(), glints = new Map<number, { mesh: THREE.Mesh; paint: THREE.MeshBasicMaterial }>();
  const glintOf = (who: number) => {
    let own = glints.get(who);
    if (!own) { const paint = new THREE.MeshBasicMaterial({ color: DAWN.edge, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide }); own = { paint, mesh: new THREE.Mesh(glint, paint) }; own.mesh.renderOrder = 5; group.add(own.mesh); glints.set(who, own); }
    return own;
  };
  /** The sparkles of the Silver Wand, all in one mesh: small stars that twinkle, drift and are gone. */
  interface Sparkle { x: number; y: number; z: number; vx: number; vy: number; vz: number; at: number; lasts: number; size: number; turn: number }
  const MOST = 160, sparkles: (Sparkle | null)[] = Array.from({ length: MOST }, () => null), stars = new THREE.InstancedMesh(glint, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), MOST), white = new THREE.Color(), puppet = new THREE.Object3D();
  for (let i = 0; i < MOST; i++) stars.setColorAt(i, white);
  stars.renderOrder = 6; stars.frustumCulled = false; stars.visible = false; group.add(stars);
  let nextStar = 0;
  const twinkle = (one: Omit<Sparkle, 'turn'>, colors: readonly number[]) => { const i = nextStar++ % MOST; sparkles[i] = { ...one, turn: Math.random() * 1.6 }; stars.setColorAt(i, white.set(colors[Math.floor(Math.random() * colors.length)]!)); stars.instanceColor!.needsUpdate = true; };
  /** Soft lights, as many as are asked for in a picture. */
  const round = haloShape(), halos: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = []; let shown = 0;
  const glowing = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const halo = (color: number, strong: number) => {
    let mesh = halos[shown++]; if (!mesh) { mesh = new THREE.Mesh(round, glowing()); mesh.renderOrder = 3; group.add(mesh); halos.push(mesh); }
    mesh.visible = strong > 0.01; mesh.material.color.set(color); mesh.material.opacity = Math.min(1, strong); return mesh;
  };
  /** Light, bright light and white: silver, or silver with an element in it, by the shared rules. */
  const magicOf = (who: number) => { const [, middle, bright, core] = mixOf('cloud_staff', elementIn(who), null).item.colors; return [bright, core, elementIn(who) ? middle : 0xffffff, 0xffffff] as const; };
  const bolts = new MagicBolts(game, group, halo, twinkle, () => calm.matches);
  const lit = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const stabbing = () => new THREE.MeshBasicMaterial({ color: DAWN.edge, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const end = (w: Wave) => drop(w.group, w.paints);
  return {
    group, first: () => [bolts.sample(), new THREE.Mesh(round, glowing()), new THREE.Mesh(streak, stabbing()), new THREE.Mesh(lightShape('silver'), lit())],
    welcome() { storm.clear(); bolts.clear(); for (const f of flashes) drop(f.mesh, [f.paint]); flashes = []; for (const g of glints.values()) drop(g.mesh, [g.paint]); glints.clear(); waves.forEach(end); waves = []; feathers = []; lightsOut.forEach(l => group.remove(l.mesh)); lightsOut = []; sparkles.fill(null); for (const s of streaks.values()) { group.remove(s.mesh); s.paint.dispose(); } streaks.clear(); },
    news(data) {
      const news = data as unknown as TierNews, now = performance.now(), { by, x, z } = news;
      switch (news.t) {
        case 'tip': fight.note({ t: 'tip', by, x, z, dir: news.dir, n: 0 }); break;
        case 'feather': {
          const { dir, far, wide, element } = news, ends = now + (far - FEATHER.from) / FEATHER.speed * 1000, flies = feathers.find(f => f.guessed === by);
          if (!flies) { leaves(by, element, { x, z, dir, far, wide, at: now, ends }); break; }
          // It is on its way already. From where it is now, it goes on so that it ends when the server says.
          const on = (now - flies.at) / (flies.ends - flies.at) * (flies.far - FEATHER.from), q = Math.min(0.9, on / Math.max(0.1, far - FEATHER.from));
          Object.assign(flies, { far, wide, ends, at: (now - q * ends) / (1 - q), guessed: undefined }); break;
        }
        // One big ring and nothing after it, because Tobias found several too many.
        case 'toll': send(news.element, { x, z, far: news.far, soft: 1, bell: true, at: now, ends: now + news.far / TOLL.speed * 1000 }); fight.note({ t: 'toll', by, x, z, dir: 0, n: 0 }); break;
        case 'bolt': {
          const { path, hits, power } = news, element = elementIn(by), [first] = path, dir = Math.atan2(first![0] - x, first![1] - z);
          fight.charging.delete(by);
          const ends = path.map(([px, pz, id]) => {
            const body = hits ? middleOf(game, group, id, px, pz) : null, at = body?.at ?? (() => ({ x: px, y: 0.5, z: pz })), front = body?.front ?? 0.6;
            return { at, front, body: !!body, lands: () => { if (body) storm.zap(at, 1 + 0.3 * power, front); if (id) elementsOf(game).ail(id).twitch = performance.now(); } };
          });
          // One ray from the staff's end to the last enemy, just as thick everywhere and however long it was charged.
          storm.chain(element, backOfStaff(by, dir, x, z), ends, rayOf(element ?? 'lightning'));
          fight.note({ t: power ? 'blast' : 'bolt', by, x: first![0], z: first![1], dir, n: power ? Math.round(power * 10) : hits ? path.length : 0 }); break;
        }
        case 'orb': {
          if (!news.small) { fight.charging.delete(by); flashAt(backOfStaff(by, news.dir, x, z), 1 + 0.8 * news.power, news.element, now); fight.note({ t: 'shot', by, x, z, dir: news.dir, n: Math.round(news.power * 10) }); }
          bolts.leaves(news, news.small ? null : backOfStaff(by, news.dir, x, z), now); break;
        }
        case 'bends': bolts.bends(news.id, x, z, news.dir); break;
        case 'spent': {
          const { dir, small, power } = bolts.ends(news, now) ?? { dir: 0, small: false, power: 0 };
          if (news.hits) flashAt(() => ({ x, y: 0.7, z }), small ? 0.7 : 1.4 + 0.8 * power, elementIn(by), now);
          // n: 0 if it hit nobody, and otherwise 1 more than how far it was charged, from 0 to 10.
          if (!small || news.hits) fight.note({ t: 'lands', by, x, z, dir, n: news.hits ? 1 + Math.round(power * 10) * (small ? 0 : 1) : 0 }); break;
        }
        case 'charge': if (by !== game.you) { if (news.on) fight.charging.set(by, now); else fight.charging.delete(by); } break;
        case 'wave': {
          const { dir, nth } = news, element = elementIn(by) ?? news.element;
          // A softer one runs after each.
          for (const echo of [0, 1]) {
            const mesh = new THREE.Mesh(lightShape(element ?? 'silver'), lit());
            mesh.renderOrder = 4 - echo; mesh.visible = false; group.add(mesh); lightsOut.push({ news, mesh, at: now + echo * (nth ? 110 : 70), strong: echo ? WAND.echo : WAND.strong, tall: (nth ? 1.9 : 1) * (echo ? 0.6 : 1), sparks: echo ? null : magicOf(by) });
          }
          // Whoever sends it looks after it.
          if (by === game.you) fight.looks.set(by, dir);
          fight.note({ t: 'wave', by, x, z, dir, n: nth });
        }
      }
    },
    frame(now) {
      for (const { mesh } of glints.values()) mesh.visible = false;
      shown = 0; const passed = Math.min(100, now - was);
      // The feather leaves with the stab itself. The server tells about it only a moment after the blade is out, which looks late.
      for (const [who, s] of fight.swings) {
        const person = game.people.get(who), since = msOf(s, now) - moveIn('moonsliver', LAST).contact + PLUMES.early;
        if (s.weapon !== 'moonsliver' || s.move !== LAST || since < 0 || since > 150 || struck.has(s) || !person) continue;
        struck.add(s);
        const { x, z } = who === game.you ? game.position : person.shown;
        const element = elementsOf(game).edges.get(who);
        leaves(who, element === 'fire' || element === 'lightning' || element === 'life' ? element : null, { x, z, dir: s.dir, far: FEATHER.far, wide: FEATHER.wide, at: now, ends: now + (FEATHER.far - FEATHER.from) / FEATHER.speed * 1000, guessed: who });
      }
      // Light flashes off the Silver Staff where it strikes. With lightning in it, sparks fly off both its ends while it whirls.
      for (const [who, s] of fight.swings) {
        const ms = msOf(s, now), person = game.people.get(who);
        if (s.weapon !== 'storm_staff' || s.move > 5 || !person?.pose) continue;
        // Each blow flashes where it strikes, which is the back end in the second half of the twirl.
        const since = ms - moveIn('storm_staff', s.move).contact, end = s.move === 3 ? -1 : 1, sparks = jumpy(elementIn(who));
        if (!sparks) {
          if (since >= 0 && since < 110 && !struck.has(s)) { struck.add(s); flashAt(() => { const { x, y, z } = onBlade(person.shown, person.pose!, end * 0.8, spot); return { x, y, z }; }, s.move === 5 ? 2.1 : s.move === 4 ? 1.2 : 1, elementIn(who), now); }
          const wound = s.move ? windingUp(s.move, ms) : 0; if (wound) gather(person, wound, now);
          continue;
        }
        if (since >= 0 && since < 110) {
          storm.gleam(onBlade(person.shown, person.pose, end * 0.75, spot), (s.move === 5 ? 2.1 : 1.3) * (1 - since / 110));
          if (!struck.has(s)) { struck.add(s); for (let i = s.move === 5 ? 9 : 4; i; i--) sparkAt(person, end, 0.85, 1.4); }
        }
        if (!s.move) continue;
        // They gather in the crystal while it whirls and winds up for the last slice, faster and bigger until it lets go.
        const wound = windingUp(s.move, ms);
        if (wound) storm.gleam(onBlade(person.shown, person.pose, 0.62, spot), 0.25 + 1.1 * wound ** 2);
        if (now < (crackled.get(who) ?? 0)) continue;
        if (wound) { crackled.set(who, now + 75 - 50 * wound); sparkAt(person, 1, 0.2 + 0.5 * wound, 0.6 + 0.9 * wound); continue; }
        const { from, for: goes } = cutOf('storm_staff', s.move); if (ms < from || ms > from + goes) continue;
        crackled.set(who, now + CRACKLE.every); sparkAt(person, Math.random() < 0.5 ? 1 : -1, CRACKLE.far, CRACKLE.size);
      }
      // They gather in its crystal while it is charged, more and more, and for each enemy more that it will jump on to it ticks once.
      for (const [who, since] of fight.charging) {
        const person = game.people.get(who), much = chargeOf(now - since); if (!person) { fight.charging.delete(who); continue; }
        if (person.holds === 'edelweiss_spear' && person.pose) {
          // For each stab more it ticks, and a spark flies off the point. More and more light gathers there.
          const ms = now - since, level = stabsAfter(ms), had = levels.get(who), full = rushCharge(ms), tip = () => { const { x, y, z } = onBlade(person.shown, { ...person.pose!, turn: person.pose!.turn ?? person.shown.facing }, tipOf('edelweiss_spear') - 0.1, spot); return { x, y, z }; };
          if (had?.since !== since) levels.set(who, { since, level: 1 });
          else if (level > had.level) { had.level = level; const at = tip(); send(null, { x: at.x, z: at.z, far: level === 3 ? 0.75 : 0.45, soft: 0.9, at: now, ends: now + 150 }); fight.note({ t: 'charged', by: who, x: person.shown.x, z: person.shown.z, dir: 0, n: level === 3 ? 6 : 3 }); }
          const { mesh, paint } = glintOf(who), at = tip();
          paint.color.set(DAWN.edge); mesh.visible = true; mesh.position.set(at.x, at.y, at.z); mesh.quaternion.copy(FACING); mesh.rotateZ(now / 260 * GLINT.spin); mesh.scale.setScalar(GLINT.size * (0.08 + 0.06 * level + 0.08 * full) * (1 + 0.12 * Math.sin(now / 45))); paint.opacity = 0.35 + 0.6 * full;
          continue;
        }
        if (person.holds !== 'storm_staff' || !person.pose) continue;
        // Only the one that jumps gets more enemies with each tick. Any other bolt grows at the back end, where it leaves, and ticks once, when it is full.
        const element = elementIn(who), level = jumpy(element) ? jumpsOf(much) : much >= 1 ? STORM.jumps : 0, had = levels.get(who); if (had?.since !== since) levels.set(who, { since, level: 0 }); else if (level > had.level) { had.level = level; fight.note({ t: 'charged', by: who, x: person.shown.x, z: person.shown.z, dir: 0, n: level === STORM.jumps ? 6 : level }); }
        if (!jumpy(element)) { if (now - since > STORM.held * 0.5) { gather(person, much, now, -1); bolts.grows(onBlade(person.shown, person.pose, -0.95, spot), person.pose.turn ?? person.shown.facing, element, much, now); } continue; }
        if (now < (crackled.get(who) ?? 0)) continue;
        crackled.set(who, now + 95 - 55 * much); sparkAt(person, 1, 0.25 + 0.4 * much, 0.6 + 0.7 * much);
        // Once it is full, it wants to get out at the other end.
        if (much > 0.5 && Math.random() < much * 0.6) sparkAt(person, -1, 0.2 + 0.15 * much, 0.5 + 0.4 * much);
      }
      flashes = flashes.filter(f => { const done = now - f.at > 170; if (done) drop(f.mesh, [f.paint]); return !done; });
      for (const { mesh, paint, at, size, follow } of flashes) { const q = clamp((now - at) / 170), { x, y, z } = follow(); mesh.visible = true; mesh.position.set(x, y, z); mesh.quaternion.copy(FACING); mesh.rotateZ(0.4 + q * 0.5); mesh.scale.setScalar(Math.max(0.01, GLEAM.hits * size * (0.6 + 0.4 * Math.min(1, q * 4)) * (1 - q ** 2))); paint.opacity = GLEAM.strong * (1 - q ** 3); }
      storm.frame(Math.min(100, now - was)); was = now;
      waves = waves.filter(w => { const done = now > w.ends + (w.bell ? BELL.fades : RING_FADES); if (done) end(w); return !done; });
      for (const { x, z, far, soft, bell, at, ends, group: own, paints } of waves) {
        // It starts fast and slows down, and never lags behind what it hits.
        const q = clamp((now - at) / Math.max(1, ends - at)), left = 1 - clamp((now - at - (ends - at) * 0.55) / ((ends - at) * 0.45 + (bell ? BELL.fades : RING_FADES))), size = Math.max(0.01, far * (1 - (1 - q) ** (bell ? BELL.early : 1.6)));
        own.position.set(x, 0.12, z); own.scale.set(size, 1, size);
        for (const paint of paints) paint.opacity = (bell ? BELL.strong : 0.85) * left * soft;
      }
      feathers = feathers.filter(f => now < f.ends + PLUMES.fades);
      for (const f of feathers) {
        const air = airOf(game);
        lance(air, { ...f, from: FEATHER.from, wide: f.wide * 0.42 * PLUMES.size }, { ...PLUMES, strands: Math.round(PLUMES.strands) }, now);
        if (now >= f.ends && !f.over) { f.over = true; air.bits?.throw('petal', Math.round(PLUMES.glints), f.x + Math.sin(f.dir) * f.far, f.z + Math.cos(f.dir) * f.far, f.dir, 1.3, 4.5, f.colors, PLUMES.high, 0.5); }
      }
      lightsOut = lightsOut.filter(l => { const done = now > l.at + (l.news.far / LIGHT_GOES.speed) * 1000 + WAND.fades; if (done) { group.remove(l.mesh); l.mesh.material.dispose(); } return !done; });
      for (const { news: { x, z, dir, far, big, nth }, mesh, at, strong, tall, sparks } of lightsOut) {
        const ms = now - at, goes = far / LIGHT_GOES.speed * 1000, q = clamp(ms / goes), on = far * q, over = clamp((ms - goes) / WAND.fades);
        mesh.visible = ms > 0; mesh.material.opacity = strong * clamp(ms / 50) * (1 - over);
        // At its end it still drifts on a little, and sinks.
        const drift = 0.5 * over * (2 - over);
        const wide = wideAt(nth, on) * big * WAND.wide, deep = (0.8 + 0.25 * q) * (nth ? WAND.big : 1) * WAND.deep;
        mesh.position.set(x + Math.sin(dir) * (on + drift), 0.06, z + Math.cos(dir) * (on + drift)); mesh.rotation.y = dir; mesh.scale.set(wide * (1 - 0.25 * over), tall * WAND.tall * clamp(ms / 90) * (1 - 0.7 * over), deep * big);
        if (!sparks || ms <= 0) continue;
        // A soft light lies on the ground around it, and fine sparkles come off its whole edge and stay behind.
        const glow = halo(sparks[0]!, MAGIC.glow * clamp(ms / 80) * (1 - over)), back = on + drift - 0.35 * deep;
        glow.position.set(x + Math.sin(dir) * back, 0.05, z + Math.cos(dir) * back); glow.rotation.set(-Math.PI / 2, 0, dir); glow.scale.set(wide * 1.35, 1.1 + 0.5 * deep, 1);
        for (let much = calm.matches ? 0 : MAGIC.sparkles * (nth ? 1.7 : 1) * (1 - over) * passed / 1000; much > 0; much--) {
          if (Math.random() > much) continue;
          const u = Math.random() * 2 - 1, far_ = on + drift - 0.75 * u * u * deep * big - Math.random() * 0.4, side = u * wide, speed = LIGHT_GOES.speed * (0.08 + 0.22 * Math.random());
          twinkle({ x: x + Math.sin(dir) * far_ + Math.cos(dir) * side, y: 0.1 + Math.random() * 0.75 * tall * WAND.tall, z: z + Math.cos(dir) * far_ - Math.sin(dir) * side, vx: Math.sin(dir) * speed, vy: 0.25 + 0.6 * Math.random(), vz: Math.cos(dir) * speed, at: now, lasts: MAGIC.lasts * (0.6 + 0.8 * Math.random()), size: MAGIC.size * (0.5 + Math.random()) * (nth ? 1.25 : 1) }, sparks);
        }
      }
      // The drop in the wand's hoop fills with light before each wave, and draws in sparkles for the large one. It flashes as the wave leaves, and goes out softly.
      for (const [who, s] of fight.swings) {
        const person = game.people.get(who); if (s.weapon !== 'cloud_staff' || !person?.pose) continue;
        const ms = msOf(s, now), { contact, time } = moveIn('cloud_staff', s.move), large = s.move ? 1 : 0, wound = clamp(ms / contact), much = ms < contact ? wound ** 1.5 : 1 - clamp((ms - contact) / (time - contact) * 1.6); if (much <= 0) continue;
        const { x, y, z } = onBlade(person.shown, person.pose, 0.85, spot), colors = magicOf(who), glow = halo(colors[0], MAGIC.tip * much * (large ? 1.3 : 0.9));
        glow.position.set(x, y, z); glow.quaternion.copy(FACING); glow.scale.setScalar((large ? 0.85 : 0.6) * (0.5 + 0.5 * much));
        if (ms >= contact && !struck.has(s)) { struck.add(s); flashAt(() => { const at = onBlade(person.shown, person.pose!, 0.85, spot); return { x: at.x, y: at.y, z: at.z }; }, large ? 1.7 : 1, elementIn(who), now); }
        if (calm.matches || Math.random() > passed * (large ? 0.05 : 0.03)) continue;
        const a = Math.random() * 6.28, b = Math.random() * 2 - 0.6, r = large && ms < contact ? 0.75 : 0.12, lasts = r > 0.5 ? 260 : MAGIC.lasts, pull = r > 0.5 ? -r * 1000 / lasts : 0.5;
        const dx = Math.sin(a), dy = b * 0.5, dz = Math.cos(a);
        twinkle({ x: x + dx * r, y: y + dy * r, z: z + dz * r, vx: dx * pull, vy: dy * pull, vz: dz * pull, at: now, lasts, size: MAGIC.size * (0.6 + 0.7 * Math.random()) }, colors);
      }
      bolts.frame(now, passed);
      for (let i = shown; i < halos.length; i++) halos[i]!.visible = false;
      stars.visible = false;
      for (const [i, one] of sparkles.entries()) {
        const t = one ? (now - one.at) / one.lasts : 1, seconds = one ? (now - one.at) / 1000 : 0; if (t >= 1) sparkles[i] = null;
        // Each twinkles once or twice while it goes.
        if (one && t < 1) { stars.visible = true; puppet.position.set(one.x + one.vx * seconds, Math.max(0.05, one.y + one.vy * seconds), one.z + one.vz * seconds); puppet.quaternion.copy(FACING); puppet.rotateZ(one.turn + t); puppet.scale.setScalar(Math.max(0.0001, one.size * Math.sin(Math.PI * t ** 0.6) * (0.75 + 0.25 * Math.sin(now / 38 + i)))); } else puppet.scale.setScalar(0);
        puppet.updateMatrix(); stars.setMatrixAt(i, puppet.matrix);
      }
      stars.instanceMatrix.needsUpdate = true;
      for (const [who, s] of fight.swings) {
        const stabs = s.weapon === 'edelweiss_spear' || s.weapon === 'moonsliver';
        if (!stabs && !streaks.has(who)) continue;
        const own: Weapon = WEAPONS[s.weapon], look = STREAKS[s.weapon === 'moonsliver' ? 'moonsliver' : 'edelweiss_spear'], move = moveIn(s.weapon, s.move), at = who === game.you ? game.position : game.people.get(who)?.shown;
        // Cuts have a trail of their own instead.
        const age = stabs && move && (move.line ?? own.line) ? now - whenOf(s, move.contact) + 45 : -1, q = age / look.lasts, seen = stabs && at !== undefined && q > 0 && q < 1;
        let line = streaks.get(who);
        if (!line) {
          if (!seen) continue;
          const paint = stabbing(); line = { paint, mesh: new THREE.Mesh(streak, paint), of: null, far: 0, tip: new THREE.Vector3(), end: new THREE.Vector3() }; line.mesh.renderOrder = 4; group.add(line.mesh); streaks.set(who, line);
        }
        line.mesh.visible = seen;
        if (!seen || !move) continue;
        // It lies on the shaft where that is drawn, and stays where the point got furthest while the spear goes back.
        const person = game.people.get(who);
        if (line.of !== s) { line.of = s; line.far = 0; }
        if (person?.pose) {
          const tip = onBlade(person.shown, person.pose, tipOf(s.weapon) + 0.12, spot).sub(low.set(person.shown.x, 0, person.shown.z)), far = tip.x * Math.sin(s.dir) + tip.z * Math.cos(s.dir);
          if (far > line.far) { line.far = far; line.tip.copy(tip); onBlade(person.shown, person.pose, 0, line.end).sub(low); }
        }
        if (!line.far) { line.mesh.visible = false; continue; }
        // As wind, it is left in the air once, when the point is about as far out as it gets. What an element does to a stab stays as it is.
        if (wind.trail !== 'today' && !elementsOf(game).edges.get(who)) {
          line.mesh.visible = false;
          if (q < 0.3 || line.blown === s) continue;
          line.blown = s; const { x: ox, z: oz } = person?.shown ?? at, hand = line.end.clone(), point = line.tip.clone().addScaledVector(line.tip.clone().sub(line.end), 0.25); hand.x += ox; hand.z += oz; point.x += ox; point.z += oz;
          airOf(game).stab(hand, point, 0.13 * look.wide, tintOf(s.weapon, null), now); continue;
        }
        // Its back end follows the point, and the point shoots on a little in the same direction, so that it is long at first and then runs out at the front.
        const back = clamp((q - 0.15) / 0.85) * 0.8, wide = (s.move === own.moves.length - 1 || s.move === own.moves.length + (own.then?.length ?? 0) ? 0.95 : s.weapon === 'moonsliver' ? 0.6 : move.steps ? 0.7 : 0.55) * (1 - q * 0.65) * look.wide;
        const { x: atX, z: atZ } = person?.shown ?? at, front = spot.copy(line.tip).sub(line.end).multiplyScalar(0.06 + look.shoots * q).add(line.tip), tail = low.lerpVectors(line.end, front, back), long = Math.max(0.05, tail.distanceTo(front));
        line.mesh.position.set(atX + (tail.x + front.x) / 2, (tail.y + front.y) / 2 + 0.07, atZ + (tail.z + front.z) / 2); line.mesh.scale.set(wide, 1, long);
        line.mesh.lookAt(atX + front.x, front.y + 0.07, atZ + front.z);
        line.paint.opacity = look.strong * (1 - q) ** 0.7;
      }
      for (const [who, s] of streaks) if (!fight.swings.has(who)) { group.remove(s.mesh); s.paint.dispose(); streaks.delete(who); }
    },
  };
}
export const tiers = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
