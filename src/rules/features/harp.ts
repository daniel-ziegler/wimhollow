// The Moonwood Harp, the endgame weapon of supporters. Each swing sends out a note that bounces from one to the next by itself, from enemies to friends and back: it hurts the ones, heals the others, and whoever it helps feels the song that is played. The last one of the combo bounces twice as often.
// There are four songs (rules/songs.ts), and an enemy that a note comes to feels the opposite of what friends do, except of the Healing Song. The right click goes on to the next one, at once and for nothing, as often as they like, and no patch takes that for a right click. But the first note of another song keeps them on it for `SONG.rests`, so that nobody gives everyone every song all the time. Each note stays with the song that it set off with. People keep the songs they heard before until their time is over. The first one after Shift is the chorus instead: everyone around is healed and feels the song much more strongly, enemies too, for a moment.
// It is only for people who can heal and fight at once, so it hits one at a time and not very hard. What each bounce does is HARP in healing.ts.
import type { Adventure, Note } from '../adventure';
import type { ItemId } from '../items';
import { far as gap, round } from '../numbers';
import type { Player } from '../world';
import { feltNow, HEALING, HEALS_MORE, isSong, SONG, SONGS, weighsNow, type Felt } from '../songs';
import { ABILITIES, type Ability } from './abilities';
import { GUARDS } from './aid';
import { buildOf, FOR_NOW, type Build, type Element, type SlotBuild } from './build';
import { twiceOf } from './way-numbers';
import { BROKEN, CASTS, enemiesNear, foesIn, grandOf, healthOf, impsIn, isDown, MENDED, moveIn, special, STRUCK, SWUNG, weaponOf, WEAPONS, wield, type Foe } from './combat';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { glowOf } from './glow';
import { balmOnHit, CAST, glow, heal, HEALED, HARP, livens, MENDS_MORE, mendsWith, WAVED } from './healing';
import { wrap, type Imp } from './imps';
import { LET_GO, surgeOf } from './release';
import { dealsAs } from './sources';

export type HarpNews =
  /** A note sets off for somebody, from where it was last, or from the harp if hop is 0. who: a person. foe: the number of an enemy, 0 for a boss. Neither: nobody is there, and it goes out at x, z. */
  | { t: 'hops'; id: number; by: number; hop: number; nth: number; song: number; who: number | null; foe: number | null; x: number; z: number; ms: number; element: Element | null }
  /** The note ends where it is. */
  | { t: 'ends'; id: number }
  /** What somebody plays, and whether their next right click is the chorus. rests: for how long they still have to stay on it, in milliseconds. no: they asked for another song and didn't get it. */
  | { t: 'plays'; who: number; song: number; ready: boolean; rests?: number; no?: true }
  /** They feel this song for so long, and strongly for so long. ms 0: no more. */
  | { t: 'feels'; who: number; song: number; ms: number; strong: number }
  /** An enemy feels the other side of this song for so long, and strongly for so long. foe: 0 for a boss. */
  | { t: 'weighs'; by: number; foe: number; song: number; ms: number; strong: number }
  | { t: 'chorus'; by: number; song: number; x: number; z: number; far: number };
const tell = (adventure: Adventure, news: HarpNews, to?: Player) => adventure.news('harp', news as unknown as Note, to);

