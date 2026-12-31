// The small hits of strong enemies in passing (rules/features/nicks.ts): the enemy draws back a little and snaps at somebody, and its claws tear through the air, or a small light flies at them. Three thin scratches show on whoever it reached.
import * as THREE from 'three';
import { kindOf } from '../../../rules/features/kinds';
import { NICKS } from '../../../rules/features/kinds/dread';
import type { NickNews } from '../../../rules/features/nicks';
import { clamp, mix, out3, smooth } from '../../../rules/numbers';
import { fightOf, type SeenImp } from '../../fight';
import type { Game } from '../../game';
import { tintOfBody } from '../wind/looks';
import { airOf } from '../wind/wind';
import { bridgeHigh } from '../decks';
import { aboveYou } from '../mountain/ground';
import { FACING } from './combat';
import { FIGURES } from './figures';
import { heavies } from './heavies';
import { snaps } from './snaps';
import type { FeatureView, Scene } from './scene';
import { rimOf, throws } from './bellstilt-figure';
import { Charms, type Charm } from './charm';
import { Wisps, wispTint, type Wisp, type WispTint } from './wisps';

/** What each one's small light is made of: honey, thistles, the breath of a flower. A Bellstilt has none, and shoots a small petal full of light. */
const LIGHTS: Record<string, WispTint> = { netter: wispTint(0xfbffe0, 0xb9dc74, 0x4f8a4c), oompaw: wispTint(0xfff4dc, 0xffa96a, 0xc04a3a) };
const BIG = 0.27, LONG = 0.95, CHEST = 0.8, SCRATCH = 230;
interface Shot { /** Whether it was heard as it left. */ told?: true; /** Of a Bellstilt, on whose rim it hangs, beside her face, until it is flung off. */ rim?: number; x: number; y: number; z: number; who: number; at: number; lands: number; tint: WispTint | null; seed: number; side: number }
interface Bite { by: number; who: number; at: number; told: boolean }

