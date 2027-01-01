/** What someone steers with right now, for the Spirit Mount, which follows a path for as long as that stays the same (paths.ts). by: the keys' direction on the screen, where the finger or mouse rests, or null on the way to where they tapped. at: when that was. */
export const steering: { by: { keys: string } | { x: number; y: number } | null; at: number } = { by: null, at: -1e9 };
