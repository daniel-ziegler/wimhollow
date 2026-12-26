// The painted pictures that the world is drawn with: rocks, the path, the ruin, the waterfall.
import * as THREE from 'three';

const all: Record<string, string> = import.meta.glob('./**/*.{webp,png}', { eager: true, import: 'default' });
/** Asks for them before anything needs them, so that they arrive while the page is busy with the rest. A page made for trying has them in it. */
export function fetchPictures() { if (!__TRY__) for (const url of Object.values(all)) new Image().src = url; }

let loading = false;
THREE.DefaultLoadingManager.onStart = () => { loading = true; };
THREE.DefaultLoadingManager.onLoad = () => { loading = false; };
/** Whether some that the world asked for aren't here yet. One that can't be loaded doesn't count. */
export const awaitingPictures = () => loading;
