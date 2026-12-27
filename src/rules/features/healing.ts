// Healing: the Bloom Staff, the Harvest Sickle's sweep, the Glow Lantern and the Balm Leaf. Only in worlds with gear.
// Whoever gets health from a friend's weapon or light also glows for a while, see glow.ts.
import type { Adventure, Note } from '../adventure';
import { STEP_MS, WALK_SPEED } from '../config';
import type { Player } from '../world';
import type { Ability } from './abilities';
import { buildOf, type Element, type SlotBuild } from './build';
import { CASTS, ETHEREAL, foesIn, harm, heal as giveHealth, healthOf, impsIn, isDown, mindsIn, STRUCK, SWUNG, touched, WEAPONS, zap, type Foe, type Weapon, type WeaponName } from './combat';
import type { Feature } from './feature';
import { giveGlow, dimGlow, GLOW, glowLeft, glowOf } from './glow';
import { GRUDGE, grudgesOf } from './grudges';
import { wrap, type Imp } from './imps';
import { isRaised } from './shield';
import { far as gap } from '../numbers';

/** One cast is three pulses, at these moments. The last one gives the glow. */
export const STAFF = {
  pulses: [{ at: 450, heals: 4 }, { at: 950, heals: 4 }, { at: 1550, heals: 8 }],
  /** For each pulse on an enemy, and what part of the health you get if you heal yourself. */
  damage: 2, self: 0.5,
  /** Tiles. A beam that has begun holds a little further, and a mouse picks a friend this near to where it points. */
  reach: WEAPONS.bloom_staff.reach, holds: 9, aim: 3,
} as const;
/** The Silver Staff's waves of light, see cloud-staff.ts. In tiles, and tiles for each second. wide: to each side, when it leaves and at the end. back: what its holder gets for a wave that hits an enemy. */
export const WAVE = { heals: 5, damage: 7, back: 1.5, reach: WEAPONS.cloud_staff.reach, speed: 10, from: 0.4, wide: [0.75, 1.6] } as const;
/** The rings of light at the end of its combo, which go this wide in every direction. The staff touches the ground with the first. */
export const RINGS = { pulses: [{ at: WEAPONS.cloud_staff.moves[2].contact, heals: 4 }, { at: 640, heals: 4 }, { at: 880, heals: 8 }], damage: 5, self: STAFF.self, wide: 3.6 } as const;
/** What a staff that heals does, pulse by pulse over its whole combo. Null for any other item. */
const LIGHTS = [WAVE, WAVE, ...RINGS.pulses.map(({ heals }) => ({ heals, damage: RINGS.damage }))], BEAM = STAFF.pulses.map(({ heals }) => ({ heals, damage: STAFF.damage }));
export const staffOf = (item: string | undefined): { readonly pulses: readonly { heals: number; damage: number }[] } | null => (item === 'bloom_staff' ? { pulses: BEAM } : item === 'cloud_staff' ? { pulses: LIGHTS } : null);
/** For you and for the friend within `reach` tiles who needs it most, once for each sweep that hits. */
export const SICKLE = { heals: 2.5, reach: 5 } as const;
export const LANTERN = {
  heals: 10, wait: 6000, lasts: 8000,
  /** How far away you can set it, and how close someone has to come to it, in tiles. */
  reach: 5, near: 0.75,
  /** With a life pendant it heals one more person this near, and with another pendant it hurts each enemy who touches it once. */
  shares: 5, damage: 8, /** The part of that health for whoever took it, if nobody else is near. */ alone: 0.5,
  /** Without a mouse it is set this far ahead. */
  ahead: 2,
} as const;
/** The Balm Leaf heals each time the piece it is attached to is used. wait: for a main hand, which hits all the time. */
export const BALM = { heals: 8, wait: 4000, reach: 2 } as const;

/** Called for every pulse and sweep of a weapon that heals a friend, also one with full health, and for every pulse on yourself. */
export interface Healed { player: Player; friend: Player; /** How much they really got. */ much: number; /** From 0. */ pulse: number }
export const HEALED: ((adventure: Adventure, healed: Healed) => void)[] = [];

/** Called when someone's staff ends with its last pulse. */
export const CAST: ((adventure: Adventure, player: Player, dir: number) => void)[] = [];
/** Called where a lantern's light is set. */
export const LIT: ((adventure: Adventure, player: Player, at: { x: number; z: number }, dir: number) => void)[] = [];

