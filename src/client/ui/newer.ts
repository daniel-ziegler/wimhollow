// On a page with settings of its own (setup.ts), such as ?test=feel: a small line at the top as soon as a newer version is online, with what is new and a button that loads it.
// Everything that was set comes back. In a calm moment it loads by itself, unless somebody switched that off, and then says what came. It asks no server that needs the family code.
// Below that it offers the entries of client/fresh.ts, or on ?test=craft of fresh-craft.ts, the newest one always and the earlier ones in a list, and asks how the open one feels (to-test.ts).
import type { Fight } from '../fight';
import { TRY } from '../address';
import { FRESH, tryFresh } from '../fresh';
import { FRESH_CRAFT, tryCraft } from '../fresh-craft';
import { fetchPage, reloadBehindPicture } from '../still';
import { answered, onAnswered } from './answered';
import { kept } from './pane';
import { setupNow } from './setup';
import { sidesOn } from './sides';
import './newer.css';

const ASKS_MS = 15_000, TICK_MS = 1000, READS_MS = 8000, CALM_MS = 10_000, BETWEEN_MS = 120_000, SAYS_MS = 15_000;
const ITSELF = 'loads-itself', LAST = 'loaded-itself', CAME = 'came-with', REMEMBERS = 200;
/** Each page offers its own list, and remembers what was tried from it. */
const CRAFT = TRY.includes('show=craft'), NEW: readonly { id: string; name: string; old?: true }[] = CRAFT ? FRESH_CRAFT : FRESH, SEEN = CRAFT ? 'craft-hidden' : 'feel-hidden';
interface Version { build: string; made: number; pull: { title: string } | null; fresh?: { id: string; name: string }[]; craft?: { id: string; name: string }[] }
interface Around { fight: Fight; you(): number; at(): { x: number; z: number }; /** Whether nothing is open that a reload would take away. */ free(): boolean; /** What somebody commented on and what this version may answer. */ answers(made: number): string[] }

export class Newer {
  /** Where the question about an open entry goes. */
  readonly asks = document.createElement('div');
  private readonly box = document.createElement('section');
  private readonly line = document.createElement('div');
  private readonly label = document.createElement('label');
  private readonly news = document.createElement('div');
  private readonly list = document.createElement('div');
  private readonly text = document.createElement('p');
  private readonly button = document.createElement('button');
  private open = false;
  /** How much longer it says what came with this version. */
  private says = 0;
  private version: Version | null = null;
  private since = 0;
  private asked = -ASKS_MS;
  private busy = 0;
  private health = 0;
  private go = false;
  private loading = false;

