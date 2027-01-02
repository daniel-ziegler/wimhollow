// What the creatures' steps grow is a third of their work, so nobody waits for it behind the loading screen: a worker makes it while people play (growth-worker.ts). Whoever comes up before that gets theirs as they come.
import type * as THREE from 'three';
import type { ImpKind } from '../../rules/features/kinds';
import { APART } from '../address';
import { gently } from './ahead';
import { COMING, grown } from './features/figures';
import { bringGrown } from './features/rank-looks';
import { bringFineness, type Fineness } from './fused';
import { Maker } from './later';

/** What one step grows on one body, by the name it is kept by. */
export interface Grown { key: string; shapes: ({ shape: THREE.BufferGeometry; fine: Fineness } | null)[] }

/** ready: gets one of each kind with all of it. */
export function growLater(ready: (group: THREE.Group) => void) {
  const maker = new Maker<ImpKind>(() => new Worker(new URL('../helper.ts', import.meta.url), { type: 'module', name: 'growth' })), left = [...COMING];
  // What is left is to put it on a figure, which takes little of each picture.
  const here = (kind: ImpKind) => gently(grown(kind), figure => { ready(figure.group); next(); }, () => false);
  const next = () => {
    const kind = left.shift();
    if (!kind) { maker.end(); return; }
    // Test pages can ask for other looks by their address, which a worker doesn't know.
    if (APART) { here(kind); return; }
    maker.make<Grown[]>(kind, made => {
      for (const { key, shapes } of made ?? []) if (bringGrown(key, shapes.map(s => s && s.shape))) for (const s of shapes) if (s) bringFineness(s.shape, s.fine);
      here(kind);
    });
  };
  const begin = () => { if (document.getElementById('loading')) setTimeout(begin, 100); else next(); };
  setTimeout(begin, 0);
}
