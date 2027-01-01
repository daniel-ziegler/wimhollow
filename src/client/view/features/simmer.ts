// What a Simmering Pot has put on somebody: bubbles come up out of them for as long as something is still to come, more of them the more that is. On each beat they burst, as the number shows. Berry-red on enemies, green on whoever is being healed.
import * as THREE from 'three';
import type { SimmerNews } from '../../../rules/features/simmer';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { onFoes } from '../../on-foes';
import { tuned } from '../../tune';
import { INK } from '../palette';
import { Bits } from './bits';
import { middleOf } from './cores';
import type { FeatureView, Scene } from './scene';

const LOOKS = tuned('simmering_pot', 'Bubbles', { many: 1, size: 1, rises: 0.75, bursts: 6 }, { many: ['How many bubbles', 0, 3], size: ['Their size', 0.3, 2.5], rises: ['How fast they rise', 0.1, 2], bursts: ['Drops on each beat', 0, 20] });
/** From so much still to come on it bubbles as strongly as it can. */
const FULL = 40;
/** Bubbles in a second, with little and with much in the pot. */
const RATE = [4, 13] as const;
const RED = [0xd63a63, 0xf0607f, 0xff93a8], GREEN = [0x5fae4a, 0x8fd46c, 0xc4efa0];
/** So many at once, and how long each lasts, in seconds. Its last part is the pop. */
const MOST = 160, LIFE = 0.75, POPS = 0.12;

interface Bubble { x: number; y: number; z: number; size: number; age: number; life: number; sways: number; color: THREE.Color }
interface Pot { left: number; owes: number; at: () => { x: number; y: number; z: number }; wide: number; /** Only at their sides, so that the face stays free. */ aside?: true }

function live(game: Game): Scene {
  const group = new THREE.Group(), bits = new Bits(), bubbles: Bubble[] = [], foes = new Map<number, Pot>(), friends = new Map<number, Pot>(), spot = new THREE.Object3D(), reds = RED.map(c => new THREE.Color(c)), greens = GREEN.map(c => new THREE.Color(c));
  const batch = (material: THREE.MeshBasicMaterial, order: number) => { const m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), material, MOST); m.frustumCulled = false; m.count = 0; m.renderOrder = order; group.add(m); return m; };
  // A line of ink, the bubble in it, and a spot of light on that.
  const line = batch(new THREE.MeshBasicMaterial({ color: new THREE.Color(INK).lerp(new THREE.Color(RED[0]), 0.3), side: THREE.BackSide }), 1), body = batch(new THREE.MeshBasicMaterial(), 1), shine = batch(new THREE.MeshBasicMaterial({ color: 0xfff4f0 }), 1);
  body.setColorAt(0, reds[0]!); group.add(bits.mesh);

  const person = (id: number) => () => { const { x = 0, z = 0 } = game.people.get(id)?.shown ?? {}; return { x, y: 0.6, z }; };
  const blow = (pot: Pot, colors: readonly THREE.Color[], more = 1) => {
    if (bubbles.length >= MOST) return;
    const { x, y, z } = pot.at(), a = pot.aside ? (Math.random() < 0.5 ? -1 : 1) * (1.2 + Math.random() * 0.6) : Math.random() * Math.PI * 2, off = pot.wide * (0.55 + Math.random() * 0.45);
    // Mostly on the side of the camera, where the body doesn't hide them.
    bubbles.push({ x: x + Math.sin(a) * off, y: y + (Math.random() - 0.35) * pot.wide, z: z + Math.abs(Math.cos(a)) * off, size: (0.055 + Math.random() * 0.06) * more * LOOKS.size, age: 0, life: LIFE * (0.7 + Math.random() * 0.6), sways: Math.random() * 7, color: colors[Math.floor(Math.random() * colors.length)]! });
  };
  /** The news lists everyone who has a pot, so whoever isn't in it has none any more. */
  const keep = (pots: Map<number, Pot>, all: readonly { id: number; left: number; begin: () => Omit<Pot, 'left' | 'owes'> | null }[]) => {
    for (const id of pots.keys()) if (!all.some(a => a.id === id)) pots.delete(id);
    for (const { id, left, begin } of all) { const had = pots.get(id), at = had ?? begin(); if (at) pots.set(id, { owes: 1, ...at, left }); }
  };
  return {
    group,
    welcome() { foes.clear(); friends.clear(); bubbles.length = 0; },
    news(news) {
      const m = news as SimmerNews;
      if (m.t === 'pots') {
        keep(foes, m.on.map(([id, x, z, left]) => ({ id, left, begin: () => { const mid = middleOf(game, group, id, x, z); return mid && { at: mid.at, wide: Math.min(1.4, mid.front * 0.55) }; } })));
        keep(friends, m.mends.map(([id, left]) => ({ id, left, begin: () => ({ at: person(id), wide: 0.42, aside: true }) })));
      } else {
        const pot = (m.mends ? friends : foes).get(m.who), colors = m.mends ? greens : reds;
        // On enemies the red number of each beat says it all.
        if (!pot || (onFoes.few && !m.mends)) return;
        for (let i = 0; i < 3; i++) blow(pot, colors, 1.35);
        const { x, y, z } = pot.at();
        bits.throw('drop', Math.round(LOOKS.bursts), x, z + pot.wide * 0.5, 0, Math.PI, 1.5, m.mends ? GREEN : RED, y + pot.wide * 0.5, pot.wide * 0.6);
      }
    },
    frame(_now, elapsedMs) {
      const seconds = Math.min(100, elapsedMs) / 1000, { imps } = fightOf(game);
      bits.frame(seconds);
      for (const [pots, colors] of [[foes, reds], [friends, greens]] as const) for (const [id, pot] of pots) {
        if (pots === foes && (onFoes.few || (id && !imps.get(id)?.hp))) continue;
        pot.owes += seconds * (RATE[0] + (RATE[1] - RATE[0]) * Math.min(1, pot.left / FULL)) * LOOKS.many;
        for (; pot.owes >= 1; pot.owes--) blow(pot, colors);
      }
      let n = 0;
      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i]!; b.age += seconds;
        if (b.age >= b.life) { bubbles.splice(i, 1); continue; }
        b.y += LOOKS.rises * seconds;
        // It swells as it comes up, and at the end it widens once and is gone.
        const pops = Math.max(0, 1 - (b.life - b.age) / POPS), size = b.size * Math.min(1, 0.3 + b.age / b.life * 1.4) * (1 + pops * 0.5), x = b.x + Math.sin(b.sways + b.age * 7) * 0.035;
        const put = (mesh: THREE.InstancedMesh, scale: number, dx = 0, dy = 0, dz = 0) => { spot.position.set(x + dx, b.y + dy, b.z + dz); spot.scale.setScalar(scale); spot.updateMatrix(); mesh.setMatrixAt(n, spot.matrix); };
        put(line, size + 0.016); put(body, size * (1 - pops * 0.75)); put(shine, size * 0.26 * (1 - pops), -size * 0.35, size * 0.6, size * 0.62);
        body.setColorAt(n, b.color); n++;
      }
      for (const mesh of [line, body, shine]) { mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = true; }
      if (body.instanceColor) body.instanceColor.needsUpdate = true;
    },
  };
}

export const simmer = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
