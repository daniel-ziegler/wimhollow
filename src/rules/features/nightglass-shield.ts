// The Nightglass Shield, the endgame weapon of tanks. Every hit that its owner takes cracks it, and light shines out of each crack. The huge bash at the end of its combo lets all of that light out at once, over everyone around.
// Its right click sends a ghost of it to wherever somebody points, through everyone on the way, and marks them. Pressed again, it takes its owner to the ghost, wherever that is just then. Their next hit on somebody marked does more, and makes them go for its owner.
import type { Adventure, Note } from '../adventure';
import type { ItemId } from '../items';
import { far as gap, round } from '../numbers';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import { buildOf, type Element, type SlotBuild } from './build';
import { twiceOf } from './way-numbers';
import { alongLine, enemiesNear, foesIn, hurled, rams as ramsInto, HURTS, impsIn, isDown, moveIn, special, STRUCK, stun, SWUNG, weaponOf, WEAPONS, wield, type Foe } from './combat';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { glowOf } from './glow';
import { grudgesOf } from './grudges';
import { shieldsBy } from './helping';
import type { Imp } from './imps';
import { kindOf } from './kinds';
import { cameBy, dashTo, fades, isThere, send, sentBy, sentTo, whereIs, type Sending, type Spot } from './sent';
import { ownGrudge } from './shield';
import { dealsAs } from './sources';

/** most: how many cracks there can be. lasts: after so many milliseconds without a new one they close. part: how much of the last blow's damage each of them does to everyone around. wide: how far that goes, in tiles. stuns: how long it stuns with all of them, in milliseconds. */
export const CRACKS = { most: 5, lasts: 12_000, part: 0.3, wide: 3, stuns: 700 };
/** The ghost of it that the right click sends out, see sent.ts. */
export const GHOST: Sending = { near: 1.5, far: 9, fast: 38, stays: 2500, safe: 220, through: true, dash: 65.8 };
/** What it does on its way. wide: how wide it hits, to each side. grudge: how many times its damage counts as Grudge, with what the shield has by itself. */
export const PASSES = { wide: 0.6, grudge: 24 };
/** The dash to it hits everyone on the way, each as they are passed. wide: how wide, to each side. ahead: so far ahead of them the shield is. ends: and how far it gets as they stop. behind: whoever is this far behind where they were a step ago isn't hit any more, so that nobody who walks onto their path once they are past is hit late. */
export const RAMS = { wide: 0.9, ahead: 0.45, ends: 1.3, behind: 0.4 };
/** The ghost stays where it is until its owner has come to it, and then it breaks. That hurts everyone around for a little, and makes them very angry. wide: how far it goes, in tiles. grudge: how many times its damage counts as Grudge, with what the shield has by itself. */
export const ARRIVES = { wide: 2.4, damage: 5, stagger: 10, push: 1, grudge: 24 };
/** The mark that it leaves, for `lasts` milliseconds or until its owner's next hit. That does so much more damage, and makes the enemy go for them for so long. */
export const MARK = { lasts: 6000, damage: 9, stagger: 6, taunts: 2000 };

export type NightglassNews =
  /** So many cracks are in it now. fresh: one of them is new. */
  | { t: 'cracks'; by: number; many: number; fresh?: true }
  | { t: 'bursts'; by: number; x: number; z: number; far: number; many: number; element: Element | null }
  /** Its ghost leaves from here, this way and this far. */
  | { t: 'sends'; by: number; x: number; z: number; dir: number; far: number }
  /** They dash to it, or it was left alone for too long. */
  | { t: 'dashes' | 'fades'; by: number }
  /** They have come to it, and it breaks. */
  | { t: 'arrives'; by: number; x: number; z: number }
  /** An enemy is marked, or the mark goes off or is over. imp: its number, or null for a boss, which is at x and z. */
  | { t: 'marks' | 'pops' | 'clears'; by: number; imp: number | null; x: number; z: number; element?: Element | null };
const tell = (adventure: Adventure, news: NightglassNews, to?: Player) => adventure.news('nightglassShield', news as unknown as Note, to);

