// What a group wears at the levels that camps are meant for (/?test=camps), so that they are as hard there as they were measured: good builds that the league found (scripts/balance/roster.ts), one for each place in a group.
import type { Adventure } from '../../rules/adventure';
import { calmDown } from '../../rules/features/between';
import { boardWith, type Row } from '../../rules/features/build';
import { lay, liftPockets } from '../../rules/features/patchwork';
import type { Player } from '../../rules/world';

/** By what was the level for it when 10 was the highest (`kitFor`), and by what the place is called (roles.ts). */
export const KITS: { readonly [L in 5 | 7 | 10]: { readonly [place: string]: readonly Row[] } } = {
  5: {
    Tank: [['acorn_shield', 3, 1, 3], ['leather_boots', 5, 5, 3], ['blue_pendant', 2, 0, 3], ['turtle', 3, 3, 3], ['burdock', 0, 2, 3], ['quilted_heart', 4, 1, 2], ['bluebell', 4, 3, 1], ['claw_patch', 3, 0, 3], ['fire_patch', 2, 2, 3]],
    Healer: [['bloom_staff', 4, 2, 2], ['leather_boots', 2, 0, 0], ['blue_pendant', 1, 3, 1], ['life_patch', 3, 2, 0], ['quick_feather', 5, 2, 2], ['mosquito', 5, 3, 2], ['life_patch', 4, 1, 3], ['spinning_top', 5, 4, 2]],
    Sword: [['thorn_sword', 4, 4, 3], ['leather_boots', 4, 1, 0], ['blue_pendant', 6, 1, 2], ['woodpecker', 5, 2, 0], ['fireball_patch', 6, 2, 3], ['quilted_heart', 3, 4, 0], ['sunbeam_patch', 6, 3, 3], ['swallow', 5, 0, 1], ['bramble_thorn', 4, 3, 1]],
    Archer: [['willow_bow', 1, 1, 1], ['leather_boots', 5, 0, 3], ['blue_pendant', 4, 2, 3], ['lightning_patch', 1, 2, 0], ['bramble_thorn', 3, 2, 3], ['lucky_penny', 1, 0, 1], ['quilted_heart', 4, 0, 2], ['quilted_heart', 0, 1, 3], ['spirit_bolt', 5, 2, 0]],
  },
  7: {
    Tank: [['silver_shield', 4, 2, 0], ['leather_boots', 3, 2, 3], ['blue_pendant', 1, 5, 0], ['turtle', 5, 1, 1], ['burdock', 4, 1, 2], ['quilted_heart', 4, 4, 3], ['bluebell', 6, 0, 2], ['hand_mirror', 5, 4, 3], ['lightning_patch', 2, 2, 2], ['wind_patch', 6, 3, 3]],
    Healer: [['bloom_staff', 1, 1, 0], ['leather_boots', 5, 4, 1], ['blue_pendant', 0, 4, 0], ['life_patch', 1, 0, 1], ['quick_feather', 1, 4, 3], ['acorn_rattle', 2, 1, 2], ['greater_life', 0, 0, 1], ['quilted_heart', 2, 2, 2], ['fireball_patch', 0, 3, 2], ['cloth_heart', 2, 3, 0]],
    Sword: [['moonsliver', 1, 1, 0], ['leather_boots', 5, 4, 1], ['blue_pendant', 0, 4, 0], ['full_moon', 1, 0, 1], ['bramble_thorn', 1, 4, 3], ['hot_coal', 3, 3, 0], ['ladybird', 2, 1, 2], ['bluebell', 2, 6, 2], ['life_patch', 0, 3, 0]],
    Archer: [['ramhorn_bow', 1, 3, 0], ['leather_boots', 2, 5, 3], ['blue_pendant', 5, 5, 1], ['hand_mirror', 2, 3, 2], ['fire_patch', 1, 6, 0], ['fire_patch', 2, 4, 1], ['mosquito', 1, 2, 1], ['cloth_heart', 4, 3, 3], ['quilted_heart', 0, 2, 1]],
  },
  10: {
    Tank: [['silver_shield', 2, 1, 0], ['leather_boots', 3, 3, 3], ['yellow_pendant', 6, 1, 1], ['turtle', 2, 0, 1], ['burdock', 0, 3, 3], ['quilted_heart', 1, 1, 0], ['bluebell', 1, 2, 2], ['twin_cherry', 4, 1, 2], ['bramble_thorn', 2, 3, 3], ['quilted_heart', 6, 4, 1], ['night_owl', 1, 0, 2], ['lucky_penny', 3, 0, 1], ['bluebell', 1, 3, 2]],
    Healer: [['bloom_staff', 1, 4, 2], ['leather_boots', 5, 4, 1], ['yellow_pendant', 0, 5, 0], ['life_patch', 2, 5, 0], ['quick_feather', 0, 6, 0], ['turtle', 2, 6, 2], ['greater_life', 0, 3, 3], ['honey_drop', 6, 5, 1], ['greater_lightning', 3, 5, 2], ['gem_heart', 4, 4, 0], ['stag_beetle', 1, 3, 1], ['fairy_ring', 3, 4, 3]],
    Sword: [['moonsliver', 1, 1, 2], ['leather_boots', 0, 0, 0], ['yellow_pendant', 2, 1, 0], ['woodpecker', 3, 0, 2], ['fireball_patch', 2, 0, 2], ['fire_patch', 0, 3, 3], ['gem_heart', 2, 4, 2], ['burdock', 0, 1, 1], ['cuckoo_clock', 2, 2, 2], ['greater_shadow', 4, 0, 3], ['sun_button', 1, 4, 3], ['candle', 2, 3, 2]],
    Archer: [['ramhorn_bow', 2, 4, 0], ['leather_boots', 5, 0, 0], ['blue_pendant', 5, 6, 3], ['hand_mirror', 3, 6, 2], ['fire_patch', 5, 1, 0], ['greater_wind', 0, 5, 2], ['pinwheel', 2, 3, 1], ['raindrop', 6, 1, 0], ['gem_heart', 4, 4, 0], ['gem_heart', 3, 5, 0], ['wind_chime', 3, 4, 2], ['quick_feather', 1, 6, 0]],
  },
};
/** Which of them people wear for a camp of this level: the wooden weapons, the silver ones or the best. */
export const kitFor = (level: number): 5 | 7 | 10 => (level < 8 ? 5 : level < 12 ? 7 : 10);
/** Lays the whole patchwork of this place. They need the pieces in their bag, as after prepareFeel. */
export function wearKit(adventure: Adventure, player: Player, place: string, level: 5 | 7 | 10) {
  liftPockets(adventure, player, 40); lay(adventure, player, boardWith(KITS[level][place] ?? KITS[level].Sword!)); calmDown(player);
}