type HealFrom = 'staff' | 'sickle' | 'lantern' | 'balm' | 'clover' | 'lent' | 'steal' | 'ethereal' | 'pendant';
/** What the browser hears. */
export type HealingNews =
  /** Someone's staff begins, at a person or at an enemy. ms: how long it takes. */
  | { beam: number; to: number | null; foe: number | null; ms: number }
  /** It ends early. */
  | { ends: number }
  /** Someone got health. from: what gave it. */
  | { heal: number; to: number; much: number; from: HealFrom }
  /** Someone's Balm Leaf did its work for these people, also for those who had full health. */
  | { balm: number; to: number[] }
  | { glow: number; ms: number }
  /** A light, set or still there. by: who set it. */
  | { light: number; by: number; x: number; z: number; element: Element | null; near: number; left: number }
  /** A light goes out. to: who took it, or null. */
  | { out: number; to: number | null }
  /** How everyone is, when somebody's health changed. */
  | { well: [who: number, health: number, most: number][] };

interface Cast { player: Player; to: Player | null; foe: Imp | Foe | null; pulses: { at: number; heals: number; nth: number }[] }
interface Light { id: number; owner: Player; x: number; z: number; near: number; heals: number; ends: number; element: Element | null; piece: SlotBuild; /** Enemies it hurt, and people it made glow. */ met: Set<unknown> }
interface Healing { casts: Cast[]; /** Friends whom an ethereal blade is about to touch. */ touches: { at: number; player: Player; run: () => void }[]; lights: Light[]; next: number; balms: Map<string, number>; told: string; toldAt: number }
const all = new WeakMap<Adventure, Healing>();
const healingIn = (adventure: Adventure): Healing => all.get(adventure) ?? all.set(adventure, { casts: [], touches: [], lights: [], next: 1, balms: new Map(), told: '', toldAt: 0 }).get(adventure)!;
const tell = (adventure: Adventure, news: HealingNews, to?: Player) => adventure.news('healing', news as Note, to);
const tidy = (n: number) => Math.round(n * 10) / 10;
const twice = (piece: SlotBuild | null) => (piece?.twice ? 1.5 : 1);

/** Someone heals someone. Every enemy that is after either of them holds it against the healer, who also gets their share when it is beaten. */
export function heal(adventure: Adventure, healer: Player, to: Player, much: number, from: HealFrom, piece: SlotBuild | null): number {
  const got = giveHealth(adventure, to, tidy(much));
  if (!got) return 0;
  tell(adventure, { heal: healer.id, to: to.id, much: tidy(got), from });
  const grudges = grudgesOf(adventure), minds = (foe: number, target: number | null) => [healer.id, to.id].some(id => target === id || grudges.has(foe, id));
  const size = got * GRUDGE.heal * buildOf(adventure, healer).grudge * (piece?.grudge ?? 1);
  for (const imp of impsIn(adventure).values()) if (imp.state !== 'dead' && imp.state !== 'sprout' && !imp.returning && minds(imp.id, imp.target)) { grudges.add(healer, imp.id, size); imp.hitBy.add(adventure.key(healer)); }
  for (const { mind } of mindsIn(adventure)) if (minds(mind.id, mind.target)) { grudges.add(healer, mind.id, size); mind.hitBy.add(healer.id); }
  return got;
}
/** Nobody makes themselves glow. */
export function glow(adventure: Adventure, healer: Player, to: Player) {
  if (healer === to || isDown(adventure, to)) return;
  giveGlow(adventure, to);
  tell(adventure, { glow: to.id, ms: GLOW.lasts });
}
/** Whoever needs it most of the people this near, and the closest of those who need it equally. */
export function neediest(adventure: Adventure, at: { x: number; z: number }, reach: number, without: readonly Player[]): Player | undefined {
  const share = (p: Player) => { const { health, most } = healthOf(adventure, p); return health / most; };
  return [...adventure.players.values()].filter(p => !without.includes(p) && !isDown(adventure, p) && gap(p, at) <= reach).sort((a, b) => share(a) - share(b) || gap(a, at) - gap(b, at))[0];
}
/** The Balm Leaf: whoever uses the piece it is attached to, and friends around `at`. */
export function balm(adventure: Adventure, player: Player, at: { x: number; z: number } = player) {
  const to = [...adventure.players.values()].filter(p => (p === player || gap(p, at) <= BALM.reach) && !isDown(adventure, p));
  if (!to.length) return;
  tell(adventure, { balm: player.id, to: to.map(p => p.id) });
  for (const p of to) heal(adventure, player, p, BALM.heals, 'balm', null);
}
/** On a main hand it waits, because that hits all the time. */
export function balmOnHit(adventure: Adventure, player: Player, at?: { x: number; z: number }) {
  const { balms } = healingIn(adventure), key = adventure.key(player);
  if (adventure.now < (balms.get(key) ?? 0)) return;
  balms.set(key, adventure.now + BALM.wait);
  balm(adventure, player, at);
}

