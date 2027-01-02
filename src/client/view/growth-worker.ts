// Makes what each step of the ladder grows on the creatures, beside the game (growth.ts). On the page it took a part of every picture for the whole first minute.
import type { ImpKind } from '../../rules/features/kinds';
import { finished } from './ahead';
import { grown } from './features/figures';
import { allGrown } from './features/rank-looks';
import { finenessOf } from './fused';
import { handOver } from './handed';
import type { Made } from './later';
import type { Grown } from './growth';

const sent = new Set<string>();
addEventListener('message', ({ data: { id, wanted } }: MessageEvent<{ id: number; wanted: ImpKind }>) => {
  try {
    finished(grown(wanted));
    const fresh: Grown[] = [...allGrown()].filter(([key]) => !sent.has(key)).map(([key, shapes]) => ({ key, shapes: shapes.map(shape => shape && { shape, fine: finenessOf(shape) }) }));
    for (const { key } of fresh) sent.add(key);
    handOver(fresh, made => ({ id, made }) satisfies Made, true);
  } catch { postMessage({ id } satisfies Made); }
});
