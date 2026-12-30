// Whether what an entry of fresh.ts promises is really there: its gear, patches, enemies, friends, waves and food, as the running game has them and not as the page believes. For scripts/lab/opens.mjs.
import { boardOfFeel, comerText, crowdOf, HEARD, type Feel } from '../../../rules/features/feel-try';
import { unpack, type Board } from '../../../rules/patchwork';
import { WEAR_SLOTS } from '../../../rules/items';
import { FOODS } from '../../../rules/food';
import type { Fresh } from '../../fresh';
import { fightOf } from '../../fight';
import { groupOf } from '../../allies/roles';
import type { App } from './screen';

const listed = (all: readonly string[]) => [...all].sort().join(', ') || 'nothing';

export function readiness(app: App, { read, entry, waves }: { read(text: string): Feel | null; entry(): Fresh | null; waves(): boolean }) {
  const fight = fightOf(app.game);
  let board: Board | null = null;
  addEventListener(HEARD, e => { const { feature, news } = (e as CustomEvent<{ feature: string; news: { board?: unknown } }>).detail; if (feature === 'patchwork' && news.board) board = unpack(news.board as Parameters<typeof unpack>[0]); });
  /** What isn't as this entry says, in words. Nothing if all of it is there. */
  return (f: Fresh): string[] => {
    const wrong: string[] = [], same = (what: string, wants: string, has: string) => { if (wants !== has) wrong.push(`${what}: ${has}, not ${wants}`); };
    const feel = read(f.feel), crowd = crowdOf(f.fight);
    if (!feel) return [`its gear can't be read: ${f.feel}`];
    if (!crowd) return [`its enemies can't be read: ${f.fight}`];
    same('entry', f.id, entry()?.id ?? 'none');
    for (const slot of WEAR_SLOTS) if (slot in feel) same(slot, feel[slot as 'weapon'] ?? 'none', app.game.worn[slot] ?? 'none');
    same('on the patchwork', listed(boardOfFeel(feel)!.pieces.map(p => p.item)), listed(board?.pieces.map(p => p.item) ?? []));
    same('waves', String(!!f.waves), String(waves()));
    if (!f.waves) {
      same('enemies', listed(crowd.foes.map(comerText)), listed([...fight.imps.values()].filter(i => i.state !== 'dead').map(({ kind, rank }) => comerText({ kind, rank }))));
      same('giant', crowd.boss ?? 'none', fight.boss?.name ?? 'none');
      same('friends', String(f.party ? groupOf(f.party)!.size - 1 : f.ally ? 2 : 0), String(app.game.people.size - 1));
    }
    if (f.food && !app.game.bar.some(item => item && item in FOODS)) wrong.push('no food in the bar');
    return wrong;
  };
}
