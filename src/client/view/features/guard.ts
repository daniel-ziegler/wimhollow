// The shield on someone's arm with its light, a taunt, and the red line from an enemy to whoever it turns to.
import * as THREE from 'three';
import { BOSS_IDS, TAUNT } from '../../../rules/features/grudges';
import type { GuardNews } from '../../../rules/features/guard';
import { isQuiver } from '../../../rules/items';
import { GUARD } from '../../../rules/features/shield';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { Shell } from '../../pack/guard';
import { LOOK } from '../../pack/look';
import { Ribbon } from '../../pack/vine';
import { tuned } from '../../tune';
import type { FeatureView, Scene } from './scene';
import { clamp } from '../../../rules/numbers';

/** The line, from its edge in. */
const RED = ['#1d1830', '#e8322b', '#ff8069'];
/** The shield that was picked in the effects playground. */
const PICKED = LOOK.shield, ENERGY = [PICKED.deep, PICKED.middle, PICKED.bright, PICKED.core], ANGER = ['#f0634a', '#ffe28a'];
/** From the camera into the world. */
const EYE = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ')));
/** In milliseconds: the light rises, and after a clean block it holds and bursts. */
const LIGHT = tuned('acorn_shield', 'Light of the shield', { rise: 130, hold: 85, burst: 300, swell: 0.12 }, { rise: ['Time to rise, ms', 20, 600], hold: ['Holds after a clean block, ms', 0, 400], burst: ['Time to burst, ms', 80, 1000], swell: ['Swells as it rises', 0, 0.6] });
const RINGS = tuned('acorn_shield', 'Rings on the ground', { block: 320, blockStrong: 0.9, taunt: 420, tauntStrong: 0.85 }, { block: ['Clean block: time, ms', 100, 1200], blockStrong: ['Clean block: strength', 0, 1], taunt: ['Taunt: time, ms', 100, 1200], tauntStrong: ['Taunt: strength', 0, 1] });
/** How far up the shield stays while its arm makes room for a swing. */
const ASIDE = 0.12;
/** The line in milliseconds: one flash, and how long it takes to get there. */
const FLASH = 380, REACHES = 140;
/** The shield on one person's arm. struck: when it last stopped a whole blow. */
interface Held { shell: Shell; lift: number; open: number; struck: number; hit: number; dir: number; time: number; /** Since when it is up, or 0. */ since: number }
interface Drawn { to: number; sure: boolean; since: number; line: Ribbon }
const shellOf = () => new Shell(PICKED.kind, ENERGY, { grain: PICKED.grain, thick: PICKED.thick, core: PICKED.coreSize, solid: PICKED.opacity });

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), shields = new Map<number, Held>(), lines = new Map<number, Drawn>();
  const ring = (inner: number, color: string) => {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, 1, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false }));
    mesh.visible = false; mesh.renderOrder = 3; group.add(mesh); return mesh;
  };
  /** A clean block runs out from the shield, and a taunt as far as it reaches. */
  const wave = ring(0.82, ENERGY[2]!), shouts = [ring(0.94, ANGER[1]!), ring(0.9, ANGER[0]!)];
  let waved = -1e9, shouted = -1e9;
  const drop = (foe: number) => { const d = lines.get(foe); if (d) { group.remove(d.line.mesh); d.line.dispose(); lines.delete(foe); } };
  return {
    group, early: true,
    first: () => [shellOf().mesh],
    welcome() { for (const foe of [...lines.keys()]) drop(foe); },
    news(news) {
      const m = news as GuardNews, now = performance.now();
      if ('block' in m) {
        const at = game.people.get(m.block)?.shown, held = shields.get(m.block);
        if (!at) return;
        const x = at.x - Math.sin(m.dir) * 0.8, z = at.z - Math.cos(m.dir) * 0.8;
        if (held) held.hit = now;
        fight.note({ t: m.clean ? 'block' : 'clink', by: m.block, x, z, dir: m.dir, weapon: 'fists', heavy: false });
        if (!m.clean) return;
        waved = now; wave.position.set(at.x, 0.35, at.z);
        if (held) { held.struck = now; held.dir = m.dir + Math.PI; held.open = 1; }
      } else if ('taunt' in m) {
        shouted = now; for (const s of shouts) s.position.set(m.x, 0.08, m.z);
        fight.note({ t: 'taunt', who: m.taunt });
        if (m.taunt === game.you) fight.tauntAt = now + TAUNT.wait;
      } else {
        fight.shields(new Set(m.raised), new Map(m.offhand), now);
        for (const foe of [...lines.keys()]) if (!m.lines.some(([id]) => id === foe)) drop(foe);
        for (const [foe, to, sure] of m.lines) {
          const old = lines.get(foe);
          if (old) { if (old.to !== to || old.sure !== (sure === 1)) { old.to = to; old.sure = sure === 1; old.since = now; } continue; }
          const line = new Ribbon(RED, 24);
          line.mesh.material.depthTest = false; line.mesh.visible = false; group.add(line.mesh);
          lines.set(foe, { to, sure: sure === 1, since: now, line });
        }
      }
    },
    frame(now, elapsed) {
      const k = 1 - Math.exp(-elapsed / 70);
      for (const [who, held] of shields) if (!game.people.has(who) || fight.offhandOf(who) !== 'acorn_shield') { group.remove(held.shell.mesh); held.shell.dispose(); shields.delete(who); }
      for (const person of game.people.values()) {
        const item = fight.offhandOf(person.id);
        // A quiver hangs on the back and leaves the hand free.
        person.quiver = isQuiver(item) ? item : null;
        person.off = item === 'acorn_shield' || person.quiver ? null : item;
        if (item !== 'acorn_shield') { person.shield = null; continue; }
        let s = shields.get(person.id);
        if (!s) { shields.set(person.id, s = { shell: shellOf(), lift: 0, open: 0, struck: -1e9, hit: -1e9, dir: 0, time: 0, since: 0 }); group.add(s.shell.mesh); }
        // In front while it is raised, aside while they swing, and else at their side. people.ts straps it to the arm.
        const up = fight.isUp(person.id), swings = fight.busy(person.id, now);
        s.lift += ((up ? (swings ? ASIDE : 1) : 0) - s.lift) * k;
        person.shield = { up: s.lift, hit: Math.max(0, 1 - (now - s.hit) / 260) };
        const { x, z, facing } = person.shown;
        // Its light shows for as long as it can stop a whole blow, and bursts when it does. After that only the shield is there.
        s.since = up ? s.since || now : 0;
        const since = now - s.struck, bursting = since < LIGHT.hold + LIGHT.burst, clean = up && !swings && now - s.since < GUARD.clean && (person.id === game.you && fight.shieldAgain ? now >= fight.shieldAgain.until : now - s.struck > GUARD.wait);
        s.time += elapsed / 1000;
        if (!bursting) { s.open = clamp(s.open + (clean ? elapsed : -elapsed) / LIGHT.rise); s.dir = person.pose?.turn ?? facing; }
        const open = 1 - (1 - s.open) ** 3 + LIGHT.swell * Math.sin(s.open * Math.PI);
        s.shell.show({ x, z, dir: s.dir, open: bursting ? 1 : open, wave: bursting ? since / 1000 + 0.001 : -1, gone: bursting ? clamp((since - LIGHT.hold) / LIGHT.burst) : 0, time: s.time });
        if (bursting && since + elapsed >= LIGHT.hold + LIGHT.burst) s.open = 0;
      }
      const t = (now - waved) / RINGS.block;
      wave.visible = t >= 0 && t < 1;
      if (wave.visible) { wave.scale.setScalar(0.3 + (GUARD.reach - 0.3) * (1 - (1 - t) ** 2)); wave.material.opacity = RINGS.blockStrong * (1 - t); }
      for (const [i, mesh] of shouts.entries()) {
        const at = (now - shouted) / RINGS.taunt - i * 0.12;
        mesh.visible = at >= 0 && at < 1;
        if (mesh.visible) { mesh.scale.setScalar(0.4 + (TAUNT.reach - 0.4) * (1 - (1 - at) ** 2)); mesh.material.opacity = RINGS.tauntStrong * (1 - at); }
      }
      // It flashes toward whoever an enemy may turn to next, stays while it turns, and is gone until the next time.
      for (const [foe, { to, sure, since, line }] of lines) {
        const big = foe <= 0, at = big ? (fight.boss && BOSS_IDS[fight.boss.name] === foe ? fight.boss : null) : fight.imps.get(foe), feet = game.people.get(to)?.shown, age = now - since;
        line.mesh.visible = false;
        if (!at || !feet || (!sure && age % FLASH > FLASH * 0.55)) continue;
        const from = new THREE.Vector3(at.x, big ? 2.1 : 0.9, at.z), end = new THREE.Vector3(feet.x, 0.75, feet.z), high = 0.5 + from.distanceTo(end) * 0.16;
        line.show(q => from.clone().lerp(end, q).add(new THREE.Vector3(0, high * 4 * q * (1 - q), 0)), 0, sure ? clamp(age / REACHES) : 1, () => (big ? 0.085 : 0.06), EYE);
      }
    },
  };
}

export const guard = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
