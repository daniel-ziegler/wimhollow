// The lights that a Glow Lantern sets on the ground, and what healing looks like.
import * as THREE from 'three';
import type { HealingNews } from '../../../rules/features/healing';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { ON_GROUND } from '../ink';
import type { FeatureView, Scene } from './scene';

const GOLD = 0xffdc7a, COLOR = { life: 0x83ea3e, fire: 0xff8a3c, lightning: 0x8b7ff0 } as const;
/** In milliseconds: a light grows, and goes out. */
const GROWS = 260, OUT = 320;
interface Light { x: number; z: number; group: THREE.Group; orb: THREE.Mesh; pool: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>; at: number; ends: number; gone: number; /** Who took it. */ to: number | null }
const clamp = (v: number) => Math.max(0, Math.min(1, v));

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), lights = new Map<number, Light>();
  const drop = (id: number) => { const l = lights.get(id); if (l) { group.remove(l.group); l.pool.material.dispose(); lights.delete(id); } };
  const orbs = new Map<number, THREE.MeshBasicMaterial>(), ball = new THREE.SphereGeometry(0.15, 16, 12), disc = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), core = new THREE.MeshBasicMaterial({ color: 0xfffbe6 });
  return {
    group,
    welcome() { for (const id of [...lights.keys()]) drop(id); },
    news(news) {
      const m = news as HealingNews, now = performance.now();
      if ('light' in m) {
        const color = m.element ? COLOR[m.element] : GOLD, place = new THREE.Group();
        const paint = orbs.get(color) ?? orbs.set(color, new THREE.MeshBasicMaterial({ color })).get(color)!;
        const orb = new THREE.Mesh(ball, paint), heart = new THREE.Mesh(ball, core), pool = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, ...ON_GROUND }));
        heart.scale.setScalar(0.62); heart.position.set(-0.03, 0.05, 0.07); orb.add(heart); pool.scale.setScalar(m.near); pool.position.y = 0.04; pool.renderOrder = 3;
        place.position.set(m.x, 0, m.z); place.add(orb, pool); group.add(place);
        drop(m.light);
        lights.set(m.light, { x: m.x, z: m.z, group: place, orb, pool, at: now, ends: now + m.left, gone: 0, to: null });
      } else if ('out' in m) { const l = lights.get(m.out); if (l) { l.gone = now; l.to = m.to; } }
      else if ('well' in m) for (const [who, health, most] of m.well) { const person = game.people.get(who); if (person) person.well = health / most; }
      else if ('heal' in m) { if (m.from !== 'staff') fight.note({ t: 'healed', who: m.to }); }
      else if ('beam' in m && m.beam === game.you) {
        // Turn to whoever the staff picked.
        const at = m.to === game.you ? null : m.to !== null ? game.people.get(m.to)?.shown : m.foe === 0 ? fight.boss : fight.imps.get(m.foe!), me = game.position;
        if (at) fight.looks.set(game.you, Math.atan2(at.x - me.x, at.z - me.z));
      }
    },
    frame(now) {
      for (const [id, l] of lights) {
        const grown = clamp((now - l.at) / GROWS), out = l.gone ? clamp((now - l.gone) / OUT) : 0, to = l.to === null ? undefined : game.people.get(l.to)?.shown;
        if (out >= 1) { drop(id); continue; }
        // Whoever takes it has it fly to them. In its last second it gets smaller.
        const size = grown * (1 + 0.35 * Math.sin(grown * Math.PI)) * (1 - out) * (0.55 + 0.45 * clamp((l.ends - now) / 1000));
        l.orb.scale.setScalar(size); l.orb.position.set(to ? (to.x - l.x) * out : 0, 0.42 + Math.sin(now / 420 + id) * 0.05 + out * 0.3, to ? (to.z - l.z) * out : 0);
        l.pool.material.opacity = 0.35 * grown * (1 - out);
      }
    },
  };
}

export const healing = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
