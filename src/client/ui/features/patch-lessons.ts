// Hears how far the group is with the patches, so that nothing about Tags shows before its step.
import type { StepsNews } from '../../../rules/features/patch-steps';
import { hearTags } from '../../tags-shown';
import type { StartScreen } from './screen';

export const patchLessons: StartScreen = () => ({ news(news) { hearTags((news as unknown as StepsNews).tags); } });
