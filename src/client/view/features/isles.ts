// What moves in the camps that are tried in the lab (/?test=camps): red ground before something hits it, thistle balls, dust and wind, light from the lamps to their leader, and who sleeps or carries the sack. See rules/features/isles/.
import * as THREE from 'three';
import type { IsleNews } from '../../../rules/features/isles/stage';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { Batch } from '../ink';
import { heightAt } from '../mountain/ground';
import { COLORS } from '../palette';
import { bare, join, part } from '../shapes';
import type { Lamp } from '../sky';
import { sackShape, thistleBall, zed } from './isle-shapes';
import { fillMark, landMark } from './land-marks';
import type { FeatureView, Scene } from './scene';
import { stretch, stripMesh } from './strip';

type Mark = Extract<IsleNews, { t: 'mark' }>['mark'];
type Roll = Extract<IsleNews, { t: 'roll' }> & { age: number };
type Burst = Extract<IsleNews, { t: 'burst' }> & { age: number };
type Links = Extract<IsleNews, { t: 'links' }>['links'];
const { golds, stones, corals, teals, pinks } = COLORS;
/** How long each of these shows, in seconds. */
const LASTS = { spores: 1.1, dust: 0.7, wind: 0.75, fade: 0.2, bump: 0.35 }, /** The way that the camera looks, so that letters face it. */ FACING = 0.733;
const SOUNDS = { horn: 'bleat', gate: 'crash', break: 'jam', coin: 'thread', out: 'shade' } as const;
const LIGHTS = { lampred: corals[2], lampgold: golds[1], lampteal: teals[2] } as const;
const UP = new THREE.Vector3(0, 1, 0);

