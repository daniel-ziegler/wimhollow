// On trial (rules/powers.ts): what each ability on Shift does. Everyone hears of it, and view/features/powers.ts shows it.
import type { Adventure, Note } from '../adventure';
import { BANNER, GATHERING, GROWING, isCloth, isPower, LEAPING, leapTo, POWER_INFO, POWERS, RUSHING, VANISHING, type Cloth, type ClothLook, type Power } from '../powers';
import { STEP_MS } from '../config';
import { energyIn, itemInfo, powerIn, type ItemId } from '../items';
import { NEW, patchOf, readPlaced, type Read } from '../new-board';
import { PIECES, type Element, type PieceInfo } from '../patchwork';
import { type Gift, plus } from '../shared-gifts';
import { RELEASES, SPIRIT, type Energy } from '../spirit';
import { PENDANT_IDS, sellPendants } from '../weapon-maps';
import type { Player } from '../world';
import { ABILITIES, readyAgain, sooner, type Ability, type Aim } from './abilities';
import { buildOf, FOR_NOW, USED, used, type Build, type SlotBuild } from './build';
import { HIDDEN, WAITS } from './chatting';
import { AMBUSH, attackOf, enemiesNear, heal, healthOf, HURTS, isDown, keepSafe, KILLED, LEFTS, moveIn, rearm, STRUCK, stun, swingOf, toss, weaponOf, WEAPONS, zap } from './combat';
import type { Feature } from './feature';
import { hasUsed } from './first-energy';
import { wornBy } from './gear';
import { isLarge } from './kinds';
import { endOf } from './kinds/thrown';
import { besideOf, giveTo } from './gifts';
import { lift } from './levels';
import { landedAt, TIMES } from './new-board';
import { boardOf } from './patchwork';

/** What everyone hears. on: it begins, and lasts so many milliseconds (0: until it is used). off: it is over, used: by an attack. pulls: who is on the way to this spot, and where each lands. lands: a leap comes down. mends: the banner heals. */
export type PowerNews =
  | { t: 'on'; by: number; power: Power; ms: number; x: number; z: number; dir: number; far?: number; cloth?: ClothLook; id?: number }
  | { t: 'off'; by: number; power: Power; used?: true }
  | { t: 'pulls'; by: number; x: number; z: number; ms: number; ends: number; who: [id: number, x: number, z: number][]; boss?: [x: number, z: number] }
  | { t: 'lands'; by: number; x: number; z: number; dir: number; many: number }
  | { t: 'struck'; by: number; x: number; z: number; dir: number; power: Power }
  | { t: 'mends'; id: number; who: number[] };
const tell = (adventure: Adventure, news: PowerNews, to?: Player) => { adventure.news('powers', news as unknown as Note, to); };
const tidy = (n: number) => Math.round(n * 100) / 100;

