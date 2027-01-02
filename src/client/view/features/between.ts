// What a patch between two pieces of gear sets off, where it happens: a light leaves the piece that set it off and goes into the one that gets something.
// While a combo is stronger because of it, that light stays on the blade, and each of its hits throws sparks in the patch's color. Only you see your own.
import * as THREE from 'three';
import type { BetweenNews } from '../../../rules/features/between';
import type { ChainNews } from '../../../rules/features/chains';
import { WEAPONS } from '../../../rules/features/combat';
import type { ItemId, WearSlot } from '../../../rules/items';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { freeFist, onBlade, tipOf } from '../people';
import { BlowSparks } from './blow-sparks';
import { FACING } from './combat';
import { Stream, STREAM_STEPS } from '../stream';
import { tuned } from '../../tune';
import { airOf } from '../wind/wind';
import { onFoes } from '../../on-foes';
import type { FeatureView, Scene } from './scene';

/** From the bright middle to the edge, as the patches themselves look. */
const COLORS: { readonly [I in ItemId]?: readonly string[] } = { firefly: ['#fffff0', '#dcff78', '#b4e04a', '#8fbf2e'], queen_bee: ['#fff7c3', '#ffc93d', '#f2a531', '#d98a1c'], balm_leaf: ['#f3ffd8', '#8fe07a', '#5fc77a', '#3f9c52'], daisy_chain: ['#ffffff', '#fff3c4', '#ffd257', '#e8a52e'], woodpecker: ['#fff3e0', '#ff7a66', '#e0413f', '#9c2b30'], crow_feather: ['#eef0ff', '#a9aef0', '#6d6fa3', '#4a4a72'], hedgehog: ['#fff3dc', '#e8c9a0', '#b98a5e', '#7a5240'], slingshot: ['#fffbe0', '#ffd968', '#e0a04a', '#b5764a'], firecracker: ['#fffbe0', '#ffc93f', '#ff6a4a', '#e0413f'], domino: ['#ffffff', '#fdf3da', '#f0a0a8', '#e0566a'], snowball: ['#ffffff', '#d3f0ff', '#8cc6e0', '#6cb4d6'], jam_jar: ['#fff0f4', '#ff8fa8', '#d0406a', '#8a2444'], echo_shell: ['#fff5f0', '#ffc6ba', '#f0908c', '#b85f68'], buckle: ['#f4fffc', '#a6f3e8', '#3dbcc4', '#17697c'] };
const PLAIN = COLORS.firefly!;
/** How much of the way the light covers at once. In milliseconds: how long a blow still counts after the server says that the strength is used up, because it shows a moment later. */
const TAIL = 0.55, GRACE = 380;
/** In milliseconds: how long the light on the blade takes to come and to go. */
const COMES = 160, GOES = 220;
/** In milliseconds: how long the blade flares up as the light goes into it. */
const FLARES = 260;
const LIGHTS = tuned('firefly', 'Light between your gear, for any patch', { flies: 300, size: 1, arc: 0.55, sparks: 4, sheath: 1, ring: 1.5, lasts: 300 }, { flies: ['Time on its way, ms', 60, 1000], size: ['Size', 0.2, 4], arc: ['How high it flies', 0, 2], sparks: ['Sparks when it arrives', 0, 40], sheath: ['On the blade: width', 0, 3], ring: ['Gust of the last hit: size', 0.4, 4], lasts: ['Gust of the last hit: time, ms', 80, 1000] });

