// What a page for trying things has set just now, such as the gear and sliders of ?test=feel. It goes along with every comment, and its link opens the same again.
export interface Setup { /** From the first / on. */ link: string; [what: string]: unknown }
let now: (() => Setup) | null = null;
/** For a page with settings of its own: hand over a function that says what they are. */
export const describeSetup = (tell: () => Setup) => { now = tell; };
export const setupNow = (): Setup | null => now?.() ?? null;
