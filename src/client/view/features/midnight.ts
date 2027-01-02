// The Midnight Seamantis's own kind of Shadow: black over wine to rose. She, her shadow, the shadows that she cuts from people and all that she does share it. A player's Shadow is violet, so that everyone sees at once whose is whose.
import * as THREE from 'three';
import type { Tones } from '../soft';
import type { Tint } from '../wind/looks';

/** From the darkest to the lightest. All are calmer than the red of a warning on the ground, which has to stay the loudest. */
export const WINE = { black: 0x1a0812, night: 0x2c0c1e, deep: 0x4a1129, dark: 0x6e1a38, main: 0x9c2446, light: 0xc9405e, rose: 0xee7f8d, pale: 0xfad9dc } as const;
/** The air that she and all of her shadows move. */
export const MIDNIGHT_AIR: Tint = [new THREE.Color(0xd0596f), new THREE.Color(WINE.deep)];
/** A shadow that she cut from somebody: its body, its edge, and where it frays. */
export const MIDNIGHT = { body: new THREE.Color(WINE.black), middle: new THREE.Color(0xa01f40), light: new THREE.Color(0xf27482) } as const;
/** Her loose threads, in place of the lilac of the usual Seamantis. */
export const ROSE: Tones = [WINE.dark, 0xcf7f8d, WINE.pale];