/** How much further a staff reaches with its board. */
const bigOf = (adventure: Adventure, player: Player) => buildOf(adventure, player).slots.weapon?.bigger ?? 1;
CASTS.bloom_staff = (adventure, player, at, quick) => {
  const { aim } = STAFF, reach = STAFF.reach * bigOf(adventure, player), friends = [...adventure.players.values()].filter(p => p !== player && !isDown(adventure, p) && gap(p, player) <= reach);
  const { health, most } = healthOf(adventure, player);
  let to: Player | null = null, foe: Imp | Foe | null = null;
  if (at) {
    // An enemy right under the mouse comes before a friend who is only near it.
    const friend = friends.sort((a, b) => gap(a, at) - gap(b, at))[0], pointed = gap(player, at) <= reach + 1 ? touched(adventure, at, 0.6) : null;
    if (friend && gap(friend, at) <= (pointed ? 0.8 : aim)) to = friend;
    else if (pointed) foe = pointed;
  } else {
    to = neediest(adventure, player, reach, [player]) ?? null;
    if (!to && health >= most) foe = closest(adventure, player, reach);
  }
  if (!to && !foe) to = player;
  const mine = healingIn(adventure), { now } = adventure;
  mine.casts.push({ player, to, foe, pulses: STAFF.pulses.map((p, nth) => ({ at: now + p.at / quick, heals: p.heals, nth })) });
  tell(adventure, { beam: player.id, to: to?.id ?? null, foe: foe ? ('id' in foe ? foe.id : foe.mind?.id ?? null) : null, ms: Math.round(WEAPONS.bloom_staff.moves[0].time / quick) });
};
function closest(adventure: Adventure, at: { x: number; z: number }, reach: number): Imp | Foe | null {
  const foes: (Imp | Foe)[] = [...[...impsIn(adventure).values()].filter(imp => imp.state !== 'dead' && imp.state !== 'sprout'), ...foesIn(adventure)];
  return foes.filter(f => gap(f, at) <= reach).sort((a, b) => gap(a, at) - gap(b, at))[0] ?? null;
}
const gone = (adventure: Adventure, who: Imp | Foe) => ('id' in who ? who.hp <= 0 || !impsIn(adventure).has(who.id) : !foesIn(adventure).has(who));

function pulse(adventure: Adventure, cast: Cast, heals: number, nth: number) {
  const { player, to, foe } = cast, other = to ?? foe;
  beat(adventure, cast, heals, nth);
  if (nth === STAFF.pulses.length - 1) for (const heard of CAST) heard(adventure, player, other && other !== player ? Math.atan2(other.x - player.x, other.z - player.z) : player.facing);
}
function beat(adventure: Adventure, { player, to, foe }: Cast, heals: number, nth: number) {
  const piece = buildOf(adventure, player).slots.weapon, stronger = (piece?.stronger ?? 1) * twice(piece);
  if (foe) {
    const dir = Math.atan2(foe.x - player.x, foe.z - player.z), damage = tidy(STAFF.damage * stronger * glowOf(adventure, player));
    zap(adventure, player, foe, dir, { damage, stagger: 1, push: 0 });
    for (const heard of STRUCK) heard(adventure, { player, who: foe, damage, dir, move: nth });
    return;
  }
  if (!to) return;
  const last = nth === STAFF.pulses.length - 1, much = heal(adventure, player, to, heals * stronger * (to === player ? STAFF.self : 1), 'staff', piece);
  if (piece?.mends) balmOnHit(adventure, player, to);
  for (const heard of HEALED) heard(adventure, { player, friend: to, much, pulse: nth });
  if (last) glow(adventure, player, to);
}