function live(game: Game): Scene {
  const group = new THREE.Group(), lamps: Lamp[] = [], dot = (color: number) => new Batch(join([bare(part(new THREE.SphereGeometry(1, 12, 9), color))]), true);
  const balls = new Batch(join(thistleBall())), sack = new Batch(join(sackShape())), letters = new Batch(join(zed()), true);
  const dots = { spores: dot(golds[2]), pink: dot(pinks[2]), dust: dot(stones[3]), wind: new Batch(join([bare(part(new THREE.CapsuleGeometry(1, 14, 4, 8).rotateX(Math.PI / 2), stones[4]))]), true) }, beads = { lampred: dot(LIGHTS.lampred), lampgold: dot(LIGHTS.lampgold), lampteal: dot(LIGHTS.lampteal) };
  const batches = [balls, sack, letters, ...Object.values(dots), ...Object.values(beads)];
  group.add(...batches.map(b => b.group));
  const safe = new Batch(join([bare(part(new THREE.CircleGeometry(0.95, 28).rotateX(-Math.PI / 2), teals[3]))]), true); batches.push(safe); group.add(safe.group);
  const marks: { mark: Mark; safe: readonly { x: number; z: number }[]; lands: number; age: number; draw: (fill: number, show: number, age: number) => void; drop: () => void }[] = [];
  let rolls: Roll[] = [], bursts: Burst[] = [], links: Links = [], asleep: readonly number[] = [], carrier: number | null = null, idle = false;
  function add(mark: Mark, lands: number, safe: readonly { x: number; z: number }[] = []) {
    if (mark.shape === 'spot') {
      const mesh = landMark('plain', mark.x, mark.z, mark.radius); mesh.position.y += heightAt(mark.x, mark.z); group.add(mesh);
      marks.push({ mark, safe, lands, age: 0, draw: (fill, show, age) => fillMark(mesh, fill, show, age), drop: () => { group.remove(mesh); mesh.material.dispose(); } });
    } else if (mark.shape === 'lane') {
      const mesh = stripMesh(), from = new THREE.Group(); mesh.renderOrder = -4; mesh.visible = true; from.add(mesh); from.position.set(mark.x, heightAt(mark.x, mark.z) + 0.03, mark.z); from.rotation.y = mark.way; group.add(from);
      marks.push({ mark, safe, lands, age: 0, draw: (fill, show, age) => stretch(mesh, mark.long, mark.wide, fill, show, { age, box: true }), drop: () => { group.remove(from); mesh.geometry.dispose(); mesh.material.dispose(); } });
    }
  }
  const clear = () => { for (const m of marks) m.drop(); marks.length = 0; rolls = []; bursts = []; links = []; asleep = []; carrier = null; };
  const spot = (x: number, y: number, z: number, size: number) => new THREE.Matrix4().makeScale(size, size, size).setPosition(x, heightAt(x, z) + y, z);
  return {
    group, grounded: true, lamps,
    welcome: clear,
    news(news) {
      const m = news as IsleNews, fight = fightOf(game);
      switch (m.t) {
        case 'begin': clear(); break;
        case 'mark': add(m.mark, m.ms / 1000, m.safe); break;
        case 'roll': rolls.push({ ...m, age: 0 }); fight.note({ t: 'boss', sound: 'rumble', x: game.position.x, z: game.position.z }); break;
        case 'burst': bursts.push({ ...m, age: 0 }); if (m.look === 'spores') fight.note({ t: 'boss', sound: 'thud', x: m.x, z: m.z }); break;
        case 'bump': { const thing = [...game.land.ofKind('landmark')].find(t => t.id === m.id); if (thing) { bursts.push({ t: 'burst', x: thing.x, z: thing.z, radius: 0.7, look: 'dust', age: LASTS.dust - LASTS.bump }); fight.note({ t: 'boss', sound: 'soft', x: thing.x, z: thing.z }); } break; }
        case 'sound': fight.note({ t: 'boss', sound: SOUNDS[m.what], x: game.position.x, z: game.position.z }); break;
        case 'links': links = m.links; break;
        case 'asleep': asleep = m.ids; break;
        case 'sack': carrier = m.id; break;
      }
    },
    frame(now, elapsed) {
      lamps.length = 0;
      if (!marks.length && !rolls.length && !bursts.length && !links.length && !asleep.length && carrier === null) { if (!idle) for (const b of batches) b.place([]); idle = true; return; }
      idle = false;
      const seconds = elapsed / 1000, { imps } = fightOf(game);
      for (const m of [...marks]) {
        m.age += seconds;
        const off = m.age - m.lands;
        if (off > LASTS.fade) { m.drop(); marks.splice(marks.indexOf(m), 1); } else m.draw(m.age / m.lands, Math.min(1, m.age / 0.15) * (off > 0 ? 1 - off / LASTS.fade : 1), m.age);
      }
      // Places behind a rock where nothing happens.
      safe.place(marks.flatMap(m => m.safe.map(({ x, z }) => spot(x, 0.05, z, Math.min(1, m.age / 0.2, (m.lands + LASTS.fade - m.age) / 0.2)))));
      for (const r of rolls) r.age += seconds;
      rolls = rolls.filter(r => r.age * r.speed < r.long);
      balls.place(rolls.map(r => {
        const went = r.age * r.speed, x = r.x + Math.sin(r.way) * went, z = r.z + Math.cos(r.way) * went, left = r.long - went, size = r.wide * Math.min(1, 0.7 + went * 0.15, left / 1.5);
        // It hops a little, and rolls over the axis across its way.
        return new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(Math.cos(r.way), 0, -Math.sin(r.way)), went / r.wide).multiply(new THREE.Matrix4().makeRotationY(r.id * 1.7)).scale(new THREE.Vector3(size, size, size)).setPosition(x, heightAt(x, z) + size * 0.92 + Math.abs(Math.sin(went * 0.9)) * 0.14, z);
      }));
      const drawn: Record<keyof typeof dots, THREE.Matrix4[]> = { spores: [], pink: [], dust: [], wind: [] };
      for (const r of rolls) if (r.age * r.speed > 1) for (let i = 0; i < 4; i++) { const t = (r.age * 2.6 + i / 4) % 1, back = r.age * r.speed - 0.7 - t * 1.5, side = (i % 2 ? 1 : -1) * (0.35 + 0.4 * t); drawn.dust.push(spot(r.x + Math.sin(r.way) * back + Math.cos(r.way) * side, 0.1 + 0.35 * t, r.z + Math.cos(r.way) * back - Math.sin(r.way) * side, 0.17 * Math.sin(Math.PI * Math.min(1, t + 0.15)))); }
      for (const b of bursts) {
        b.age += seconds;
        const t = Math.min(1, b.age / LASTS[b.look]), ease = 1 - (1 - t) ** 3;
        if (b.look === 'wind') {
          const lane = b.way !== undefined;
          for (let i = 0; i < (lane ? 16 : 14); i++) {
            const a = lane ? b.way! : i / 14 * Math.PI * 2, start = lane ? (i * 0.37 % 1) * 0.35 : 0.1, went = b.radius * Math.min(1, start + ease * 0.75), side = lane ? ((i * 0.618) % 1 - 0.5) * 3.2 : 0, thin = 0.05 * Math.sin(Math.PI * t), x = b.x + Math.sin(a) * went + Math.cos(a) * side, z = b.z + Math.cos(a) * went - Math.sin(a) * side;
            if (thin > 0.004) drawn.wind.push(new THREE.Matrix4().makeRotationAxis(UP, a).scale(new THREE.Vector3(thin, thin, thin * 1.5)).setPosition(x, heightAt(x, z) + 0.5 + (i % 4) * 0.28, z));
          }
          continue;
        }
        const many = b.look === 'spores' ? 26 : b.radius < 1 ? 6 : 12;
        for (let i = 0; i < many; i++) {
          const a = i * 2.4, out = b.radius * Math.sqrt((i + 0.6) / many) * ease * 0.95, size = (b.look === 'spores' ? 0.3 : 0.2) * (1 - t ** 2) * (0.7 + 0.3 * (i % 3) / 2) * Math.min(1, b.radius);
          if (size > 0.01) drawn[b.look === 'dust' ? 'dust' : i % 3 ? 'pink' : 'spores'].push(spot(b.x + Math.sin(a) * out, 0.25 + 1.1 * ease * (1 - 0.6 * (i / many)), b.z + Math.cos(a) * out, size));
        }
      }
      bursts = bursts.filter(b => b.age < LASTS[b.look]);
      for (const look of Object.keys(dots) as (keyof typeof dots)[]) dots[look].place(drawn[look]);

      for (const look of Object.keys(beads) as (keyof typeof beads)[]) {
        const link = links.find(l => l[2] === look), leader = link && imps.get(link[3]);
        if (!link || !leader || leader.hp <= 0) { beads[look].place([]); continue; }
        const [x, z] = link, dx = leader.x - x, dz = leader.z - z, many = Math.ceil(Math.hypot(dx, dz) / 0.8);
        // Beads of light that go from the lamp to whoever it helps.
        beads[look].place(Array.from({ length: many }, (_, i) => { const t = (i + now / 1000 * 2.2 % 1) / many; return spot(x + dx * t, 1.5 + 0.9 * Math.sin(Math.PI * t) - 0.3 * t, z + dz * t, 0.075 + 0.03 * Math.sin(now / 160 + i)); }));
      }
      letters.place(asleep.flatMap(id => {
        const imp = imps.get(id);
        if (!imp || imp.hp <= 0) return [];
        return [0, 0.5].map(from => { const t = (now / 2400 + from + id * 0.31) % 1, size = (0.6 + 0.7 * t) * Math.min(1, t * 6, (1 - t) * 4); return new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.6, FACING, 0.2 * Math.sin(t * 6), 'YXZ')).scale(new THREE.Vector3(size, size, size)).setPosition(imp.x + 0.3 + t * 0.3, heightAt(imp.x, imp.z) + 1.05 + t * 0.95, imp.z - t * 0.3); });
      }));
      // At its right side on the screen, where the thief never hides it.
      const thief = carrier === null ? undefined : imps.get(carrier);
      sack.place(thief ? [new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, FACING, -0.3 + 0.1 * Math.sin(now / 90), 'YXZ')).setPosition(thief.x + 0.42, heightAt(thief.x, thief.z) + 0.42 + 0.05 * Math.abs(Math.sin(now / 90)), thief.z - 0.3)] : []);
    },
  };
}
export const isles = { live } satisfies FeatureView;