/** shares: what it hands on from the patches that touch its owner's pendant, which changes with their patchwork for as long as they are there. */
interface Flag { id: number; by: number; x: number; z: number; until: number; heals: number; cloth: ClothLook; /** The help that was picked on the page, whatever the cloth looks like. */ picked: Cloth; shares: Shares }
/** What a banner gives besides its own help. steals: this part of what they do heals them. */
export interface Shares { readonly gift: Gift; readonly elements: readonly Element[]; readonly steals: number }
const NOTHING: Shares = { gift: {}, elements: [], steals: 0 };
/** What the patches at a pendant come to for a banner, with the patchwork that has few rules (new-board.ts). */
export function sharesOf(read: Read, part = 1): Shares {
  const at = read.gear.pendant; if (at === undefined) return NOTHING;
  const { stronger, quicker, crits, steals } = read.helped[at]!, heals = BANNER.mends * read.sewn[at]!.filter(i => patchOf(read.pieces[i]!.id)?.does === 'heals').length;
  return { gift: plus({}, { ...(stronger && { stronger }), ...(quicker && { quicker }), ...(crits && { crits }), ...(heals && { heals }) }, part), elements: read.elements[at]!, steals: steals * part };
}
/** Whoever is by themselves gets more of it, because a friend would have made as much of it again. */
function sharesNow(adventure: Adventure, player: Player): Shares {
  const part = adventure.players.size > 1 ? 1 : BANNER.alone;
  if (NEW.on) return sharesOf(readPlaced(boardOf(adventure, player).pieces), part);
  const item = wornBy(adventure, player).pendant;
  return item ? { gift: besideOf(adventure, player, of => of === item, part), elements: buildOf(adventure, player).slots.pendant?.elements ?? [], steals: 0 } : NOTHING;
}
/** Which cloth says best what it shares. */
const clothFor = ({ gift, elements }: Shares): ClothLook => (elements.includes('fire') ? 'fire' : elements.includes('shadow') ? 'shadow' : elements.includes('radiance') ? 'radiance' : gift.heals ? 'healing' : gift.stronger || gift.crits || gift.quicker ? 'damage' : 'plain');
/** An ability has landed there: once, whatever touches the pendant goes off at that spot. */
function lands(adventure: Adventure, player: Player, spot: { x: number; z: number }) { sets(adventure, player, spot); used(adventure, player, 'pendant'); }
/** Whose ability goes off just now, so that it counts as much as its own wait is long. */
let landing: Power | null = null;
function sets(adventure: Adventure, player: Player, spot: { x: number; z: number }) { if (!NEW.on) return; landing = powerIn(wornBy(adventure, player).pendant); landedAt(adventure, player, spot); landing = null; }
/** rush: until when, and when they last hit something. next: what their next attack will be. attack: the one that it went into. soon: what still has to happen, and when. */
interface Has { rush: { until: number; hit: number } | null; next: 'giant' | 'vanish' | null; attack: { of: 'giant' | 'vanish'; attack: number; at: number; leaves: number; right: boolean; met: boolean; had: Set<unknown> } | null; soon: { at: number; does: () => void }[] }
const all = new WeakMap<Player, Has>(), flags = new WeakMap<Adventure, Flag[]>();
const hasOf = (player: Player): Has => all.get(player) ?? all.set(player, { rush: null, next: null, attack: null, soon: [] }).get(player)!;
const flagsIn = (adventure: Adventure) => flags.get(adventure) ?? flags.set(adventure, []).get(adventure)!;
let flagsMade = 0;
/** Those that this person stands beside. Any number of them helps. */
const flagsBy = (adventure: Adventure, { x, z }: Player) => (flags.get(adventure) ?? []).filter(f => Math.hypot(f.x - x, f.z - z) < BANNER.reach);
const begin = (adventure: Adventure, player: Player, power: Power, ms: number, more: Partial<Extract<PowerNews, { t: 'on' }>> = {}) => { tell(adventure, { t: 'on', by: player.id, power, ms, x: tidy(player.x), z: tidy(player.z), dir: tidy(player.facing), ...more }); };
/** Nobody sees the light of a Rush twice: it is the one that the yellow pendant has (release.ts). */
const rushLight = (adventure: Adventure, player: Player, ms: number, more = false) => { adventure.news('release', { by: player.id, kind: 'yellow', ms, ...(more && { more }), ...(!ms && { gone: true }) } as unknown as Note); };

