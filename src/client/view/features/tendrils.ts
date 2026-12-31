// The Huffball's tentacles that fly at people and hold them, see rules/features/tendrils.ts. They leave the Huffball as two straight spears with barbed points that meet at the person, and become one tentacle that winds around them. Each swallow runs along it to the Huffball, and small arrows that point down go around whoever it makes weaker.
import * as THREE from 'three';
import { TENDRIL, type TendrilNews } from '../../../rules/features/tendrils';
import { HUFF, sizeOf } from '../../../rules/features/kinds/huffball';
import { kindOf } from '../../../rules/features/kinds';
import { tierOf, type TierId } from '../../../rules/features/kinds/ranks';
import { clamp, mix, out3 } from '../../../rules/numbers';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { Batch } from '../ink';
import { Model, tube } from '../model';
import { COATS } from './coats';
import { ball, join, O, part, put, type P } from './beast';
import { SPEAR, spearArm, spearHead } from './huffball-figure';
import { Bits } from './bits';
import type { FeatureView, Scene } from './scene';

const SKIN = 0x9a6fb0, SUCKER = 0xf2b6d8, DRINK = 0xffa8d0, TAU = Math.PI * 2;
interface Arm { tier: TierId; by: number; who: number; /** Seconds since it left. */ age: number; ms: number; holds: boolean; sips: number; drank: number; /** When it left the Huffball's back, in milliseconds after the server threw it. */ left?: number; /** Above 0 it goes back, for so long already. */ back: number; from: { x: number; z: number }; to: { x: number; z: number } }

/** A tentacle from 0 to 1 along +z that winds to both sides, with suckers on it. It is longer than wide, so its suckers are drawn short. */
function armShape(winds: number, skin: number) {
  const m = new Model(), at = (t: number): P => [winds * Math.sin(t * 9) * Math.sin(t * Math.PI), 0.07 * Math.sin(t * 7) * Math.sin(t * Math.PI), t];
  m.add(tube(Array.from({ length: 15 }, (_, i) => at(i / 14)), t => 0.115 - 0.055 * t, 44, 8), skin);
  for (let i = 1; i < 11; i++) { const [x, y, z] = at(i / 11); m.mark(ball(7, 5), SUCKER, [x, y + 0.098 - 0.05 * i / 11, z], O, [0.045 - 0.018 * i / 11, 0.025, 0.013]); }
  return join(m.parts);
}
/** The color of its own tentacles in each rank, from its coat. */
function skinOf(tier: TierId): number {
  const coat = tier === 'grunt' ? null : COATS.huffball[tier];
  return coat && 'swaps' in coat ? coat.swaps.find(([from]) => from === SKIN)?.[1] ?? SKIN : SKIN;
}
const arrowShape = () => join([-1, 1].map(s => part(put(new THREE.CapsuleGeometry(0.034, 0.12, 3, 8), [s * 0.05, 0, 0], [0, 0, -s * 0.78]), 0xb87ae0)));

