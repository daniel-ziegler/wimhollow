import { far } from '../../numbers';
import type { Thing } from '../../things';
import type { Camp, Gate, Stage } from './stage';

const PUFF = { fuse: 1150, chain: 380, radius: 2.7, damage: 15, back: 15_000 };

export const puffcaps: Camp = {
  name: 'Puffcap Garden', people: 'One or two',
  line: 'Hit a puffcap and it swells up, then bursts. That hurts everyone near it, sets off the next ones, and breaks the caps that block the way. Lure the enemies in, hit one and get out.',
  gives: { blue_silk: 2, golden_acorn: 2, wobble_stone: 4, whirl_feather: 4 },
  build(s: Stage) {
    const all: { thing: Thing; state: 'full' | 'swollen' | 'gone' }[] = [], walls: { gate: Gate; at: { x: number; z: number } }[] = [];
    function light(one: (typeof all)[number], ms: number) {
      if (one.state !== 'full') return;
      one.state = 'swollen'; s.change(one.thing, 'puffswollen');
      const mark = { shape: 'spot', x: one.thing.x, z: one.thing.z, radius: PUFF.radius } as const;
      s.warn(mark, ms, () => {
        one.state = 'gone'; s.change(one.thing, 'puffgone');
        s.news({ t: 'burst', x: mark.x, z: mark.z, radius: PUFF.radius, look: 'spores' });
        s.strike(mark, { damage: PUFF.damage, push: 1.6, stuns: 1100 });
        for (const w of walls) if (far(w.at, mark) < PUFF.radius + 1.6) w.gate.fall();
        for (const other of all) if (far(other.thing, mark) < PUFF.radius + 0.9) light(other, PUFF.chain);
        s.later(PUFF.back, () => { one.state = 'full'; s.change(one.thing, 'puffcap'); });
      });
    }
    const puff = (r: number, u: number) => { const one: (typeof all)[number] = { thing: s.put('puffcap', r, u), state: 'full' }; all.push(one); s.target(one.thing, 0.75, () => light(one, PUFF.fuse)); };
    const wall = (a: readonly [number, number], b: readonly [number, number]) => { const at = s.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); walls.push({ gate: s.gate(a, b, 'capwall', 'capsdown'), at }); };
    // One by itself where nobody is, to see what it does: it opens the way in.
    puff(0, -18.6); wall([-4.6, -16.4], [4.8, -16.4]);
    for (const [r, u] of [[-3.4, -11], [-0.6, -9.2], [2.4, -10.8], [5.2, -7.8]] as const) puff(r, u);
    puff(0.4, -3.6); wall([-5.4, -2.4], [6.6, -3]);
    for (const [r, u] of [[-1.6, 2], [1.4, 3.4], [4.4, 2.2], [7.2, 4.6], [3.6, 6.6]] as const) puff(r, u);
    puff(-0.6, 8.4); wall([-6.6, 9.2], [5.6, 10.4]);
    for (const [r, u] of [[-6.4, 14], [-4.6, 17.6], [2, 14.4], [2.6, 18.4], [-1.4, 20.6]] as const) puff(r, u);
    s.squad([['totter', 'veteran', -2, -8], ['whirl', 'scrapper', 3, -7], ['imp', 'scrapper', 0, -6]], { near: 6 });
    s.squad([['whirl', 'veteran', 0, 4], ['totter', 'veteran', 5.4, 4.2], ['whirl', 'scrapper', 3, 0.4], ['imp', 'veteran', 6, 7]], { near: 6 });
    const boss = s.squad([['totter', 'elite', -2, 17], ['whirl', 'veteran', 1, 18], ['imp', 'veteran', -5, 15.6], ['imp', 'veteran', 3.6, 16.4]], { near: 6 });
    s.chest(-2, 22.6, { opened: () => s.finish() });
    s.each(() => { if (!s.done) s.says = walls[0]!.gate.open ? boss.left ? 'Puffcaps grow again after a while.' : 'Open the chest.' : 'Hit the puffcap and step back.'; });
  },
};