const DOES: Record<Power, (adventure: Adventure, player: Player, aim: Aim) => void> = {
  rush(adventure, player) {
    hasOf(player).rush = { until: adventure.now + RUSHING.lasts, hit: adventure.now };
    rushLight(adventure, player, RUSHING.lasts); begin(adventure, player, 'rush', RUSHING.lasts); rearm(adventure, player);
  },
  giant(adventure, player) {
    show(adventure, player);
    const has = hasOf(player); has.next = 'giant'; has.attack = null;
    begin(adventure, player, 'giant', 0); rearm(adventure, player);
  },
  vanish(adventure, player) {
    const has = hasOf(player), until = adventure.now + VANISHING.lasts;
    has.next = 'vanish'; has.attack = null;
    HIDDEN.set(player, until); begin(adventure, player, 'vanish', VANISHING.lasts); rearm(adventure, player);
  },
  gather(adventure, player, { dir }) {
    begin(adventure, player, 'gather', GATHERING.winds, { dir: tidy(dir) });
    later(adventure, player, GATHERING.winds, () => { pull(adventure, player); });
  },
  leap(adventure, player, { at, dir }) {
    const to = leapTo(player, at, dir);
    adventure.lunge(player, to.far + 0.1, 20, 0, true); keepSafe(adventure, player, LEAPING.airs + 100);
    begin(adventure, player, 'leap', LEAPING.airs, { dir: tidy(to.dir), far: tidy(to.far) });
    later(adventure, player, LEAPING.airs, () => { slam(adventure, player, to.dir); });
  },
  banner(adventure, player) {
    const { x, z } = endOf(adventure.land, player, player.facing, BANNER.ahead), id = ++flagsMade, shares = sharesNow(adventure, player), cloth = POWERS.cloth === 'plain' ? clothFor(shares) : POWERS.cloth;
    flagsIn(adventure).push({ id, by: player.id, x, z, until: adventure.now + BANNER.stands, heals: adventure.now + 600, cloth, picked: POWERS.cloth, shares });
    begin(adventure, player, 'banner', BANNER.stands, { x: tidy(x), z: tidy(z), cloth, id });
  },
};
/** Those whose patches go off only as they land: with the pile, the slam or the giant blow. */
const LATER: ReadonlySet<Power> = new Set<Power>(['gather', 'leap', 'giant']);
/** What a press does. Where it has landed already, the patches go off right away: around the banner, or around you. */
function press(adventure: Adventure, player: Player, aim: Aim, power: Power) {
  WAITS.delete(player);
  DOES[power](adventure, player, aim);
  // The sign that says what Shift does goes once they have pressed it.
  const kind = energyIn(wornBy(adventure, player).pendant); if (kind) hasUsed(adventure, player, kind);
  if (!LATER.has(power)) sets(adventure, player, power === 'banner' ? flagsIn(adventure).at(-1)! : player);
  return true;
}
const later = (adventure: Adventure, player: Player, ms: number, does: () => void) => { hasOf(player).soon.push({ at: adventure.now + ms, does }); };

const inReach = (player: Player, foe: { x: number; z: number }) => Math.hypot(foe.x - player.x, foe.z - player.z) <= GATHERING.reach + 0.3;
function pull(adventure: Adventure, player: Player) {
  const near = enemiesNear(adventure, player, GATHERING.boss), boss = near.find(w => !('kind' in w)), who: [number, number, number][] = [];
  // It caught nobody, so it is ready again at once, and nothing goes off.
  if (!boss && !near.some(foe => inReach(player, foe))) { readyAgain(adventure, player, 'pendant'); adventure.say(player, 'Nobody is close enough to gather.'); return; }
  let to = { x: player.x, z: player.z }, rams: [number, number] | undefined;
  if (boss) {
    const way = Math.atan2(boss.x - player.x, boss.z - player.z), far = Math.hypot(boss.x - player.x, boss.z - player.z) - ('radius' in boss ? boss.radius : 1) - 0.9;
    if (far > 0.3) { to = endOf(adventure.land, player, way, far); adventure.push(player, way, Math.hypot(to.x - player.x, to.z - player.z)); keepSafe(adventure, player, GATHERING.flies + 250); }
    rams = [tidy(boss.x), tidy(boss.z)];
  }
  for (const foe of near) {
    if (!('kind' in foe) || !inReach(player, foe)) continue;
    const way = Math.atan2(foe.x - to.x, foe.z - to.z), goal = endOf(adventure.land, foe, way + Math.PI, Math.max(0, Math.hypot(foe.x - to.x, foe.z - to.z) - GATHERING.ring));
    if (isLarge(foe)) stun(adventure, foe, GATHERING.large, -Infinity);
    const light = toss(adventure, foe, goal, GATHERING.flies, GATHERING.dizzy);
    // Whoever is too large to fly is dragged along the ground.
    zap(adventure, player, foe, way, light ? { damage: GATHERING.damage, stagger: 0, push: 0, still: true, light: 'light' } : { damage: GATHERING.damage, stagger: GATHERING.large, push: 0, pulls: { way: way + Math.PI, tiles: Math.min(GATHERING.drags, Math.hypot(goal.x - foe.x, goal.z - foe.z)) } });
    if (light) who.push([foe.id, tidy(goal.x), tidy(goal.z)]);
  }
  tell(adventure, { t: 'pulls', by: player.id, x: tidy(to.x), z: tidy(to.z), ms: GATHERING.flies, ends: adventure.now + GATHERING.flies, who, ...(rams && { boss: rams }) });
  later(adventure, player, GATHERING.flies, () => { lands(adventure, player, to); });
}
/** Whether a leap beats somebody just now. */
let slamming: Player | null = null, beat = false;
function slam(adventure: Adventure, player: Player, dir: number) {
  const near = enemiesNear(adventure, player, LEAPING.reach);
  slamming = player; beat = false;
  for (const who of near) zap(adventure, player, who, Math.atan2(who.x - player.x, who.z - player.z), { damage: LEAPING.damage, stagger: LEAPING.stagger, push: LEAPING.push });
  slamming = null;
  tell(adventure, { t: 'lands', by: player.id, x: tidy(player.x), z: tidy(player.z), dir: tidy(dir), many: near.length });
  if (beat) sooner(adventure, player, 'pendant', POWER_INFO.leap.wait * LEAPING.back);
  lands(adventure, player, player);
}
KILLED.push((_, player) => { if (slamming === player) beat = true; });