/** Three curved scratches beside each other, as flat as they are drawn. */
function scratches() {
  const shape = (i: number) => { const s = new THREE.Shape(), x = (i - 1) * 0.12, long = i === 1 ? 0.29 : 0.22; s.moveTo(x + 0.1, long); s.quadraticCurveTo(x - 0.05, 0, x - 0.1, -long); s.quadraticCurveTo(x + 0.055, -0.02, x + 0.1, long); return new THREE.ShapeGeometry(s, 8); };
  return [0, 1, 2].map(shape);
}

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), wisps = new Wisps(), charms = new Charms(), shapes = scratches();
  let shots: Shot[] = [], bites: Bite[] = [], marks: { who: number; at: number; mesh: THREE.Group; turn: number }[] = [];
  const sizeOf = (imp: SeenImp) => kindOf(imp).power?.size ?? 1, up = (at: { x: number; z: number }) => (game.land.beyond(at.x, at.z) ? aboveYou(at.x, at.z) : bridgeHigh(at.x, at.z));
  const big = heavies(game);
  group.add(wisps.mesh, charms.group, big.group);
  const mark = (who: number, now: number) => {
    const mesh = new THREE.Group();
    // A dark edge around a bright line.
    for (const [color, grown, order] of [[0x5a1f3c, 1.35, 7], [0xfff0e2, 0.8, 8]] as const) for (const [i, shape] of shapes.entries()) { const m = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false, side: THREE.DoubleSide, forceSinglePass: true })); m.scale.set(grown, 1 + (grown - 1) * 0.3, 1); m.position.x = (i - 1) * 0.12 * (1 - grown); m.renderOrder = order; mesh.add(m); }
    group.add(mesh); marks.push({ who, at: now, mesh, turn: (Math.random() < 0.5 ? 1 : -1) * (0.35 + Math.random() * 0.3) });
  };
  const clear = (m: (typeof marks)[number]) => { group.remove(m.mesh); for (const c of m.mesh.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]) c.material.dispose(); };
  return {
    group,
    welcome() { big.welcome(); shots = []; bites = []; marks.forEach(clear); marks = []; snaps.clear(); },
    news(message) {
      const m = message as unknown as NickNews, now = performance.now(), imp = fight.imps.get(m.by), who = game.people.get(m.who)?.shown;
      if (!who) return;
      if (m.t === 'hit') { if (marks.length < 24) mark(m.who, now); fight.note({ t: 'scene', sound: 'scratch', by: m.who, x: who.x, z: who.z }); return; }
      if (!imp) return;
      const dir = Math.atan2(who.x - imp.x, who.z - imp.z);
      const flings = !!m.shot && imp.kind === 'bellstilt';
      // A Bellstilt swings its bell instead.
      if (!flings) snaps.set(m.by, { at: now, dir, shot: !!m.shot });
      // A large throw goes on, if she is in the middle of one.
      if (flings && !(now < (throws.get(m.by)?.lets ?? 0) + 150)) throws.set(m.by, { from: now, lets: now + NICKS.draws, let: now + NICKS.draws, dir, small: true });
      if (!m.shot) { bites.push({ by: m.by, who: m.who, at: now + NICKS.draws - 70, told: false }); return; }
      const k = sizeOf(imp), out = FIGURES[imp.kind].wide * k;
      shots.push({ ...(flings && { rim: m.by }), x: imp.x + Math.sin(dir) * out, y: up(imp) + FIGURES[imp.kind].tall * k * 0.62, z: imp.z + Math.cos(dir) * out, who: m.who, at: now + NICKS.draws, lands: now + m.in, tint: LIGHTS[imp.kind] ?? null, seed: Math.random() * 6, side: Math.random() < 0.5 ? 1 : -1 });
    },
    frame(now) {
      big.frame(now);
      for (const b of bites) {
        if (now < b.at) continue;
        b.told = true;
        const imp = fight.imps.get(b.by), who = game.people.get(b.who)?.shown;
        if (!imp || !who || imp.state === 'dead' || imp.state === 'stunned') continue;
        const gap = Math.hypot(who.x - imp.x, who.z - imp.z), dir = Math.atan2(who.x - imp.x, who.z - imp.z);
        fight.note({ t: 'scene', sound: 'nick', x: imp.x, z: imp.z });
        airOf(game).sweep({ x: imp.x, z: imp.z, y: Math.min(0.95, FIGURES[imp.kind].tall * sizeOf(imp) * 0.5), dir, arc: 0.55, far: Math.max(0.9, Math.min(gap + 0.25, 2.6)), deep: 0.42, ms: 70, back: Math.random() < 0.5, tint: tintOfBody(imp.kind) }, now);
      }
      bites = bites.filter(b => !b.told);
      shots = shots.filter(s => now < s.lands && game.people.has(s.who));
      const list: Wisp[] = [], charmed: Charm[] = [];
      for (const s of shots) {
        if (s.rim !== undefined) {
          const t = clamp(1 - (s.at - now) / NICKS.draws), rim = fight.imps.has(s.rim) ? rimOf(s.rim, s.side * 0.9, 0.15 * t) : null;
          if (rim) { s.x = rim.x; s.y = rim.y; s.z = rim.z; if (now < s.at) charmed.push({ ...rim, big: BIG * 0.7 * t, petal: 0.3 * (0.4 + 0.6 * t), long: 0.4, seed: s.seed }); }
          if (now >= s.at) delete s.rim;
        }
        if (now < s.at) continue;
        if (!s.told) { s.told = true; fight.note({ t: 'scene', sound: 'fling', x: s.x, z: s.z }); }
        const to = game.people.get(s.who)!.shown, at = (t: number) => { const gx = to.x - s.x, gz = to.z - s.z, off = Math.sin(Math.PI * t) * 0.13 * s.side; return { x: s.x + gx * t + gz * off, y: mix(s.y, CHEST + up(to), smooth(t)) + 0.35 * Math.sin(Math.PI * t), z: s.z + gz * t - gx * off }; };
        const t = clamp((now - s.at) / Math.max(1, s.lands - s.at)), p = at(t), q = at(t + 0.03), flat = Math.hypot(q.x - p.x, q.z - p.z);
        const one = { ...p, dir: Math.atan2(q.x - p.x, q.z - p.z), rises: flat > 1e-4 ? (q.y - p.y) / flat : 0, big: BIG * (0.5 + 0.5 * out3(clamp(t * 5))), long: LONG * clamp(t * 4 + 0.3), seed: s.seed };
        if (s.tint) list.push({ ...one, tint: s.tint }); else charmed.push({ ...one, petal: 0.3 });
      }
      wisps.show(list, now); charms.show(charmed, now);
      marks = marks.filter(m => {
        const t = (now - m.at) / SCRATCH, who = game.people.get(m.who)?.shown;
        if (t >= 1 || !who) { clear(m); return false; }
        m.mesh.position.set(who.x, CHEST + 0.05 + up(who), who.z); m.mesh.quaternion.copy(FACING); m.mesh.rotateZ(m.turn);
        // They are torn open from the top, and close to thin lines.
        m.mesh.scale.set((1 - smooth(clamp((t - 0.45) / 0.55)) * 0.85), 0.35 + 0.75 * out3(clamp(t * 4)), 1);
        for (const c of m.mesh.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]) c.material.opacity = 1 - smooth(clamp((t - 0.7) / 0.3));
        return true;
      });
    },
  };
}
export const nicks = { live } satisfies FeatureView;
