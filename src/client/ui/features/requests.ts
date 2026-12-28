// Hears what Ondalo asks for, for its window (trader.ts) and the Cooking page of the bag. The rules are in rules/features/requests.ts.
import type { RequestsNews } from '../../../rules/features/requests';
import { asks, hearAsks } from '../asks';
import { cookbook } from '../cooking-page';
import type { StartScreen } from './screen';

export const requests: StartScreen = () => ({
  welcome() { asks.now = null; asks.many = 0; asks.heard(); },
  news(news) {
    const it = news as unknown as RequestsNews;
    if ('asked' in it) hearAsks(it); else asks.thank(it.brought);
    asks.heard(); cookbook.heard();
  },
});
