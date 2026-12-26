// What the variations are made of. Only for the page that tries out hovering (SHOW=hover).
export type Side = 'foe' | 'friend' | 'folk' | 'item';
/** How a target is picked. under: what the mouse is on. magnet: the nearest one around the mouse. keeps: a friend and an enemy are both remembered. */
export type Aim = 'under' | 'magnet' | 'keeps';
export type Look = 'calm' | 'glow' | 'sticker' | 'thin' | 'stitched';
export type Panel = 'calm' | 'card' | 'ribbon' | 'letters' | 'plates';
export interface Mix { aim: Aim; look: Look; panel: Panel }

export const LOOKS = {
  order: ['foe', 'friend', 'folk', 'item'] as readonly Side[], looks: ['glow', 'sticker', 'thin', 'stitched', 'calm'] as readonly Look[],
  sides: {
    foe: { color: 0xf0634a, pale: 0xffd9c8, deep: 0xa83a3a }, friend: { color: 0x59c9a4, pale: 0xdcfff0, deep: 0x2f7f83 },
    folk: { color: 0xf2b63d, pale: 0xfff3c0, deep: 0xa8742a }, item: { color: 0xfff3c0, pale: 0xffffff, deep: 0xb58a55 },
  } satisfies Record<Side, { color: number; pale: number; deep: number }>,
  /** The calm look has one shape for everyone, so only a hint of color tells the kinds apart. */
  calm: { foe: { color: 0xee9a80, pale: 0xffe9dc }, friend: { color: 0x9adfc2, pale: 0xeefff2 }, folk: { color: 0xf6cd72, pale: 0xfff6d6 }, item: { color: 0xfbe6ac, pale: 0xfffaea } } satisfies Record<Side, { color: number; pale: number }>,
} as const;

export const VARIATIONS: readonly (Mix & { name: string; says: string })[] = [
  { name: 'Calm paper card', says: 'The hedgehog’s card and soft glow for everything, with one fine line and no ring.', aim: 'under', look: 'calm', panel: 'calm' },
  { name: 'Ribbon and sticker', says: 'The name shows at once. Rest the mouse and it unfolds. In a fight it stays slim.', aim: 'under', look: 'sticker', panel: 'ribbon' },
  { name: 'Paper card and glow', says: 'Everything at once: a portrait, what it does, what it drops.', aim: 'under', look: 'glow', panel: 'card' },
  { name: 'Magnet and ground ring', says: 'You only have to point near something. A ring on the ground marks it.', aim: 'magnet', look: 'thin', panel: 'letters' },
  { name: 'One friend, one enemy', says: 'It remembers the last friend and the last enemy, so you can heal one while you fight the other.', aim: 'keeps', look: 'stitched', panel: 'plates' },
];
export const CHOICES = {
  aim: { title: 'Picks', of: { under: 'Under the mouse', magnet: 'Nearest', keeps: 'Friend + enemy' } },
  look: { title: 'Outline', of: { calm: 'Calm', sticker: 'Sticker', glow: 'Glow', thin: 'Fine + ring', stitched: 'Stitched' } },
  panel: { title: 'Panel', of: { calm: 'Calm card', ribbon: 'Ribbon', card: 'Card', letters: 'Letters', plates: 'Two plates' } },
} as const;