type Enemy = Imp | Foe;
/** whom: whoever it is on its way to, and since: when it left. met: everyone it was at. first: whether it has yet to come to its first enemy, and its first friend, because the end of a combo counts once for each. */
interface Light { id: number; by: Player; /** Which one it carries, also after they went on to another. */ song: number; nth: number; hop: number; hops: number; whom: Player | Enemy; arrives: number; power: number; met: Set<Player | Enemy>; first: { foe: boolean; friend: boolean } }
/** What somebody feels: which song from whom. */
interface Feels extends Felt { by: Player }
interface State { lights: Light[]; waiting: { by: Player; at: number; run: () => void }[]; next: number; /** What each plays, by their key, so that it stays when they load the page again. */ plays: Map<string, number>; /** Which song their last note was of, and until when they have to stay on it, by their key too, so that neither other gear nor loading the page again ends it. */ stays: Map<string, { song: number; until: number }>; /** Whose next right click is the chorus. */ ready: Set<Player>; feels: Map<Player, Map<number, Feels>>; /** What enemies feel. */ weighs: Map<Enemy, Map<number, Feels>> }
const states = new WeakMap<Adventure, State>();
const stateOf = (adventure: Adventure): State => states.get(adventure) ?? states.set(adventure, { lights: [], waiting: [], next: 1, plays: new Map(), stays: new Map(), ready: new Set(), feels: new Map(), weighs: new Map() }).get(adventure)!;
const LAST = WEAPONS.moonwood_lantern.moves.length - 1;
const isPlayer = (adventure: Adventure, who: Player | Enemy): who is Player => 'dashes' in who && adventure.players.has((who as Player).id);
const wideOf = (who: Enemy) => ('radius' in who ? who.radius : 0.3);
const isGone = (adventure: Adventure, who: Player | Enemy) => (isPlayer(adventure, who) ? isDown(adventure, who) : 'dashes' in who || ('kind' in who ? who.state === 'dead' || who.hp <= 0 || !impsIn(adventure).has(who.id) : !foesIn(adventure).has(who)));
const holds = (adventure: Adventure, by: Player) => adventure.players.has(by.id) && !isDown(adventure, by) && weaponOf(wornBy(adventure, by)) === 'moonwood_lantern';
const missing = (adventure: Adventure, who: Player) => { const { health, most } = healthOf(adventure, who); return 1 - health / most; };
const might = (piece: SlotBuild | null) => (piece?.stronger ?? 1) * twiceOf(piece?.twice);

