// How evenly the news of a world on the server comes, for the recordings of whoever agreed (play-watch.ts). Frame rates say nothing about that, so an evening with lag and smooth pictures left no trace.
import { STEP_MS } from '../rules/config';
import type { Link } from '../rules/plays';
import type { ClientMessage, ServerMessage } from '../rules/protocol';

/** Lateness is counted in steps of this many milliseconds, and far less finely once it is a lot. */
const FINE = 10, ROUGH = 100;
const stepOf = (ms: number) => (ms < 200 ? Math.floor(ms / FINE) * FINE : Math.min(5000, Math.floor(ms / ROUGH) * ROUGH));

export class LinkWatch {
  /** For each of the world's steps, how much later it came here than its number says. Only differences mean anything. */
  private came: number[] = [];
  private back: number[] = [];
  private sent: { seq: number; at: number }[] = [];
  private shown = 0; private breaks = 0; private puts = 0;

  says(message: ClientMessage, now: number) { if (message.t === 'walk') { this.sent.push({ seq: message.seq, at: now }); if (this.sent.length > 200) this.sent.shift(); } }
  hear(message: ServerMessage, now: number, waits: number) {
    if (message.t === 'welcome') { this.sent = []; if (this.came.length) { this.breaks++; this.came.push(NaN); } return; }
    if (message.t !== 'tick') return;
    this.came.push(now - message.tick * STEP_MS);
    this.shown = Math.max(this.shown, waits);
    while (message.ack !== undefined && this.sent[0] && this.sent[0].seq <= message.ack) this.back.push(now - this.sent.shift()!.at);
  }
  /** corrections: how many there were since the page opened. Null without a server's world. */
  take(corrections: number): Link | null {
    const { came, shown, breaks } = this, put = corrections - this.puts, back = this.back.sort((a, b) => a - b), at = (share: number) => Math.round(back[Math.min(back.length - 1, Math.floor(back.length * share))] ?? 0);
    this.came = []; this.back = []; this.shown = this.breaks = 0; this.puts = corrections;
    if (came.length < 20) return null;
    const late = new Map<number, number>(); let slow = 0;
    // A world that falls behind never makes up for it, while news that only came late is followed by news in time. So each hundred messages are measured against their own quickest step.
    let least: number | null = null;
    for (let i = 0; i < came.length; i += 100) {
      const some = came.slice(i, i + 100).filter(ms => !Number.isNaN(ms)), broke = some.length < Math.min(100, came.length - i);
      if (some.length < 10) continue;
      const quickest = some.reduce((a, b) => Math.min(a, b));
      // After a break it may be another start of the world, whose steps are numbered anew.
      if (broke) { least = null; continue; }
      if (least !== null) slow += Math.max(0, quickest - least);
      least = quickest;
      for (const ms of some) { const step = stepOf(ms - quickest); late.set(step, (late.get(step) ?? 0) + 1); }
    }
    return { late: [...late].sort((a, b) => a[0] - b[0]).slice(0, 40), back: [at(0.5), at(0.95), at(1)], slow: Math.round(slow), shown: Math.round(shown), put, breaks };
  }
}
