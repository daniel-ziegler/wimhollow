// The Moonwood Lantern, the endgame weapon of healers. It throws a light that hops from one to the next by itself, from enemies to friends and back: it hurts the ones and heals the others. The last throw of the combo hops twice as often.
// Its right click puts the light around a friend. For a few seconds nothing can bring them down: the blow that would have done it bursts the light instead, which heals them and throws the enemies back.
// It is only for people who can heal and fight at once, so it hits one at a time and not very hard. What each hop does is LANTERN in healing.ts.
import type { Adventure, Note } from '../adventure';
import type { ItemId } from '../items';
import { far as gap, round } from '../numbers';
import type { Player } from '../world';
import { ABILITIES, laterRight, type Ability } from './abilities';
import { buildOf, type Element, type SlotBuild } from './build';
import { BROKEN, CASTS, enemiesNear, foesIn, grandOf, healthOf, impsIn, isDown, moveIn, SAVES, special, STRUCK, SWUNG, weaponOf, WEAPONS, wield, type Foe } from './combat';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { glowOf } from './glow';
import { balmOnHit, CAST, glow, heal, HEALED, LANTERN, livens, mendsWith, neediest, WAVED } from './healing';
import { wrap, type Imp } from './imps';
import { around, blownFrom } from './right-clicks-more';
import { dealsAs } from './sources';

/** lasts: milliseconds. reach: how far away the friend can be, in tiles, and near: how close to them the mouse has to be. saves: what part of their health they have after the blow that would have brought them down. rests: how much longer it takes until the next one after it has saved somebody, in milliseconds. In simulated fights with the Midnight Seamantis, how often it saves was what made the lantern far better than the staff, and how much health the saved person has made no difference. */
export const WARD = { lasts: 3000, reach: 9, near: 2, saves: 0.3, rests: 45_000 };
export type LanternNews =
  /** The light sets off for somebody, from where it was last, or from the lantern if hop is 0. who: a person. foe: the number of an enemy, 0 for a boss. Neither: nobody is there, and it goes out at x, z. */
  | { t: 'hops'; id: number; by: number; hop: number; nth: number; who: number | null; foe: number | null; x: number; z: number; ms: number; element: Element | null }
  /** The light ends where it is. */
  | { t: 'ends'; id: number }
  /** ms: how long somebody is safe, and 0 if that is over and nothing happened. */
  | { t: 'ward'; who: number; by: number; ms: number; element: Element | null }
  /** It has just saved them. */
  | { t: 'saved'; who: number; by: number; x: number; z: number; far: number; element: Element | null };
const tell = (adventure: Adventure, news: LanternNews, to?: Player) => adventure.news('lantern', news as unknown as Note, to);

type Enemy = Imp | Foe;
/** whom: whoever it is on its way to, and since: when it left. met: everyone it was at. first: whether it has yet to come to its first enemy, and its first friend, because the end of a combo counts once for each. */
interface Light { id: number; by: Player; nth: number; hop: number; hops: number; whom: Player | Enemy; arrives: number; power: number; met: Set<Player | Enemy>; first: { foe: boolean; friend: boolean } }
interface Ward { by: Player; piece: SlotBuild; until: number }
interface State { lights: Light[]; waiting: { by: Player; at: number; run: () => void }[]; wards: Map<Player, Ward>; next: number }
const states = new WeakMap<Adventure, State>();
const stateOf = (adventure: Adventure): State => states.get(adventure) ?? states.set(adventure, { lights: [], waiting: [], wards: new Map(), next: 1 }).get(adventure)!;
const LAST = WEAPONS.moonwood_lantern.moves.length - 1;
const isPlayer = (adventure: Adventure, who: Player | Enemy): who is Player => 'dashes' in who && adventure.players.has((who as Player).id);
const wideOf = (who: Enemy) => ('radius' in who ? who.radius : 0.3);
const isGone = (adventure: Adventure, who: Player | Enemy) => (isPlayer(adventure, who) ? isDown(adventure, who) : 'dashes' in who || ('kind' in who ? who.state === 'dead' || who.hp <= 0 || !impsIn(adventure).has(who.id) : !foesIn(adventure).has(who)));
const holds = (adventure: Adventure, by: Player) => adventure.players.has(by.id) && !isDown(adventure, by) && weaponOf(wornBy(adventure, by)) === 'moonwood_lantern';
const missing = (adventure: Adventure, who: Player) => { const { health, most } = healthOf(adventure, who); return 1 - health / most; };
const might = (piece: SlotBuild | null) => (piece?.stronger ?? 1) * (piece?.twice ? 1.5 : 1);