const songOf = (adventure: Adventure, by: Player) => stateOf(adventure).plays.get(adventure.key(by)) ?? 0;
/** A press may come this much too early, because news doesn't always take equally long, in milliseconds. */
const EARLY = 200;
/** For how long they still have to stay on their song. */
const restOf = (adventure: Adventure, by: Player) => Math.max(0, Math.round((stateOf(adventure).stays.get(adventure.key(by))?.until ?? 0) - adventure.now));
const tellPlays = (adventure: Adventure, who: Player, to?: Player, no = false) => { const rests = restOf(adventure, who); tell(adventure, { t: 'plays', who: who.id, song: songOf(adventure, who), ready: isReady(adventure, who), ...(rests && { rests }), ...(no && { no: true }) }, to); };
/** Whether their next right click is the chorus. A Surge that waits is for a right click too, also one from before they took the harp in hand. */
const isReady = (adventure: Adventure, by: Player) => stateOf(adventure).ready.has(by) || surgeOf(adventure, by) > 1;
/** What they play, and whether their next right click is the chorus. */
export const songNow = (adventure: Adventure, by: Player) => ({ song: songOf(adventure, by), ready: isReady(adventure, by) });
/** They go on to a song, unless the first note of this one only just went out. */
function plays(adventure: Adventure, by: Player, song: number) {
  if (restOf(adventure, by) > EARLY) { tellPlays(adventure, by, by, true); return; }
  stateOf(adventure).plays.set(adventure.key(by), song); tellPlays(adventure, by);
}
/** A note goes out. The first one of another song than before keeps them on it for a while. */
function begins(adventure: Adventure, by: Player): number {
  const { stays } = stateOf(adventure), key = adventure.key(by), song = songOf(adventure, by);
  if (stays.get(key)?.song !== song) stays.set(key, { song, until: adventure.now + SONG.rests });
  return song;
}
export const feelsOf = (adventure: Adventure, who: Player, song: number): number => feltNow(song, stateOf(adventure).feels.get(who)?.get(song), adventure.now);
/** Somebody feels a song that `by` plays, besides those they heard before. */
function sings(adventure: Adventure, by: Player, who: Player, song: number, strong = 0) {
  const { feels } = stateOf(adventure), all = feels.get(who) ?? feels.set(who, new Map()).get(who)!, { now } = adventure, was = all.get(song);
  const lasts = SONG.lasts * (buildOf(adventure, by).slots.weapon?.efficacy ?? 1), next: Feels = { by, until: Math.max(was?.until ?? 0, now + Math.max(lasts, strong)), strong: Math.max(was?.strong ?? 0, now + strong) };
  all.set(song, next); paces(adventure, who);
  tell(adventure, { t: 'feels', who: who.id, song, ms: Math.round(next.until - now), strong: Math.round(next.strong - now) });
}
/** Every song that they still hear begins again, whoever played it. The chorus does that for everyone it reaches. */
function renews(adventure: Adventure, by: Player, who: Player) {
  const { now } = adventure, until = now + SONG.lasts * (buildOf(adventure, by).slots.weapon?.efficacy ?? 1);
  for (const [song, felt] of stateOf(adventure).feels.get(who) ?? []) {
    if (felt.until <= now || felt.until >= until) continue;
    felt.until = until; tell(adventure, { t: 'feels', who: who.id, song, ms: Math.round(until - now), strong: Math.max(0, Math.round(felt.strong - now)) });
  }
}
/** An enemy feels the other side of a song that `by` plays. A thing with neither legs nor a mind of its own, such as a thread, feels nothing. */
function weighs(adventure: Adventure, by: Player, who: Enemy, song: number, strong = 0) {
  if (isGone(adventure, who) || !('kind' in who || who.mind) || !SONGS[song]!.foes) return;
  const all = stateOf(adventure).weighs, { now } = adventure, own = all.get(who) ?? all.set(who, new Map()).get(who)!, was = own.get(song);
  const lasts = SONG.lasts * (buildOf(adventure, by).slots.weapon?.efficacy ?? 1), next: Feels = { by, until: Math.max(was?.until ?? 0, now + Math.max(lasts, strong)), strong: Math.max(was?.strong ?? 0, now + strong) };
  own.set(song, next); burdens(adventure, who, own);
  tell(adventure, { t: 'weighs', by: by.id, foe: 'kind' in who ? who.id : 0, song, ms: Math.round(next.until - now), strong: Math.round(next.strong - now) });
}
/** What the songs do to an enemy right now is kept with it, for whatever moves it or hurts it. */
function burdens(adventure: Adventure, who: Enemy, own: ReadonlyMap<number, Felt> | undefined) {
  const on = 'kind' in who ? who : who.mind; if (!on) return;
  const [walks, attacks, open] = SONGS.map((_, song) => weighsNow(song, own?.get(song), adventure.now));
  on.sung = own?.size ? { walks: 1 - walks!, attacks: 1 - attacks!, takes: 1 + open! } : undefined;
}
/** Walking is worked out on both sides, so the land has to know. */
const paces = (adventure: Adventure, who: Player) => { const much = feelsOf(adventure, who, 0); if (much) adventure.land.hastes.set(who, 1 + much); else adventure.land.hastes.delete(who); };
const lively = new WeakMap<Build, Map<number, Build>>();
FOR_NOW.push((adventure, player, build) => {
  const { weapon } = build.slots, much = weapon ? feelsOf(adventure, player, 1) : 0;
  if (!weapon || !much) return build;
  const made = lively.get(build) ?? lively.set(build, new Map()).get(build)!, old = made.get(much);
  if (old) return old;
  const next: Build = { ...build, slots: { ...build.slots, weapon: { ...weapon, quicker: weapon.quicker * (1 + much) } } };
  made.set(much, next); return next;
});
GUARDS.push((adventure, player) => feelsOf(adventure, player, 2));
MENDED.push((adventure, player) => feelsOf(adventure, player, HEALING));
MENDS_MORE.push((adventure, healer) => (songOf(adventure, healer) === HEALING && holds(adventure, healer) ? HEALS_MORE : 0));
LET_GO.push((adventure, player) => { if (holds(adventure, player)) { stateOf(adventure).ready.add(player); tellPlays(adventure, player); } });

