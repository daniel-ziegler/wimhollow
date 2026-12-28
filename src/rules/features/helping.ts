// The Finisher of a shield protects every friend around, whether it hits an enemy or not. The numbers, and which other weapons help friends, are in rules/helping.ts.
import { GUARDED } from '../helping';
import { isShield } from '../items';
import { far as gap } from '../numbers';
import { endProtection, protect } from './aid';
import { buildOf } from './build';
import { isDown, SWUNG, WEAPONS, type WeaponName } from './combat';
import type { Feature } from './feature';

SWUNG.push((adventure, { player, move }) => {
  const piece = buildOf(adventure, player).slots.weapon;
  if (!piece || !isShield(piece.item) || move !== WEAPONS[piece.item as WeaponName].moves.length - 1) return;
  const much = Math.min(GUARDED.most, GUARDED.much * (piece.kinder ?? 1));
  for (const friend of adventure.players.values()) if (friend !== player && !isDown(adventure, friend) && gap(friend, player) <= GUARDED.tiles * piece.bigger) protect(adventure, friend, much, GUARDED.lasts * piece.efficacy);
});

export const helping: Feature = { gear: true, left(_, player) { endProtection(player); } };
