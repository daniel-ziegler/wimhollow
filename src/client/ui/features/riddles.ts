// Hears what the old spirit has told you (rules/features/riddles.ts). It shows on the second page of its shop, see weapon-maps.ts and ui/riddles.ts.
import type { RiddleNews } from '../../../rules/features/riddles';
import { hearRiddles } from '../../riddles';
import type { StartScreen } from './screen';
import { mapShop } from './weapon-maps';

export const riddles: StartScreen = ({ game }) => ({ news(news) { hearRiddles(game, news as RiddleNews); mapShop.draw(); } });
