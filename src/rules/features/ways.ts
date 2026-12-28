// The Hand Mirror, one of the patches that change how somebody fights: a ghost beside them does each blow again, the same way. The other two need no more than a line where a swing begins:
// the Grasshopper in `punch` in combat.ts and client/fight.ts, and the Prize Pumpkin in client/view/people.ts, where the weapon is drawn bigger.
import type { Feature } from './feature';
import { buildOf } from './build';
import { LENT } from './buckle';
import { enemiesNear, isDown, isWeapon, SWUNG, WEAPONS, zap } from './combat';
import { strike } from './echoes';
import { addAll } from './elements';
import { wrap } from './imps';
import { round } from '../numbers';
import { MIRROR } from './way-numbers';

// What it does counts as no blow, so it sets off nothing, and never itself.
SWUNG.push((adventure, { player, dir, damage, move }) => {
  const piece = buildOf(adventure, player).slots.weapon;
  if (!piece?.mirrors || !isWeapon(piece.item) || !damage || isDown(adventure, player)) return;
  const { item, bigger, mirrors, elements, efficacy } = piece, hit = LENT.hits[item]!, at = { x: player.x, z: player.z }, reach = hit.reach * bigger, blow = WEAPONS[item].moves[Math.min(move, WEAPONS[item].moves.length - 1)]!;
  const struck = () => enemiesNear(adventure, at, reach + 1.5).filter(who => {
    const dx = who.x - at.x, dz = who.z - at.z, gap = Math.hypot(dx, dz) - ('radius' in who ? who.radius : 0.3);
    return gap <= reach && Math.abs(wrap(Math.atan2(dx, dz) - dir)) <= Math.min(1.3, Math.max(0.5, hit.arc));
  });
  const [first] = struck();
  strike(adventure, player, { item, slot: 'weapon', move: Math.min(move, WEAPONS[item].moves.length - 1), element: elements[0] ?? null, dir, to: first ? { x: first.x, z: first.z } : null, beside: true }, through => {
    const found = struck(), much = round(damage * mirrors);
    through(at, found, who => { zap(adventure, player, who, Math.atan2(who.x - at.x, who.z - at.z), { damage: much, stagger: blow.stagger * mirrors, push: blow.push * MIRROR.push }); }, () => { addAll(adventure, player, elements, found, much, efficacy); });
  });
});

export const ways: Feature = { gear: true };
