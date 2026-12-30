// The packs of furniture among Ondalo's wares. What is in one, and what it costs, is in rules/furniture.ts.
import { PACKS, PACK_IDS } from '../../rules/furniture';
import type { Items } from '../../rules/items';
import { furnishing } from '../furnishing';
import { hands } from '../hands';
import { pieceUrl } from './furniture-pictures';

export const packCard = (id: (typeof PACK_IDS)[number], pay: (needs: Items, button: string) => string): string => {
  const { name, about, price } = PACKS[id], has = furnishing.has.packs.includes(id);
  return `<article class="${has ? 'yours' : ''}"><div class="art"><img class="pack" src="${pieceUrl(`${id}_bed`)}" alt=""></div><div><h3>Furniture: ${name}</h3><p>${has ? `Yours. ${hands.touch ? 'Tap the chair above your bag' : 'Press G'} to furnish your home.` : `${about} 11 pieces, which you make from what you gather.`}</p></div>${has ? '' : pay(price, `data-pack="${id}"`)}</article>`;
};
export const furnitureCards = (pay: (needs: Items, button: string) => string): string => PACK_IDS.map(id => packCard(id, pay)).join('');
