// Holding up a shield, its taunt, and the red line that shows whom an enemy turns to. Only in worlds with gear.
// shield.ts has its numbers and what it stops, and grudges.ts whom enemies go for.
import type { Adventure, Note } from '../adventure';
import { rightCosts } from '../clicks';
import { shieldSlot, type ItemId } from '../items';
import type { Player } from '../world';
import type { Ability } from './abilities';
import { buildOf } from './build';
import { BLOCKED, cutShort, impsIn, isDown, mindsIn, PAYS, zap } from './combat';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { glowOf } from './glow';
import { GRUDGE, grudgesOf, TAUNT, type Aggro, type Line } from './grudges';
import { balm } from './healing';
import { pullBack } from './shield-throw';
import { dropShield, GUARD, holdShield, isRaised, moveShield, raisedAt } from './shield';
import { hasRightClick, spend } from './spirit';

/** What the browser hears. `block` is sent by combat.ts, where the blow is judged. dir: which way the blow went. */
export type GuardNews =
  | { block: number; dir: number; clean: boolean }
  /** They pull their thrown shield back. */
  | { pulls: number }
  | { taunt: number; x: number; z: number }
  /** Everyone whose shield is up, what everyone has in their off-hand, every red line, and who has aggro. Sent whenever any of it changes. */
  | { raised: number[]; offhand: [who: number, item: ItemId][]; lines: Line[]; /** Whom each enemy goes for, and who may be next. */ aggro: Aggro[] };

/** After this long, someone whose shield is up can only walk slower. Their browser slows down at once, but its earlier steps may still be on their way. */
const LATE = 400, SPARE = 0.02;
/** By person, so that taking the shield off doesn't make the next taunt come sooner. */
const taunts = new WeakMap<Adventure, Map<string, number>>();
const tauntsIn = (adventure: Adventure) => taunts.get(adventure) ?? taunts.set(adventure, new Map()).get(adventure)!;
const told = new WeakMap<Adventure, string>();

/** Their shield with all that their board does for it, in whichever hand it is. */
export const shieldPiece = (adventure: Adventure, player: Player) => { const slot = shieldSlot(wornBy(adventure, player)); return slot && buildOf(adventure, player).slots[slot]; };

/** Whatever is near enough hears it. With nobody to hear it, it isn't used up. */
function taunt(adventure: Adventure, player: Player) {
  const all = tauntsIn(adventure), key = adventure.key(player), { now } = adventure;
  if (now < (all.get(key) ?? 0)) return;
  const near = (at: { x: number; z: number }) => Math.hypot(at.x - player.x, at.z - player.z) < TAUNT.reach;
  const foes = [...impsIn(adventure).values()].filter(imp => imp.state !== 'dead' && imp.state !== 'sprout' && near(imp)).map(imp => imp.id);
  for (const boss of mindsIn(adventure)) if (near(boss)) foes.push(boss.mind.id);
  if (!foes.length) return;
  all.set(key, now + TAUNT.wait);
  grudgesOf(adventure).taunt(player, foes, TAUNT.lasts * (shieldPiece(adventure, player)?.efficacy ?? 1));
  adventure.news('guard', { taunt: player.id, x: player.x, z: player.z } satisfies GuardNews as Note);
}

/** It goes up if it can, and enemies hear it. */
const raise = (adventure: Adventure, player: Player) => { if (moveShield(adventure, player)) taunt(adventure, player); };

/** It is up for as long as its button is held: one message as it goes down, and one with `up: false` as it is let go. */
export const raiseShield: Ability = {
  wait: 0,
  use(adventure, player, { up }) {
    if (up && !hasRightClick(adventure, player)) return false;
    // Only a new press ends a swing. A shield that comes back after a dash doesn't.
    if (holdShield(adventure, player, up)) { if (!player.dash) cutShort(adventure, player); if (pullBack(adventure, player)) adventure.news('guard', { pulls: player.id } satisfies GuardNews as Note); }
    raise(adventure, player);
    if (!isRaised(adventure, player)) player.stride = 1;
    return true;
  },
};

// Each blow that it stops or halves costs a little energy. With too little of it, the blow goes through.
PAYS.push((adventure, player) => spend(adventure, player, rightCosts(shieldPiece(adventure, player)?.item ?? null)));
BLOCKED.push((adventure, player, foe) => {
  const piece = shieldPiece(adventure, player);
  if (!piece) return;
  grudgesOf(adventure).add(player, foe, GRUDGE.block * piece.grudge);
  mindsIn(adventure).find(({ mind }) => mind.id === foe)?.mind.shake(GUARD.stagger);
  const reach = GUARD.reach * piece.bigger, damage = Math.round(GUARD.damage * piece.stronger * (piece.twice ? 1.5 : 1) * glowOf(adventure, player) * 10) / 10;
  for (const imp of [...impsIn(adventure).values()]) {
    if (imp.state === 'dead' || imp.state === 'sprout' || Math.hypot(imp.x - player.x, imp.z - player.z) > reach) continue;
    zap(adventure, player, imp, Math.atan2(imp.x - player.x, imp.z - player.z), { damage, stagger: 0, push: GUARD.push });
  }
  if (piece.mends) balm(adventure, player);
});

export const guard: Feature = {
  gear: true,
  joined(adventure) { told.delete(adventure); },
  left(adventure, player) { grudgesOf(adventure).forgive(player.id); dropShield(adventure, player); player.stride = 1; },
  step(adventure) {
    const grudges = grudgesOf(adventure), imps = impsIn(adventure), bosses = new Set(mindsIn(adventure).map(({ mind }) => mind.id)), raised: number[] = [], offhand: [number, ItemId][] = [];
    for (const foe of [...grudges.foes]) if (foe <= 0 ? !bosses.has(foe) : !imps.get(foe)?.hp || imps.get(foe)!.returning) grudges.forget(foe);
    for (const player of adventure.players.values()) {
      const down = isDown(adventure, player), worn = wornBy(adventure, player), item = worn.offhand;
      if (item) offhand.push([player.id, item]);
      if (down) grudges.forgive(player.id);
      if (down || !shieldSlot(worn) || !hasRightClick(adventure, player)) dropShield(adventure, player); else raise(adventure, player);
      const up = isRaised(adventure, player);
      if (up) raised.push(player.id);
      player.stride = up && adventure.now - raisedAt(adventure, player) > LATE ? GUARD.pace + SPARE : 1;
    }
    const news = { raised, offhand, lines: grudges.step(), aggro: grudges.aggro() } satisfies GuardNews, text = JSON.stringify(news);
    if (told.get(adventure) === text) return;
    told.set(adventure, text);
    adventure.news('guard', news as unknown as Note);
  },
};
