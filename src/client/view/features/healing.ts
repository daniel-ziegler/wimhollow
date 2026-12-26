// The lights that a Glow Lantern sets on the ground, and what healing looks like.
import * as THREE from 'three';
import { WEAPONS } from '../../../rules/features/combat';
import { STAFF, type HealingNews } from '../../../rules/features/healing';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { Fireflies } from '../fireflies';
import { ON_GROUND } from '../ink';
import type { FeatureView, Scene } from './scene';

const GOLD = 0xffdc7a, COLOR = { life: 0x83ea3e, fire: 0xff8a3c, lightning: 0x8b7ff0 } as const;
/** In milliseconds: a light grows, and goes out. */
const GROWS = 260, OUT = 320;
interface Light { x: number; z: number; group: THREE.Group; orb: THREE.Mesh; pool: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>; at: number; ends: number; gone: number; /** Who took it. */ to: number | null }
/** From the camera into the world. */
const EYE = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ')));
/** In milliseconds: the beam gets there, lets go, and a wave of health runs along it before it heals. */
const REACHES = 220, LETS_GO = 180, WAVE = 260;
interface Beam { to: number | null; foe: number | null; at: number; /** Since when it is on this one. It stays while somebody goes on. */ since: number; ms: number; ended: number; /** Where it last went. */ last: { x: number; z: number } | null }
const clamp = (v: number) => Math.max(0, Math.min(1, v));

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), lights = new Map<number, Light>(), flies = new Fireflies(EYE), beams = new Map<number, Beam>(), glows = new Map<number, { at: number; ends: number }>();
  group.add(flies.group);
  const drop = (id: number) => { const l = lights.get(id); if (l) { group.remove(l.group); l.pool.material.dispose(); lights.delete(id); } };
  const orbs = new Map<number, THREE.MeshBasicMaterial>(), ball = new THREE.SphereGeometry(0.15, 16, 12), disc = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), core = new THREE.MeshBasicMaterial({ color: 0xfffbe6 });
  return {
    group,
    welcome() { beams.clear(); glows.clear(); for (const id of [...lights.keys()]) drop(id); },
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
      else if ('ends' in m) { const b = beams.get(m.ends); if (b && !b.ended) b.ended = now; }
      else if ('glow' in m) { if (m.ms) glows.set(m.glow, { at: now, ends: now + m.ms }); else glows.delete(m.glow); }
      else if ('beam' in m) {
        const had = beams.get(m.beam), goes = had !== undefined && !had.ended && had.to === m.to && had.foe === m.foe;
        if (m.to !== m.beam) beams.set(m.beam, { to: m.to, foe: m.foe, at: now, since: goes ? had.since : now, ms: m.ms, ended: 0, last: null }); else beams.delete(m.beam);
        if (m.beam !== game.you) return;
        // Turn to whoever the staff picked.
        const at = m.to === game.you ? null : m.to !== null ? game.people.get(m.to)?.shown : m.foe !== null && m.foe <= 0 ? fight.boss : fight.imps.get(m.foe!), me = game.position;
        if (at) fight.looks.set(game.you, Math.atan2(at.x - me.x, at.z - me.z));
      }
    },
    frame(now) {
      flies.begin();
      for (const [who, b] of beams) {
        const from = game.people.get(who)?.shown, at = b.to !== null ? game.people.get(b.to)?.shown : b.foe !== null && b.foe <= 0 ? fight.boss : fight.imps.get(b.foe!);
        // A beam at an enemy that is just beaten ends where it was.
        if (at) b.last = { x: at.x, z: at.z };
        const over = b.ended || b.at + b.ms, left = 1 - clamp((now - over) / LETS_GO);
        if (!from || !b.last || left <= 0) { beams.delete(who); continue; }
        const way = Math.atan2(b.last.x - from.x, b.last.z - from.z), quick = b.ms / WEAPONS.bloom_staff.moves[0].time, high = b.to === null && b.foe !== null && b.foe <= 0 ? 0.9 : 0.6;
        const wave = STAFF.pulses.map(p => (now - b.at - p.at * quick + WAVE) / WAVE).find(k => k >= 0 && k <= 1) ?? -1;
        flies.stream({ x: from.x + Math.sin(way) * 0.72, y: 1.15, z: from.z + Math.cos(way) * 0.72 }, { ...b.last, y: high }, now, clamp((now - b.since) / REACHES) * left, wave, who * 1.7);
      }
      for (const [who, g] of glows) {
        const at = game.people.get(who)?.shown;
        if (!at || now >= g.ends) { glows.delete(who); continue; }
        flies.circle(at.x, at.z, now, clamp((now - g.at) / 200) * clamp((g.ends - now) / 500), who * 1.7);
      }
      flies.end();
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
