// For scripts that film a fight of many (scripts/crowds.mjs): where everybody is, in the land and on the screen, so that a script can play along and measure what covers whom.
import { kindOf } from '../../../rules/features/kinds';
import { fightOf } from '../../fight';
import { barHeight } from '../../view/features/bar-height';
import type { App } from './screen';

export function watchFight(app: App) {
  const { game } = app, fight = fightOf(game), on = (x: number, y: number, z: number) => { const at = app.onScreen({ x, y, z }); return { x: at.x, y: at.y }; };
  Object.assign(window, { fightWatch: () => {
    const body = (x: number, z: number) => ({ wx: x, wz: z, ...on(x, 0.5, z) }), me = game.drawnAt, boss = fight.boss;
    return {
      me: body(me.x, me.z), friends: [...game.people.values()].filter(p => p.id !== game.you).map(p => ({ id: p.id, name: p.name, ...body(p.shown.x, p.shown.z) })),
      foes: [...fight.imps.values()].filter(i => i.hp > 0 && i.state !== 'dead').map(i => ({ id: i.id, kind: i.kind, state: i.state, hp: i.hp, target: kindOf(i).target, warns: !!i.warns, barred: !!i.barred, raised: i.raised ?? 0, bar: on(i.x, barHeight(i), i.z), ...body(i.x, i.z) })),
      boss: boss && { name: boss.name, resting: boss.resting, ...body(boss.x, boss.z) },
    };
  } });
}
