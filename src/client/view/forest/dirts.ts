// The looks of the dirt path concepts.
export interface Dirt { name: string; about: string; /** Earth, pale, crumbled, greenish, warm, stone. */ colors: number[]; /** Width of the fade, crumbled spots, grass islands, stones, grass down the middle, how much the tone varies, how uneven the edge is, tufts on the edge. */ way: number[] }
export const DIRTS: Dirt[] = [
  { name: 'Now', about: 'The path that is in the game today', colors: [0, 0, 0, 0, 0, 0], way: [0, 0, 0, 0, 0, 0, 0, 0] },
  { name: 'Soft earth', about: 'Closest to the reference: warm washes, small scuffs, half-buried stones, a slow fade into green', colors: [0xa88a63, 0xbf9f78, 0x71503a, 0x8a8a55, 0xb1855a, 0xa09a98], way: [1.05, 0.5, 0.75, 0.3, 0, 1, 1.1, 0.8] },
  { name: 'Quiet trail', about: 'The calmest: smooth, pale where feet go, with hardly a mark', colors: [0xb5966c, 0xcaab82, 0x8a6848, 0x96935a, 0xbd946b, 0xb3aba2], way: [0.85, 0.12, 0.15, 0.08, 0, 0.8, 0.8, 0.6] },
  { name: 'Crumbly earth', about: 'Rougher and richer: more crumbled spots and more stones showing', colors: [0x967655, 0xb18f69, 0x5c3f2d, 0x7b7a4b, 0xa0744e, 0xa39d9b], way: [0.8, 0.95, 0.3, 0.62, 0, 1.15, 1, 0.7] },
  { name: 'Overgrown lane', about: 'Grass is taking it back: green down the middle and in patches', colors: [0xa68862, 0xbd9d76, 0x74533a, 0x868c50, 0xaf865c, 0xaaa39b], way: [1.05, 0.35, 1, 0.2, 1, 1, 1.2, 1] },
];
