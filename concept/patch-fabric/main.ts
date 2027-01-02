import { linen } from '../../src/client/ui/features/patchwork-cloth';
import { laced, patchOn, type Sides } from '../../src/client/ui/patch-fabric';
const art = import.meta.glob('../../src/client/ui/items/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const pic = (id: string) => art[`../../src/client/ui/items/${id}.webp`]!;
type P = [item: string, element: any, sides: Sides, x: number, y: number];
const O = 'open', C = 'closed', S = 'sewn';
const all: P[] = [
  ['ladybird', null, [O, O, O, O], 0, 0], ['ladybird', 'fire', [O, O, O, O], 1.5, 0], ['woodpecker', null, [C, O, C, C], 3, 0], ['woodpecker', 'fire', [C, O, C, C], 4.5, 0],
  ['woodpecker', null, [C, S, C, C], 0, 1.5], ['ladybird', null, [O, O, O, S], 1, 1.5], ['woodpecker', null, [C, S, C, C], 3, 1.5], ['ladybird', 'fire', [O, O, O, S], 4, 1.5],
  ['ladybird', 'shadow', [O, O, O, O], 0, 3], ['ladybird', 'radiance', [O, O, O, O], 1.17, 3], ['ladybird', 'wind', [O, O, O, O], 2.34, 3], ['ladybird', 'lightning', [O, O, O, O], 3.5, 3], ['crow_feather', 'shadow', [C, O, C, O], 4.67, 3],
];
const size = Number(new URLSearchParams(location.search).get('q') ?? 41), W = 6, H = 4.3;
const seams: [number, number, any, any][] = [[1, 1.5, null, null], [4, 1.5, null, 'fire']];
document.querySelector('#o')!.innerHTML = `<svg width="${W * size}" height="${H * size}" viewBox="-16 -10 ${W * 64} ${H * 64}"><defs><filter id="cut" x="-20%" y="-20%" width="140%" height="140%"><feMorphology in="SourceAlpha" operator="dilate" radius="1.5"/><feGaussianBlur stdDeviation=".5"/><feComponentTransfer result="a"><feFuncA type="linear" slope="4" intercept="-1"/></feComponentTransfer><feFlood flood-color="#fff3da"/><feComposite in2="a" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>${linen([0, 1, 2, 3, 4, 5].flatMap(x => [0, 1, 2, 3].map(y => [x, y] as const)))}
${all.map(([, e, s, x, y]) => `<g transform="translate(${x * 64} ${y * 64})">${patchOn(e, s)}</g>`).join('')}${seams.map(([x, y, a, b]) => `<g transform="translate(${x * 64} ${y * 64 + 32})">${laced(a, b, [true, false])}</g>`).join('')}
${all.map(([i, e, , x, y]) => `<image href="${pic(i)}" x="${x * 64 + 14.5}" y="${y * 64 + 14.5}" width="35" height="35" ${e ? 'filter="url(#cut)"' : ''}/>`).join('')}</svg>`;
