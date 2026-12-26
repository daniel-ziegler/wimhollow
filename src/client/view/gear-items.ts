// Plain stand-ins for the items of worlds with gear, until each one is drawn: a colored ball, a stick for weapons, a disc for what goes in the off-hand.
// To draw one, give it a shape of its own here, as in items.ts, and a picture in client/ui/items/.
import * as THREE from 'three';
import type { GearItemId } from '../../rules/gear-items';
import { amber, moonMoss, reed } from './gear-finds';
import type { Shape } from './items';
import { join, part, put } from './shapes';

const WOOD = 0x8a5a3c;
const ball = (color: number, size = 0.15) => (): Shape => ({ solid: part(put(new THREE.SphereGeometry(size, 14, 10), [0, size, 0]), color) });
const stick = (color: number) => (): Shape => ({ solid: join([part(put(new THREE.CylinderGeometry(0.035, 0.04, 0.8, 9), [0, 0.4, 0]), WOOD), part(put(new THREE.SphereGeometry(0.11, 14, 10), [0, 0.84, 0]), color)]) });
const disc = (color: number) => (): Shape => ({ solid: part(put(new THREE.CylinderGeometry(0.24, 0.24, 0.07, 20), [0, 0.26, 0], [1.571, 0, 0]), color) });

export const GEAR_SHAPES: Record<GearItemId, () => Shape> = {
  bloom_staff: stick(0x8fc95a), harvest_sickle: stick(0xe3b34a), acorn_maul: stick(0xb9763f),
  acorn_shield: disc(0xb9763f), glow_lantern: ball(0xffdc7a, 0.2),
  clover_boots: ball(0x5fa85a), lightning_pendant: ball(0x8b7ff0), life_pendant: ball(0x7ed07a),
  buckle: ball(0xe0ab3c), forked_twig: ball(0x9a6a45), root_knot: ball(0x7d5638), raindrop: ball(0x74c3e8), twine: ball(0xe6d9ba),
  bramble_thorn: ball(0x7b4a8f), quick_feather: ball(0x5fc2b0), puffcap: ball(0xd975ae), twin_cherry: ball(0xe24a4a), grumpy_stone: ball(0x8d8794), magpie_nest: ball(0x8a6a4a),
  ladybird: ball(0xe0503c), shy_snail: ball(0xc79a6b), queen_bee: ball(0xf2c53d), firefly: ball(0xffe98a), balm_leaf: ball(0x86c46a), acorn_rattle: ball(0xa8683a), bluebell: ball(0x7d8df0),
  cloth_heart: ball(0xe8604c), quilted_heart: ball(0xd78ad0), gem_heart: ball(0xf24a7a),
  golden_thimble: ball(0xf0c04a), waking_coal: ball(0xe0602c), sky_bell: ball(0x9fd0f0), living_thread: ball(0x9be07a), ember: ball(0xff8a3c), storm_pearl: ball(0xb8b0ff),
  reed: () => ({ solid: reed() }), moon_moss: moonMoss, edelweiss: ball(0xf4f1e4), bell_petal: ball(0xb79af0), amber: () => ({ solid: amber() }), ice_shard: ball(0xbfe8f5),
  soft_fur: ball(0xd9b48f), beeswax: ball(0xf5d26a), wobble_stone: ball(0xa39c94), whirl_feather: ball(0x8fd6d0), cloud_wool: ball(0xf6f3ff), horn_chip: ball(0xe0cfa8), iron_nugget: ball(0x8893a5),
};
