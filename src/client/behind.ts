// How far behind the newest news others are shown. On an even connection that is a fixed short time. Where news comes unevenly, as on busy wifi or a phone,
// it is a little longer, just as long as the latest news needs, so that friends and enemies walk on instead of stopping and jumping.

/** News that is late by less than this is hidden by the usual time already, in milliseconds. */
const FREE = 55;
/** How long one late piece of news counts, and how fast the time grows and shrinks, in milliseconds for each millisecond. Slowly enough that nobody sees it. */
const COUNTS = 14_000, GROWS = 0.3, SHRINKS = 0.04;

export class Behind {
  private latest = 0;
  /** How much longer than usual, in milliseconds. */
  extra = 0;
  /** most: never longer than this. */
  constructor(private readonly most: number) {}
  /** Something came this many milliseconds later than it should have. */
  late(by: number) { if (by > this.latest) this.latest = Math.min(by, this.most + FREE); }
  /** Call once a picture. */
  frame(elapsedMs: number) {
    this.latest *= Math.exp(-elapsedMs / COUNTS);
    const wanted = Math.max(0, this.latest - FREE);
    this.extra += Math.max(-elapsedMs * SHRINKS, Math.min(elapsedMs * GROWS, wanted - this.extra));
  }
  clear() { this.latest = this.extra = 0; }
}
