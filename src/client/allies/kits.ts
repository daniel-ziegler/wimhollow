// What a group wears at the levels that camps are meant for (/?test=camps), so that they are as hard there as they were measured: good builds that the league found (scripts/balance/roster.ts), one for each place in a group.
import type { Adventure } from '../../rules/adventure';
import { calmDown } from '../../rules/features/between';
import { boardWith, type Row } from '../../rules/features/build';
import { lay, liftPockets } from '../../rules/features/patchwork';
import type { Player } from '../../rules/world';

/** By level, and by what the place is called (roles.ts). */
export const KITS: { readonly [L in 5 | 7 | 10]: { readonly [place: string]: readonly Row[] } } = {
  5: {
    Tank: [['acorn_shield', 3, 1, 3], ['leather_boots', 2, 4, 0], ['blue_pendant', 2, 0, 3], ['quilted_heart', 3, 6, 2], ['bluebell', 4, 0, 1], ['knife_patch', 2, 1, 2], ['cloth_heart', 3, 5, 1], ['healing_patch', 2, 2, 2], ['fire_patch', 3, 0, 1]],
    Healer: [['bloom_staff', 4, 2, 2], ['leather_boots', 2, 0, 0], ['blue_pendant', 1, 3, 1], ['life_patch', 3, 2, 0], ['quick_feather', 5, 2, 2], ['kettle_drum', 2, 3, 2], ['quilted_heart', 2, 2, 0], ['bluebell', 5, 3, 2]],
    Sword: [['thorn_sword', 4, 4, 3], ['leather_boots', 4, 1, 0], ['blue_pendant', 6, 1, 2], ['woodpecker', 5, 2, 0], ['fireball_patch', 6, 2, 3], ['bramble_thorn', 4, 3, 1], ['fireball_patch', 6, 3, 3], ['grumpy_stone', 2, 4, 2]],
    Archer: [['willow_bow', 4, 2, 2], ['leather_boots', 2, 0, 0], ['blue_pendant', 1, 3, 1], ['lightning_patch', 3, 2, 0], ['bramble_thorn', 5, 2, 2], ['quick_feather', 2, 3, 2], ['quilted_heart', 2, 2, 2], ['bramble_thorn', 5, 4, 2]],
  },
  7: {
    Tank: [['silver_shield', 4, 2, 0], ['leather_boots', 3, 2, 3], ['blue_pendant', 0, 2, 3], ['quilted_heart', 3, 4, 2], ['bluebell', 5, 1, 1], ['lucky_penny', 4, 4, 3], ['honey_drop', 5, 4, 1], ['cloth_heart', 3, 1, 1], ['quilted_heart', 6, 4, 2], ['sun_button', 6, 3, 3], ['sun_button', 4, 1, 1]],
    Healer: [['bloom_staff', 1, 3, 0], ['leather_boots', 0, 0, 0], ['blue_pendant', 5, 5, 1], ['life_patch', 1, 2, 1], ['quick_feather', 0, 5, 0], ['rain_barrel', 3, 5, 0], ['seedling', 0, 4, 1], ['cloth_heart', 4, 6, 3], ['hourglass', 2, 5, 2], ['honey_drop', 3, 6, 3]],
    Sword: [['moonsliver', 1, 3, 0], ['leather_boots', 0, 0, 0], ['blue_pendant', 5, 5, 1], ['full_moon', 1, 2, 1], ['bramble_thorn', 0, 5, 0], ['seedling', 0, 4, 1], ['bluebell', 2, 4, 1], ['radiance_patch', 2, 3, 2], ['honey_drop', 3, 3, 3], ['quilted_heart', 2, 1, 1], ['cloth_heart', 2, 6, 3]],
    Archer: [['ramhorn_bow', 1, 3, 0], ['leather_boots', 2, 5, 3], ['blue_pendant', 5, 5, 1], ['hand_mirror', 2, 3, 2], ['fire_patch', 1, 6, 0], ['lightning_patch', 1, 2, 1], ['pocket_watch', 4, 4, 0]],
  },
  10: {
    Tank: [['silver_shield', 4, 2, 0], ['leather_boots', 3, 0, 3], ['blue_pendant', 0, 5, 0], ['gem_heart', 4, 1, 0], ['gem_heart', 1, 3, 0], ['bluebell', 1, 1, 3], ['honey_drop', 4, 0, 2], ['bluebell', 3, 2, 2], ['fairy_ring', 0, 2, 0], ['gem_heart', 2, 2, 3]],
    Healer: [['bloom_staff', 3, 3, 0], ['leather_boots', 4, 5, 0], ['yellow_pendant', 4, 1, 2], ['life_patch', 2, 3, 0], ['quick_feather', 5, 6, 3], ['honey_drop', 5, 3, 0], ['storm_kite', 1, 5, 0], ['ladybird', 4, 4, 2], ['wind_patch', 5, 4, 1]],
    Sword: [['moonsliver', 1, 3, 1], ['leather_boots', 4, 2, 2], ['yellow_pendant', 1, 2, 0], ['woodpecker', 1, 1, 2], ['fireball_patch', 0, 1, 0], ['fire_patch', 3, 2, 1], ['grumpy_stone', 2, 1, 3], ['bluebell', 4, 4, 0], ['life_patch', 4, 1, 1], ['quilted_heart', 0, 3, 3], ['dragonfly', 5, 3, 3]],
    Archer: [['ramhorn_bow', 3, 3, 0], ['leather_boots', 4, 5, 0], ['blue_pendant', 4, 1, 2], ['hand_mirror', 1, 5, 0], ['lightning_patch', 2, 4, 0], ['storm_kite', 5, 3, 1], ['fireball_patch', 3, 1, 2], ['dragonfly', 4, 3, 3], ['echo_shell', 2, 1, 3], ['cuckoo_clock', 1, 3, 0]],
  },
};
/** Lays the whole patchwork of this place. They need the pieces in their bag, as after prepareFeel. */
export function wearKit(adventure: Adventure, player: Player, place: string, level: 5 | 7 | 10) {
  liftPockets(adventure, player, 40); lay(adventure, player, boardWith(KITS[level][place] ?? KITS[level].Sword!)); calmDown(player);
}
