// What a page for trying things has set just now, such as the gear and sliders of ?test=feel. It goes along with every comment, and its link opens the same again.
export interface Setup { /** From the first / on. */ link: string; [what: string]: unknown }
let now: (() => Setup) | null = null;
let sends: ((text: string) => Promise<boolean>) | null = null;
/** For notes.ts: how a setup reaches Claude. */
export const onSendSetup = (send: (text: string) => Promise<boolean>) => { sends = send; };
/** Sends what is set right now to Claude, as a comment of its own with a picture. Whether it arrived. */
export const sendSetup = async (text: string) => await sends?.(text) ?? false;
/** Whether comments can be sent from here at all. */
export const canSend = () => sends !== null;
/** On a test copy without a family code, whose server takes nothing: what would be sent is copied instead, for the chat with Claude. */
let copies = false;
const learned: (() => void)[] = [];
export const copyInstead = () => { if (copies) return; copies = true; for (const tell of learned) tell(); };
export const copiesInstead = () => copies;
export const onCopyInstead = (tell: () => void) => { learned.push(tell); };
/** For a page with settings of its own: hand over a function that says what they are. */
export const describeSetup = (tell: () => Setup) => { now = tell; };
/** Whether this page has any, without working out what they are, which takes a while. */
export const hasSetup = () => now !== null;
export const setupNow = (): Setup | null => now?.() ?? null;