/** Whom a note goes to first: whoever is nearest the mouse, of the enemies and of the friends who are hurt. With neither there it goes to any friend, for the song. Nobody has to aim with it: with nobody near the mouse it goes to the nearest friend, or else to the nearest enemy. */
function firstOf(adventure: Adventure, by: Player, at: { x: number; z: number } | null, dir: number, reach: number): Player | Enemy | undefined {
  const spot = at ?? { x: by.x + Math.sin(dir) * 3, z: by.z + Math.cos(dir) * 3 }, foes = enemiesNear(adventure, by, reach + 1.5).filter(who => gap(who, by) - wideOf(who) <= reach);
  const friends = [...adventure.players.values()].filter(p => p !== by && !isDown(adventure, p) && gap(p, by) <= reach), off = (who: Player | Enemy) => gap(who, spot) - ('dashes' in who ? 0.3 : wideOf(who));
  const best = (all: (Player | Enemy)[]) => all.filter(who => off(who) <= HARP.near || Math.abs(wrap(Math.atan2(who.x - by.x, who.z - by.z) - dir)) <= HARP.aside).sort((a, b) => off(a) - off(b))[0];
  const nearest = (all: (Player | Enemy)[]) => all.sort((a, b) => gap(a, by) - gap(b, by))[0];
  return best([...foes, ...friends.filter(p => missing(adventure, p) > 0)]) ?? best(friends) ?? nearest(friends) ?? nearest(foes);
}
/** Whom it hops to next: from an enemy to a friend, whoever needs it most, and from a friend to the nearest enemy. It goes to those it hasn't met first, and comes back to the others after that. With nobody of the other kind there it goes on among the same. */
function nextOf(adventure: Adventure, { whom, met }: Light, big: number): Player | Enemy | undefined {
  const reach = HARP.hop * big, fresh = (who: Player | Enemy) => (met.has(who) ? 1 : 0);
  const foes = enemiesNear(adventure, whom, reach + 1.5).filter(who => who !== whom && gap(who, whom) - wideOf(who) <= reach).sort((a, b) => fresh(a) - fresh(b) || gap(a, whom) - gap(b, whom));
  const friends = [...adventure.players.values()].filter(p => p !== whom && !isDown(adventure, p) && gap(p, whom) <= reach).sort((a, b) => fresh(a) - fresh(b) || missing(adventure, b) - missing(adventure, a) || gap(a, whom) - gap(b, whom));
  if (!isPlayer(adventure, whom)) return friends[0] ?? foes[0];
  return foes[0] ?? friends.find(p => !met.has(p) || missing(adventure, p) > 0);
}
function sets(adventure: Adventure, light: Light, from: { x: number; z: number }, whom: Player | Enemy) {
  const ms = Math.max(HARP.least, gap(from, whom) / HARP.speed * 1000), person = isPlayer(adventure, whom);
  light.whom = whom; light.arrives = adventure.now + ms;
  tell(adventure, { t: 'hops', id: light.id, by: light.by.id, hop: light.hop, nth: light.nth, song: light.song, who: person ? whom.id : null, foe: person ? null : 'kind' in whom ? (whom as Imp).id : 0, x: round(whom.x), z: round(whom.z), ms: Math.round(ms), element: buildOf(adventure, light.by).slots.weapon?.element ?? null });
}
/** It is there. */
function touches(adventure: Adventure, light: Light) {
  const { by, song, whom, nth, power, met, first } = light, { heals, damage: hurts } = HARP.throws[nth]!, piece = buildOf(adventure, by).slots.weapon;
  met.add(whom);
  if (isPlayer(adventure, whom)) {
    sings(adventure, by, whom, song);
    if (!mendsWith(piece)) return;
    const much = heal(adventure, by, whom, heals * power * (whom === by ? HARP.self : 1), 'staff', piece);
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
  weighs(adventure, by, whom, song);
}

CASTS.moonwood_lantern = (adventure, player, at, quick, dir, move, into, { late }) => {
  const grand = grandOf(adventure, player), state = stateOf(adventure);
  state.waiting.push({ by: player, at: adventure.now + (moveIn('moonwood_lantern', move, grand.finale).contact - into) / quick - late, run: () => {
    const piece = buildOf(adventure, player).slots.weapon, reach = WEAPONS.moonwood_lantern.reach * (piece?.bigger ?? 1) * grand.reach, power = might(piece) * grand.power, own = HARP.throws[move]!, id = state.next++, song = begins(adventure, player);
    const way = at && gap(at, player) > 0.2 ? Math.atan2(at.x - player.x, at.z - player.z) : dir, whom = firstOf(adventure, player, at, way, reach);
    // Whoever plays always hears it.
    sings(adventure, player, player, song);
    if (whom) {
      const light: Light = { id, by: player, song, nth: move, hop: 0, hops: own.hops, whom, arrives: 0, power, met: new Set(), first: { foe: true, friend: true } };
      state.lights.push(light); sets(adventure, light, player, whom);
    } else tell(adventure, { t: 'hops', id, by: player.id, hop: 0, nth: move, song, who: null, foe: null, x: round(player.x + Math.sin(way) * reach * 0.8), z: round(player.z + Math.cos(way) * reach * 0.8), ms: Math.round(reach * 0.8 / HARP.speed * 1000), element: piece?.element ?? null });
    for (const heard of WAVED) heard(adventure, { player, dir: way, damage: round(own.damage * power * glowOf(adventure, player)), move });
    if (move === LAST) for (const heard of CAST) heard(adventure, player, way);
  } });
};
BROKEN.push((adventure, player) => { const state = stateOf(adventure), had = state.waiting.length; state.waiting = state.waiting.filter(w => w.by !== player); return state.waiting.length < had; });

const chorus: Ability = {
  // Shift is what it waits for, so its own cooldown only keeps two presses apart.
  wait: 1000,
  use(adventure, player, { dir }, piece) {
    // The browser asks for the next song by itself (`ask` below), so this is for everyone who plays without one.
    if (!isReady(adventure, player)) { plays(adventure, player, (songOf(adventure, player) + 1) % SONGS.length); return false; }
    return special(adventure, player, dir, () => {
      const { lasts, reach, heals } = SONG.chorus, song = songOf(adventure, player), far = reach * piece.bigger, power = might(piece);
      stateOf(adventure).ready.delete(player); tellPlays(adventure, player);
      tell(adventure, { t: 'chorus', by: player.id, song, x: round(player.x), z: round(player.z), far: round(far) });
      for (const who of adventure.players.values()) {
        if (isDown(adventure, who) || gap(who, player) > far) continue;
        sings(adventure, player, who, song, lasts * piece.efficacy); renews(adventure, player, who);
        if (mendsWith(piece)) heal(adventure, player, who, heals * power, 'staff', piece);
      }
      for (const who of enemiesNear(adventure, player, far)) weighs(adventure, player, who, song, lasts * piece.efficacy);
      // It counts as the end of a combo like every right click.
      for (const heard of SWUNG) heard(adventure, { player, damage: round(WEAPONS.moonwood_lantern.special.damage * power * glowOf(adventure, player)), dir, move: LAST });
    });
  },
};
Object.assign(ABILITIES as { [I in ItemId]?: Ability }, { moonwood_lantern: chorus });

export const harp: Feature = {
  gear: true,
  joined(adventure, player) {
    const { feels } = stateOf(adventure), { now } = adventure;
    for (const who of adventure.players.values()) tellPlays(adventure, who, player);
    for (const [who, all] of feels) for (const [song, { until, strong }] of all) tell(adventure, { t: 'feels', who: who.id, song, ms: Math.max(0, Math.round(until - now)), strong: Math.max(0, Math.round(strong - now)) }, player);
  },
  left(adventure, player) { const s = stateOf(adventure); s.waiting = s.waiting.filter(w => w.by !== player); s.lights = s.lights.filter(l => l.by !== player); s.ready.delete(player); s.feels.delete(player); adventure.land.hastes.delete(player); },
  /** The next song, from whoever has it in hand. Anybody else hears what they still play. */
  ask(adventure, player, { song }) {
    if (!isSong(song)) return;
    if (holds(adventure, player)) plays(adventure, player, song); else tellPlays(adventure, player, player, true);
  },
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
    for (const who of [...s.ready]) if (weaponOf(wornBy(adventure, who)) !== 'moonwood_lantern') { s.ready.delete(who); tellPlays(adventure, who); }
    for (const [who, all] of s.weighs) { for (const [song, { until }] of all) if (now >= until) all.delete(song); if (!all.size || isGone(adventure, who)) { s.weighs.delete(who); burdens(adventure, who, undefined); } else burdens(adventure, who, all); }
    for (const [who, all] of s.feels) { for (const [song, { until }] of all) if (now >= until) all.delete(song); paces(adventure, who); if (!all.size) s.feels.delete(who); }
  },
};
