// What moves in the camps that are tried in the lab (/?test=camps): red ground before something hits it, dust, light from the lamps to their leader, and who sleeps. See rules/features/isles/.
import * as THREE from 'three';
import type { IsleNews } from '../../../rules/features/isles/stage';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { Batch, ON_GROUND } from '../ink';
import { heightAt } from '../mountain/ground';
import { COLORS } from '../palette';
import { bare, join, part } from '../shapes';
import type { Lamp } from '../sky';
import { zed } from './isle-shapes';
import { lampBeams } from './lamp-beams';
import { fillMark, landMark } from './land-marks';
import type { FeatureView, Scene } from './scene';
import { stretch, stripMesh } from './strip';

type Mark = Extract<IsleNews, { t: 'mark' }>['mark'];
type Burst = Extract<IsleNews, { t: 'burst' }> & { age: number };
type Links = Extract<IsleNews, { t: 'links' }>['links'];
const { golds, stones, corals, teals } = COLORS;
/** How long each of these shows, in seconds. */
const LASTS = { dust: 0.7, fade: 0.2, bump: 0.35 }, /** The way that the camera looks, so that letters face it. */ FACING = 0.733;
const SOUNDS = { horn: 'bleat', gate: 'crash', break: 'jam', coin: 'thread', out: 'shade' } as const;
const LIGHTS = { lampred: corals[2], lampgold: golds[1], lampteal: teals[2] } as const;

type GlowMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
/** A round pool of light that fades out to its edge. */
function glowShape(): THREE.BufferGeometry {
  const at = [0, 0, 0], tone = [1, 1, 1, 1], index: number[] = [], RINGS = [[0.35, 0.72], [0.68, 0.28], [1, 0]] as const, MANY = 32;
  RINGS.forEach(([r, light], k) => { for (let i = 0; i < MANY; i++) { const a = i / MANY * Math.PI * 2, next = (i + 1) % MANY, here = 1 + k * MANY, inner = here - MANY; at.push(Math.sin(a) * r, 0, Math.cos(a) * r); tone.push(1, 1, 1, light); if (k) index.push(inner + i, here + i, here + next, inner + i, here + next, inner + next); else index.push(0, here + i, here + next); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(tone, 4)); g.setIndex(index); return g;
}
/** At the lamp and at whoever it helps. */
const glowsOf = (shape: THREE.BufferGeometry, color: number): GlowMesh[] => [0, 1].map(() => { const g = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, ...ON_GROUND })); g.renderOrder = -3; g.visible = false; g.frustumCulled = false; return g; });

