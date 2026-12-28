// Why the connection to the world broke, kept in this browser, also after the page loads again. The report of F2 ends with it, so nobody needs the server's logs to tell a restart from a bad network.
const KEPT = 'dropped', LAST = 12;

export interface Drop {
  /** When, in milliseconds since 1970, and in which version of the page. */ at: number; build: string;
  /** What the browser said: 1006 is a break without a goodbye, as when the server restarts or the network is gone. 0: the page gave up by itself. */ code: number; said: string;
  /** How long it had been open, in seconds, or null if it never opened. */ open: number | null;
  /** Whether the browser had a network, and whether the page was in sight. */ online: boolean; seen: boolean;
  /** How long until the world answered again, in seconds, and how many tries that took. */ back?: number; tries?: number;
}
function drops(): Drop[] { try { const kept: unknown = JSON.parse(localStorage.getItem(KEPT) ?? '[]'); return Array.isArray(kept) ? kept as Drop[] : []; } catch { return []; } }
function keep(all: Drop[]) { try { localStorage.setItem(KEPT, JSON.stringify(all.slice(-LAST))); } catch { /* private browsing */ } }

/** The front door gave no answer when somebody wanted to come in. */
export function noAnswer(said: string) { keep([...drops(), { at: Date.now(), build: __BUILD__.slice(0, 7), code: 0, said, open: null, online: navigator.onLine, seen: !document.hidden }]); }

/** Follows one connection from break to break. */
export class Drops {
  private since: { at: number; tries: number } | null = null;
  /** Tries that fail while it is already broken only count. openFor: in milliseconds, or null if it never opened. */
  broke(code: number, said: string, openFor: number | null) {
    if (this.since) { this.since.tries++; return; }
    this.since = { at: Date.now(), tries: 1 };
    keep([...drops(), { at: this.since.at, build: __BUILD__.slice(0, 7), code, said, open: openFor === null ? null : Math.round(openFor / 1000), online: navigator.onLine, seen: !document.hidden }]);
  }
  /** The world answered. */
  back() {
    const { since } = this;
    this.since = null;
    if (since) keep(drops().map(d => (d.at === since.at ? { ...d, back: Math.round((Date.now() - since.at) / 100) / 10, tries: since.tries } : d)));
  }
}

/** For the report. */
export function lastDrops(): string[] {
  const all = drops();
  return all.length ? ['Lost connections, newest last:', ...all.map(d => `${new Date(d.at).toISOString()} version ${d.build}: code ${d.code}${d.said && ` "${d.said}"`}, ${d.open === null ? 'never opened' : `after ${d.open} s`}${d.online ? '' : ', no network'}${d.seen ? '' : ', page out of sight'}, ${d.back === undefined ? 'never came back on that page' : `back after ${d.back} s and ${d.tries} ${d.tries === 1 ? 'try' : 'tries'}`}`)] : [];
}
