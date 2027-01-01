// Hears how far the group is with the patches, so that nothing about Tags shows before its step.
import type { StepsNews } from '../../../rules/features/patch-steps';
import { hearLeads } from '../../leads';
import { hearTags } from '../../tags-shown';
import { patchPlan } from '../patch-plan';
import { patchTour } from '../patch-tour';
import type { StartScreen } from './screen';

export const patchLessons: StartScreen = app => {
  patchTour(app);
  if (patchPlan()) return {};
  return { news(news) { const heard = news as unknown as StepsNews; if ('tags' in heard) hearTags(heard.tags); else hearLeads(heard); } };
};
