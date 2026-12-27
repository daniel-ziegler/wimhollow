// On a page with settings of its own (setup.ts), such as ?test=feel: a small line at the top as soon as a newer version is online, with what is new and a button that loads it.
// Everything that was set comes back. In a calm moment it loads by itself, unless somebody switched that off. It asks no server that needs the family code.
import type { Fight } from '../fight';
import { FRESH } from '../fresh';
import { fetchPage, reloadBehindPicture } from '../still';
import { kept } from './pane';
import { setupNow } from './setup';
import './newer.css';

const ASKS_MS = 30_000, TICK_MS = 1000, READS_MS = 8000, CALM_MS = 10_000, BETWEEN_MS = 120_000;
const ITSELF = 'loads-itself', LAST = 'loaded-itself';
interface Version { build: string; made: number; pull: { title: string } | null; fresh?: { id: string; name: string }[] }
interface Around { fight: Fight; you(): number; at(): { x: number; z: number }; /** Whether nothing is open that a reload would take away. */ free(): boolean; /** What somebody commented on and what this version may answer. */ answers(made: number): string[] }

export class Newer {
  private readonly line = document.createElement('section');
  private readonly text = document.createElement('p');
  private readonly button = document.createElement('button');
  private version: Version | null = null;
  private since = 0;
  private asked = -ASKS_MS;
  private busy = 0;
  private health = 0;
  private go = false;
  private loading = false;

  constructor(private readonly around: Around) {
    const { line, text, button } = this, label = document.createElement('label'), itself = document.createElement('input');
    line.id = 'newer'; line.hidden = true; line.setAttribute('role', 'status');
    button.type = 'button'; button.textContent = 'Load it'; button.addEventListener('click', () => void this.load());
    itself.type = 'checkbox'; itself.checked = this.itself; itself.addEventListener('change', () => { kept.write(ITSELF, itself.checked); itself.blur(); });
    label.title = 'Load new versions by themselves once you do nothing for ten seconds'; label.append(itself, 'By itself when I pause');
    line.append(text, button, label); document.getElementById('hud')!.append(line);
    for (const type of ['pointerdown', 'pointermove', 'wheel', 'keydown', 'keyup', 'input', 'touchmove'] as const) addEventListener(type, () => { this.busy = performance.now(); }, { capture: true, passive: true });
    window.setInterval(() => this.tick(), TICK_MS);
  }
  private get itself() { return kept.read<boolean>(ITSELF) ?? true; }

  private tick() {
    const now = performance.now(), { fight } = this.around;
    // Swinging, or being hit.
    if (fight.swings.has(this.around.you()) || fight.health < this.health) this.busy = now;
    this.health = fight.health;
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
      const known = new Set(FRESH.map(f => f.id)), fresh = (version.fresh ?? []).filter(f => !known.has(f.id)).map(f => f.name), what = [...this.around.answers(version.made).map(t => `your comment “${t}”`), ...fresh];
      this.text.textContent = what.length ? `Ready: ${what.slice(0, 2).join(', ')}${what.length > 2 ? ` and ${what.length - 2} more` : ''}` : `New version: ${version.pull?.title ?? 'small changes'}`;
      this.text.title = this.text.textContent;
      this.line.hidden = false;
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