interface Light { from: WearSlot; to: WearSlot; at: number; start: THREE.Vector3; item: ItemId | null; colors: readonly THREE.Color[]; stream: Stream; landed: boolean }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), sparks = new BlowSparks(), end = new THREE.Vector3();
  const made = new Map<string, readonly THREE.Color[]>(), colorsOf = (item: ItemId | null) => { const key = item && COLORS[item] ? item : 'firefly'; return made.get(key) ?? made.set(key, (COLORS[key as ItemId] ?? PLAIN).map(c => new THREE.Color(c))).get(key)!; };
  const sheath = new Stream(true), eye = new THREE.Vector3(0, 0, -1).applyQuaternion(FACING), free: Stream[] = [], namesOf = (item: ItemId | null) => (item && COLORS[item]) || PLAIN;
  group.add(sheath.mesh, sparks.mesh);
  /** How bright the light on the blade is, from 0 to 1, and whose it is. */
  let lit = 0, whose: ItemId = 'firefly', flared = -Infinity;
  let lights: Light[] = [], charged: { item: ItemId; until: number } | null = null;
  /** Which patch last gave the main hand something. */
  let gave: ItemId = 'firefly';

  /** Where a piece of your gear is right now. */
  const place = (slot: WearSlot, out: THREE.Vector3, along = 0.75): THREE.Vector3 | null => {
    const person = game.people.get(game.you);
    if (!person) return null;
    const { shown, pose } = person;
    if (slot === 'weapon' && pose) return onBlade(shown, pose, tipOf(fight.weapon) * along, out);
    if (slot === 'offhand') { const { x, y, z } = freeFist(shown, pose); return out.set(x, y, z); }
    // A weapon that rests is on their back.
    if (slot === 'weapon') { const turn = shown.facing ?? 0; return out.set(shown.x - Math.sin(turn) * 0.24, 0.85, shown.z - Math.cos(turn) * 0.24); }
    return out.set(shown.x, slot === 'boots' ? 0.12 : 0.62, shown.z);
  };
  const send = (from: WearSlot, to: WearSlot, start: THREE.Vector3, item: ItemId | null) => { const stream = free.pop() ?? new Stream(); group.add(stream.mesh); lights.push({ from, to, at: performance.now(), start, item, colors: colorsOf(item), stream, landed: false }); };
  const over = (l: Light) => { l.stream.mesh.visible = false; free.push(l.stream); };

  return {
    group, early: true,
    welcome() { lights.forEach(over); lights = []; charged = null; },
    news(news) {
      const m = news as BetweenNews | ChainNews, now = performance.now();
      if ('lit' in m) {
        if (m.lit.includes('weapon')) charged = { item: gave, until: Infinity }; else if (charged) charged.until = Math.min(charged.until, now + GRACE);
        return;
      }
      if ('chain' in m) {
        // From one patch to the next: a spark on you in the color of each, so that a chain can be followed. Where it uses gear, a light flies there.
        const { back, front, item } = m.chain, me = game.people.get(game.you), from = back && place(back, new THREE.Vector3()), colors = colorsOf(item);
        if (!me) return;
        const start = from ?? new THREE.Vector3(me.shown.x, 0.95, me.shown.z);
        if (front) send(back ?? 'weapon', front, start, item); else sparks.throw(start.x, start.y, start.z, Math.random() * 6.28, 9, 1, colors, 6);
        return;
      }
      if (!('moment' in m)) return;
      const { back, front, item } = m.moment, start = place(back, new THREE.Vector3());
      if (front === 'weapon' && item !== 'buckle') gave = item;
      if (start) send(back, front, start, item);
    },
    frame(now, elapsed) {
      lights = lights.filter(l => {
        // Its tail comes in after its head.
        const t = (now - l.at) / LIGHTS.flies, to = place(l.to, end);
        if (!to || t >= 1 + TAIL) { over(l); return false; }
        // Quicker and quicker, so that it goes in with a jolt. What is left of it then gets shorter and thinner as it goes in.
        const head = Math.min(1, t), tail = Math.max(0, t - TAIL), left = Math.min(1, (1 - tail) / TAIL), arc = LIGHTS.arc * Math.min(1, Math.hypot(to.x - l.start.x, to.z - l.start.z) / 0.5);
        l.stream.way.forEach((spot, i) => { const k = head + (tail - head) * i / (STREAM_STEPS - 1), eased = k * k * (1.6 - 0.6 * k); spot.copy(l.start).lerp(to, eased); spot.y += Math.sin(eased * Math.PI) * arc; });
        // To the back it goes behind them, and not over their face.
        l.stream.mesh.material.depthTest = l.to === 'weapon' && !game.people.get(game.you)?.pose;
        l.stream.show(0.17 * LIGHTS.size * Math.sqrt(left), eye, now, Math.min(1, left * 2), namesOf(l.item));
        if (t >= 1 && !l.landed) { l.landed = true; if (l.to === 'weapon') { flared = now; if (l.item) whose = l.item; } else sparks.throw(to.x, to.y, to.z, Math.random() * 6.28, LIGHTS.sparks, 0.8, l.colors, 6); }
        return true;
      });
      if (charged && now > charged.until) charged = null;
      fight.lent = !charged ? null : charged.item === 'balm_leaf' ? 'mends' : 'stronger';
      const colors = charged && colorsOf(charged.item);
      // The strength that waits in the weapon lies around its blade and runs along it.
      const holds = charged?.until === Infinity; if (holds) whose = charged!.item;
      lit = Math.min(1, Math.max(0, lit + (holds ? elapsed / COMES : -elapsed / GOES)));
      const flare = Math.max(0, 1 - (now - flared) / FLARES), first = sheath.way[0]!, last = sheath.way[STREAM_STEPS - 1]!;
      if (Math.max(lit, flare) > 0 && place('weapon', first, 1.12) && place('weapon', last, 0.22)) { sheath.way.forEach((spot, i) => { if (i && i < STREAM_STEPS - 1) spot.lerpVectors(first, last, i / (STREAM_STEPS - 1)); }); sheath.show((0.2 + 0.16 * flare * flare) * LIGHTS.sheath, eye, now, Math.max(lit, flare), namesOf(whose)); } else sheath.mesh.visible = false;
      let near = Infinity, gust: { x: number; z: number } | null = null;
      if (colors && !onFoes.few) for (const h of fight.happened) {
        if (h.t !== 'hit' || h.by !== game.you || h.far) continue;
        sparks.throw(h.x, 0.6, h.z, h.dir, 14, 1.4, colors, 0);
        // One gust for a whole blow, around whoever is closest. It is not quite round, because a round one gets a ring (view/wind/burst.ts).
        const gap = Math.hypot(h.x - game.position.x, h.z - game.position.z);
        if (gap < near && (fight.swings.get(game.you)?.move ?? -1) === WEAPONS[fight.weapon].moves.length - 1) { near = gap; gust = { x: h.x, z: h.z }; }
      }

      if (gust) airOf(game).burst({ element: 'wind', ...gust, from: 0.2, far: LIGHTS.ring, at: now, ends: now + LIGHTS.lasts, air: 1.2, things: 0, half: Math.PI * 0.99 });
      sparks.frame(elapsed / 1000);
    },
  };
}

export const between = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
