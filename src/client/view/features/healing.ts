// The lights that a Glow Lantern sets on the ground, and what healing looks like.
import * as THREE from 'three';
import { WEAPONS } from '../../../rules/features/combat';
import { STAFF, type HealingNews } from '../../../rules/features/healing';
import { elementsOf } from '../../elements';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { ON_GROUND } from '../ink';
import type { FeatureView, Scene } from './scene';
import { clamp } from '../../../rules/numbers';

const GOLD = 0xffdc7a, COLOR = { life: 0x83ea3e, fire: 0xff8a3c, lightning: 0x86c4f8 } as const;
/** In milliseconds: a light grows, and goes out. */
const GROWS = 260, OUT = 320;
/** In milliseconds: how long a number stays, and how long a new heal still adds to the last one. */
const COUNTS = 1100, ADDS = 250;
/** Health that somebody just got, over their head. */
interface Count { who: number; much: number; at: number; x: number; z: number; sprite: THREE.Sprite }
interface Light { x: number; z: number; group: THREE.Group; orb: THREE.Mesh; pool: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>; at: number; ends: number; gone: number; /** Who took it. */ to: number | null }
/** In milliseconds: the beam gets there, lets go, and a wave of health runs along it before it heals. */
const REACHES = 220, LETS_GO = 180, WAVE = 260;
interface Beam { to: number | null; foe: number | null; at: number; /** Since when it is on this one. It stays while somebody goes on. */ since: number; ms: number; ended: number; /** Whether its fireflies are on their way. */ drawn: boolean; /** Where it last went. */ last: { x: number; z: number } | null }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), elements = elementsOf(game), lights = new Map<number, Light>(), beams = new Map<number, Beam>(), glows = new Map<number, { at: number; ends: number }>();
  const target = (b: Beam) => (b.to !== null ? game.people.get(b.to)?.shown : b.foe !== null && b.foe <= 0 ? fight.boss : fight.imps.get(b.foe!));
  /** The fireflies of a beam. They stay for as long as it goes on at the same one, also when the next swing keeps it up. */
  const shine = (who: number, since: number) => {
    const mine = () => { const b = beams.get(who); return b?.since === since ? b : null; };
    let from = { x: 0, y: 1.15, z: 0 }, to = { x: 0, y: 0.6, z: 0 };
    const aim = () => { const b = mine(); if (b?.last) to = { ...b.last, y: b.to === null && b.foe !== null && b.foe <= 0 ? 0.9 : 0.6 }; return to; };
    const staff = () => { const at = game.people.get(who)?.shown, end = aim(), way = at ? Math.atan2(end.x - at.x, end.z - at.z) : 0; if (at) from = { x: at.x + Math.sin(way) * 0.72, y: 1.15, z: at.z + Math.cos(way) * 0.72 }; return from; };
    elements.life.push(fx => fx.stream('life', staff, aim, () => {
      const b = mine(), now = performance.now();
      if (!b) return null;
      const quick = b.ms / WEAPONS.bloom_staff.moves[0].time;
      return { shown: clamp((now - since) / REACHES) * (1 - clamp((now - (b.ended || b.at + b.ms)) / LETS_GO)), wave: STAFF.pulses.map(p => (now - b.at - p.at * quick + WAVE) / WAVE).find(k => k >= 0 && k <= 1) ?? null };
    }));
  };
  /** The fireflies around somebody who glows. */
  const swarm = (who: number) => {
    let last = { x: 0, z: 0 };
    elements.life.push(fx => fx.circle('life', () => { const at = game.people.get(who)?.shown; if (at) last = { x: at.x, z: at.z }; return last; }, () => {
      const g = glows.get(who), now = performance.now();
      return g ? clamp((now - g.at) / 200) * clamp((g.ends - now) / 500) : null;
    }));
  };
  /** Fireflies rise from whoever an ethereal blade touched. */
  const touch = (who: number) => {
    let last = { x: 0, z: 0 };
    const at = () => { const p = game.people.get(who)?.shown; if (p) last = { x: p.x, z: p.z }; return last; };
    elements.life.push(fx => fx.lift('life', at, 2, 700));
  };
  const counts: Count[] = [], words = new Map<string, THREE.SpriteMaterial>();
  const written = (text: string) => {
    let paint = words.get(text);
    if (!paint) {
      const c = document.createElement('canvas'), pen = c.getContext('2d')!; c.width = 192; c.height = 96;
      pen.font = '800 68px Nunito, sans-serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.lineJoin = 'round';
      pen.lineWidth = 16; pen.strokeStyle = '#1c2340'; pen.strokeText(text, 96, 50); pen.fillStyle = '#b6f28a'; pen.fillText(text, 96, 50);
      const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
      words.set(text, paint = new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false }));
    }
    return paint;
  };
  /** Small heals that come together make one number. */
  const count = (who: number, much: number, now: number) => {
    const at = game.people.get(who)?.shown, had = counts.find(c => c.who === who && now - c.at < ADDS);
    if (had) { had.much += much; had.sprite.material = written(`+${Math.max(1, Math.round(had.much))}`); return; }
    if (!at) return;
    const sprite = new THREE.Sprite(written(`+${Math.max(1, Math.round(much))}`)); sprite.renderOrder = 7; group.add(sprite);
    counts.push({ who, much, at: now, x: at.x, z: at.z, sprite });
  };
  const drop = (id: number) => { const l = lights.get(id); if (l) { group.remove(l.group); l.pool.material.dispose(); lights.delete(id); } };
  const orbs = new Map<number, THREE.MeshBasicMaterial>(), ball = new THREE.SphereGeometry(0.15, 16, 12), disc = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), core = new THREE.MeshBasicMaterial({ color: 0xfffbe6 });
  return {
    group, first: () => [new THREE.Sprite(written('+1'))],
    welcome() { for (const c of counts.splice(0)) group.remove(c.sprite); beams.clear(); glows.clear(); for (const id of [...lights.keys()]) drop(id); },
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
      else if ('balm' in m) for (const who of m.to) { let last = { x: 0, z: 0 }; const at = () => { const p = game.people.get(who)?.shown; if (p) last = { x: p.x, z: p.z }; return last; }; elements.life.push(fx => { fx.coil('life', at, 900, { r: 0.45, high: 1.4, loose: 0.3, turns: 2 }); fx.lift('life', at, 6, 900); }); }
      else if ('heal' in m) { if (m.from !== 'steal') count(m.to, m.much, now); if (m.from === 'ethereal' || (m.from === 'staff' && game.people.get(m.heal)?.holds === 'cloud_staff' && m.to !== m.heal)) touch(m.to); if (m.from !== 'staff' && m.from !== 'steal') fight.note({ t: 'healed', who: m.to }); }
      else if ('ends' in m) { const b = beams.get(m.ends); if (b && !b.ended) b.ended = now; }
      else if ('glow' in m) { if (m.ms) { const had = glows.get(m.glow); glows.set(m.glow, { at: had?.at ?? now, ends: now + m.ms }); if (!had) swarm(m.glow); } else glows.delete(m.glow); }
      else if ('beam' in m) {
        const had = beams.get(m.beam), goes = had !== undefined && !had.ended && had.to === m.to && had.foe === m.foe;
        if (m.to !== m.beam) beams.set(m.beam, { to: m.to, foe: m.foe, at: now, since: goes ? had.since : now, ms: m.ms, ended: 0, drawn: goes && had.drawn, last: goes ? had.last : null }); else beams.delete(m.beam);
        if (m.beam !== game.you) return;
        // Turn to whoever the staff picked.
        const at = m.to === game.you ? null : m.to !== null ? game.people.get(m.to)?.shown : m.foe !== null && m.foe <= 0 ? fight.boss : fight.imps.get(m.foe!), me = game.position;
        if (at) fight.looks.set(game.you, Math.atan2(at.x - me.x, at.z - me.z));
      }
    },
    frame(now) {
      for (const [who, b] of beams) {
        const at = target(b);
        // A beam at an enemy that is just beaten ends where it was.
        if (at) b.last = { x: at.x, z: at.z };
        if (!game.people.has(who) || !b.last || now - (b.ended || b.at + b.ms) >= LETS_GO) beams.delete(who);
        else if (!b.drawn) { b.drawn = true; shine(who, b.since); }
      }
      for (const c of [...counts]) {
        const t = (now - c.at) / COUNTS, at = game.people.get(c.who)?.shown;
        if (t >= 1) { group.remove(c.sprite); counts.splice(counts.indexOf(c), 1); continue; }
        if (at) { c.x = at.x; c.z = at.z; }
        const size = 0.75 * Math.min(1, t * 9) * (1 - clamp((t - 0.8) / 0.2));
        c.sprite.position.set(c.x, 2.15 + 0.5 * (1 - (1 - t) ** 2), c.z); c.sprite.scale.set(size * 2, size, 1);
      }
      for (const [who, g] of glows) if (!game.people.has(who) || now >= g.ends) glows.delete(who);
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
