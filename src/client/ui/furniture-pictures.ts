// The pictures of the furniture, for the list of pieces and for Ondalo's wares. They were drawn with the shapes (concept/furniture/).
import type { Pack, PieceId } from '../../rules/furniture';

const FILES = import.meta.glob('./furniture/*.webp', { eager: true, import: 'default' }) as Record<string, string>;
export const pieceUrl = (id: PieceId): string => FILES[`./furniture/${id.replace('_', '-')}.webp`] ?? '';
/** Three pieces of a pack together, so that nobody takes the pack for a bed. */
export const packUrl = (id: Pack): string => FILES[`./furniture/${id}-pack.webp`] ?? '';
