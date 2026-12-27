// Concept only: three ways in which Wim's spark shows that it wants to chat. The page picks one with window.__chat = { idea, from, at: [seconds…] }.
import { between as smooth } from '../../../rules/numbers';
import type { Game } from '../../game';
import { RIGHT, UP } from '../ruin/picture';
import { WANTS } from '../spark';

const { sin, cos, exp, PI, max, min } = Math;
type Chat = { idea: number; from: number; at: number[] };
const pull = { x: 0, z: 0, vx: 0, vz: 0, last: -1 };
/** It springs past its goal once and comes to rest. */
const spring = (k: number) => k <= 0 ? 0 : 1 - exp(-k * 6) * cos(k * 9);

export function wants(game: Game, now: number) {
  const chat = (window as unknown as { __chat?: Chat }).__chat, me = game.me?.shown;
  if (!chat || !me) return null;
  const time = now / 1000, t = (now - chat.from) / 1000, start = chat.at.filter(a => a <= t).at(-1), g = start === undefined ? -1 : t - start;
  // Its usual place, up and to the right of you on the screen.
  const home = { x: me.x + RIGHT.x * 1.15, z: me.z + RIGHT.z * 1.15 }, dt = pull.last < 0 ? 0 : min(0.1, time - pull.last);
  if (pull.last < 0) Object.assign(pull, home);
  pull.last = time;
  for (const [a, v] of [['x', 'vx'], ['z', 'vz']] as const) { pull[v] += ((home[a] - pull[a]) * 18 - 8.5 * pull[v]) * dt; pull[a] += pull[v] * dt; }
  let right = 0, up = 0.09 * sin(time * 2.3) + 0.03 * sin(time * 5.1 + 1), wide = 1, high = 1, near = 0;
  WANTS.swell = 1; WANTS.extra = []; WANTS.calm = chat.at.some(a => t > a - 1.4 && t < a + (chat.idea === 2 ? 0 : 3.2));
  const squash = (k: number) => { wide *= 1 + k; high *= 1 - k; };
  if (g >= 0 && chat.idea === 0) {
    // Three drops rise out of it and bounce one after the other, like someone who is typing. Then it swallows them and looks innocent.
    const gone = 3.1;
    for (let i = 0; i < 3; i++) {
      const out = g - 0.15 - i * 0.24, back = smooth(gone + i * 0.05, gone + 0.26 + i * 0.05, g), k = spring(out * 1.1) * (1 - back);
      if (out <= 0 || back >= 1) continue;
      const hop = g > 1.05 && g < gone ? max(0, sin((g - 1.05) * 5.2 - i * 0.95)) ** 2 * 0.17 : 0;
      WANTS.extra.push({ x: (i - 1) * 0.31 * k, y: 0.06 + (0.5 + 0.03 * (i === 1 ? 1 : 0)) * k + hop, r: 0.1 * smooth(0, 0.25, out) * (1 - 0.35 * back), clear: 1, lx: 0, ly: 0.05 * (1 - smooth(0.1, 0.5, out)) + 0.05 * back, away: 0.12 });
      squash(-0.12 * sin(PI * smooth(0, 0.3, out)));
    }
    const gulp = g - gone - 0.22;
    if (gulp > 0) { squash(0.38 * exp(-gulp * 5) * cos(gulp * 15)); right += 0.3 * smooth(0.25, 0.65, gulp) * (1 - smooth(1.3, 2, gulp)); up += 0.1 * sin(PI * smooth(0.25, 0.8, gulp)); }
  } else if (g >= 0 && chat.idea === 1) {
    // It takes a deep breath to say something, holds it, thinks better of it, and lets it all out in a puff.
    const full = smooth(0, 1.05, g), let_go = g - 1.75, held = full * (1 - smooth(0, 0.22, let_go));
    WANTS.swell = 1 + 1.05 * held + 0.05 * held * sin(time * 34) * smooth(0.9, 1.5, g) - 0.3 * smooth(0.05, 0.3, let_go) * (1 - smooth(0.9, 1.7, let_go));
    up += 0.32 * held; squash(0.05 * held);
    if (let_go > 0) {
      for (let i = 0; i < 8; i++) {
        const k = let_go / (1.1 + 0.12 * (i % 4)); if (k >= 1) continue;
        const a = -1.75 + i * 0.5 + 0.12 * sin(i * 7), far = 0.14 + (0.5 + 0.12 * (i % 3)) * (1 - exp(-k * 4.2));
        WANTS.extra.push({ x: sin(a) * far, y: cos(a) * far * 0.8 + 0.1 * k, r: (0.072 - 0.012 * (i % 3)) * (1 - 0.7 * k), clear: 1 - smooth(0.7, 1, k), lx: sin(a) * 0.05 * (1 - k), ly: cos(a) * 0.05 * (1 - k), away: 0.2 + 0.4 * k });
      }
      squash(0.3 * exp(-let_go * 3.5) * sin(let_go * 14)); up -= 0.22 * sin(PI * smooth(0.1, 1.3, let_go));
    }
  } else if (g >= 0 && chat.idea === 2) {
    // It darts around you once, bumps your shoulder twice, and is back in its place as if nothing had happened.
    const loop = smooth(0, 1.15, g), turn = loop * 2 * PI, busy = 1 - smooth(2.35, 2.8, g), bumps = [1.35, 1.85];
    if (g < 1.15) { right += 1.15 * (cos(turn) - 1); near = -0.95 * sin(turn); up += 0.25 * sin(PI * loop); squash(0.12 * sin(PI * loop)); }
    else {
      let hit = 0;
      for (const b of bumps) { const k = (g - b) / 0.4; if (k > 0 && k < 1) hit = max(hit, k < 0.4 ? (k / 0.4) ** 2 : 1 - smooth(0.4, 1, k)); const after = g - b - 0.16; if (after > 0 && after < 0.35) squash(-0.4 * exp(-after * 9) * cos(after * 20)); }
      right -= (0.3 * smooth(1.15, 1.35, g) + 0.52 * hit) * busy; up -= 0.08 * busy;
      right += 0.35 * smooth(2.5, 2.9, g) * (1 - smooth(3.6, 4.3, g)); up += 0.16 * sin(PI * smooth(2.45, 2.95, g));
    }
  }
  const toward = { x: UP.x * -near, z: UP.z * -near };
  return { x: pull.x + RIGHT.x * right + toward.x, y: 1.25 + up, z: pull.z + RIGHT.z * right + toward.z, wide, high };
}
