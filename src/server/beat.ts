// Calls something so many times a second, and keeps to that. In Cloudflare's runtime an interval waits its time after the work is done, so the busier a fight was, the slower the world went:
// with 7 ms of work every 50 ms became every 57. Then everybody's steps came in faster than they were taken, and their friends saw them late.

export class Beat {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private due = 0;
  constructor(private readonly every: number, private readonly call: () => void, private readonly now: () => number = Date.now) {}
  get on() { return this.timer !== undefined; }
  start() { if (this.on) return; this.due = this.now() + this.every; this.wait(); }
  stop() { clearTimeout(this.timer); this.timer = undefined; }
  private wait() {
    this.timer = setTimeout(() => {
      // A long pause isn't made up for, or all that was missed would come at once.
      const now = this.now(); this.due = now - this.due > this.every ? now + this.every : this.due + this.every;
      this.wait(); this.call();
    }, Math.max(0, this.due - this.now()));
  }
}
