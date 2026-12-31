// Hears whose weapons are of rose quartz (rules/features/rose.ts). client/view/people.ts draws them.
import type { RoseNews } from '../../../rules/features/rose';
import { forgetRoses, hearRoses } from '../../rose';
import type { StartScreen } from './screen';

export const rose: StartScreen = () => ({
  welcome() { forgetRoses(); },
  news(news) { const { who, roses } = news as RoseNews; hearRoses(who, roses); },
});
