// Wim says by itself that it gets dark soon, that walls help too, and that the first safe home is done. When is in rules/features/night.ts.
import type { NightNews } from '../../../rules/features/night';
import { companionOf } from '../../companion';
import { wimText } from '../../wim-lines';
import type { StartScreen } from './screen';

export const night: StartScreen = ({ game }) => ({
  news(news) { companionOf(game).say({ text: wimText((news as NightNews).says), needs: [] }); },
});
