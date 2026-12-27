// What the off-hands for doing damage look like when they are used. See rules/features/offhands.ts.
import * as THREE from 'three';
import { kindOf } from '../../../rules/features/kinds';
import { BOMB, KNIVES, type At, type OffhandNews } from '../../../rules/features/offhands';
import { STEP_MS } from '../../../rules/config';
import { clamp } from '../../../rules/numbers';
import { fightOf } from '../../fight';
import { fireballsOf } from '../../fireball';
import type { Game } from '../../game';
import { Ribbon } from '../../pack/vine';
import { bombShape, burr, knifeShape, linkShape, silverFlyingDagger } from '../gear/offhands';
import { DAWN } from '../gear/dawnsilver';
import { Batch, ON_GROUND } from '../ink';
import { freeFist } from '../people';
import { bare, join, part, put } from '../shapes';
import type { FeatureView, Scene } from './scene';

/** From the camera into the world. */
const EYE = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ'))), UP = new THREE.Vector3(0, 1, 0);
const LEAF = ['#5a2f6b', '#b079c4', '#fff0d4'], SILVER = ['#5d6a86', '#a9c2e4', '#fbfeff'], GOLD = ['#8a4a2a', '#ffc93d', '#fffbe6'];
/** In milliseconds. */
const SLASH = 200, THROWN = 200, BLAST = 420, STAB = 200;
/** How many knives you have. */
let left: number = KNIVES.most;
export const knivesLeft = () => left;