  constructor(private readonly around: Around) {
    const { box, line, text, button, label, news, list, asks } = this, itself = document.createElement('input');
    box.id = 'newer'; line.className = 'line'; line.hidden = true; line.setAttribute('role', 'status'); news.className = 'line news'; news.hidden = true; list.className = 'list'; list.hidden = true; asks.className = 'asks';
    button.type = 'button'; button.textContent = 'Load it'; button.addEventListener('click', () => void this.load());
    itself.type = 'checkbox'; itself.checked = this.itself; itself.addEventListener('change', () => { kept.write(ITSELF, itself.checked); itself.blur(); });
    label.title = 'Load new versions by themselves once you do nothing for ten seconds'; label.append(itself, 'By itself when I pause');
    line.append(text, button, label); box.append(line, asks, news, list); document.body.append(box);
    box.addEventListener('pointerdown', e => e.stopPropagation());
    const came = sessionStorage.getItem(CAME); sessionStorage.removeItem(CAME);
    if (came) { text.textContent = `Updated. ${came}`; text.title = text.textContent; this.says = SAYS_MS; button.hidden = label.hidden = true; line.hidden = false; this.shine(); }
    if (sidesOn()) { onAnswered(() => this.offer()); this.offer(); }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.asked = -ASKS_MS; });
    for (const type of ['pointerdown', 'pointermove', 'wheel', 'keydown', 'keyup', 'input', 'touchmove'] as const) addEventListener(type, () => { this.busy = performance.now(); }, { capture: true, passive: true });
    window.setInterval(() => this.tick(), TICK_MS);
  }
  private get itself() { return kept.read<boolean>(ITSELF) ?? true; }

  private shine() { this.box.classList.remove('shines'); void this.box.offsetWidth; this.box.classList.add('shines'); }

  private seen(...ids: string[]) { kept.write(SEEN, [...new Set([...kept.read<string[]>(SEEN) ?? [], ...ids])].slice(-REMEMBERS)); this.offer(); }
  /** The newest thing to try stays here, also once it was tried. The list below it has everything from before, with a mark on what this browser has tried. */
  private offer() {
    const { news, list } = this, seen = kept.read<string[]>(SEEN) ?? [], tried = (id: string) => seen.includes(id) || answered(id), [first, ...rest] = NEW;
    const press = (label: string, title: string, act: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.title = title; b.setAttribute('aria-label', title); b.addEventListener('click', () => { b.blur(); act(); }); return b; };
    const attempt = (id: string) => () => { this.open = false; this.seen(id); (CRAFT ? tryCraft : tryFresh)(id); };
    const named = (f: { id: string; name: string }, before = '') => { const p = document.createElement('p'); p.textContent = `${before}${f.name}`; p.title = f.name; return p; };
    news.hidden = !first; news.replaceChildren(); list.replaceChildren();
    if (!first) { list.hidden = true; return; }
    news.append(named(first, tried(first.id) ? '' : 'New: '), press('Try it', `Try “${first.name}”`, attempt(first.id)));
    if (rest.length) {
      const left = rest.filter(f => !f.old && !tried(f.id)).length, more = press('', this.open ? 'Close the list' : `Show earlier things to try${left ? `, ${left} of them new to you` : ''}`, () => { this.open = !this.open; this.offer(); });
      more.className = 'more'; more.setAttribute('aria-expanded', String(this.open)); more.append(...(left ? [`${left}`] : []), document.createElement('i')); news.append(more);
    }
    list.hidden = !this.open || !rest.length;
    for (const f of rest) { const row = document.createElement('div'); row.className = f.old || tried(f.id) ? 'line tried' : 'line'; row.append(named(f), press('Try it', `Try “${f.name}”`, attempt(f.id))); list.append(row); }
  }

  private tick() {
    const now = performance.now(), { fight } = this.around;
    // Swinging, or being hit.
    if (fight.swings.has(this.around.you()) || fight.health < this.health) this.busy = now;
    this.health = fight.health;
    if (this.says && !document.hidden && (this.says -= TICK_MS) <= 0) { this.says = 0; if (!this.version) this.line.hidden = true; }
    if (now - this.asked > ASKS_MS) { this.asked = now; void this.ask(); }
    if (!this.version || this.loading || !this.itself || !this.around.free()) return;
    // Everyone gets to read what is new first. Several versions in a row don't load one after the other.
    if (document.hidden || (now - this.since > READS_MS && now - this.busy > CALM_MS)) if (Date.now() - (Number(sessionStorage.getItem(LAST)) || 0) > BETWEEN_MS) void this.load(true);
  }
  private async ask() {
    if (!setupNow()) return;
    try {
      const version = await (await fetch('/version.json', { cache: 'no-store' })).json() as Version;
      if (!(version.made > __MADE__) || version.build === __BUILD__ || version.build === this.version?.build) return;
      if (!this.version) this.since = performance.now();
      this.version = version;
      const known = new Set(NEW.map(f => f.id)), fresh = ((CRAFT ? version.craft : version.fresh) ?? []).filter(f => !known.has(f.id)).map(f => f.name), what = [...this.around.answers(version.made).map(t => `your comment “${t}”`), ...fresh];
      this.text.textContent = what.length ? `Ready: ${what.slice(0, 2).join(', ')}${what.length > 2 ? ` and ${what.length - 2} more` : ''}` : `New version: ${version.pull?.title ?? 'small changes'}`;
      this.text.title = this.text.textContent;
      this.line.hidden = this.button.hidden = this.label.hidden = false; this.shine();
    } catch { /* the next time */ }
  }
  /** The new page is fetched first, so that the old one never comes back. */
  private async load(alone = false) {
    if (this.loading || !this.version) return;
    this.loading = true; this.button.textContent = 'Loading…';
    let there = false;
    for (let tries = 0; tries < 5 && !there; tries++) { if (tries) await new Promise(done => setTimeout(done, 1500)); there = await fetchPage(this.version.build); }
    // Somebody may have begun to play or write meanwhile.
    if (there && !(alone && !document.hidden && (performance.now() - this.busy < CALM_MS || !this.around.free()))) {
      sessionStorage.setItem(LAST, `${Date.now()}`);
      sessionStorage.setItem(CAME, this.text.textContent!.replace(/^Ready: /, 'It has: '));
      this.go = true;
      if (document.hidden) this.leave(() => location.reload());
      return;
    }
    this.loading = false; this.button.textContent = there ? 'Load it' : 'Not there yet. Try again';
  }
  private leave(reload: () => void) {
    const link = setupNow()?.link;
    this.go = false;
    if (link) { const { x, z } = this.around.at(), to = new URL(link, location.origin); to.searchParams.set('at', `${x.toFixed(1)},${z.toFixed(1)}`); history.replaceState(null, '', `${to.pathname}${to.search}`); }
    reload();
  }
  /** Call right after drawing: the last picture stays until the new page draws its own. */
  drawn(canvas: HTMLCanvasElement, zoom: number) { if (this.go) this.leave(() => reloadBehindPicture(canvas, zoom)); }
}
