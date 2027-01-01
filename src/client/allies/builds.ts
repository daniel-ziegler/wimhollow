// The ready-made builds of the page where several people fight the camps together (/?test=together), at each level that a camp is meant for.
// Tank, healer and archer wear what the computer's allies do (kits.ts). The rest was found by scripts/balance/roster-make.ts.
// They go stale when patches change: look with "npm run balance:roster" for new ones then, or camps seem far harder than they are.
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
    5: [['greatsword', 1, 1, 1], ['leather_boots', 0, 6, 0], ['blue_pendant', 3, 5, 3], ['bramble_thorn', 3, 0, 1], ['quick_feather', 4, 0, 1], ['quilted_heart', 1, 4, 0], ['bluebell', 4, 2, 0], ['quick_feather', 0, 1, 0], ['turtle', 1, 2, 3]],
    7: [['bellringer', 3, 4, 0], ['leather_boots', 5, 3, 0], ['blue_pendant', 4, 3, 3], ['bramble_thorn', 3, 3, 1], ['quick_feather', 5, 5, 2], ['wind_patch', 6, 4, 0], ['quilted_heart', 6, 5, 0], ['hand_mirror', 1, 5, 0], ['glass_bead', 5, 4, 1], ['quick_feather', 3, 6, 3]],
    10: [['bellringer', 2, 4, 0], ['leather_boots', 5, 0, 0], ['blue_pendant', 5, 6, 3], ['prize_pumpkin', 2, 2, 1], ['lucky_penny', 1, 4, 0], ['quick_feather', 4, 4, 2], ['gem_heart', 6, 2, 3], ['shadow_patch', 3, 6, 2], ['puffcap', 4, 5, 2], ['gem_heart', 5, 4, 2]],
  },
  chain: {
    5: KITS[5].Sword!, 10: KITS[10].Sword!,
    7: [['moonsliver', 3, 2, 3], ['leather_boots', 0, 1, 0], ['blue_pendant', 6, 1, 3], ['woodpecker', 5, 0, 0], ['fireball_patch', 6, 0, 0], ['greater_fire', 6, 2, 3], ['bramble_thorn', 5, 1, 1], ['bramble_thorn', 3, 1, 1], ['quilted_heart', 5, 4, 0], ['life_patch', 1, 2, 1]],
  },
  shadow: {
    5: [['thorn_sword', 1, 1, 1], ['leather_boots', 0, 6, 0], ['blue_pendant', 4, 2, 3], ['shadow_patch', 1, 2, 0], ['fire_patch', 3, 2, 3], ['spirit_bolt', 2, 2, 1], ['fire_patch', 4, 1, 2], ['cloth_heart', 2, 0, 0], ['stag_beetle', 3, 0, 1]],
    7: [['moonsliver', 3, 4, 0], ['leather_boots', 5, 3, 0], ['blue_pendant', 4, 3, 3], ['greater_shadow', 4, 4, 3], ['greater_fire', 5, 2, 2], ['turtle', 2, 6, 0], ['echo_shell', 4, 6, 0], ['healing_patch', 5, 4, 1], ['bluebell', 6, 4, 3]],
    10: [['moonsliver', 1, 4, 2], ['leather_boots', 4, 1, 2], ['yellow_pendant', 0, 5, 0], ['greater_shadow', 2, 5, 0], ['lucky_penny', 2, 6, 2], ['shadow_patch', 4, 2, 1], ['bluebell', 3, 6, 3], ['quilted_heart', 5, 4, 3], ['bramble_thorn', 1, 3, 1], ['fire_patch', 0, 4, 0], ['burdock', 4, 4, 1], ['fairy_ring', 2, 4, 3], ['wind_chime', 2, 2, 1]],
  },
  lightning: {
    5: [['thorn_sword', 4, 2, 2], ['leather_boots', 2, 0, 0], ['blue_pendant', 1, 3, 1], ['lightning_patch', 3, 2, 0], ['sunbeam_patch', 3, 3, 2], ['radiance_patch', 2, 3, 0], ['claw_patch', 3, 4, 2], ['firecracker', 2, 4, 3], ['turtle', 5, 4, 2]],
    7: [['storm_staff', 1, 1, 0], ['leather_boots', 5, 4, 1], ['blue_pendant', 0, 4, 0], ['greater_lightning', 0, 5, 1], ['burdock', 3, 1, 2], ['wind_patch', 0, 1, 2], ['quilted_heart', 2, 0, 0], ['fireball_patch', 1, 5, 1], ['spirit_bolt', 1, 6, 3], ['mosquito', 2, 4, 3]],
    10: [['storm_staff', 1, 1, 2], ['leather_boots', 5, 3, 1], ['yellow_pendant', 3, 0, 3], ['greater_lightning', 4, 0, 0], ['gem_heart', 0, 2, 3], ['garden_gnome', 1, 1, 1], ['balm_leaf', 0, 0, 3], ['red_kerchief', 4, 4, 0], ['greater_fire', 3, 2, 2], ['fire_patch', 5, 2, 0], ['greater_wind', 0, 3, 0]],
  },
};
/** Lays the whole patchwork of a build. They need the pieces in their bag, as after prepareFeel. */
export function wearBuild(adventure: Adventure, player: Player, build: BuildId, level: Level) { liftPockets(adventure, player, 40); lay(adventure, player, boardWith(BOARDS_OF[build][level])); calmDown(player); }