interface Line { ribbon: Ribbon; at: number; ends: number; show: (now: number, line: Line) => void }
interface Bomb { x: number; z: number; at: number; fly: { dir: number; at: number } | null }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game);
  const batches = {
    burr: new Batch(join(burr(0.13)), true), bomb: new Batch(bombShape(0.27), true), knife: new Batch(join(knifeShape([0, -0.28, 0]))), dagger: new Batch(put(silverFlyingDagger().solid!, [0, -0.4, 0]), true), link: new Batch(join([linkShape(0.095, DAWN.light)]), true),
    // A small cut that opens downward, over whoever takes more damage.
    mark: new Batch(join([1, -1].map(s => bare(part(put(new THREE.ConeGeometry(0.07, 0.34, 4), [s * 0.08, 0, 0], [0, 0, Math.PI + s * 0.5]), 0xc77be0)))), true),
  };
  group.add(...Object.values(batches).map(b => b.group));
  let stuck: Extract<OffhandNews, { t: 'burrs' }>['in'] = [], lines: Line[] = [], rings: { mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; at: number; wide: number }[] = [];
  let thrown: { shape: 'burr' | 'knife'; from: THREE.Vector3; to: () => THREE.Vector3; at: number; ms: number; high: number }[] = [], chains: { id: number; who: readonly number[]; ends: number; tug: number }[] = [];
  const bombs = new Map<number, Bomb>(), cuts = new Map<number, number>(), daggers = new Map<number, { ends: number; stab: { at: number; to: THREE.Vector3 } | null }>();

  /** Where an enemy is now, and how wide. One that is gone stays where it was. */
  const enemy = (id: number) => { const o = id > 0 ? fight.imps.get(id) : fight.boss; return o && !('kind' in o && o.hp <= 0) ? { x: o.x, z: o.z, wide: 'kind' in o ? kindOf(o).target : o.radius } : null; };
  const seen = ([id, x, z]: At) => { let last = { x, z, wide: 0.5 }; return () => (last = enemy(id) ?? last); };
  const chest = (wide: number) => 0.35 + wide * 0.75, middle = (o: { x: number; z: number; wide: number }) => new THREE.Vector3(o.x, chest(o.wide), o.z);
  const hand = (id: number) => { const p = game.people.get(id), at = p && freeFist(p.shown, p.pose); return at ? new THREE.Vector3(at.x, at.y, at.z) : new THREE.Vector3(); };
  const line = (colors: readonly string[], ms: number, now: number, show: Line['show']) => { const ribbon = new Ribbon(colors); ribbon.mesh.visible = false; group.add(ribbon.mesh); lines.push({ ribbon, at: now, ends: now + ms, show }); };
  /** A short slash across an enemy. tilt: which way it leans. */
  const slash = (o: { x: number; z: number; wide: number }, tilt: number, size: number, colors: readonly string[], now: number) => {
    const side = new THREE.Vector3().crossVectors(EYE, UP).normalize(), top = new THREE.Vector3().crossVectors(side, EYE), way = side.multiplyScalar(Math.cos(tilt)).addScaledVector(top, Math.sin(tilt)), at = middle(o).addScaledVector(EYE, -o.wide - 0.4);
    line(colors, SLASH, now, (t, l) => { const q = (t - l.at) / SLASH; l.ribbon.show(k => at.clone().addScaledVector(way, (k - 0.5) * 2 * size), clamp(q * 2 - 1), clamp(q * 2.8), k => 0.1 * size * Math.sin(k * Math.PI), EYE); });
  };
  const drop = (l: Line) => { group.remove(l.ribbon.mesh); l.ribbon.dispose(); };
  const thud = (by: number, x: number, z: number, heavy: boolean) => { const me = game.people.get(by)?.shown; fight.note({ t: 'thud', by, x, z, dir: me ? Math.atan2(x - me.x, z - me.z) : 0, weapon: 'fists', heavy }); };

  return {
    group, early: true,
    welcome() { lines.forEach(drop); for (const r of rings) { group.remove(r.mesh); r.mesh.geometry.dispose(); r.mesh.material.dispose(); } lines = []; rings = []; thrown = []; chains = []; stuck = []; bombs.clear(); cuts.clear(); daggers.clear(); },
    news(news) {
      const m = news as OffhandNews, now = performance.now();
      if (m.t === 'cut') {
        fireballsOf(game).cast(m.by, m.dir, now);
        const from = hand(m.by), sin = Math.sin(m.dir), cos = Math.cos(m.dir);
        line(LEAF, SLASH, now, (t, l) => { const q = (t - l.at) / SLASH; l.ribbon.show(k => { const a = (k - 0.5) * 1.5, far = 1.7; return new THREE.Vector3(from.x + (sin * Math.cos(a) + cos * Math.sin(a)) * far, 0.75, from.z + (cos * Math.cos(a) - sin * Math.sin(a)) * far); }, clamp(q * 2 - 1), clamp(q * 2.6), k => 0.16 * Math.sin(k * Math.PI), EYE); });
        for (const id of m.hit) { cuts.set(id, now); const o = enemy(id); if (o) { slash(o, 0.8, 0.7, LEAF, now); thud(m.by, o.x, o.z, false); } }
      } else if (m.t === 'extra') slash(seen(m.at)(), -0.8 + Math.sin(now) * 0.4, 0.75, LEAF, now);
      else if (m.t === 'throw') {
        fireballsOf(game).cast(m.by, m.dir, now);
        const from = hand(m.by), miss = [0, 1, 2, 3, 4].map(i => { const a = m.dir + (i - 2) * 0.22; return () => new THREE.Vector3(from.x + Math.sin(a) * 4, 0.1, from.z + Math.cos(a) * 4); });
        for (const to of m.to.length ? m.to.map(o => { const at = seen(o); return () => middle(at()); }) : miss) for (let i = 0; i < (m.to.length ? 3 : 1); i++) thrown.push({ shape: 'burr', from, to, at: now + i * 25, ms: THROWN, high: 0.4 + i * 0.15 });
      } else if (m.t === 'burrs') stuck = m.in;
      else if (m.t === 'pop') { const o = seen(m.at)(); slash(o, 0.6, 0.65, LEAF, now); slash(o, -0.6, 0.65, LEAF, now); thud(m.by, o.x, o.z, false); }
      else if (m.t === 'bomb') bombs.set(m.id, { x: m.x, z: m.z, at: now, fly: null });
      else if (m.t === 'launch') { const b = bombs.get(m.id); if (b) { b.fly = { dir: m.dir, at: now }; fight.note({ t: 'thud', by: game.you, x: b.x, z: b.z, dir: m.dir, weapon: 'fists', heavy: false }); } }
      else if (m.t === 'burst') {
        bombs.delete(m.id);
        const mesh = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xc99ad8, transparent: true, ...ON_GROUND }));
        mesh.position.set(m.x, 0.05, m.z); mesh.renderOrder = 2; group.add(mesh); rings.push({ mesh, at: now, wide: m.wide });
        // Petals and thorns fly off to all sides.
        for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, sin = Math.sin(a), cos = Math.cos(a); line(i % 3 ? LEAF : GOLD, BLAST, now, (t, l) => { const q = (t - l.at) / BLAST; l.ribbon.show(k => new THREE.Vector3(m.x + sin * m.wide * k, 0.4 + Math.sin(k * Math.PI) * 0.6, m.z + cos * m.wide * k), clamp(q * 1.6 - 0.6), clamp(q * 2.4), k => 0.13 * Math.sin(Math.min(1, k * 1.1) * Math.PI), EYE); }); }
        fight.note({ t: 'drop', x: m.x, z: m.z, weight: 0.45 });
      } else if (m.t === 'knife') {
        fireballsOf(game).cast(m.by, m.dir, now);
        const from = hand(m.by), to = new THREE.Vector3(from.x + Math.sin(m.dir) * m.far, 0.6, from.z + Math.cos(m.dir) * m.far);
        thrown.push({ shape: 'knife', from, to: () => to, at: now, ms: Math.max(60, m.ms), high: 0 });
        line(SILVER, m.ms + 120, now, (t, l) => { const q = (t - l.at) / Math.max(60, m.ms); l.ribbon.show(k => from.clone().lerp(to, k), clamp(q - 0.45), clamp(q), () => 0.05, EYE); });
        fight.note({ t: 'swing', who: m.by, move: 0, weapon: 'fists' });
      } else if (m.t === 'knives') left = m.left;
      else if (m.t === 'flying') { fireballsOf(game).cast(m.by, game.people.get(m.by)?.shown.facing ?? 0, now); daggers.set(m.by, { ends: now + m.ms, stab: null }); }
      else if (m.t === 'echo') { const d = daggers.get(m.by), o = seen(m.at)(); if (d) d.stab = { at: now, to: middle(o) }; slash(o, 1.2, 0.8, SILVER, now + STAB * 0.3); thud(m.by, o.x, o.z, false); }
      else if (m.t === 'chain') { chains = [...chains.filter(c => c.id !== m.id), { id: m.id, who: m.who, ends: now + m.ms, tug: now }]; for (const id of m.who) { const o = enemy(id); if (o) thud(game.you, o.x, o.z, false); } }
      else if (m.t === 'tug') { const c = chains.find(o => o.id === m.id); if (c) { c.tug = now; for (const id of c.who) { const o = enemy(id); if (o) slash(o, 0, 0.6, SILVER, now); } } }
    },
    frame(now) {
      const all = { burr: [], bomb: [], knife: [], dagger: [], link: [], mark: [] } as Record<keyof typeof batches, THREE.Matrix4[]>, turn = new THREE.Quaternion();
      const set = (what: keyof typeof batches, at: THREE.Vector3, q: THREE.Quaternion, size = 1) => all[what].push(new THREE.Matrix4().compose(at, q, new THREE.Vector3(size, size, size)));
      const along = (way: THREE.Vector3) => turn.setFromUnitVectors(UP, way.lengthSq() ? way.normalize() : UP);
      const face = new THREE.Quaternion().setFromAxisAngle(UP, 0.733), side = new THREE.Vector3().crossVectors(EYE, UP).normalize();
      for (const [id, count] of stuck) {
        const o = enemy(id);
        // On the side that shows, next to each other.
        if (o) for (let i = 0; i < count; i++) set('burr', middle(o).addScaledVector(EYE, -o.wide * 0.8).addScaledVector(side, (i - 1) * o.wide * 0.55).add(new THREE.Vector3(0, i % 2 ? 0.16 : -0.08, 0)), turn.setFromAxisAngle(UP, i * 2 + id), id > 0 ? 1 : 1.5);
      }
      thrown = thrown.filter(f => now < f.at + f.ms);
      for (const f of thrown) { const q = clamp((now - f.at) / f.ms), to = f.to(), at = f.from.clone().lerp(to, q).add(new THREE.Vector3(0, Math.sin(q * Math.PI) * f.high, 0)); set(f.shape, at, f.shape === 'knife' ? along(to.clone().sub(f.from)) : turn.setFromAxisAngle(UP, now * 0.02), f.shape === 'knife' ? 1.2 : 1); }
      for (const [id, b] of bombs) {
        const age = now - b.at, gone = b.fly ? now - b.fly.at : 0, far = Math.min(BOMB.flies, gone / STEP_MS * BOMB.fast), late = clamp((age - BOMB.lasts + 1200) / 1200);
        if (age > BOMB.lasts + 1500) { bombs.delete(id); continue; }
        const at = new THREE.Vector3(b.x + (b.fly ? Math.sin(b.fly.dir) * far : 0), b.fly ? 0.3 + Math.sin(clamp(far / BOMB.flies) * Math.PI) * 0.5 : 0.02 + Math.max(0, 1 - age / 160) * 0.5, b.z + (b.fly ? Math.cos(b.fly.dir) * far : 0));
        // It swells slowly before it bursts by itself.
        set('bomb', at, b.fly ? turn.setFromAxisAngle(new THREE.Vector3(Math.cos(b.fly.dir), 0, -Math.sin(b.fly.dir)), gone * 0.018) : turn.identity(), 1 + (b.fly ? 0 : late * 0.35));
      }
      for (const [who, d] of daggers) {
        const p = game.people.get(who)?.shown;
        if (!p || now > d.ends) { daggers.delete(who); continue; }
        game.people.get(who)!.off = null;
        // Beside them on the screen, whichever way they look.
        const rest = new THREE.Vector3(p.x, 0.95 + Math.sin(now * 0.003) * 0.06, p.z).addScaledVector(side, 0.75), q = d.stab ? (now - d.stab.at) / STAB : 1;
        // There quickly, and back more slowly.
        const out = q >= 1 || !d.stab ? 0 : q < 0.4 ? (q / 0.4) ** 2 : 1 - (q - 0.4) / 0.6, at = d.stab ? rest.clone().lerp(d.stab.to, out * 0.9) : rest, size = 1.1 * clamp((d.ends - now) / 200);
        set('dagger', at, along(out && d.stab ? d.stab.to.clone().sub(rest) : new THREE.Vector3(Math.sin(p.facing) * 0.5, 1, Math.cos(p.facing) * 0.5)), size);
      }
      chains = chains.filter(c => now < c.ends);
      for (const c of chains) {
        const on = c.who.map(enemy).filter(o => o !== null), taut = clamp(1 - (now - c.tug) / 250), size = clamp((c.ends - now) / 200);
        const links = (at: (k: number) => THREE.Vector3, long: number) => { const n = Math.max(3, Math.round(long / 0.17)); for (let i = 0; i < n; i++) { const here = at(i / n), q = along(at((i + 1) / n).sub(here)).clone(); set('link', here, i % 2 ? q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, Math.PI / 2)) : q, size); } };
        for (let i = 1; i < on.length; i++) { const a = middle(on[i - 1]!), b = middle(on[i]!); links(k => a.clone().lerp(b, k).add(new THREE.Vector3(0, -Math.sin(k * Math.PI) * 0.25 * (1 - taut), 0)), a.distanceTo(b)); }
        // One alone has it wound around itself.
        if (on.length === 1) { const o = on[0]!, r = o.wide * 1.05 + 0.08 - taut * 0.08; links(k => new THREE.Vector3(o.x + Math.sin(k * Math.PI * 2) * r, chest(o.wide), o.z + Math.cos(k * Math.PI * 2) * r), r * 6.3); }
      }
      for (const [id, since] of cuts) { const o = enemy(id); if (!o || now > since + 4000) { cuts.delete(id); continue; } set('mark', new THREE.Vector3(o.x, 1.1 + o.wide * 1.1 + Math.sin(now * 0.005) * 0.04, o.z), face, 1.1); }
      for (const key of Object.keys(batches) as (keyof typeof batches)[]) batches[key].place(all[key]);
      rings = rings.filter(r => { const q = (now - r.at) / BLAST; if (q >= 1) { group.remove(r.mesh); r.mesh.geometry.dispose(); r.mesh.material.dispose(); return false; } r.mesh.scale.setScalar(r.wide * (1 - (1 - q) ** 3)); r.mesh.material.opacity = 0.8 * (1 - q); return true; });
      lines = lines.filter(l => { if (now < l.ends) { if (now >= l.at) l.show(now, l); return true; } drop(l); return false; });
    },
  };
}

export const offhands = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
