// Where raiders are right now, for the small map (ui/features/map.ts). ui/features/waves.ts sets it once they have arrived, and never before.
export const raid: { /** The middle of the base they came to. */ at: { readonly x: number; readonly z: number } | null; /** When this browser first heard of them. */ since: number } = { at: null, since: 0 };
