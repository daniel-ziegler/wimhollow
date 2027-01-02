// A page can't choose the graphics chip on Windows: Chrome, Edge and Firefox all take the one that Windows gives the browser, which on a laptop is mostly the weak one.
// So whoever the game is slow for hears once, quietly, how to change that. The guide itself stays in the menu. Nothing about the computer leaves the page.
import { chipKind, type ChipKind } from '../speed';
import './chip-tip.css';
import { kept } from './pane';

/** What is known about a computer. charging: null where the browser doesn't tell. */
export interface Computer { chip: string; agent: string; charging: boolean | null }
export interface Guide {
  /** The row in the menu, and the small card. */
  title: string; says: string;
  steps: string[]; after: string;
  /** Opens that page of Windows' own settings, once the person has agreed to it in the browser. */
  opens: string | null;
}

/** Edge and Opera call themselves Chrome too. */
export const browserName = (agent: string) => (/\bEdg\//.test(agent) ? 'Edge' : /\bOPR\//.test(agent) ? 'Opera' : /\bFirefox\//.test(agent) ? 'Firefox' : /\bChrome\//.test(agent) ? 'Chrome' : 'your browser');

const ACCELERATION: Record<string, string[]> = {
  Chrome: ['Copy chrome://settings/system into a new tab.', 'Turn on “Use graphics acceleration when available”.'],
  Edge: ['Copy edge://settings/system into a new tab.', 'Turn on “Use graphics acceleration when available”.'],
  Firefox: ['Open Firefox’s settings and find “Performance”.', 'Untick “Use recommended performance settings”, then tick hardware acceleration.'],
};

/** What to tell people, or null where there is nothing they could change. */
export function guideFor({ chip, agent, charging }: Computer): Guide | null {
  const kind: ChipKind = chipKind(chip), browser = browserName(agent);
  if (kind === 'software') return {
    title: 'Graphics card is off', says: `${browser === 'your browser' ? 'Your browser' : browser} draws without your graphics card, so the game is slow.`,
    steps: [...(ACCELERATION[browser] ?? ['Open your browser’s settings and look for “graphics acceleration” or “hardware acceleration”.', 'Turn it on.']), `Close all windows of ${browser} and open it again.`],
    after: 'Was it on already? Then an update of your graphics driver may help.', opens: null,
  };
  // Macs change over by themselves when a page asks for it, as the game does.
  if (kind !== 'built-in' || !/Windows NT/.test(agent)) return null;
  return {
    title: 'Use a stronger card', says: 'The game runs on the small graphics chip built into your computer. If there is a stronger graphics card too, Windows can use that one.',
    steps: ['In Windows, open Settings, System, Display, Graphics.', `Click ${browser} in the list. If it isn’t there, add it as a desktop app.`, 'Choose “High performance”, and save if Windows asks.',
      ...(charging === true ? [] : [charging === null ? 'On a laptop, plug in the charger.' : 'Plug in the charger. On battery the card is held back.']), `Close all windows of ${browser} and open it again.`],
    after: 'Does your computer have only one graphics chip? Then it is fine as it is.', opens: 'ms-settings:display-advancedgraphics',
  };
}

/** Chrome and Edge say whether a computer is plugged in. */
export async function isCharging(): Promise<boolean | null> {
  try { return (await (navigator as { getBattery?(): Promise<{ charging: boolean }> }).getBattery?.())?.charging ?? null; } catch { return null; }
}

/** The guide as a page of the menu. */
export function guidePage(guide: Guide): HTMLElement {
  const page = document.createElement('div'), steps = document.createElement('ol'), line = (text: string) => Object.assign(document.createElement('p'), { textContent: text });
  page.className = 'chip-guide';
  steps.append(...guide.steps.map(text => Object.assign(document.createElement('li'), { textContent: text })));
  page.append(line(guide.says), steps);
  if (guide.opens) page.append(Object.assign(document.createElement('a'), { href: guide.opens, textContent: 'Open Windows’ graphics settings' }));
  page.append(line(guide.after));
  return page;
}

/** The same key as the short message that said it before, so nobody hears it twice. */
const TOLD: Record<'software' | 'built-in', string> = { software: 'no-chip-told', 'built-in': 'weak-chip-told' };
/** So long people play before they hear of it, in milliseconds, and so long the card stays. */
const AFTER = { software: 8000, 'built-in': 20_000 }, STAYS = 45_000;

/** Waits for a quiet moment, and then shows a small card once in this browser. */
export class ChipTip {
  private left: number | null = null; private card: HTMLElement | null = null; private stays = STAYS;
  private readonly kind: 'software' | 'built-in';
  /** show: opens the guide. */
  constructor(private readonly guide: Guide, private readonly show: () => void) {
    this.kind = guide.opens ? 'built-in' : 'software';
    if (!kept.read(TOLD[this.kind])) this.left = AFTER[this.kind];
  }
  /** Call for every picture. quiet: whether they play right now and nothing fights them. struggles: whether the game draws less sharply here, as it also does after it lost its picture. Where a built-in chip is quick enough, there is nothing to say. */
  frame(gap: number, quiet: boolean, struggles: boolean) {
    if (this.card) { if ((this.stays -= gap) <= 0) this.close(); return; }
    if (this.left === null || !quiet || (this.kind === 'built-in' && !struggles)) return;
    if ((this.left -= Math.min(gap, 1000)) > 0) return;
    this.left = null; kept.write(TOLD[this.kind], true); this.open();
  }
  private open() {
    const card = this.card = document.createElement('div'), title = document.createElement('b'), says = document.createElement('p'), how = document.createElement('button'), no = document.createElement('button');
    card.id = 'chip-tip'; card.setAttribute('role', 'status');
    title.textContent = 'A tip for a better picture'; says.textContent = this.guide.says;
    how.type = no.type = 'button'; how.textContent = 'Show me how'; no.textContent = 'No, thanks';
    how.addEventListener('click', () => { this.close(); this.show(); });
    no.addEventListener('click', () => this.close());
    card.append(title, says, how, no);
    (document.getElementById('side') ?? document.getElementById('hud')!).append(card);
  }
  private close() { this.card?.remove(); this.card = null; }
}
