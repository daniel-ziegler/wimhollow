// "npm run wifi -- --sim": the same without browsers. Four people with the game's own code for what a browser believes, on a clock that goes the same way each time. A minute of fighting takes a few seconds.
import { bossStands } from '../../src/client/boss-bodies';
import { fightOf } from '../../src/client/fight';
import { Game } from '../../src/client/game';
import { DASH, STEP_MS } from '../../src/rules/config';
import type { BossNews } from '../../src/rules/features/bosses';
import { actName, bodiesOf, TOAD, type ToadNews } from '../../src/rules/features/toad';
import { RAM } from '../../src/rules/features/bosses/bellwether';
import { WATCH } from '../../src/rules/features/bosses/knightshift';
import { PANDA } from '../../src/rules/features/bosses/pandragon';
import { MANTIS } from '../../src/rules/features/bosses/seamantis';
import { WORLDS } from '../../src/rules/lands';
import type { ServerMessage } from '../../src/rules/protocol';
import { place, type Line } from './place';

const PICTURE = 1000 / 60;
/** What they do together without enemies: walk side by side, dash as they go, or ride the Spirit Mount. */
const WAYS = ['walk', 'dash', 'ride'];
/** A ride, as client/steed/ride.ts goes: this fast at most, it tells where it is this often, and then it drops its rider. */
const RIDES = { fast: 8.1, tells: 400, lasts: 9000, drops: 450, rests: 2500 };
const SIZES = { bellwether: RAM.radius, seamantis: MANTIS.radius, knightshift: WATCH.radius, snufferer: PANDA.radius };
/** Once that you were put elsewhere, by how much, and how far from the boss. */
export interface Moved { at: number; x: number; z: number; boss: number | null }
export function simulate({ lines, meets, seconds, builds, seed = 7, touch = false }: { lines: Line[]; meets: string; seconds: number; builds: string[]; seed?: number; touch?: boolean }) {
  let now = 1e12, luck = seed * 31 + 5; const random = () => { luck = (luck * 16807) % 2147483647; return luck / 2147483647; };
  const mail: { at: number; n: number; go: () => void }[] = []; let n = 0;
  const post = () => { for (;;) { let first: (typeof mail)[number] | null = null; for (const m of mail) if (m.at <= now && (!first || m.at < first.at || m.at === first.at && m.n < first.n)) first = m; if (!first) return; mail.splice(mail.indexOf(first), 1); first.go(); } };
  const it = place({ now: () => now, later: (ms, go) => { mail.push({ at: now + ms, n: n++, go }); } }, nth => lines[nth % lines.length]!, seed);
  const ends: string[] = [];
  let records = false;
  /** How much each of them got and sent in the recorded time, in letters. */
  const got = lines.map(() => 0), sent = lines.map(() => 0);
  const people = lines.map((_, nth) => {
    let line: ReturnType<typeof it.connect>;
    // Their own clock has nothing to do with the server's.
    const off = 1e12 - 5000 - nth * 777, local = () => now - off, rows: object[] = [];
    const game: Game = new Game(WORLDS.isles, m => { send(m); return true; }, true), fight = fightOf(game);
    line = it.connect(text => { if (records) got[nth] += text.length; const m = JSON.parse(text) as ServerMessage; game.receive(m, local()); if (m.t === 'welcome') fight.welcome(); if (m.t === 'news' && m.feature === 'steed' && 'back' in (m.news as object)) ends.push(`refused ${nth}`); if (m.t === 'news' && m.feature === 'combat') fight.receive(m.news, local()); if (m.t === 'news') stands(m.feature, m.news); }, (code, said) => ends.push(`${code} ${said}`));
    /** What the screens do with a boss: it is in the way, and blows are for it. */
    const stands = (feature: string, news: object) => {
      if (feature === 'toad') { const b = news as ToadNews; if (b.t === 'toad') { const act = actName(b.act); game.land.setBodies('toad', bodiesOf({ x: b.x, z: b.z, act })); fight.boss = act === 'beaten' ? null : { name: 'wartlock', x: b.x, z: b.z, radius: TOAD.radius, resting: false, act }; } }
      if (feature === 'bosses') { const b = news as BossNews; if (b.t === 'boss') { bossStands(game.land, b); fight.boss = b.act === 'beaten' ? null : { name: b.kind, x: b.x, z: b.z, radius: SIZES[b.kind], resting: false, act: b.act }; } }
    };
    // How far the server put you elsewhere than your own steps had, each time.
    const moved: Moved[] = [], own = game as unknown as { correct(x: number, z: number, story: number, ack: number): void }, correct = own.correct.bind(game);
    own.correct = (...said) => { const { x, z } = game.position, many = game.corrections; correct(...said); if (records && game.corrections > many) moved.push({ at: now, x: game.position.x - x, z: game.position.z - z, boss: fight.boss && Math.hypot(fight.boss.x - x, fight.boss.z - z) }); };
    const send = (what: object) => { const text = JSON.stringify(what); if (records) sent[nth] += text.length; line.message(text); };
    send({ t: 'hello', name: ['Ada', 'Ben', 'Cleo', 'Dan'][nth] ?? `Eve${nth}` });
    const far = builds[nth % builds.length] === 'archer' || builds[nth % builds.length] === 'healer' ? 5 : 1.5;
    let way = { dx: 0, dz: 0 }, thinks = 0, stroll = 0, dashed = 0, dashes = 0, heads: number | null = null;
    const mount = { on: false, since: 0, told: -1e9, x: 0, z: 0, off: false }; let centre: { x: number; z: number } | null = null;
    /** Around in a circle, all of them side by side, standing still now and then. */
    const goes = (t: number, me: { x: number; z: number }) => {
      /* Here there is room on all sides. */ centre ??= { x: it.truth.at(-1)!.people[0]![1] + 0.5, z: it.truth.at(-1)!.people[0]![2] - 2 };
      const turn = (now - 1e12) / 1000 * 2.4, r = 2.4 + nth * 0.3, rests = (now - 1e12) % 9000 > 7500;
      if (meets === 'ride') {
        const done = t - mount.since;
        if (!mount.on && done > RIDES.rests) { mount.on = true; mount.off = false; mount.since = t; mount.x = me.x; mount.z = me.z; mount.told = -1e9; heads = Math.atan2(me.x - centre.x, me.z - centre.z); }
        if (mount.on) {
          // It takes a second to be fast, goes around, and stops for a moment on its way.
          const lasts = t - mount.since, still = lasts > 4500 && lasts < 5500, pace = mount.off ? 3 : still ? 0 : RIDES.fast * Math.min(1, (lasts > 5500 ? lasts - 5500 : lasts) / 800), far = pace * PICTURE / 1000;
          const out = Math.hypot(mount.x - centre.x, mount.z - centre.z), to = Math.atan2(centre.x - mount.x, centre.z - mount.z) + (out > 2.6 ? 1.1 : 1.9), off = Math.atan2(Math.sin(to - heads!), Math.cos(to - heads!)); heads! += Math.max(-3.3, Math.min(3.3, off * 6)) * PICTURE / 1000;
          mount.x += Math.sin(heads!) * far; mount.z += Math.cos(heads!) * far;
          if (!mount.off && lasts > RIDES.lasts) { mount.off = true; mount.told = t; send({ t: 'ask', feature: 'steed', ask: { x: mount.x, z: mount.z, way: heads } }); }
          if (mount.off && lasts > RIDES.lasts + RIDES.drops) { mount.on = false; mount.since = t; send({ t: 'ask', feature: 'steed', ask: { off: true, x: mount.x, z: mount.z } }); }
          else if (!mount.off && t - mount.told >= RIDES.tells) { mount.told = t; send({ t: 'ask', feature: 'steed', ask: { x: mount.x, z: mount.z, way: heads } }); }
        }
        way = { dx: 0, dz: 0 }; return;
      }
      const at = { x: centre.x + Math.sin(turn) * r, z: centre.z + Math.cos(turn) * r }, dx = at.x - me.x, dz = at.z - me.z, gap = Math.hypot(dx, dz);
      way = rests || gap < 0.15 ? { dx: 0, dz: 0 } : { dx: dx / gap, dz: dz / gap };
      if (meets === 'dash' && !rests && t - dashed > 4500 + nth * 130) { dashed = t; dashes = 1; }
    };
    return { rows, moved, game, fight, send, ready: () => builds[nth % builds.length] !== 'bare' && send({ t: 'ask', feature: 'testing', ask: { build: builds[nth % builds.length] } }), picture(records: boolean) {
      const t = local(), me = game.position;
      if (records && WAYS.includes(meets)) goes(t, me); else if (records && t > thinks) {
        thinks = t + 120 + random() * 80;
        const foe = [...fight.imps.values()].filter(i => i.hp > 0 && i.state !== 'dead').sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0], at = foe ?? [...it.truth.at(-1)!.bosses].map(b => ({ x: b[1], z: b[2] }))[0];
        if (at) {
          const dx = at.x - me.x, dz = at.z - me.z, gap = Math.hypot(dx, dz) || 1; game.face = touch ? null : Math.atan2(dx, dz);
          // Now and then around them, and never quite still for long, as people do.
          if (random() < 0.12) stroll = random() < 0.5 ? 1 : -1; else if (random() < 0.3) stroll = 0;
          way = gap > far ? { dx: dx / gap, dz: dz / gap } : stroll ? { dx: -dz / gap * stroll, dz: dx / gap * stroll } : { dx: 0, dz: 0 };
          // A dash past them every few seconds, straight through a large one's side.
          if (gap < far + 3 && t - dashed > 5000 + nth * 130) { dashed = t; dashes = 1; const aside = 0.5 * (random() < 0.5 ? 1 : -1); way = { dx: (dx - dz * aside) / gap / 1.12, dz: (dz + dx * aside) / gap / 1.12 }; }
          if (gap < far + 1.5) { fight.want(t, true); const ask = fight.punch(t, at); if (ask) { game.hurry(); send({ t: 'ask', feature: 'combat', ask }); } }
        } else way = { dx: 0, dz: 0 };
      }
      game.advance(t, PICTURE, () => (dashes && dashes <= DASH.steps.length ? { ...way, dash: dashes++ } : way.dx || way.dz ? way : null)); fight.frame(t, PICTURE);
      if (records) rows.push({ at: now, waits: { all: game.waits, foes: fight.waits }, me: mount.on ? [mount.x, mount.z] : [game.drawnAt.x, game.drawnAt.z], friends: [...game.people.values()].filter(p => p.id !== game.you).map(p => [p.id, p.shown.x, p.shown.z, fight.down.has(p.id) ? 1 : 0]), foes: [...fight.imps.values()].filter(i => i.state !== 'dead').map(i => [i.id, i.x, i.z, i.state, i.hp, i.flung ? 1 : 0]), boss: null });
    } };
  });
  let steps = 0; const from = now;
  const run = (ms: number) => { for (const until = now + ms; now < until;) { now += PICTURE; post(); while (now - from >= (steps + 1) * STEP_MS) { steps++; it.step(); } for (const p of people) p.picture(records); } };
  run(500); for (const p of people) p.ready(); run(1500); if (!WAYS.includes(meets)) it.meet(meets); else if (meets === 'ride') it.mount(); it.slow(); run(300); records = true;
  // Others come once these have fallen.
  for (let t = 0; t < seconds; t++) { run(1000); if (!WAYS.includes(meets) && !it.truth.at(-1)!.foes.some(f => f[3] !== 'dead') && !it.truth.at(-1)!.bosses.length) it.meet(meets); }
  return { lines, ids: people.map(p => p.game.you), seen: people.map(p => p.rows), moved: people.map(p => p.moved), truth: it.truth, stops: it.stops, ends, got, sent };
}
