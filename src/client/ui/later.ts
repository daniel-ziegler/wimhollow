// What the rules tell somebody at the top of the screen and isn't about the fight that they are in. On phones such a tip lay over the middle of a boss fight.
// It comes once the fight has been over for a moment. If one begins while it shows, it goes, and comes again afterwards unless most of it was read.
// Answers to what somebody just did ("There's no room here") and whatever is about the fight itself show at once, as before.

/** A piece of each message that can wait. A new tip that the rules send with `say` gets a line here. tests/later.test.ts looks whether the rules still say them. */
export const CAN_WAIT = ['There is a waystone nearby.', 'Resting heals you slowly.', ' taught you its own trick: ', ' for you: '];
/** In milliseconds: how long it has to be calm first. */
const CALM = 1500;
const canWait = (text: string) => CAN_WAIT.some(piece => text.includes(piece));

export class Later {
  private readonly waiting: string[] = [];
  private shown: { text: string; since: number; until: number } | null = null;
  private calmSince: number | null = null;

  /** stays: for how long a message shows. */
  constructor(private readonly say: (text: string) => void, private readonly unsay: (text: string) => void, private readonly stays: (text: string) => number) {}

  /** Whether it was kept for later. If not, show it now. */
  keep(text: string): boolean {
    if (!canWait(text)) return false;
    if (!this.waiting.includes(text)) this.waiting.push(text);
    return true;
  }

  /** Call it for every picture. free: nothing else stands where messages do. */
  frame(now: number, inFight: () => boolean, free: () => boolean) {
    const { shown } = this;
    if (!shown && !this.waiting.length) return;
    const fights = inFight();
    if (shown && now >= shown.until) this.shown = null;
    else if (shown && fights) {
      this.unsay(shown.text); this.shown = null;
      if (now - shown.since < (shown.until - shown.since) / 2) this.waiting.unshift(shown.text);
    }
    if (fights || !this.waiting.length) { this.calmSince = null; return; }
    this.calmSince ??= now;
    if (this.shown || now - this.calmSince < CALM || !free()) return;
    const text = this.waiting.shift()!;
    this.shown = { text, since: now, until: now + this.stays(text) };
    this.say(text);
  }
}
