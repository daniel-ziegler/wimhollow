// The nutshell around whoever ate a Nutshell Pie: three curved pieces that circle them. A hit breaks it to pieces, and it grows back. See rules/features/shell.ts.
import * as THREE from 'three';
import type { ShellNews } from '../../../rules/features/shell';
import { clamp } from '../../../rules/numbers';
import { buffsOf } from '../../fed';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { Batch } from '../ink';
import { heightAt } from '../mountain/ground';
import { soft, times } from '../soft';
import { Bits } from './bits';
import type { FeatureView, Scene } from './scene';

/** In how many pieces it comes, how far from someone they are and how high, in tiles, how long one round takes, and how long it grows and breaks, in milliseconds. */
const MANY = 3, RING = 0.56, HIGH = 0.52, ROUND = 7000, GROWS = 700, BREAKS = 420;
const CHIPS = [0xa9683c, 0xd99a5a, 0xf6cf8f];

/** One piece, like part of a walnut's shell. Its middle is at 0 and it bulges along +z. */
function piece() {
  const wide = 0.98, tall = 1.25, curve = new THREE.SphereGeometry(1, 16, 14, Math.PI / 2 - wide / 2, wide, Math.PI / 2 - tall / 2, tall), inside = curve.clone().scale(0.88, 0.94, 0.88);
  // Seen from both sides, with a thick edge around it.
  const flip = inside.getIndex()!; for (let i = 0; i < flip.count; i += 3) { const a = flip.getX(i); flip.setX(i, flip.getX(i + 1)); flip.setX(i + 1, a); }
  inside.computeVertexNormals();
  const rim = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 28 }, (_, i) => {
    const a = i / 28 * Math.PI * 2, corner = (v: number) => Math.sign(v) * Math.abs(v) ** 0.45, phi = corner(Math.sin(a)) * wide / 2, up = corner(Math.cos(a)) * tall / 2;
    return new THREE.Vector3(Math.sin(phi) * Math.cos(up) * 0.95, Math.sin(up) * 0.97, Math.cos(phi) * Math.cos(up) * 0.95);
  }), true), 56, 0.055, 8);
  const ridges = (c: Parameters<NonNullable<Parameters<typeof soft>[2]>>[0]) => times(c, 0.9 + 0.16 * Math.sin(Math.atan2(c.p.x, c.p.z) * 19 + Math.sin(c.p.y * 7) * 1.3));
  return [soft(curve, [0x8a5232, 0xd08d50, 0xf4c886], ridges), soft(inside, [0x9a6a44, 0xe6bd86, 0xffe6bd]), soft(rim, [0x7a452c, 0xb87443, 0xe8b073])].map(g => g.scale(0.52, 0.47, 0.52).translate(0, 0, -0.52));
}

interface State { /** When it is whole again, and when it broke. */ whole: number; broke: number }
function live(game: Game): Scene {
  const group = new THREE.Group(), parts = piece().map(shape => new Batch(shape)), bits = new Bits(), states = new Map<number, State>();
  group.add(...parts.map(p => p.group), bits.mesh);
  let before = 0;
  return {
    group, grounded: true, early: true,
    welcome() { states.clear(); },
    news(news) {
      const { by, back, broke } = news as unknown as ShellNews, now = performance.now(), who = game.people.get(by)?.shown;
      states.set(by, { whole: now + back, broke: broke ? now : states.get(by)?.broke ?? -Infinity });
      if (!broke || !who) return;
      bits.throw('chip', 22, who.x, who.z, 0, Math.PI, 3.4, CHIPS, heightAt(who.x, who.z) + 0.65, 0.4);
      fightOf(game).struck(by, who.x, who.z, 0, true, false);
    },
    frame(now) {
      const places: THREE.Matrix4[] = [];
      for (const { id, shown } of game.people.values()) {
        if (!buffsOf(game, id).shell) { states.delete(id); continue; }
        const { whole, broke } = states.get(id) ?? { whole: 0, broke: -Infinity }, falls = (now - broke) / BREAKS, grown = clamp((now - whole + GROWS) / GROWS);
        const size = falls < 1 ? 1 - falls ** 2 : grown === 1 ? 1 : 1 - (1 - grown) ** 3 * (1 - 1.7 * grown), out = falls < 1 ? 1 - (1 - falls) ** 2 : 0;
        if (size <= 0.01) continue;
        const y = heightAt(shown.x, shown.z) + HIGH + 0.03 * Math.sin(now / 600);
        for (let i = 0; i < MANY; i++) {
          const a = now / ROUND * Math.PI * 2 + i / MANY * Math.PI * 2, far = RING + out * 0.75;
          places.push(new THREE.Matrix4().compose(new THREE.Vector3(shown.x + Math.sin(a) * far, y + out * 0.35 - out ** 2 * 0.5, shown.z + Math.cos(a) * far), new THREE.Quaternion().setFromEuler(new THREE.Euler(out * 2.2, a, out * (i - 1), 'YXZ')), new THREE.Vector3(size, size, size)));
        }
      }
      for (const part of parts) part.place(places);
      bits.frame(Math.min(100, now - before) / 1000); before = now;
    },
  };
}
export const shell = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