/** Whom a throw goes to first: whoever is nearest the mouse, of the enemies and of the friends who are hurt. */
function firstOf(adventure: Adventure, by: Player, at: { x: number; z: number } | null, dir: number, reach: number): Player | Enemy | undefined {
  const spot = at ?? { x: by.x + Math.sin(dir) * 3, z: by.z + Math.cos(dir) * 3 }, foes = enemiesNear(adventure, by, reach + 1.5).filter(who => gap(who, by) - wideOf(who) <= reach);
  const friends = [...adventure.players.values()].filter(p => p !== by && !isDown(adventure, p) && gap(p, by) <= reach && missing(adventure, p) > 0), off = (who: Player | Enemy) => gap(who, spot) - ('dashes' in who ? 0.3 : wideOf(who));
  return [...foes, ...friends].filter(who => off(who) <= LANTERN.near || Math.abs(wrap(Math.atan2(who.x - by.x, who.z - by.z) - dir)) <= LANTERN.aside).sort((a, b) => off(a) - off(b))[0];
}
/** Whom it hops to next: from an enemy to a friend, whoever needs it most, and from a friend to the nearest enemy. It goes to those it hasn't met first, and comes back to the others after that. With nobody of the other kind there it goes on among the same. */
function nextOf(adventure: Adventure, { whom, met }: Light, big: number): Player | Enemy | undefined {
  const reach = LANTERN.hop * big, fresh = (who: Player | Enemy) => (met.has(who) ? 1 : 0);
  const foes = enemiesNear(adventure, whom, reach + 1.5).filter(who => who !== whom && gap(who, whom) - wideOf(who) <= reach).sort((a, b) => fresh(a) - fresh(b) || gap(a, whom) - gap(b, whom));
  const friends = [...adventure.players.values()].filter(p => p !== whom && !isDown(adventure, p) && gap(p, whom) <= reach).sort((a, b) => fresh(a) - fresh(b) || missing(adventure, b) - missing(adventure, a) || gap(a, whom) - gap(b, whom));
  if (!isPlayer(adventure, whom)) return friends[0] ?? foes[0];
  return foes[0] ?? friends.find(p => missing(adventure, p) > 0);
}
function sets(adventure: Adventure, light: Light, from: { x: number; z: number }, whom: Player | Enemy) {
  const ms = Math.max(LANTERN.least, gap(from, whom) / LANTERN.speed * 1000), person = isPlayer(adventure, whom);
  light.whom = whom; light.arrives = adventure.now + ms;
  tell(adventure, { t: 'hops', id: light.id, by: light.by.id, hop: light.hop, nth: light.nth, who: person ? whom.id : null, foe: person ? null : 'kind' in whom ? (whom as Imp).id : 0, x: round(whom.x), z: round(whom.z), ms: Math.round(ms), element: buildOf(adventure, light.by).slots.weapon?.element ?? null });
}
/** It is there. */
function touches(adventure: Adventure, light: Light) {
  const { by, whom, nth, power, met, first } = light, { heals, damage: hurts } = LANTERN.throws[nth]!, piece = buildOf(adventure, by).slots.weapon;
  met.add(whom);
  if (isPlayer(adventure, whom)) {
    if (!mendsWith(piece)) return;
    const much = heal(adventure, by, whom, heals * power * (whom === by ? LANTERN.self : 1), 'staff', piece);
    if (whom === by) return;
    for (const heard of HEALED) heard(adventure, { player: by, friend: whom, much, pulse: first.friend ? nth : 0 });
    first.friend = false;
    if (piece?.mends && (much || livens(piece))) balmOnHit(adventure, by, whom);
    if (livens(piece) && nth === LAST) glow(adventure, by, whom);
    return;
  }
  const damage = round(hurts * power * glowOf(adventure, by)), dir = Math.atan2(whom.x - by.x, whom.z - by.z), move = first.foe ? nth : 0;
  first.foe = false;
  dealsAs('swing', () => { wield(adventure, by, whom, dir, { damage, stagger: moveIn('moonwood_lantern', move).stagger, push: 0, still: true, light: move === LAST ? 'last' : 'light' }); });
  for (const heard of STRUCK) heard(adventure, { player: by, who: whom, damage, dir, move });
}

CASTS.moonwood_lantern = (adventure, player, at, quick, dir, move, into, { late }) => {
  const grand = grandOf(adventure, player), state = stateOf(adventure);
  state.waiting.push({ by: player, at: adventure.now + (moveIn('moonwood_lantern', move, grand.finale).contact - into) / quick - late, run: () => {
    const piece = buildOf(adventure, player).slots.weapon, reach = WEAPONS.moonwood_lantern.reach * (piece?.bigger ?? 1) * grand.reach, power = might(piece) * grand.power, own = LANTERN.throws[move]!, id = state.next++;
    const way = at && gap(at, player) > 0.2 ? Math.atan2(at.x - player.x, at.z - player.z) : dir, whom = firstOf(adventure, player, at, way, reach);
    if (whom) {
      const light: Light = { id, by: player, nth: move, hop: 0, hops: own.hops, whom, arrives: 0, power, met: new Set(), first: { foe: true, friend: true } };
      state.lights.push(light); sets(adventure, light, player, whom);
    } else tell(adventure, { t: 'hops', id, by: player.id, hop: 0, nth: move, who: null, foe: null, x: round(player.x + Math.sin(way) * reach * 0.8), z: round(player.z + Math.cos(way) * reach * 0.8), ms: Math.round(reach * 0.8 / LANTERN.speed * 1000), element: piece?.element ?? null });
    for (const heard of WAVED) heard(adventure, { player, dir: way, damage: round(own.damage * power * glowOf(adventure, player)), move });
    if (move === LAST) for (const heard of CAST) heard(adventure, player, way);
  } });
};
BROKEN.push((adventure, player) => { const state = stateOf(adventure), had = state.waiting.length; state.waiting = state.waiting.filter(w => w.by !== player); return state.waiting.length < had; });

