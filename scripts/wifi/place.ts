// The room of ?test=together for "npm run wifi", with connections that are as slow and uneven as one asks for. It writes down where everybody really was.
import { Together } from '../../src/client/allies/together';
import { keepIn, Rows } from '../../src/client/solo/keep';
import type { Adventure } from '../../src/rules/adventure';
import { middleOf } from '../../src/rules/daytime';
import { bossesOf, callBoss, sendBossesOff } from '../../src/rules/features/bosses';
import { heal, healthOf, impsIn, isDown, removeImp, spawnFoe } from '../../src/rules/features/combat';
import { comerOf } from '../../src/rules/features/feel-try';
import { grudgesOf } from '../../src/rules/features/grudges';
import { endToad, toadOf, wakeToad } from '../../src/rules/features/toad';
import { LANDS, WORLDS } from '../../src/rules/lands';
import { giveSteed } from '../../src/rules/features/steed';
import { Room } from '../../src/server/room';

/** Each way, in milliseconds: always so long, up to so much more by chance, and every so often (from, to) nothing comes for a while (from, to) and then all of it at once. */
export const LINES = {
  none: { base: 0, more: 0, every: null, stops: null },
  normal: { base: 15, more: 12, every: [4000, 9000], stops: [30, 70] },
  hiccups: { base: 20, more: 15, every: [3000, 8000], stops: [90, 160] },
  bad: { base: 45, more: 55, every: [1500, 4000], stops: [120, 380] },
  drops: { base: 20, more: 15, every: [5000, 8000], stops: [600, 1600] },
} as const;
export type Line = keyof typeof LINES;
export interface Truth { at: number; people: [id: number, x: number, z: number, down: number][]; foes: [id: number, x: number, z: number, state: string, hp: number][]; bosses: [kind: string, x: number, z: number, act: string, health: number][] }
export interface Clock { now(): number; later(ms: number, go: () => void): void }

export function place({ now, later }: Clock, lineOf: (nth: number) => Line, seed: number) {
  let luck = seed; const random = () => { luck = (luck * 16807) % 2147483647; return luck / 2147483647; }, mix = ([a, b]: readonly [number, number]) => a + random() * (b - a);
  let adventure!: Adventure, nth = 0, slow = false;
  const { save, wild, adventure: kept } = keepIn(new Rows(), WORLDS.isles), truth: Truth[] = [], stops: { nth: number; way: string; from: number; to: number }[] = [];
  const room = new Room(LANDS[WORLDS.isles](), save, now, wild, { save: kept, testing: true, gear: true, random, moment: () => middleOf('day'), failed: (what: string, error: unknown) => console.error(`Error in ${what}`, error),
    together: (world, a, tell) => { adventure = a; return new Together(world, a, tell); } });
  const people = () => [...adventure.players.values()];
  return {
    truth, stops, people,
    /** Until now every connection was quick, so that all came in at the same time. */
    slow() { slow = true; },
    connect(send: (text: string) => void, close: (code: number, said: string) => void) {
      const mine = nth++, { base, more, every, stops: long } = LINES[lineOf(mine)];
      // What is sent on one connection arrives in the order in which it was sent.
      const way = (name: string) => {
        let last = 0, next: number | null = null, until = 0;
        return (go: () => void) => {
          const at = now();
          if (!slow) { later(Math.max(0, last - at), go); return; }
          if (every) { next ??= at + mix(every); while (at >= next) { until = next + mix(long!); stops.push({ nth: mine, way: name, from: next, to: until }); next = until + mix(every); } }
          last = Math.max(last, until, at + base + random() ** 2 * more);
          later(last - at, go);
        };
      };
      const down = way('down'), up = way('up'), guest = room.connect({ send: text => down(() => send(text)), close: (code, said) => down(() => close(code, said)) });
      return { message: (text: string) => up(() => guest.message(text)), closed: () => guest.closed() };
    },
    step() {
      room.step(); const toad = toadOf(adventure);
      truth.push({ at: now(), people: people().map(p => [p.id, p.x, p.z, isDown(adventure, p) ? 1 : 0]), foes: [...impsIn(adventure).values()].map(i => [i.id, i.x, i.z, i.state, i.hp]), bosses: [...bossesOf(adventure).map((b): Truth['bosses'][number] => [b.kind, b.x, b.z, b.act, b.health]), ...(toad ? [['wartlock', toad.x, toad.z, toad.act, toad.health] as Truth['bosses'][number]] : [])] });
    },
    /** Everybody gets a Spirit Mount. */
    mount() { for (const p of people()) giveSteed(adventure, p); },
    /** Everybody else goes, and these come. */
    meet(text: string) {
      for (const imp of [...impsIn(adventure).values()]) removeImp(adventure, imp);
      endToad(adventure); sendBossesOff(adventure);
      const all = people(), { x, z } = all[0]!;
      for (const p of all) { const { health, most } = healthOf(adventure, p); if (health < most) heal(adventure, p, most - health); }
      for (const part of text.split(',')) {
        const [name = '', many = '1'] = part.split('*'), comer = comerOf(name);
        if (!comer) { if (name === 'wartlock') wakeToad(adventure, { x: x - 4, z: z - 4 }, true); else callBoss(adventure, name as never, { x: x - 4, z: z - 4 }); continue; }
        for (let i = 0; i < Number(many); i++) {
          const a = random() * 6.283, far = 4 + random() * 2, foe = spawnFoe(adventure, comer.kind, x + Math.sin(a) * far, z + Math.cos(a) * far, null, comer.rank), at = all[i % all.length]!;
          if (foe) { foe.hitBy.add(adventure.key(at)); foe.target = at.id; grudgesOf(adventure).add(at, foe.id, 1); }
        }
      }
    },
  };
}
