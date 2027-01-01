// The hiding places out in the wild: a huge bud between the giant flowers, a hollow log in the woods and a toppled cap in the Hollow. The logs are in hollow-log.ts and all others in hideaway-shapes.ts. Each looks different once somebody has looked inside. See rules/features/finds.ts.
import { hideawayShape, wantHideaway } from '../crop-maker';
import { DRAWN } from './hideaway-draw';
import { logAt, logPaint } from './hollow-log';
import * as THREE from 'three';
import { clamp, far } from '../../../rules/numbers';
import type { HideawayLook } from '../../../rules/hideaways';
import type { Game } from '../../game';
import { fightOf } from '../../fight';
import { PIECES } from '../../makings/matter';
import { openedOf } from '../../opened';
import { heightAt } from '../mountain/ground';
import { rattleOf } from '../rattle';
import { Bits } from './bits';
import type { FeatureView, Scene } from './scene';

/** Whoever looks inside stoops and reaches in for so long, in milliseconds, just until the things come out (chest-opening.ts). They stand no further off than `near`, in tiles. */
const REACHES = { lasts: 420, near: 3 } as const;
/** Its pieces are larger than those of a blow, by this much. */
const LARGER = 1.5;
/** What flies up from it: leaves, needles and straw, or the crumbs of whatever it is made of. */
const LEAVES = [0x5fae4b, 0x8fce62, 0x3f8f55] as const, DRY = [0xd9a441, 0xb9783a, 0xe8c873] as const, EARTH = [0x94684e, 0xb98a63, 0x7a5748] as const, SNOW = [0xffffff, 0xdbe9f7, 0xbfd3ea] as const, STONE = [0xa9a3ad, 0x857f92, 0xc9c3c9] as const;
const THROWS: { readonly [L in HideawayLook]?: readonly ['leaf' | 'dust', readonly number[], number] } = {
  leafpile: ['leaf', DRY, 14], needleheap: ['leaf', DRY, 14], downnest: ['leaf', DRY, 12], nest: ['leaf', DRY, 12], puffnest: ['leaf', DRY, 12], cloudnest: ['dust', SNOW, 12], snowhole: ['dust', SNOW, 14], iceblock: ['dust', SNOW, 8], icehole: ['dust', SNOW, 8], bigcone: ['dust', SNOW, 8],
  nook: ['dust', STONE, 7], cairnniche: ['dust', STONE, 7], geode: ['dust', STONE, 7], crystalnook: ['dust', STONE, 7], glowstone: ['dust', STONE, 7], warmbowl: ['dust', STONE, 7], steamcone: ['dust', STONE, 7],
  burrow: ['dust', EARTH, 14], root: ['dust', EARTH, 12], log: ['dust', EARTH, 10], birchstump: ['dust', EARTH, 8], shelfstump: ['dust', EARTH, 8], giantacorn: ['dust', EARTH, 8], barrel: ['dust', EARTH, 8], spiralshell: ['dust', EARTH, 8],
};

function live(game: Game): Scene {
  const group = new THREE.Group(), bits = new Bits(), opened = openedOf(game), fight = fightOf(game);
  /** By hiding place: since when somebody has their hands in it, and who. */
  const reaching = new Map<number, { at: number; who: number | undefined; walks: boolean }>();
  let before = 0;
  group.add(bits.mesh);
  return {
    group, grounded: true,
    welcome() { reaching.clear(); },
    frame(now) {
      for (const { thing, at } of opened.now.values()) {
        if (thing.kind !== 'hideaway') continue;
        const { id, x, z, state } = thing;
        let one = reaching.get(id);
        if (one?.at !== at) {
          const by = [...game.people.values()].map(p => ({ id: p.id, off: far(p.shown, thing), shown: p.shown })).sort((a, b) => a.off - b.off)[0], who = by && by.off < REACHES.near ? by : undefined;
          reaching.set(id, one = { at, who: who?.id, walks: false });
          // It gives way from whoever reaches in, and what it is made of comes back at them.
          const way = who ? Math.atan2(x - who.shown.x, z - who.shown.z) : 0, [sort, colors, many] = THROWS[state.look as HideawayLook] ?? ['leaf', LEAVES, 10];
          rattleOf(game).strike(id, way, 1.5);
          // From its edge, where their hands are.
          const back = who ? who.off * 0.55 : 0, piece = PIECES[sort], from = { x: x - Math.sin(way) * back, z: z - Math.cos(way) * back };
          bits.fling({ ...piece, size: [piece.size[0] * LARGER, piece.size[1] * LARGER], up: [1.2, 3] }, many, from.x, from.z, way + Math.PI, 1.9, 2.2, colors, heightAt(from.x, from.z) + 0.6, 0.35);
        }
        const person = one.who === undefined ? undefined : game.people.get(one.who), t = (now - at) / REACHES.lasts;
        if (person?.walking) one.walks = true;
        if (!person || one.walks || t >= 1 || t < 0 || fight.busy(person.id, now)) continue;
        const { shown } = person, turn = Math.atan2(x - shown.x, z - shown.z) - shown.facing, down = Math.sin(Math.sqrt(clamp(t)) * Math.PI), arms = { up: 0.75 * down, out: 0.7 * down };
        person.drawn = Math.min(person.drawn, 1 - down);
        person.pose = { ...person.pose, turn: shown.facing + Math.atan2(Math.sin(turn), Math.cos(turn)) * down, lean: 0.5 * down, drop: 2.6 * down, twist: 0.12 * Math.sin(t * 22) * down, stride: 0.3 * down, arms: [arms, arms] };
      }
      for (const id of reaching.keys()) if (!opened.now.has(id)) reaching.delete(id);
      bits.frame(Math.min(0.1, (now - before) / 1000)); before = now;
    },
  };
}

export const finds = {
  shapes: {
    hideaway: {
      look: ({ look, open }, at) => (look === 'log' ? `log${logAt(at)}${open ? ' open' : ''}` : Object.hasOwn(DRAWN, String(look)) ? `${String(look)}${open ? ' open' : ''}` : null),
      // An open one takes the place of the closed one in the very next picture, so it is asked for together with that.
      later: (word, close, hurried) => { const open = word.endsWith(' open'), there = close && (hurried || open) || wantHideaway(word); if (there === true && !open) wantHideaway(`${word} open`); return there; },
      draw: word => ({ solid: hideawayShape(word), ...(word.startsWith('log') && { paint: logPaint }) }),
    },
  },
  live,
} satisfies FeatureView;