/** Their last sweep that healed, so that one that hits several enemies heals once. */
const swept = new WeakMap<Player, number>();
STRUCK.push((adventure, { player, move }) => {
  const piece = buildOf(adventure, player).slots.weapon;
  if (piece?.mends) balmOnHit(adventure, player);
  if (piece?.item !== 'harvest_sickle' || move !== WEAPONS.harvest_sickle.moves.length - 1 || swept.get(player) === adventure.now) return;
  swept.set(player, adventure.now);
  const much = SICKLE.heals * piece.stronger * twice(piece), friend = neediest(adventure, player, SICKLE.reach, [player]);
  heal(adventure, player, player, much, 'sickle', piece);
  if (!friend) return;
  const got = heal(adventure, player, friend, much, 'sickle', piece);
  for (const heard of HEALED) heard(adventure, { player, friend, much: got, pulse: move });
  glow(adventure, player, friend);
});

/** An ethereal blade heals every friend it touches, and its last blow makes them glow. The first blows are decided when someone presses, and heal when they land. */
SWUNG.push((adventure, { player, dir, move }) => {
  const piece = buildOf(adventure, player).slots.weapon;
  if (!piece?.ethereal || !(piece.item in WEAPONS)) return;
  const weapon: Weapon = WEAPONS[piece.item as WeaponName], blow = weapon.moves[move]!, reach = (blow.reach ?? weapon.reach) * piece.bigger + ETHEREAL.wide, arc = blow.arc ?? weapon.arc;
  const touch = () => {
    if (isDown(adventure, player)) return;
    const from = { x: player.x + Math.sin(dir) * (weapon.ahead ?? 0), z: player.z + Math.cos(dir) * (weapon.ahead ?? 0) };
    for (const friend of adventure.players.values()) {
      if (friend === player || isDown(adventure, friend) || gap(friend, from) > reach || (gap(friend, from) > 0.2 && Math.abs(wrap(Math.atan2(friend.x - from.x, friend.z - from.z) - dir)) > arc)) continue;
      const much = heal(adventure, player, friend, blow.damage * ETHEREAL.heals * piece.stronger * twice(piece), 'ethereal', piece);
      for (const heard of HEALED) heard(adventure, { player, friend, much, pulse: move });
      if (move === weapon.moves.length - 1) glow(adventure, player, friend);
    }
  };
  if (blow.charges) touch(); else healingIn(adventure).touches.push({ at: adventure.now + blow.contact, player, run: touch });
});

/** Sets a light on the ground. */
export function setLight(adventure: Adventure, owner: Player, { x, z }: { x: number; z: number }, heals: number, piece: SlotBuild) {
  const mine = healingIn(adventure), light: Light = { id: mine.next++, owner, x: tidy(x), z: tidy(z), near: LANTERN.near * piece.bigger, heals, ends: adventure.now + LANTERN.lasts, element: piece.element, piece, met: new Set() };
  mine.lights.push(light); show(adventure, light);
}
/** Right click sets a light on the ground. */
export const setLantern: Ability = {
  wait: LANTERN.wait,
  use(adventure, player, { dir, at }, piece) {
    const way = at && gap(at, player) > 0.1 ? Math.atan2(at.x - player.x, at.z - player.z) : dir, far = Math.min(LANTERN.reach, at ? gap(at, player) : LANTERN.ahead);
    // It stops in front of a wall, a tree or deep water, so that everyone can get to it.
    const spot = (long: number, side = 0) => {
      const body = { x: player.x, z: player.z, facing: way }, parts = Math.ceil(long / 0.1), step = long / parts / (WALK_SPEED * STEP_MS / 1000);
      for (let i = 0; i < parts; i++) adventure.land.walk(body, { dx: Math.sin(way + side) * step, dz: Math.cos(way + side) * step });
      return { x: tidy(body.x), z: tidy(body.z) };
    };
    const first = spot(far), much = LANTERN.heals * piece.stronger;
    setLight(adventure, player, first, much, piece);
    if (piece.twice) setLight(adventure, player, spot(Math.max(1.2, far), 0.5), much * 0.5, piece);
    for (const heard of LIT) heard(adventure, player, first, way);
    return true;
  },
};
const show = (adventure: Adventure, l: Light, to?: Player) => tell(adventure, { light: l.id, by: l.owner.id, x: l.x, z: l.z, element: l.element, near: tidy(l.near), left: l.ends - adventure.now }, to);