/** So much later than their blow the last steps of a dash may come, in milliseconds. */
const STEPS_LATE = 250;
interface Has { many: number; /** When the last one came. */ came: number }
/** What the ghost of somebody does on this flight. met: whom it has hit. on: how far it had come in the last step. */
interface Pass { met: Set<Imp | Foe>; /** Friends it has protected. */ had: Set<Player>; on: number; damage: number; grudge: number; wide: number }
/** Somebody in the dash: from where, which way and how far. */
interface Ram { /** How far they had come in the last step. */ came: number; met: Set<Imp | Foe>; from: Spot; dir: number; far: number; until: number; /** Their blow is due, and where the ghost stands. */ ends?: { at: Spot; until: number } }
interface State { rams: Map<Player, Ram>; cracks: Map<Player, Has>; passes: Map<Player, Pass>; /** Whom somebody has marked, and until when. */ marks: Map<Player, Map<Imp | Foe, number>>; /** Who is in the dash, which isn't the last blow of a combo, until when. */ dashes: Map<Player, number> }
const states = new WeakMap<Adventure, State>();
const stateOf = (adventure: Adventure): State => states.get(adventure) ?? states.set(adventure, { cracks: new Map(), passes: new Map(), marks: new Map(), dashes: new Map(), rams: new Map() }).get(adventure)!;
const holds = (adventure: Adventure, player: Player) => !isDown(adventure, player) && weaponOf(wornBy(adventure, player)) === 'nightglass_shield';
export const cracksOf = (adventure: Adventure, player: Player) => stateOf(adventure).cracks.get(player)?.many ?? 0;
const LAST = WEAPONS.nightglass_shield.moves.length - 1;
const might = (adventure: Adventure, player: Player, piece: SlotBuild) => piece.stronger * twiceOf(piece.twice) * glowOf(adventure, player);
function closes(adventure: Adventure, player: Player) { if (stateOf(adventure).cracks.delete(player)) tell(adventure, { t: 'cracks', by: player.id, many: 0 }); }

// A hit cracks it however little of it is left after armor.
HURTS.push((adventure, player, damage) => {
  if (damage <= 0 || !holds(adventure, player)) return damage;
  const { cracks } = stateOf(adventure), many = Math.min(CRACKS.most, (cracks.get(player)?.many ?? 0) + 1);
  cracks.set(player, { many, came: adventure.now });
  tell(adventure, { t: 'cracks', by: player.id, many, fresh: true });
  return damage;
});
/** The last blow of the combo lets the light out. rang: that was the right click, which keeps it. */
SWUNG.push((adventure, { player, damage, move, rang }) => {
  if (rang || move !== LAST || !holds(adventure, player)) return;
  const { dashes } = stateOf(adventure), until = dashes.get(player) ?? 0;
  if (dashes.delete(player) && adventure.now < until) return;
  const many = cracksOf(adventure, player), piece = buildOf(adventure, player).slots.weapon;
  if (!many || !piece) return;
  const far = CRACKS.wide * piece.bigger, { x, z } = player;
  stateOf(adventure).cracks.delete(player);
  tell(adventure, { t: 'bursts', by: player.id, x: round(x), z: round(z), far: round(far), many, element: piece.element });
  for (const who of enemiesNear(adventure, player, far + 2)) {
    if (gap(who, player) - ('radius' in who ? who.radius : 0.3) > far) continue;
    if (many === CRACKS.most) stun(adventure, who, CRACKS.stuns * piece.efficacy);
    dealsAs('swing', () => { wield(adventure, player, who, Math.atan2(who.x - x, who.z - z), { damage: round(damage * CRACKS.part * many), stagger: 6, push: 0, still: true }); });
  }
});

const alive = (adventure: Adventure, who: Imp | Foe) => ('kind' in who ? impsIn(adventure).get(who.id) === who && who.state !== 'dead' : foesIn(adventure).has(who));
const tellMark = (adventure: Adventure, t: 'marks' | 'pops' | 'clears', by: Player, who: Imp | Foe, to?: Player) => tell(adventure, { t, by: by.id, imp: 'kind' in who ? who.id : null, x: round(who.x), z: round(who.z), ...(t === 'pops' && { element: buildOf(adventure, by).slots.weapon?.element ?? null }) }, to);
export const isMarked = (adventure: Adventure, player: Player, who: Imp | Foe) => stateOf(adventure).marks.get(player)?.has(who) ?? false;
function marks(adventure: Adventure, player: Player, who: Imp | Foe) {
  if (!alive(adventure, who)) return;
  const all = stateOf(adventure).marks, own = all.get(player) ?? all.set(player, new Map()).get(player)!;
  own.set(who, adventure.now + MARK.lasts);
  tellMark(adventure, 'marks', player, who);
}
/** Any hit of its owner uses the mark up, also that of the dash, and of the next ghost. */
STRUCK.push((adventure, { player, who, dir }) => {
  if (!stateOf(adventure).marks.get(player)?.delete(who)) return;
  const piece = buildOf(adventure, player).slots.weapon;
  if (!piece || !alive(adventure, who)) return;
  tellMark(adventure, 'pops', player, who);
  const foe = 'kind' in who ? who.id : who.mind?.id;
  if (foe !== undefined) grudgesOf(adventure).taunt(player, [foe], MARK.taunts * piece.efficacy, 0);
  dealsAs('ability', () => { wield(adventure, player, who, dir, { damage: round(MARK.damage * might(adventure, player, piece)), stagger: MARK.stagger, push: 0, still: true }); });
});

