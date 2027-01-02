// For scripts that film a fight of many (scripts/crowds.mjs): where everybody is, in the land and on the screen, so that a script can play along and measure what covers whom.
import { kindOf } from '../../../rules/features/kinds';
import { fightOf } from '../../fight';
import { wayTo } from '../../allies/way';
import { barHeight } from '../../view/features/bar-height';
import type { App } from './screen';

export function watchFight(app: App) {
  const { game } = app, stage = new URLSearchParams(location.search).get('stage')?.replace('camp-', ''), camp = game.land.map.camps?.find(c => c.id === stage), fight = fightOf(game), on = (x: number, y: number, z: number) => { const at = app.onScreen({ x, y, z }); return { x: at.x, y: at.y }; };
  Object.assign(window, { fightWatch: () => {
    const body = (x: number, z: number) => ({ wx: x, wz: z, ...on(x, 0.5, z) }), me = game.drawnAt, boss = fight.boss;
    return {
      /** How much longer than usual friends and enemies are shown behind on this connection, in milliseconds. */
      waits: { all: game.waits, foes: fight.waits },
      /** Where to go first to get around what is in the way: to whoever is nearest, or to the middle of the camp in the address. Only when asked for, because it is slow. */
      way: (to?: { wx: number; wz: number } | null) => { const goal = to ? { x: to.wx, z: to.wz } : camp, go = (near: number) => goal && wayTo(game.land, me, goal, near, 120_000), at = to ? go(1.2) : go(6) ?? go(25); return at ? body(at.x, at.z) : null; },
      /** Enemies in blocks of ice, for the Frozen Five. */
      ices: [...game.land.things.values()].filter(t => /^ice(?!broken)/.test(String(t.state.look))).map(t => body(t.x, t.z)),
      me: body(me.x, me.z), friends: [...game.people.values()].filter(p => p.id !== game.you).map(p => ({ id: p.id, name: p.name, well: p.well, pose: p.pose?.lie ?? 0, ...body(p.shown.x, p.shown.z) })),
      foes: [...fight.imps.values()].filter(i => i.hp > 0 && i.state !== 'dead').map(i => ({ id: i.id, kind: i.kind, state: i.state, hp: i.hp, target: kindOf(i).target, warns: !!i.warns, barred: !!i.barred, raised: i.raised ?? 0, bar: on(i.x, barHeight(i), i.z), ...body(i.x, i.z) })),
      boss: boss && { name: boss.name, resting: boss.resting, ...body(boss.x, boss.z) },
    };
  }, fightFriends: (party: string | null) => app.ask('testing', { party }), fightEnds: () => app.ask('testing', { weak: true }), fightHurts: (hurts: { share: number; dir: number; drips?: boolean }) => app.ask('testing', { hurts }) });
}