const ward: Ability = {
  wait: 12000,
  use: (adventure, player, { dir, at, who }, piece) => special(adventure, player, dir, () => {
    const can = (p: Player | null | undefined): p is Player => !!p && p !== player && adventure.players.has(p.id) && !isDown(adventure, p) && gap(p, player) <= WARD.reach * piece.bigger;
    // Whoever is at the mouse, or else the friend who needs it most, and alone it is for whoever holds the lantern.
    const near = at && [...adventure.players.values()].filter(p => can(p) && gap(p, at) <= WARD.near).sort((a, b) => gap(a, at) - gap(b, at))[0], needs = neediest(adventure, player, WARD.reach * piece.bigger, [player]), whom = who === player ? player : can(who) ? who : near || (can(needs) ? needs : player), ms = Math.round(WARD.lasts * piece.efficacy);
    stateOf(adventure).wards.set(whom, { by: player, piece, until: adventure.now + ms });
    tell(adventure, { t: 'ward', who: whom.id, by: player.id, ms, element: piece.element });
    // It counts as the end of a combo like every right click, whether anybody needs saving or not.
    for (const heard of SWUNG) heard(adventure, { player, damage: round(WEAPONS.moonwood_lantern.special.damage * might(piece) * glowOf(adventure, player)), dir, move: LAST });
  }),
};
Object.assign(ABILITIES as { [I in ItemId]?: Ability }, { moonwood_lantern: ward });
// Before what somebody has eaten, which would be used up for nothing.
SAVES.unshift((adventure, player) => {
  const { wards } = stateOf(adventure), mine = wards.get(player);
  if (!mine || adventure.now > mine.until) return 0;
  wards.delete(player);
  const { by, piece } = mine, far = WEAPONS.moonwood_lantern.special.reach * piece.bigger;
  tell(adventure, { t: 'saved', who: player.id, by: by.id, x: round(player.x), z: round(player.z), far: round(far), element: piece.element });
  if (holds(adventure, by)) laterRight(adventure, by, WARD.rests);
  // Whoever gave it may have left since.
  around(adventure, adventure.players.has(by.id) ? by : player, piece, player, far, false, false, who => blownFrom(player, who, far));
  return Math.min(1, WARD.saves * might(piece));
});

export const lantern: Feature = {
  gear: true,
  joined(adventure, player) { for (const [who, { by, until, piece }] of stateOf(adventure).wards) tell(adventure, { t: 'ward', who: who.id, by: by.id, ms: Math.max(0, Math.round(until - adventure.now)), element: piece.element }, player); },
  left(adventure, player) { const s = stateOf(adventure); s.waiting = s.waiting.filter(w => w.by !== player); s.lights = s.lights.filter(l => l.by !== player); s.wards.delete(player); },
  step(adventure) {
    const s = stateOf(adventure), { now } = adventure, due = s.waiting.filter(w => now >= w.at - 1);
    if (due.length) { s.waiting = s.waiting.filter(w => now < w.at - 1); for (const w of due) if (holds(adventure, w.by)) w.run(); }
    for (const light of [...s.lights]) {
      const { by, whom } = light, ends = () => { s.lights.splice(s.lights.indexOf(light), 1); tell(adventure, { t: 'ends', id: light.id }); };
      if (!holds(adventure, by)) { ends(); continue; }
      if (now < light.arrives - 1) continue;
      const spot = { x: whom.x, z: whom.z };
      // Somebody else may have beaten them meanwhile. Then it goes on from there.
      if (!isGone(adventure, whom)) { touches(adventure, light); light.hop++; }
      const next = light.hop < light.hops && nextOf(adventure, light, buildOf(adventure, by).slots.weapon?.bigger ?? 1);
      if (next) sets(adventure, light, spot, next); else ends();
    }
    for (const [who, { by, until, piece }] of s.wards) if (now > until) { s.wards.delete(who); tell(adventure, { t: 'ward', who: who.id, by: by.id, ms: 0, element: piece.element }); }
  },
};
