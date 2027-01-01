// "npm run wifi -- --sim": the same without browsers. Four people with the game's own code for what a browser believes, on a clock that goes the same way each time. A minute of fighting takes a few seconds.
import { fightOf } from '../../src/client/fight';
import { Game } from '../../src/client/game';
import { STEP_MS } from '../../src/rules/config';
import { WORLDS } from '../../src/rules/lands';
import type { ServerMessage } from '../../src/rules/protocol';
import { place, type Line } from './place';

const PICTURE = 1000 / 60;
export function simulate({ lines, meets, seconds, builds, seed = 7, touch = false }: { lines: Line[]; meets: string; seconds: number; builds: string[]; seed?: number; touch?: boolean }) {
  let now = 1e12, luck = seed * 31 + 5; const random = () => { luck = (luck * 16807) % 2147483647; return luck / 2147483647; };
  const mail: { at: number; n: number; go: () => void }[] = []; let n = 0;
  const post = () => { for (;;) { let first: (typeof mail)[number] | null = null; for (const m of mail) if (m.at <= now && (!first || m.at < first.at || m.at === first.at && m.n < first.n)) first = m; if (!first) return; mail.splice(mail.indexOf(first), 1); first.go(); } };
  const it = place({ now: () => now, later: (ms, go) => { mail.push({ at: now + ms, n: n++, go }); } }, nth => lines[nth % lines.length]!, seed);
  const ends: string[] = [];
  const people = lines.map((_, nth) => {
    let line: ReturnType<typeof it.connect>;
    // Their own clock has nothing to do with the server's.
    const off = 1e12 - 5000 - nth * 777, local = () => now - off, rows: object[] = [];
    const game: Game = new Game(WORLDS.isles, m => { line.message(JSON.stringify(m)); return true; }, true), fight = fightOf(game);
    line = it.connect(text => { const m = JSON.parse(text) as ServerMessage; game.receive(m, local()); if (m.t === 'welcome') fight.welcome(); if (m.t === 'news' && m.feature === 'combat') fight.receive(m.news, local()); }, (code, said) => ends.push(`${code} ${said}`));
    const send = (what: object) => line.message(JSON.stringify(what));
    send({ t: 'hello', name: ['Ada', 'Ben', 'Cleo', 'Dan'][nth] });
    const far = builds[nth % builds.length] === 'archer' || builds[nth % builds.length] === 'healer' ? 5 : 1.5;
    let way = { dx: 0, dz: 0 }, thinks = 0, stroll = 0;
    return { rows, game, fight, send, ready: () => builds[nth % builds.length] !== 'bare' && send({ t: 'ask', feature: 'testing', ask: { build: builds[nth % builds.length] } }), picture(records: boolean) {
      const t = local(), me = game.position;
      if (records && t > thinks) {
        thinks = t + 120 + random() * 80;
        const foe = [...fight.imps.values()].filter(i => i.hp > 0 && i.state !== 'dead').sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0], at = foe ?? [...it.truth.at(-1)!.bosses].map(b => ({ x: b[1], z: b[2] }))[0];
        if (at) {
          const dx = at.x - me.x, dz = at.z - me.z, gap = Math.hypot(dx, dz) || 1; game.face = touch ? null : Math.atan2(dx, dz);
          // Now and then around them, and never quite still for long, as people do.
          if (random() < 0.12) stroll = random() < 0.5 ? 1 : -1; else if (random() < 0.3) stroll = 0;
          way = gap > far ? { dx: dx / gap, dz: dz / gap } : stroll ? { dx: -dz / gap * stroll, dz: dx / gap * stroll } : { dx: 0, dz: 0 };
          if (gap < far + 1.5) { fight.want(t, true); const ask = fight.punch(t, at); if (ask) { game.hurry(); send({ t: 'ask', feature: 'combat', ask }); } }
        } else way = { dx: 0, dz: 0 };
      }
      game.advance(t, PICTURE, () => (way.dx || way.dz ? way : null)); fight.frame(t, PICTURE);
      if (records) rows.push({ at: now, waits: { all: game.waits, foes: fight.waits }, me: [game.drawnAt.x, game.drawnAt.z], friends: [...game.people.values()].filter(p => p.id !== game.you).map(p => [p.id, p.shown.x, p.shown.z, fight.down.has(p.id) ? 1 : 0]), foes: [...fight.imps.values()].filter(i => i.state !== 'dead').map(i => [i.id, i.x, i.z, i.state, i.hp, i.flung ? 1 : 0]), boss: null });
    } };
  });
  let steps = 0, records = false; const from = now;
  const run = (ms: number) => { for (const until = now + ms; now < until;) { now += PICTURE; post(); while (now - from >= (steps + 1) * STEP_MS) { steps++; it.step(); } for (const p of people) p.picture(records); } };
  run(500); for (const p of people) p.ready(); run(1500); it.meet(meets); it.slow(); run(300); records = true;
  // Others come once these have fallen.
  for (let t = 0; t < seconds; t++) { run(1000); if (!it.truth.at(-1)!.foes.some(f => f[3] !== 'dead') && !it.truth.at(-1)!.bosses.length) it.meet(meets); }
  return { lines, ids: people.map(p => p.game.you), seen: people.map(p => p.rows), truth: it.truth, stops: it.stops, ends };
}
