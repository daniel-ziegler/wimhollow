// Tells the damage numbers which of them come out of a Simmering Pot, so that they are red (damage.ts). The server says so just before the harm itself.
import type { SimmerNews } from '../../../rules/features/simmer';
import { beatsOf } from './damage';
import type { StartScreen } from './screen';

export const simmer: StartScreen = app => ({
  news(news) { const m = news as SimmerNews; if (m.t === 'beat' && !m.mends) beatsOf(app.game).set(m.who || 'boss', m.much); },
});
