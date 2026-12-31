// The ready-made builds of the page where several people fight the camps together (/?test=together), at each level that a camp is meant for.
// Tank, healer and archer wear what the computer's allies do (kits.ts). The rest was found by scripts/balance/roster-make.ts.
import type { Adventure } from '../../rules/adventure';
import { calmDown } from '../../rules/features/between';
import { boardWith, type Row } from '../../rules/features/build';
import { lay, liftPockets } from '../../rules/features/patchwork';
import type { BuildId } from '../../rules/together';
import type { Player } from '../../rules/world';
import { KITS } from './kits';
import type { Role } from './roles';

type Level = 5 | 7 | 10;
export const ROLE_OF: Readonly<Record<BuildId, Role>> = { tank: 'tank', healer: 'healer', damage: 'damage', archer: 'damage', chain: 'damage', shadow: 'damage', lightning: 'damage' };
export const BOARDS_OF: { readonly [B in BuildId]: { readonly [L in Level]: readonly Row[] } } = {
  tank: { 5: KITS[5].Tank!, 7: KITS[7].Tank!, 10: KITS[10].Tank! },
  healer: { 5: KITS[5].Healer!, 7: KITS[7].Healer!, 10: KITS[10].Healer! },
  archer: { 5: KITS[5].Archer!, 7: KITS[7].Archer!, 10: KITS[10].Archer! },
  damage: {
    5: [['greatsword', 1, 1, 1], ['leather_boots', 4, 6, 2], ['blue_pendant', 6, 6, 3], ['quick_feather', 4, 0, 1], ['full_moon', 3, 0, 1], ['quilted_heart', 4, 2, 0], ['bramble_thorn', 3, 2, 2], ['life_patch', 0, 1, 0], ['shadow_patch', 4, 5, 1]],
    7: [['bellringer', 1, 1, 0], ['leather_boots', 3, 5, 3], ['blue_pendant', 0, 4, 0], ['bramble_thorn', 1, 0, 1], ['bolt_patch', 0, 3, 3], ['life_patch', 3, 2, 2], ['quilted_heart', 6, 3, 2], ['quick_feather', 3, 1, 2], ['quilted_heart', 1, 3, 2], ['echo_shell', 0, 2, 2], ['bluebell', 3, 3, 3]],
    10: [['bellringer', 1, 4, 2], ['leather_boots', 5, 4, 1], ['blue_pendant', 0, 5, 0], ['prize_pumpkin', 3, 4, 2], ['life_patch', 1, 3, 1], ['gem_heart', 1, 6, 0], ['bluebell', 4, 3, 1], ['radiance_patch', 5, 6, 3], ['cloth_heart', 0, 4, 1], ['seedling', 6, 2, 0], ['bluebell', 4, 6, 2]],
  },
  chain: {
    5: KITS[5].Sword!, 10: KITS[10].Sword!,
    7: [['moonsliver', 4, 1, 3], ['leather_boots', 0, 2, 2], ['blue_pendant', 3, 4, 3], ['woodpecker', 3, 2, 1], ['fireball_patch', 3, 3, 3], ['fire_patch', 1, 3, 3], ['pocket_watch', 1, 4, 2], ['rain_barrel', 3, 5, 3]],
  },
  shadow: {
    5: [['thorn_sword', 4, 2, 2], ['leather_boots', 2, 0, 0], ['blue_pendant', 0, 5, 1], ['shadow_patch', 3, 2, 0], ['quick_feather', 5, 2, 2], ['lightning_patch', 2, 1, 3], ['quilted_heart', 6, 4, 1], ['quick_feather', 3, 4, 0]],
    7: [['moonsliver', 1, 3, 0], ['leather_boots', 2, 5, 3], ['blue_pendant', 5, 5, 1], ['shadow_patch', 1, 2, 1], ['night_owl', 5, 3, 2], ['sunflower', 2, 3, 1], ['bluebell', 0, 3, 3]],
    10: [['moonsliver', 3, 3, 0], ['leather_boots', 4, 5, 0], ['yellow_pendant', 4, 1, 2], ['shadow_patch', 2, 3, 0], ['night_owl', 5, 6, 3], ['bramble_thorn', 2, 4, 0], ['pocket_watch', 1, 5, 3], ['cloth_heart', 1, 4, 2], ['gem_heart', 3, 6, 1], ['full_moon', 4, 3, 2], ['life_patch', 5, 4, 1], ['bluebell', 4, 4, 2]],
  },
  lightning: {
    5: [['thorn_sword', 4, 2, 2], ['leather_boots', 2, 0, 0], ['blue_pendant', 0, 4, 2], ['lightning_patch', 3, 2, 0], ['quick_feather', 5, 2, 2], ['dragonfly', 2, 4, 2], ['life_patch', 1, 0, 0], ['cloth_heart', 0, 2, 2]],
    7: [['storm_staff', 1, 2, 0], ['leather_boots', 2, 5, 2], ['blue_pendant', 0, 4, 0], ['lightning_patch', 2, 3, 2], ['storm_kite', 0, 2, 1], ['bramble_thorn', 1, 1, 1], ['cloth_heart', 2, 6, 2], ['life_patch', 3, 4, 1], ['bluebell', 2, 0, 1], ['radiance_patch', 2, 2, 2]],
    10: [['storm_staff', 1, 3, 3], ['leather_boots', 2, 2, 3], ['yellow_pendant', 3, 0, 3], ['lightning_patch', 3, 2, 2], ['storm_kite', 0, 3, 0], ['quick_feather', 1, 5, 3], ['bramble_thorn', 5, 4, 2], ['bluebell', 5, 3, 1], ['fairy_ring', 4, 6, 0], ['gem_heart', 1, 2, 0], ['bolt_patch', 2, 0, 2], ['quilted_heart', 0, 6, 2], ['slingshot', 1, 0, 2]],
  },
};
/** Lays the whole patchwork of a build. They need the pieces in their bag, as after prepareFeel. */
export function wearBuild(adventure: Adventure, player: Player, build: BuildId, level: Level) { liftPockets(adventure, player, 40); lay(adventure, player, boardWith(BOARDS_OF[build][level])); calmDown(player); }