function live(game: Game): Scene {
  const group = new THREE.Group(), bits = new Bits(), arms = new Map<string, Arm>();
  /** Made for each rank once one of it comes. */
  const sets = new Map<TierId, { shot: Batch; tight: Batch; coil: Batch }>(), setFor = (tier: TierId) => {
    if (sets.has(tier)) return;
    const skin = skinOf(tier), set = { shot: new Batch(spearArm(skin, 0.12, 0.062)), tight: new Batch(armShape(0.1, skin)), coil: new Batch(part(put(new THREE.TorusGeometry(0.4, 0.062, 7, 26), O, [Math.PI / 2, 0, 0]), skin)) };
    sets.set(tier, set); group.add(set.shot.group, set.tight.group, set.coil.group);
  };
  const gulp = new Batch(part(put(ball(12, 9), O, O, [0.17, 0.16, 0.24]), DRINK)), arrow = new Batch(arrowShape(), true), point = new Batch(spearHead(), true);
  group.add(bits.mesh, ...[gulp, arrow, point].map(b => b.group));
  const at = (x: number, y: number, z: number, [rx, ry, rz]: P, [sx, sy, sz]: P) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(Math.max(0.001, sx), Math.max(0.001, sy), Math.max(0.001, sz)));
  const keyOf = (m: { by: number; who: number }) => `${m.by} ${m.who}`, placeOf = (id: number) => game.people.get(id)?.shown ?? null;
  return {
    group,
    welcome() { arms.clear(); },
    news(news) {
      const m = news as TendrilNews, key = keyOf(m), was = arms.get(key);
      if (m.t === 'reach') arms.set(key, { tier: 'grunt', by: m.by, who: m.who, age: 0, ms: m.ms, holds: false, sips: 0, drank: 9, back: 0, from: { x: 0, z: 0 }, to: { x: 0, z: 0 } });
      else if (m.t === 'cling') {
        const arm: Arm = was && !was.back ? was : { tier: 'grunt', by: m.by, who: m.who, age: 1, ms: 1, holds: true, sips: m.sips, drank: 9, back: 0, from: { x: 0, z: 0 }, to: { x: 0, z: 0 } };
        Object.assign(arm, { holds: true, sips: m.sips }, m.sip && { drank: 0 });
        arms.set(key, arm);
        const drunk = m.sip && placeOf(m.who); if (drunk) fightOf(game).note({ t: 'scene', sound: 'sip', by: m.who, x: drunk.x, z: drunk.z });
      } else if (was) { if (m.t === 'loose' && m.torn) fightOf(game).note({ t: 'scene', sound: 'torn', by: m.who, x: was.to.x, z: was.to.z }); was.back = 0.001; was.holds = false; if (m.t === 'loose' && m.torn) bits.throw('petal', 14, was.to.x, was.to.z, 0, Math.PI, 3, [SKIN, SUCKER, DRINK], 0.4, 0.5); }
    },
    frame(now, elapsed) {
      const s = Math.min(elapsed, 100) / 1000, { imps } = fightOf(game), time = now / 1000, places = new Map<TierId, Record<'shots' | 'straight' | 'coils', THREE.Matrix4[]>>(), gulps: THREE.Matrix4[] = [], downs: THREE.Matrix4[] = [], weak = new Map<number, number>(), points: THREE.Matrix4[] = [];
      for (const [key, a] of arms) {
        const from = imps.get(a.by), p = placeOf(a.who);
        a.age += s; a.drank += s;
        if (a.back) a.back += s;
        if (a.back > 0.28 || (!from && !a.back) || (!p && !a.back) || (!a.holds && !a.back && a.age * 1000 > a.ms + 900)) { arms.delete(key); continue; }
        const k = from ? (kindOf(from).power?.size ?? 1) * HUFF.body[sizeOf(from.form)]! : 1;
        if (from) a.tier = tierOf(from.rank);
        let mine = places.get(a.tier);
        if (!mine) places.set(a.tier, mine = { shots: [], straight: [], coils: [] });
        if (from) { a.from.x = from.x; a.from.z = from.z; }
        if (p && !a.back) { a.to.x = p.x; a.to.z = p.z; }
        const dx = a.to.x - a.from.x, dz = a.to.z - a.from.z, gap = Math.max(0.05, Math.hypot(dx, dz)), way = Math.atan2(dx, dz), out = Math.min(gap * 0.4, 0.3 * k), 
          /** How close it is to tearing, from 0 to 1. It gets thin and trembles, and slips off one coil after the other. */
          strain = a.holds ? clamp((gap - 2) / (TENDRIL.long - 2)) : 0, shake = strain ** 2 * 0.5 * Math.sin(a.age * 60);
        const part = a.back ? 1 - out3(a.back / 0.28) : 1, long = Math.max(0.05, gap - out), ya = 0.4 * k, yb = 0.5;
        if (!a.holds) {
          // Still drawn back over the Huffball, which draws them itself then.
          if (a.left === undefined) { if (!a.back && from && (from.state === 'swell' || from.state === 'chase' && from.t < SPEAR.holds)) continue; a.left = Math.min(a.age * 1000, a.ms - 140); }
          const q = a.back ? part : clamp((a.age * 1000 - a.left) / (a.ms - a.left)) ** 0.9;
          for (const s of [-1, 1]) {
            const [side, up, behind] = SPEAR.back[1], [rx, ry] = SPEAR.root, sin = Math.sin(way), cos = Math.cos(way), large = SPEAR.large * k, head = SPEAR.head * large;
            const x0 = a.from.x + cos * rx * s * k, y0 = ry * k, z0 = a.from.z - sin * rx * s * k;
            // Its socket stops one point's length before the person, so that only the tip touches them.
            const tx = a.to.x - sin * head * 0.8 + cos * 0.1 * s, tz = a.to.z - cos * head * 0.8 - sin * 0.1 * s;
            const x = mix(a.from.x + (cos * side * s + sin * behind) * k, tx, q), y = mix(up * k, 0.55, q ** 1.8), z = mix(a.from.z + (cos * behind - sin * side * s) * k, tz, q);
            const far = Math.max(0.05, Math.hypot(x - x0, y - y0, z - z0)), turn = Math.atan2(x - x0, z - z0), dip = -Math.asin(Math.min(1, (y - y0) / far));
            mine.shots.push(at(x0, y0, z0, [dip, turn, 0], [k, k, far]));
            points.push(at(x, y, z, [Math.atan2(y - 0.5, Math.max(0.4, gap * (1 - q))), Math.atan2(a.to.x - x, a.to.z - z), 0], [large, large, large]));
          }
          continue;
        }
        mine.straight.push(at(a.from.x + Math.sin(way) * out, ya, a.from.z + Math.cos(way) * out, [-Math.atan2(yb - ya, long), way, 0], [(1 + 0.3 * Math.sin(time * 7 + a.by) + 0.8 * shake) * (1 - 0.6 * strain), 1 - 0.6 * strain, long]));
        if (!p) continue;
        weak.set(a.who, (weak.get(a.who) ?? 0) + a.sips);
        const on = out3(clamp((a.age * 1000 - a.ms) / 160));
        for (let i = 0; i < Math.max(1, Math.ceil((1 - strain) * 3)); i++) mine.coils.push(at(p.x, 0.32 + i * 0.16, p.z, [0.14 * Math.sin(i * 2 + time * 3), i, 0.1 * shake], [on * (1 + 0.05 * Math.sin(time * 9 + i)), 1, on * (1 + 0.05 * Math.sin(time * 9 + i))]));
        if (a.drank < 0.55) { const q = a.drank / 0.55; gulps.push(at(mix(p.x, a.from.x, q), mix(yb, ya, q), mix(p.z, a.from.z, q), [0, way, 0], [1, 1, 1])); }
      }
      // One arrow for each sip that somebody is missing.
      for (const [who, sips] of weak) { const p = placeOf(who); if (p) for (let i = 0; i < Math.min(8, sips); i++) { const q = (time * 0.55 + i * 0.37) % 1, a = i / Math.min(8, sips) * TAU + time * 0.4, size = Math.min(1, Math.sin(q * Math.PI) * 2.4); for (const y of [0, 0.11]) downs.push(at(p.x + Math.sin(a) * 0.55, 1.5 - q * 1.1 + y, p.z + Math.cos(a) * 0.55, O, [size, size, size])); } }
      for (const tier of places.keys()) setFor(tier);
      for (const [tier, { shot, tight, coil }] of sets) { const mine = places.get(tier); shot.place(mine?.shots ?? []); tight.place(mine?.straight ?? []); coil.place(mine?.coils ?? []); }
      gulp.place(gulps); point.place(points); arrow.place(downs);
      bits.frame(s);
    },
  };
}
export const tendrils = { live } satisfies FeatureView;
