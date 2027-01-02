// The picture of a map that leads to a weapon: a small, worn, folded map with a dotted way to a red cross, and the weapon drawn on it in ink. Becca took the weapon's own picture for the weapon itself, so whatever stands for such a map shows this.
import { itemInfo } from '../../rules/items';
import type { MapId } from '../../rules/weapon-maps';
import { FOLDS, inked, lift } from './map-ink';
import { pictureUrl } from './pictures';
import './map-paper.css';

/** A line on the flat paper, given as x and y in turn, as it lies once the paper is folded. */
const bent = (...at: number[]) => at.map((n, i) => (i % 2 ? (n + lift(at[i - 1]!)).toFixed(1) : n)).join(' ');
const [ONE, TWO] = FOLDS, TOP = [ONE, 16, 28, 16.4, 33, 15.6, 37, 16.3, TWO, 16], FOOT = [TWO, 60, 37, 59.3, 32, 60.2, 28, 59.4, ONE, 60];
/** Three folded parts, each going up or down from the one beside it, with torn edges. */
const PAPER = '<svg viewBox="0 0 64 64" aria-hidden="true">'
  + `<path d="M${bent(5, 16, 9, 15.6, 13, 16.6, 18, 15.7, ...TOP, 47, 15.7, 51, 16.8, 55, 15.8, 59, 16, 59, 48, 58, 50, 59, 54, 59, 59.5, 55, 59, 51, 60.4, 46, 59.4, ...FOOT, 18, 59.4, 13, 60.4, 9, 59.3, 5, 60, 5, 44, 6.5, 41, 5, 38)}Z" fill="#f0dcae" stroke="#1d1830" stroke-width="2.6" stroke-linejoin="round"/>`
  + `<path d="M${bent(...TOP, ...FOOT)}Z" fill="#dcc18a"/>`
  + `<path d="M${bent(ONE, 17.3, ONE, 58.7)}M${bent(TWO, 17.3, TWO, 58.7)}" fill="none" stroke="#a98452" stroke-width="1.3"/>`
  + `<path d="M${bent(ONE + 1.1, 17.4, ONE + 1.1, 58.6)}M${bent(TWO + 1.1, 17.4, TWO + 1.1, 58.6)}" fill="none" stroke="#fff3d0" stroke-width=".8" opacity=".7"/>`
  + `<path d="M${bent(6.3, 17.2, 9, 17, 11, 17.6, 9.5, 21, 6.3, 22.3)}ZM${bent(57.7, 17.2, 57.7, 22, 55.2, 20, 54.7, 17.4)}ZM${bent(6.3, 58.6, 6.3, 54, 9.8, 55.5, 10.5, 58.2)}Z" fill="#c79f63"/>`
  + `<path class="way" d="M${bent(21, 55)}C${bent(27, 50.5, 30, 57, 35, 55.5)}S${bent(41, 50, 46, 50)}" fill="none" stroke="#8a5a34" stroke-width="2.2" stroke-linecap="round" stroke-dasharray=".1 4.2"/>`
  + [['#1d1830', 5.2], ['#e2473f', 3]].map(([color, wide]) => `<path d="M${bent(48.3, 46, 54.3, 52)}M${bent(54.3, 46, 48.3, 52)}" fill="none" stroke="${color}" stroke-width="${wide}" stroke-linecap="round"/>`).join('') + '</svg>';

/** The ink of each weapon once it is drawn, and until then an empty address. */
const drawn = new Map<MapId, string>();
function inkOf(id: MapId) {
  const has = drawn.get(id);
  if (has !== undefined) return has;
  drawn.set(id, '');
  const image = new Image();
  image.onload = () => inked(image).toBlob(blob => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    drawn.set(id, url);
    for (const img of document.querySelectorAll<HTMLImageElement>(`img[data-ink="${id}"]`)) { img.src = url; img.hidden = false; }
  });
  image.onerror = () => drawn.delete(id);
  image.src = pictureUrl(id) ?? '';
  return '';
}

export const mapPaper = (id: MapId): string => { const ink = inkOf(id); return `<span class="map-paper" role="img" aria-label="Map to the ${itemInfo(id).name}">${PAPER}<img data-ink="${id}" ${ink ? `src="${ink}"` : 'hidden'} alt="" draggable="false"></span>`; };
