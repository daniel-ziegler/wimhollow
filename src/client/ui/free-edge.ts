// Where a sign at the edge of the screen can stand without lying under a list, a button or the map: the arrows to friends (features/map.ts) and the signs of a Treasure map (features/find-sign.ts).

/** How far along the edge a sign may move, in steps to both sides, and how often it looks whether that is needed, in milliseconds. */
export const TURNS = [0, 0.18, -0.18, 0.36, -0.36, 0.54, -0.54, 0.72, -0.72, 0.9, -0.9], LOOKS = 300;
/** Whether only the world is there, and no button, map or list. */
export const isFree = ({ x, y }: { x: number; y: number }) => [[0, 0], [-27, -24], [27, -24], [-27, 26], [27, 26]].every(([dx, dy]) => { const there = document.elementFromPoint(x + dx!, y + dy!); return !there || there.id === 'hud' || !there.closest('#hud, #side'); });