const sends: Ability = {
  wait: 5000,
  use(adventure, player, { dir, at, power }, piece) {
    const to: Spot = at ?? { x: player.x + Math.sin(dir) * GHOST.far, z: player.z + Math.cos(dir) * GHOST.far };
    return special(adventure, player, dir, () => {
      const sent = sentTo(adventure.land, 'nightglass_shield', GHOST, player, to, adventure.now, dir, piece.bigger), own = WEAPONS.nightglass_shield.special.damage * power;
      send(adventure, player, sent);
      stateOf(adventure).passes.set(player, { met: new Set(), had: new Set(), on: 0, damage: own, grudge: PASSES.grudge + piece.grudge - ownGrudge('nightglass_shield'), wide: PASSES.wide * piece.bigger });
      tell(adventure, { t: 'sends', by: player.id, x: round(sent.from.x), z: round(sent.from.z), dir: round(sent.dir), far: round(sent.far) });
      for (const heard of SWUNG) heard(adventure, { player, damage: round(own * might(adventure, player, piece)), dir: sent.dir, move: LAST, rang: true });
    });
  },
  again(adventure, player, { at }) {
    if (!holds(adventure, player)) return;
    const state = stateOf(adventure);
    // Whoever it has just come to is hit before they are gone.
    passesBy(adventure, player);
    const from = { x: player.x, z: player.z };
    if (!at || !dashTo(adventure, player, at, 'nightglass_shield', DASHES, 1, undefined, () => {
      const ram = state.rams.get(player); if (!ram) return;
      ram.ends = { at, until: adventure.now + STEPS_LATE }; arrivesBy(adventure, player, ram);
    })) return;
    state.rams.set(player, { came: 0, met: new Set(), from, dir: Math.atan2(at.x - from.x, at.z - from.z), far: gap(from, at), until: adventure.now + 1500 });
    state.passes.delete(player); state.dashes.set(player, adventure.now + 1500);
    tell(adventure, { t: 'dashes', by: player.id });
  },
};
/** Which move the dash is, counted on from the combo. */
export const DASHES = WEAPONS.nightglass_shield.moves.length + 1;
Object.assign(ABILITIES as { [I in ItemId]?: Ability }, { nightglass_shield: sends });

