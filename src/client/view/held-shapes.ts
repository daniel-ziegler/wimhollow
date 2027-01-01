// The shapes of weapons as a hand holds them. A worker makes them too, see later.ts.
import type * as THREE from 'three';
import { kinOf } from '../../rules/features/combat';
import type { ItemId } from '../../rules/items';
import { nightglassDagger } from './gear/daggers';
import { emberwoodGreatbow } from './gear/emberwood-greatbow';
import { birchBow } from './gear/second-tier';
import { willowBow } from './gear/worn';
import { ITEM_SHAPES } from './items';

export const SIZE = 0.03; // makes the explorer 1.26 tall
/** How far up an item it is held, in tiles. */
export const GRIP = 0.16;
/** A sword for both hands is held higher up its long grip. The Silver Staff is held around its middle. */
const HIGHER = 0.2, MIDDLE = 0.45;
const longGrip = (item: ItemId) => (item === 'storm_staff' ? MIDDLE : HIGHER);

/** An item as big as the figure is before it is shrunk, held at the middle. */
export const fitted = (shape: THREE.BufferGeometry) => shape.translate(0, -GRIP, 0).scale(1 / SIZE, 1 / SIZE, 1 / SIZE);
/** What the hand in front holds of it. */
export const heldShape = (item: ItemId) => (item === 'nightglass_daggers' ? fitted(nightglassDagger()) : fittedItem(item));
export const fittedItem = (item: ItemId) => { const { solid } = item === 'willow_bow' ? willowBow(false) : item === 'ramhorn_bow' ? birchBow(false) : item === 'emberwood_greatbow' ? emberwoodGreatbow(false) : ITEM_SHAPES[item](); return solid ? kinOf(item) === 'acorn_shield' ? fitted(solid.scale(STRAPPED.size, STRAPPED.size, STRAPPED.size).translate(0, STRAPPED.out, STRAPPED.ahead[item === 'silver_shield' || item === 'nightglass_shield' ? item : 'acorn_shield'])) : fitted(kinOf(item) === 'greatsword' ? solid.translate(0, -longGrip(item), 0) : solid) : null; };
/** A shield in the hand that strikes: bigger than on an arm, with the fist around the handle behind its middle. `out` is what brings that middle, 0.27 up the shape, to the hand. */
const STRAPPED = { size: 1.2, out: GRIP - 0.27 * 1.2, ahead: { acorn_shield: 0.16, silver_shield: 0.075, nightglass_shield: 0.075 } } as const;
/** Something that lies on a weapon, in the same measures as its shape. */
export const onWeapon = fitted;
/** Something that lies on the Nightglass Shield, in its own measures, as it is on the one in the hand or on the back. */
export const onShield = (shape: THREE.BufferGeometry) => fitted(shape.scale(STRAPPED.size, STRAPPED.size, STRAPPED.size).translate(0, STRAPPED.out, STRAPPED.ahead.nightglass_shield));
