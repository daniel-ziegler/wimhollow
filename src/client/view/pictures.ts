// The painted pictures that the world is drawn with: rocks, the path, the ruin, the waterfall. Only those that the beginning shows: each one more makes a first visit on a slow connection longer.
// The small ruins are 4 MB together and load themselves as somebody comes near.
import * as THREE from 'three';
import { APART } from '../address';

const all: Record<string, string> = import.meta.glob(['./**/*.{webp,png}', '!./mountain/**', '!./areas/**', '!./market/**', '!./small-ruins/**'], { eager: true, import: 'default' });
/** Asks for them before anything needs them, so that they arrive while the page is busy with the rest. A page made for trying has them in it, and a test link only fetches those that it shows. */
export function fetchPictures() { if (!__TRY__ && !APART) for (const url of Object.values(all)) new Image().src = url; }

const mountain: Record<string, string> = import.meta.glob('./mountain/pictures/*.webp', { eager: true, import: 'default' });
let asked = false;
/** The same for the mountain's, which are four times as much as all others together. For someone who is on the way there. What is close to the picture loads itself, before these. */
export function fetchMountain() {
  if (asked || __TRY__) return;
  asked = true;
  for (const url of Object.values(mountain)) { const image = new Image(); image.fetchPriority = 'low'; image.src = url; }
}

let loading = false;
/** For whatever fetches its pictures without Three.js's loaders: the loading screen waits for these too. */
export async function awaited<T>(name: string, pictures: Promise<T>): Promise<T> {
  THREE.DefaultLoadingManager.itemStart(name);
  try { return await pictures; } finally { THREE.DefaultLoadingManager.itemEnd(name); }
}
THREE.DefaultLoadingManager.onStart = () => { loading = true; };
THREE.DefaultLoadingManager.onLoad = () => { loading = false; };
/** Whether some that the world asked for aren't here yet. One that can't be loaded doesn't count. */
export const awaitingPictures = () => loading;
