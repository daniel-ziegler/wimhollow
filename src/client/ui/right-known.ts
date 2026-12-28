// Whether texts may speak of the right click. Without a pendant there is none and no blocking, so nothing names them before the first one.
// ui/features/abilities.ts says when that is. Pages without a game around them, such as the ones for trying things, show everything.
let known = () => true;
export const tellRightKnown = (asks: () => boolean) => { known = asks; };
export const rightKnown = () => known();
/** Lines about the right click, and about blocking, which is what a shield's does. */
export const aboutRight = (text: string) => /right click|perfect block|^blocks\b/i.test(text);
