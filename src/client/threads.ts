// How many Golden Threads you have used, as the rules last told this browser. The rules are in rules/features/golden-thread.ts.
import { THREAD } from '../rules/golden-thread';

let used = 0;
export const hearThreads = (n: number) => { used = n; };
export const threadsUsed = (): number => used;
export const canThread = (): boolean => THREAD.on && used < THREAD.most;
/** "+4%", for so many of them. */
export const threadsGive = (n = used): string => `+${Math.round(THREAD.each * n * 100)}%`;
