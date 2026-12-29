// Whether Tags are shown yet: from the step of the patches on that is about collecting them, see rules/features/patch-steps.ts. Their small bonuses count before that too.
// Pages for trying hear nothing about it, so they always show them.
let shown = true;
export const hearTags = (on: boolean) => { shown = on; };
export const tagsShown = () => shown;