/** They can be seen again. */
function show(adventure: Adventure, player: Player, attacks = false) {
  if (!HIDDEN.delete(player)) return;
  const has = hasOf(player); if (has.next === 'vanish') has.next = null;
  tell(adventure, { t: 'off', by: player.id, power: 'vanish', ...(attacks && { used: true }) });
}
/** The next attack is taken by this one. */
function takes(adventure: Adventure, player: Player, has: Has) {
  const of = has.next; has.next = null;
  if (of === 'vanish') show(adventure, player, true);
  if (of === 'giant') tell(adventure, { t: 'off', by: player.id, power: 'giant', used: true });
}
AMBUSH.push((_, player) => POWERS.on && hasOf(player).next === 'vanish');
LEFTS.push((adventure, player, leaves) => {
  if (!POWERS.on) return;
  const has = hasOf(player), { next } = has;
  if (!next) return;
  // A shot at nobody doesn't use up the giant one. A blade that meets nobody doesn't either, see below.
  if (next === 'giant' && leaves !== null && !enemiesNear(adventure, player, 12).length && adventure.players.size < 2) return;
  has.attack = { of: next, attack: attackOf(adventure, player), at: adventure.now, leaves: adventure.now + (leaves ?? 0) + 2 * STEP_MS, right: false, met: false, had: new Set() };
  if (next === 'vanish' || leaves !== null) takes(adventure, player, has);
});
USED.push((adventure, player, slot) => {
  const has = POWERS.on && slot === 'offhand' ? hasOf(player) : null;
  if (!has?.next) return;
  has.attack = { of: has.next, attack: attackOf(adventure, player), at: adventure.now, leaves: 0, right: true, met: false, had: new Set() };
  takes(adventure, player, has);
});
STRUCK.push((adventure, { player, who, dir, damage }) => {
  if (!POWERS.on) return;
  const has = hasOf(player), { rush, attack } = has, { now } = adventure;
  if (rush) { const more = Math.min(RUSHING.most, now - rush.hit) * RUSHING.keeps; rush.hit = now; if (more > 1) { rush.until += more; rushLight(adventure, player, Math.round(rush.until - now), true); } }
  if (attack && isOn(adventure, player, attack)) attack.had.add(who);
  if (!attack || attack.met || !isOn(adventure, player, attack)) return;
  attack.met = true;
  if (has.next === attack.of) takes(adventure, player, has);
  tell(adventure, { t: 'struck', by: player.id, x: tidy(who.x), z: tidy(who.z), dir: tidy(dir), power: attack.of });
  if (attack.of !== 'giant') return;
  // Once it is clear whom the blow itself met, the ground shakes everybody else around there.
  const at = { x: who.x, z: who.z }, more = attack.right ? Math.round(addsWith(adventure, player) * (buildOf(adventure, player).slots.weapon?.stronger ?? 1) / GROWING.stronger) : 0, shakes = Math.max(1, Math.round((damage + more) * GROWING.others));
  later(adventure, player, 0, () => {
    const near = enemiesNear(adventure, player, 14);
    if (more && near.includes(who)) zap(adventure, player, who, dir, { damage: more, stagger: 450, push: 0.9 });
    for (const other of near) if (!attack.had.has(other) && Math.hypot(other.x - at.x, other.z - at.z) < GROWING.shakes + ('kind' in other ? 0 : 1)) zap(adventure, player, other, Math.atan2(other.x - at.x, other.z - at.z), { damage: shakes, stagger: 450, push: 0.9 });
    lands(adventure, player, at);
  });
});
/** Whether what they do just now is still that attack. An arrow may be on its way when the next one begins, and a beam never ends by itself. */
const isOn = (adventure: Adventure, player: Player, { attack, at, leaves, right }: NonNullable<Has['attack']>) => { const since = adventure.now - at; return adventure.now <= leaves || since < (right ? 700 : 0) || since < 1700 && attack === attackOf(adventure, player); };
/** What a giant blow does on top: as much as their weapon does in so long. */
function addsWith(adventure: Adventure, player: Player): number {
  const { moves }: { readonly moves: readonly { damage: number; time: number }[] } = WEAPONS[weaponOf(wornBy(adventure, player))];
  return GROWING.adds * moves.reduce((sum, m) => sum + m.damage, 0) / moves.reduce((sum, m) => sum + m.time, 0);
}
/** How many times as strong that makes the blow that they are in. A right click gets its part as it lands, see STRUCK. */
function giantly(adventure: Adventure, player: Player, { attack }: Has): number {
  const swing = attack && !attack.right && isOn(adventure, player, attack) ? swingOf(adventure, player) : null;
  return swing && swing.move >= 0 ? 1 + addsWith(adventure, player) / moveIn(weaponOf(wornBy(adventure, player)), swing.move).damage : GROWING.stronger;
}
/** What their weapon is for a moment. */
FOR_NOW.push((adventure, player, build): Build => {
  const { weapon } = build.slots;
  if (!POWERS.on || !weapon) return build;
  const has = hasOf(player), taken = has.attack && isOn(adventure, player, has.attack) ? has.attack.of : null, as = has.next ?? taken, by = flagsBy(adventure, player), faster = has.rush ? 1 + RUSHING.quicker : 1;
  if (!as && !by.length && faster === 1) return build;
  const banners = by.reduce((sum, { picked }) => sum + BANNER.stronger + (picked === 'damage' ? BANNER.more : 0), 1), brings = [...new Set<Element>(by.flatMap(f => [...(f.picked === 'fire' ? ['fire' as const] : []), ...f.shares.elements]))].filter(e => !weapon.elements.includes(e)), steals = by.reduce((sum, f) => sum + f.shares.steals, 0);
  const now: SlotBuild = { ...weapon, quicker: weapon.quicker * faster, stronger: weapon.stronger * banners * (as === 'giant' ? giantly(adventure, player, has) : as === 'vanish' ? VANISHING.stronger : 1),
    ...(as === 'giant' && { bigger: weapon.bigger * GROWING.bigger, giant: (weapon.giant ?? 0) + GROWING.weapon }), ...(brings.length && { elements: [...weapon.elements, ...brings], element: weapon.element ?? brings[0]! }), ...(steals && { steals: (weapon.steals ?? 0) + steals }) };
  return { ...build, slots: { ...build.slots, weapon: now } };
});
HURTS.push((adventure, player, damage) => (POWERS.on ? damage * (1 - BANNER.less) ** flagsBy(adventure, player).length : damage));