const mightOf = (adventure: Adventure, player: Player) => { const piece = buildOf(adventure, player).slots.weapon; return piece ? might(adventure, player, piece) : 1; };
/** Their blow is due, and it lands once their steps have taken them there, because those may come a little after it. */
function arrivesBy(adventure: Adventure, player: Player, ram: Ram) {
  if (!ram.ends || (alongLine(player.x - ram.from.x, player.z - ram.from.z, ram.dir).on < ram.far - 0.2 && adventure.now < ram.ends.until)) return;
  ramsBy(adventure, player, ram, RAMS.ends); stateOf(adventure).rams.delete(player); breaksAt(adventure, player, ram.ends.at);
  for (const heard of SWUNG) heard(adventure, { player, damage: round(moveIn('nightglass_shield', DASHES).damage * mightOf(adventure, player)), dir: ram.dir, move: LAST });
}
/** It hits whoever they have come to in their dash. ahead: how far the shield is ahead of them. */
function ramsBy(adventure: Adventure, player: Player, ram: Ram, ahead: number = RAMS.ahead) {
  const { met, from, dir, far, came } = ram;
  const own = moveIn('nightglass_shield', DASHES), bigger = buildOf(adventure, player).slots.weapon?.bigger ?? 1, along = Math.min(far, alongLine(player.x - from.x, player.z - from.z, dir).on), on = along + ahead * bigger;
  ram.came = along;
  for (const who of enemiesNear(adventure, player, far + 3)) {
    const line = alongLine(who.x - from.x, who.z - from.z, dir), body = 'kind' in who ? kindOf(who).target : who.radius;
    if (met.has(who) || !alive(adventure, who) || line.off > RAMS.wide * bigger + body || line.on < came - body - (came > 0 ? RAMS.behind : 0) || line.on > on + body) continue;
    met.add(who); ramsInto(adventure, player, who, dir, own, LAST);
  }
}
/** It breaks as its owner gets there. */
function breaksAt(adventure: Adventure, player: Player, at: Spot) {
  const piece = buildOf(adventure, player).slots.weapon; if (!piece) return;
  const wide = ARRIVES.wide * piece.bigger, damage = round(ARRIVES.damage * might(adventure, player, piece)), more = ARRIVES.grudge + piece.grudge - ownGrudge('nightglass_shield');
  tell(adventure, { t: 'arrives', by: player.id, x: round(at.x), z: round(at.z) });
  for (const who of enemiesNear(adventure, at, wide + 3)) {
    if (!alive(adventure, who) || gap(who, at) - ('kind' in who ? kindOf(who).target : who.radius) > wide) continue;
    dealsAs('ability', () => { wield(adventure, player, who, Math.atan2(who.x - at.x, who.z - at.z), { damage, stagger: ARRIVES.stagger, push: ARRIVES.push }); });
    // Its damage has made the ordinary Grudge already.
    const foe = 'kind' in who ? who.id : who.mind?.id;
    if (foe !== undefined && alive(adventure, who)) grudgesOf(adventure).add(player, foe, damage * (more - piece.grudge));
  }
}
/** It hits and marks whoever it came past since the last time. Each only once. */
function passesBy(adventure: Adventure, player: Player) {
  const pass = stateOf(adventure).passes.get(player), sent = sentBy(adventure, player);
  if (!pass || !sent) return;
  const { met, on, wide } = pass, now = cameBy(sent, adventure.now), { special: { stagger, push } } = WEAPONS.nightglass_shield;
  if (now <= on && now > 0 && isThere(sent, adventure.now)) return;
  shieldsBy(adventure, player, { x: sent.from.x + Math.sin(sent.dir) * on, z: sent.from.z + Math.cos(sent.dir) * on }, whereIs(sent, adventure.now), pass.had);
  for (const who of enemiesNear(adventure, whereIs(sent, adventure.now), now - on + wide + 3)) {
    const { on: ahead, off } = alongLine(who.x - sent.from.x, who.z - sent.from.z, sent.dir), body = 'kind' in who ? kindOf(who).target : who.radius;
    if (met.has(who) || !alive(adventure, who) || off > wide + body || ahead < on - body || ahead > now + body) continue;
    hurled(adventure, player, who, sent.dir, { damage: pass.damage, stagger, push, still: true }, met.size ? 0 : LAST, pass.grudge);
    met.add(who); marks(adventure, player, who);
  }
  pass.on = now;
}

export const nightglassShield: Feature = {
  gear: true,
  joined(adventure, player) {
    const { cracks, marks } = stateOf(adventure);
    for (const [who, { many }] of cracks) tell(adventure, { t: 'cracks', by: who.id, many }, player);
    for (const [by, all] of marks) for (const who of all.keys()) tellMark(adventure, 'marks', by, who, player);
  },
  left(adventure, player) { const { cracks, passes, marks, dashes, rams } = stateOf(adventure); rams.delete(player); cracks.delete(player); passes.delete(player); marks.delete(player); dashes.delete(player); },
  step(adventure) {
    const { cracks, passes, marks, rams } = stateOf(adventure);
    for (const [player, ram] of [...rams]) if (adventure.now > ram.until || !holds(adventure, player)) rams.delete(player); else { ramsBy(adventure, player, ram); arrivesBy(adventure, player, ram); }
    for (const [player, { came }] of cracks) if (adventure.now > came + CRACKS.lasts || !holds(adventure, player)) closes(adventure, player);
    for (const player of [...passes.keys()]) passesBy(adventure, player);
    for (const player of fades(adventure, 'nightglass_shield')) { passes.delete(player); tell(adventure, { t: 'fades', by: player.id }); }
    for (const [player, all] of marks) for (const [who, until] of all) if (adventure.now > until || !alive(adventure, who) || !holds(adventure, player)) { all.delete(who); tellMark(adventure, 'clears', player, who); }
  },
};
