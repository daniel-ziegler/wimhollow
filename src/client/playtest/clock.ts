// The server's clock, as this device knows it, so that recordings from several devices share one time.
import { PLAYTEST_PATH, type PlaytestState } from '../../rules/playtest';

export class ServerClock {
  /** What to add to performance.now(). */
  private ahead = Date.now() - performance.now();
  /** How long the answer took that it was set by, which is how far off it may be, twice. */
  private trip = Infinity;
  private at = -Infinity;

  now() { return Math.round(performance.now() + this.ahead); }
  /** An answer came that says what time it was on the server, between these two moments here. */
  heard(server: number, sent: number, came: number) {
    const ahead = server - (sent + came) / 2, trip = came - sent;
    // A quick answer tells it best. An old one is forgotten after a while, and at once when this device slept, because its own clock may stop then.
    if (trip > this.trip && came - this.at < 10 * 60_000 && Math.abs(ahead - this.ahead) < trip + 250) return;
    this.ahead = ahead; this.trip = trip; this.at = came;
  }
}

/** Asks whether a playtest is on. Null when there is no answer. */
export async function askState(clock: ServerClock, key: string | null): Promise<PlaytestState | null> {
  try {
    const sent = performance.now(), answer = await fetch(`${PLAYTEST_PATH}/state${key ? `?key=${encodeURIComponent(key)}` : ''}`, { cache: 'no-store', signal: AbortSignal.timeout(10_000) });
    const came = performance.now();
    if (!answer.ok) return null;
    const state = await answer.json() as PlaytestState;
    clock.heard(state.now, sent, came);
    return state;
  } catch { return null; }
}
