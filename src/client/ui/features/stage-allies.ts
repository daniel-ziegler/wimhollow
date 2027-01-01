// Who fights beside you at a stage of the game whose address names a group, such as /?stage=camp-frozen&party=damage.4.good.later. The computer plays them, as on the pages for trying fights.
import { query, STAGE } from '../../address';
import type { Group } from '../../allies/roles';
import { alliesTry, groupOf, groupText } from './allies-try';
import { watchFight } from './fight-watch';
import { side, type StartScreen } from './screen';
import './isles.css';

const first = STAGE === null ? null : groupOf(query.get('party'));

export const stageAllies: StartScreen = app => {
  if (!first) return {};
  watchFight(app);
  const bring = (party: Group | null, dress: boolean) => app.ask('testing', { party: party && groupText(party), dress: dress || !party }), group = alliesTry(first, bring), panel = document.createElement('div');
  panel.id = 'stage-allies'; panel.className = 'isles-try'; panel.append(group.element); side().append(panel);
  // Once people can see it, so that nobody fights before. What you wear is on already (alone.ts).
  const wait = window.setInterval(() => { if (document.querySelector('#loading:not(.gone)')) return; clearInterval(wait); if (group.now) app.ask('testing', { party: groupText(group.now) }); }, 100);
  return {};
};
