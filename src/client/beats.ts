// Wim says one short thing at a time, so that its words never hide much of the world. This cuts what it says into such beats.

/** Short sentences share a beat up to this many letters. */
const SHARES = 48;

/** What it says, one beat after the other. A longer sentence is a beat of its own. */
export function beatsOf(text: string): string[] {
  const beats: string[] = [];
  for (const sentence of text.split(/(?<=[.!?]) +/)) {
    const last = beats.at(-1);
    if (last !== undefined && last.length + sentence.length < SHARES) beats[beats.length - 1] = `${last} ${sentence}`;
    else beats.push(sentence);
  }
  return beats;
}
/** Each sentence for itself, however short, and one that trails off too. */
export const breathsOf = (text: string): string[] => text.split(/(?<=[.!?…]) +/);
/** In milliseconds: how long it takes to read a beat. brisk: with less time to look for the bubble, for words that follow closely. */
export const reading = (beat: string, brisk = false) => (brisk ? 1000 : 1900) + beat.length * (brisk ? 50 : 60);
