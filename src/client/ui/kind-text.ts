// The kinds of patches (KINDS in rules/patchwork.ts) and their areas in words and colors.
import type { Kind, Tag, Zone } from '../../rules/patchwork';
import { TAG_COLORS, TAG_NAMES } from './tags';

export const KIND_NAMES: Record<Kind, string> = { bug: 'Bug', plant: 'Plant', bird: 'Bird' };
export const nameOfKind = (of: Tag | Kind) => ({ ...TAG_NAMES, ...KIND_NAMES })[of];
export const colorOfKind = (of: Tag | Kind) => ({ ...TAG_COLORS, bug: '#ffd84a', plant: '#8fd46a', bird: '#7cc8f0' })[of];
/** Where an area is, seen from its patch: "each Bug in the line it points along". */
export const whereIn = ({ shape, size }: Zone): string => shape === 'line' ? 'in the line it points along' : shape === 'circle' ? 'in the 8 squares around it' : shape === 'outline' ? `exactly ${size} squares away` : size === 1 ? 'beside it' : `within ${size} squares`;
