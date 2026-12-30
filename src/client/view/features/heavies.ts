// What the big attacks of an Elite do to the ground and the air, so that they look as strong as they are: a leap that lands throws out a ring of air and dust and cracks the ground, a slam splits it along its line, and a whirl or a wide slash tears the air.
// Everything is read from what the enemy is doing right now. Moletains and Blarebells bring their own, and so do honey and nets.
import * as THREE from 'three';
import { kindOf } from '../../../rules/features/kinds';
import { isScary } from '../../../rules/features/kinds/dread';
import { clamp, out3, smooth } from '../../../rules/numbers';
import { fightOf, type SeenImp } from '../../fight';
import type { Game } from '../../game';
import { tintOfBody } from '../wind/looks';
import { airOf } from '../wind/wind';
import { FIGURES } from './figures';
import { Fissures } from './fissure';
import { slamStrip } from './totter';

type Line = (readonly [x: number, z: number])[];
interface Crack { lines: Line[]; at: number; wide: number }
const LEAPS = new Set<SeenImp['state']>(['pounce', 'spring']), CRACK = { lasts: 1500, opens: 90, most: 14 };

/** A ragged line on the ground. */
function crackled(x: number, z: number, dir: number, long: number): Line {
  const n = Math.max(3, Math.round(long / 0.28)), line: Line = [];
  for (let i = 0; i <= n; i++) { const far = long * i / n, off = i ? (Math.random() - 0.5) * 0.24 : 0; line.push([x + Math.sin(dir) * far + Math.cos(dir) * off, z + Math.cos(dir) * far - Math.sin(dir) * off]); }
  return line;
}

/** Runs along with nicks.ts. */
export function heavies(game: Game) {
  const group = new THREE.Group(), fight = fightOf(game), ground = new Fissures();
  const was = new Map<number, { state: SeenImp['state']; t: number }>();
  let cracks: Crack[] = [];
  group.add(ground.mesh);
  // The painted mountain has a ground of its own, which these flat cracks wouldn't lie on.
  const split = (lines: Line[], wide: number, now: number) => { const [x, z] = lines[0]![0]!; if (!game.land.beyond(x, z)) { cracks.push({ lines, at: now, wide }); if (cracks.length > CRACK.most) cracks.shift(); } };
  const boom = (imp: SeenImp, x: number, z: number, far: number, now: number) => {
    airOf(game).burst({ body: imp.kind, x, z, from: 0.35, far, at: now, ends: now + 260, air: 0.6, things: 0.6 });
    fight.note({ t: 'slam', x, z });
  };
  /** The leap is over. */
  const lands = (imp: SeenImp, now: number) => {
    const from = Math.random() * 6, long = 0.75 * (kindOf(imp).power?.size ?? 1);
    boom(imp, imp.x, imp.z, 1.9, now);
    split(Array.from({ length: 5 }, (_, i) => crackled(imp.x, imp.z, from + i * 1.257 + (Math.random() - 0.5) * 0.5, long * (0.7 + 0.6 * Math.random()))), 0.055, now);
  };
  const slams = (imp: SeenImp, now: number) => {
    const s = slamStrip(imp); if (!s) return;
    if (s.arc) { boom(imp, imp.x, imp.z, s.long + 0.4, now); return; }
    const at = (far: number) => [imp.x + Math.sin(imp.facing) * far, imp.z + Math.cos(imp.facing) * far] as const, [x, z] = at(s.long * 0.8);
    boom(imp, x, z, 2.2, now);
    const [a, b] = at(0.4), side = (far: number, turn: number) => { const [p, q] = at(far); return crackled(p, q, imp.facing + turn, 0.6); };
    split([crackled(a, b, imp.facing, s.long), side(s.long * 0.45, 0.9), side(s.long * 0.65, -0.9), side(s.long * 0.85, 0.7)], 0.085, now);
  };
  const tears = (imp: SeenImp, arc: number, far: number, now: number) => {
    const y = Math.min(0.95, FIGURES[imp.kind].tall * (kindOf(imp).power?.size ?? 1) * 0.5), tint = tintOfBody(imp.kind);
    for (const [k, high] of [[1, 0], [0.72, 0.22]] as const) airOf(game).sweep({ x: imp.x, z: imp.z, y: y + high, dir: imp.facing, arc, far: far * k, deep: 0.6, ms: 120, back: k < 1, tint, hard: 1.9 }, now);
  };
  return {
    group,
    welcome() { was.clear(); cracks = []; },
    frame(now: number) {
      for (const id of was.keys()) if (!fight.imps.has(id)) was.delete(id);
      for (const imp of fight.imps.values()) {
        const last = was.get(imp.id), fresh = last?.state !== imp.state || imp.t < last.t;
        was.set(imp.id, { state: imp.state, t: imp.t });
        if (!last || !isScary(imp)) continue;
        if (imp.kind === 'totter') {
          // It comes down in the middle of this state.
          const falls = 150; if (imp.state === 'pounce' && imp.t >= falls && (fresh || last.t < falls)) slams(imp, now);
        } else if (fresh && LEAPS.has(last.state) && !['dizzy', 'dead', 'hurt', 'stunned'].includes(imp.state)) lands(imp, now);
        else if (fresh && imp.state === 'slash') { if (imp.kind === 'thistlurk') tears(imp, Math.PI * 0.8, 1.5, now); else if (imp.kind === 'cub') tears(imp, 0.95, 2.1, now); }
      }
      ground.begin();
      cracks = cracks.filter(c => now - c.at < CRACK.lasts);
      for (const c of cracks) {
        const age = now - c.at, open = out3(clamp(age / CRACK.opens)) * (1 - smooth(clamp((age - 500) / (CRACK.lasts - 500))));
        for (const line of c.lines) ground.split(line, i => c.wide * open * Math.sin(Math.PI * Math.min(1, (i + 0.8) / line.length)) ** 0.6, 0);
      }
      ground.end();
    },
  };
}
