// Hears what Shift let go, for abilities.ts, which shows it at once and before the server has said so.
import type { ReleaseNews } from '../../../rules/features/release';
import { dashOf } from '../../dash';
import { fightOf } from '../../fight';
import { releaseOf } from '../../release';
import type { StartScreen } from './screen';

export const release: StartScreen = ({ game }) => (!game.gear ? {} : {
  welcome() { releaseOf(game).welcome(); },
  news(news) {
    const m = news as ReleaseNews;
    releaseOf(game).hearFlit(m, performance.now());
    if (m.by !== game.you) return;
    releaseOf(game).hear(m);
    if (m.kind === 'yellow' && m.ms === 0) fightOf(game).hasten(null);
    if (m.kind === 'white' && m.ms === 0) dashOf(game).endFlit();
  },
});