/** Call it once, before the world starts. It can't be taken back on that page. swaps: as the whole game would have it, where today's pendants become new ones. */
export function usePowers(swaps = false) {
  POWERS.on = true; POWERS.swaps = swaps; SPIRIT.free = true;
  // What goes off is as strong as the wait is long, so an ability that is there often sets off less each time.
  Object.defineProperty(TIMES, 'shift', { get: () => POWER_INFO[landing ?? POWERS.now].wait });
  for (const kind of ['yellow', 'blue', 'white'] as Energy[]) {
    Object.defineProperties(RELEASES[kind], { name: { get: () => POWER_INFO[POWERS.now].name }, wait: { get: () => POWER_INFO[POWERS.now].wait }, costs: { value: 0 } });
    (ABILITIES as Record<string, Ability>)[`${kind}_pendant`] = { get wait() { return POWER_INFO[POWERS.now].wait; }, get later() { return LATER.has(POWERS.now); }, use: (adventure, player, aim) => press(adventure, player, aim, POWERS.now) };
  }
  // The pendants of their own, each with its one ability, which Burlwick sells the maps of.
  sellPendants();
  const pieces = PIECES as { [I in ItemId]?: PieceInfo };
  for (const id of PENDANT_IDS) {
    const power = itemInfo(id).power!;
    // Only added, never in the place of a piece that the game has.
    pieces[id] ??= PIECES.blue_pendant!;
    (ABILITIES as Record<string, Ability>)[id] = { wait: POWER_INFO[power].wait, later: LATER.has(power), use: (adventure, player, aim) => press(adventure, player, aim, power) };
  }
}
/** Ends whatever goes on, and nothing of it happens any more. */
function stop(adventure: Adventure, player: Player) {
  const has = all.get(player); if (!has) return;
  if (has.rush) rushLight(adventure, player, 0);
  show(adventure, player);
  if (has.next === 'giant') tell(adventure, { t: 'off', by: player.id, power: 'giant' });
  all.delete(player); rearm(adventure, player);
}
export const powers: Feature = {
  gear: true,
  /** From the page: another ability for Shift, which is ready at once, or another cloth on the banner. */
  ask(adventure, player, { power, cloth, level, waits }) {
    if (!POWERS.on) return;
    // The page to try them has just opened: nobody attacks before the first press or blow.
    if (waits === true) { WAITS.set(player, adventure.now); return; }
    // On the page of the maps: a higher level, at which more of them are sold.
    if (typeof level === 'number') { lift(adventure, player, level); return; }
    if (isCloth(cloth)) POWERS.cloth = cloth;
    if (isPower(power)) { stop(adventure, player); POWERS.now = power; }
    readyAgain(adventure, player, 'pendant');
  },
  joined(adventure, player) {
    for (const f of flagsIn(adventure)) tell(adventure, { t: 'on', by: f.by, power: 'banner', ms: f.until - adventure.now, x: tidy(f.x), z: tidy(f.z), dir: 0, cloth: f.cloth, id: f.id }, player);
  },
  left(_, player) { all.delete(player); HIDDEN.delete(player); WAITS.delete(player); },
  step(adventure) {
    if (!POWERS.on) return;
    const { now } = adventure;
    for (const player of adventure.players.values()) {
      const has = all.get(player); if (!has) continue;
      if (isDown(adventure, player)) { stop(adventure, player); continue; }
      const due = has.soon.filter(s => s.at <= now); has.soon = has.soon.filter(s => s.at > now);
      for (const { does } of due) does();
      if (has.rush && has.rush.until <= now) { has.rush = null; rushLight(adventure, player, 0); rearm(adventure, player); }
      if (HIDDEN.has(player) && now >= HIDDEN.get(player)! + VANISHING.late) { show(adventure, player); rearm(adventure, player); }
      if (has.attack && !isOn(adventure, player, has.attack)) { has.attack = null; rearm(adventure, player); }
    }
    const standing = flagsIn(adventure);
    for (let i = standing.length - 1; i >= 0; i--) {
      const f = standing[i]!;
      if (now >= f.until) { standing.splice(i, 1); continue; }
      const owner = adventure.players.get(f.by);
      if (owner) { f.shares = sharesNow(adventure, owner); for (const p of adventure.players.values()) if (Object.keys(f.shares.gift).length && flagsBy(adventure, p).includes(f)) giveTo(adventure, owner, p, `banner ${f.id}`, f.shares.gift, 250); }
      if (f.picked !== 'healing' || now < f.heals) continue;
      f.heals = now + BANNER.every;
      const healed = [...adventure.players.values()].filter(p => !isDown(adventure, p) && flagsBy(adventure, p).includes(f) && heal(adventure, p, Math.round(healthOf(adventure, p).most * BANNER.heals)) > 0);
      if (healed.length) tell(adventure, { t: 'mends', id: f.id, who: healed.map(p => p.id) });
    }
  },
};
