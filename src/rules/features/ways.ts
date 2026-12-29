// The Hand Mirror, one of the patches that change how somebody fights: a ghost beside them does each blow again, the same way. The other two need no more than a line where a swing begins:
// the Grasshopper in `punch` in combat.ts and client/fight.ts, and the Prize Pumpkin in client/view/people.ts, where the weapon is drawn bigger.
import type { Adventure } from '../adventure';
import type { Player } from '../world';
import type { Feature } from './feature';
import { buildOf } from './build';
import { LENT } from './buckle';
import { alongLine, enemiesNear, isDown, isWeapon, SWUNG, WEAPONS, zap } from './combat';
import { strike } from './echoes';
import { addAll } from './elements';
import { WAVED } from './healing';
import { wrap } from './imps';
import { round } from '../numbers';
import type { ItemId } from '../items';
import { MIRROR } from './way-numbers';

const SHOOTS: ReadonlySet<ItemId> = new Set<ItemId>(['willow_bow', 'ramhorn_bow']);
// What it does counts as no blow, so it sets off nothing, and never itself.
const mirror = (adventure: Adventure, { player, dir, damage, move }: { player: Player; dir: number; damage: number; move: number }) => {
  const piece = buildOf(adventure, player).slots.weapon;
  if (!piece?.mirrors || !isWeapon(piece.item) || !damage || isDown(adventure, player)) return;
  const { item, bigger, mirrors, elements, efficacy } = piece, hit = LENT.hits[item]!, at = { x: player.x, z: player.z }, reach = hit.reach * bigger, blow = WEAPONS[item].moves[Math.min(move, WEAPONS[item].moves.length - 1)]!;
  const gapTo = (who: { x: number; z: number }) => Math.hypot(who.x - at.x, who.z - at.z) - ('radius' in who ? who.radius as number : 0.3);
  const struck = () => {
    const near = enemiesNear(adventure, at, reach + 1.5).filter(who => gapTo(who) <= reach && Math.abs(wrap(Math.atan2(who.x - at.x, who.z - at.z) - dir)) <= Math.min(1.3, Math.max(0.5, hit.arc)));
    // The ghost of a bow looses one arrow. It has to find somebody on its way, and stays in the first.
    return SHOOTS.has(item) ? near.filter(who => Math.abs(alongLine(who.x - at.x, who.z - at.z, dir).off) <= ('radius' in who ? who.radius : 0.3) + MIRROR.wide).sort((a, b) => gapTo(a) - gapTo(b)).slice(0, 1) : near;
  };
  const [first] = struck();
  strike(adventure, player, { item, slot: 'weapon', move: Math.min(move, WEAPONS[item].moves.length - 1), element: elements[0] ?? null, dir, to: first ? { x: first.x, z: first.z } : null, beside: true }, through => {
    const found = struck(), much = round(damage * mirrors);
    through(at, found, who => { zap(adventure, player, who, Math.atan2(who.x - at.x, who.z - at.z), { damage: much, stagger: blow.stagger * mirrors, push: blow.push * MIRROR.push }); }, () => { addAll(adventure, player, elements, found, much, efficacy); });
  });
};
SWUNG.push(mirror); WAVED.push(mirror);

export const ways: Feature = { gear: true };