function live(game: Game): Scene {
  const group = new THREE.Group(), lamps: Lamp[] = [], dot = (color: number) => new Batch(join([bare(part(new THREE.SphereGeometry(1, 12, 9), color))]), true);
  const letters = new Batch(join(zed()), true);
  const dust = dot(stones[3]), glow = glowShape(), glows = { lampred: glowsOf(glow, LIGHTS.lampred), lampgold: glowsOf(glow, LIGHTS.lampgold), lampteal: glowsOf(glow, LIGHTS.lampteal) };
  const batches = [letters, dust], beams = lampBeams(); group.add(beams.group);
  group.add(...batches.map(b => b.group), ...Object.values(glows).flat());
  const safe = new Batch(join([bare(part(new THREE.CircleGeometry(0.95, 28).rotateX(-Math.PI / 2), teals[3]))]), true); batches.push(safe); group.add(safe.group);
  const marks: { mark: Mark; safe: readonly { x: number; z: number }[]; lands: number; age: number; draw: (fill: number, show: number, age: number) => void; drop: () => void }[] = [];
  let bursts: Burst[] = [], links: Links = [], asleep: readonly number[] = [], idle = false;
  function add(mark: Mark, lands: number, safe: readonly { x: number; z: number }[] = []) {
    if (mark.shape === 'spot') {
      const mesh = landMark('plain', mark.x, mark.z, mark.radius); mesh.position.y += heightAt(mark.x, mark.z); group.add(mesh);
      marks.push({ mark, safe, lands, age: 0, draw: (fill, show, age) => fillMark(mesh, fill, show, age), drop: () => { group.remove(mesh); mesh.material.dispose(); } });
    } else if (mark.shape === 'lane') {
      const mesh = stripMesh(), from = new THREE.Group(); mesh.renderOrder = -4; mesh.visible = true; from.add(mesh); from.position.set(mark.x, heightAt(mark.x, mark.z) + 0.03, mark.z); from.rotation.y = mark.way; group.add(from);
      marks.push({ mark, safe, lands, age: 0, draw: (fill, show, age) => stretch(mesh, mark.long, mark.wide, fill, show, { age, box: true }), drop: () => { group.remove(from); mesh.geometry.dispose(); mesh.material.dispose(); } });
    }
  }
  const clear = () => { for (const m of marks) m.drop(); marks.length = 0; bursts = []; links = []; asleep = []; };
  const spot = (x: number, y: number, z: number, size: number) => new THREE.Matrix4().makeScale(size, size, size).setPosition(x, heightAt(x, z) + y, z);
  return {
    group, grounded: true, lamps,
    welcome: clear,
    news(news) {
      const m = news as IsleNews, fight = fightOf(game);
      switch (m.t) {
        case 'begin': clear(); break;
        case 'mark': add(m.mark, m.ms / 1000, m.safe); break;
        case 'burst': bursts.push({ ...m, age: 0 }); break;
        case 'bump': { const thing = [...game.land.ofKind('landmark')].find(t => t.id === m.id); if (thing) { bursts.push({ t: 'burst', x: thing.x, z: thing.z, radius: 0.7, age: LASTS.dust - LASTS.bump }); fight.note({ t: 'boss', sound: 'soft', x: thing.x, z: thing.z }); } break; }
        case 'sound': fight.note({ t: 'boss', sound: SOUNDS[m.what], x: game.position.x, z: game.position.z }); break;
        case 'links': links = m.links; break;
        case 'heals': beams.heals(); break;
        case 'asleep': asleep = m.ids; break;
      }
    },
    frame(now, elapsed) {
      lamps.length = 0;
      if (!marks.length && !bursts.length && !links.length && !asleep.length) { if (!idle) { for (const b of batches) b.place([]); for (const g of Object.values(glows).flat()) g.visible = false; beams.frame(now, [], null); } idle = true; return; }
      idle = false;
      const seconds = elapsed / 1000, { imps } = fightOf(game);
      for (const m of [...marks]) {
        m.age += seconds;
        const off = m.age - m.lands;
        if (off > LASTS.fade) { m.drop(); marks.splice(marks.indexOf(m), 1); } else m.draw(m.age / m.lands, Math.min(1, m.age / 0.15) * (off > 0 ? 1 - off / LASTS.fade : 1), m.age);
      }
      // Places behind a rock where nothing happens.
      safe.place(marks.flatMap(m => m.safe.map(({ x, z }) => spot(x, 0.05, z, Math.min(1, m.age / 0.2, (m.lands + LASTS.fade - m.age) / 0.2)))));
      const specks: THREE.Matrix4[] = [];
      for (const b of bursts) {
        b.age += seconds;
        const t = Math.min(1, b.age / LASTS.dust), ease = 1 - (1 - t) ** 3, many = b.radius < 1 ? 6 : 12;
        for (let i = 0; i < many; i++) {
          const a = i * 2.4, out = b.radius * Math.sqrt((i + 0.6) / many) * ease * 0.95, size = 0.2 * (1 - t ** 2) * (0.7 + 0.3 * (i % 3) / 2) * Math.min(1, b.radius);
          if (size > 0.01) specks.push(spot(b.x + Math.sin(a) * out, 0.25 + 1.1 * ease * (1 - 0.6 * (i / many)), b.z + Math.cos(a) * out, size));
        }
      }
      bursts = bursts.filter(b => b.age < LASTS.dust);
      dust.place(specks);
      // Each lamp stands in its own light, and its beam goes to whoever it helps (lamp-beams.ts).
      const [first] = links, helped = first && imps.get(first[3]);
      beams.frame(now, links, helped ? (helped.hp > 0 ? helped : null) : first ? { x: first[4][0], z: first[4][1] } : null);
      for (const [n, look] of (Object.keys(glows) as (keyof typeof glows)[]).entries()) {
        const link = links.find(l => l[2] === look), leader = link && imps.get(link[3]), lies = glows[look];
        const helps = !!link && !!leader && leader.hp > 0;
        lies.forEach(g => { g.visible = helps; });
        if (!helps) continue;
        const [x, z] = link, turn = now / 2600 + n * 2.09, breath = 1 + 0.08 * Math.sin(now / 700 + n * 2);
        const lay = (g: GlowMesh, a: number, b: number, size: number, bright: number) => { g.position.set(a, heightAt(a, b) + 0.05 + n * 0.004, b); g.scale.set(size, 1, size); g.material.opacity = bright; };
        lay(lies[0]!, x, z, 2.6 * breath, 0.8);
        lay(lies[1]!, leader.x + Math.sin(turn) * 0.95, leader.z + Math.cos(turn) * 0.95, 2.5 * breath, 0.85);
      }
      letters.place(asleep.flatMap(id => {
        const imp = imps.get(id);
        if (!imp || imp.hp <= 0) return [];
        return [0, 0.5].map(from => { const t = (now / 2400 + from + id * 0.31) % 1, size = (0.6 + 0.7 * t) * Math.min(1, t * 6, (1 - t) * 4); return new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.6, FACING, 0.2 * Math.sin(t * 6), 'YXZ')).scale(new THREE.Vector3(size, size, size)).setPosition(imp.x + 0.3 + t * 0.3, heightAt(imp.x, imp.z) + 1.05 + t * 0.95, imp.z - t * 0.3); });
      }));
    },
  };
}
export const isles = { live } satisfies FeatureView;
