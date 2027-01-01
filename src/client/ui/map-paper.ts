// The picture of a map that leads to a weapon: a small, worn, folded map with a dotted way to a red cross, and the weapon drawn on it in ink. Becca took the weapon's own picture for the weapon itself, so whatever stands for such a map shows this.
import { itemInfo } from '../../rules/items';
import type { MapId } from '../../rules/weapon-maps';
import { pictureUrl } from './pictures';
import './map-paper.css';

/** Three folded parts, each a step higher or lower than the one beside it, with torn edges. */
const PAPER = '<svg viewBox="0 0 64 64" aria-hidden="true">'
  + '<path d="M5 13.5 9 11l4 1.5L22 8l1 .5L32 13l5 1 5-1 9-4.5 4 1 5-2V48l-1 4 .5 1.5L51 58l-9-4.5-2 .5-8-3-9 4.5-1 1L13 60l-3-1-5 1.500V42l1.5-3L5 35Z" fill="#f0dcae" stroke="#1d1830" stroke-width="2.6" stroke-linejoin="round"/>'
  + '<path d="M22.5 9 32 13l5 1 5-1v40.300l-2 .5-7.5-3.1-9 4.5-1 .4Z" fill="#dcc18a"/>'
  + '<path d="M22.5 8.500v47M42 13.200v40" fill="none" stroke="#a98452" stroke-width="1.3"/>'
  + '<path d="M6.3 14.3 9 12.500l2 .8-1.5 4-3.2 1.500ZM58.7 9.800v6l-3-2.5-.5-2.300ZM6.3 58.300V53l3.5 2 .7 2.300ZM50.9 56.500l3-5 3.8 1Z" fill="#c79f63"/>'
  + '<path class="way" d="M11 50c5-7 2-11 5-15s5-14 13-15 9 3 14 1 6-3 8-3" fill="none" stroke="#8a5a34" stroke-width="2.4" stroke-linecap="round" stroke-dasharray=".1 4.6"/>'
  + '<path d="m48 43 7 7m0-7-7 7" fill="none" stroke="#1d1830" stroke-width="5.6" stroke-linecap="round"/><path d="m48 43 7 7m0-7-7 7" fill="none" stroke="#e2473f" stroke-width="3.2" stroke-linecap="round"/></svg>';

export const mapPaper = (id: MapId): string => `<span class="map-paper" role="img" aria-label="Map to the ${itemInfo(id).name}">${PAPER}<img src="${pictureUrl(id) ?? ''}" alt="" draggable="false"></span>`;