/** Whether it is used up or over. */
function shine(adventure: Adventure, light: Light): boolean {
  const { owner, element, heals, piece } = light;
  if (adventure.now >= light.ends) { tell(adventure, { out: light.id, to: null }); return true; }
  for (const p of adventure.players.values()) {
    if (gap(p, light) > light.near || isDown(adventure, p)) continue;
    if (!light.met.has(p)) { light.met.add(p); glow(adventure, owner, p); }
    // Someone with full health glows but leaves it for whoever needs it.
    if (!heal(adventure, owner, p, heals, 'lantern', piece)) continue;
    const more = element === 'life' ? neediest(adventure, light, LANTERN.shares, [p]) : undefined;
    if (more) { heal(adventure, owner, more, heals, 'lantern', piece); glow(adventure, owner, more); }
    // With nobody else there, whoever took it gets some of that.
    else if (element === 'life') heal(adventure, owner, p, heals * LANTERN.alone, 'lantern', piece);
    tell(adventure, { out: light.id, to: p.id });
    return true;
  }
  if (element === 'fire' || element === 'lightning') {
    const foes: (Imp | Foe)[] = [...impsIn(adventure).values()].filter(imp => imp.state !== 'dead' && imp.state !== 'sprout');
    for (const foe of [...foes, ...foesIn(adventure)]) {
      if (light.met.has(foe) || gap(foe, light) > light.near + ('radius' in foe ? foe.radius : 0.3)) continue;
      light.met.add(foe);
      harm(adventure, owner, foe, tidy(LANTERN.damage * piece.stronger), piece);
    }
  }
  return false;
}

/** Not more often than this, in milliseconds. */
const WELL = 200;
/** Friends see how much health someone has, so that a healer knows who needs it. */
function share(adventure: Adventure, mine: Healing) {
  if (adventure.players.size < 2 || adventure.now - mine.toldAt < WELL) return;
  const well = [...adventure.players.values()].map(p => { const { health, most } = healthOf(adventure, p); return [p.id, Math.round(health), most] as [number, number, number]; }), text = JSON.stringify(well);
  if (text === mine.told) return;
  mine.told = text; mine.toldAt = adventure.now;
  tell(adventure, { well });
}

export const healing: Feature = {
  gear: true,
  joined(adventure, player) {
    const mine = healingIn(adventure);
    mine.told = '';
    for (const light of mine.lights) show(adventure, light, player);
    for (const p of adventure.players.values()) { const ms = glowLeft(adventure, p); if (ms) tell(adventure, { glow: p.id, ms }, player); }
  },
  left(adventure, player) {
    const mine = healingIn(adventure);
    mine.casts = mine.casts.filter(c => c.player !== player && c.to !== player);
    mine.touches = mine.touches.filter(t => t.player !== player);
  },
  step(adventure) {
    const mine = healingIn(adventure), { now } = adventure;
    for (const player of adventure.players.values()) if (glowLeft(adventure, player) && isDown(adventure, player)) { dimGlow(adventure, player); tell(adventure, { glow: player.id, ms: 0 }); }
    mine.casts = mine.casts.filter(cast => {
      const { player, to, foe } = cast, other = to ?? foe!;
      if (isDown(adventure, player) || player.dash || isRaised(adventure, player) || (to ? isDown(adventure, to) : gone(adventure, foe!)) || gap(player, other) > STAFF.holds * bigOf(adventure, player)) { tell(adventure, { ends: player.id }); return false; }
      while (cast.pulses.length && cast.pulses[0]!.at <= now) { const { heals, nth } = cast.pulses.shift()!; pulse(adventure, cast, heals, nth); }
      return cast.pulses.length > 0;
    });
    const due = mine.touches.filter(t => t.at <= now);
    if (due.length) { mine.touches = mine.touches.filter(t => t.at > now); for (const t of due) t.run(); }
    mine.lights = mine.lights.filter(light => !shine(adventure, light));
    share(adventure, mine);
  },
};
