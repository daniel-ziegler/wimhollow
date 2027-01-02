import { kept } from './pane';
import { OBJECT_KINDS, OBJECTS, type ObjectKind } from '../../rules/objects';
import { hands } from '../hands';

export type Tool = ObjectKind | 'remove' | 'chop' | null;
const get = (id: string) => document.getElementById(id)!;
/** How long a message stays for each letter, in milliseconds, so that long ones can be read. */
const READS = 60;
/** In milliseconds: how long a message shows. */
export const staysFor = (text: string) => Math.max(2600, text.length * READS);

/** The buttons and messages on top of the world. */
export class Hud {
  tool: Tool = null;
  private timer = 0;
  private hintTimer = 0;
  /** The hint on how to walk waits while the game begins. */
  private early = false;
  private readonly buttons = new Map<Tool, HTMLButtonElement>();

  /** chopping: start with the Chop tool in hand. fights: a click punches, and only touch walks by pointing. */
  constructor(wild: boolean, private readonly chopping = wild, private readonly fights = false) {
    for (const tool of [...(wild ? ['chop'] as const : []), ...OBJECT_KINDS, 'remove'] as const) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = tool === 'remove' ? 'Remove' : tool === 'chop' ? 'Chop' : OBJECTS[tool].name;
      button.addEventListener('click', () => { this.choose(this.tool === tool ? null : tool); button.blur(); });
      this.buttons.set(tool, button);
      get('tools').append(button);
    }
    this.choose(null);
    hands.follow(() => this.says());
  }

  show(visible: boolean) { get('hud').hidden = !visible; if (visible) this.choose(this.chopping ? 'chop' : null); }

  /** Whether you can't walk yet, because the game is still beginning for you. The hint on how to walk comes right after that. */
  begins(early: boolean) { this.early = early; this.choose(this.tool); }

  choose(tool: Tool) {
    this.tool = tool;
    clearTimeout(this.hintTimer);
    // How to walk is said once in each browser.
    get('hint').hidden = this.early || (!tool && this.fights && kept.read('walks') === true);
    if (!tool) this.hintTimer = window.setTimeout(() => { if (!get('hint').hidden && !document.getElementById('loading')) kept.write('walks', true); get('hint').hidden = true; }, 12_000);
    for (const [t, button] of this.buttons) button.setAttribute('aria-pressed', String(t === tool));
    this.says();
  }
  private says() {
    const { tool } = this, { touch } = hands;
    get('hint').textContent =
      tool === 'chop' ? `${touch ? 'Tap' : 'Click'} a nearby tree to fell it, or the ground to clear brush.${this.fights && !touch ? '' : ' Hold to walk.'}`
      : tool === 'remove' ? `${touch ? 'Tap' : 'Click'} something nearby to remove it`
      : tool ? `${touch ? 'Tap' : 'Click'} the ground nearby to place it`
      : touch ? 'Tap or hold to walk.'
      : this.fights ? 'Walk with WASD or the arrow keys. Click to hit.'
      : 'Walk with WASD, the arrow keys, or hold the mouse.';
  }

  key(code: string) {
    if (code === 'Escape') this.choose(null);
    const tool = [...this.buttons.keys()][Number(/^Digit([1-9])$/.exec(code)?.[1] ?? 0) - 1];
    if (tool) this.choose(this.tool === tool ? null : tool);
  }

  /** Takes a message away early, unless another one has come since. */
  unsay(text: string) { if (get('notice').textContent === text) this.notice(''); }
  /** Shows a message, for a few seconds unless it should stay. */
  notice(text: string, stay = false) {
    clearTimeout(this.timer);
    get('notice').textContent = text;
    get('notice').hidden = !text;
    // On a phone it goes below the goals, however long they are, but never down to your face.
    if (text && innerWidth <= 640) get('notice').style.setProperty('--under', `${Math.round(Math.min((document.getElementById('tracks')?.getBoundingClientRect().bottom ?? 0) + 6, innerHeight * .41 - get('notice').offsetHeight))}px`);
    if (text && !stay) this.timer = window.setTimeout(() => { get('notice').hidden = true; }, staysFor(text));
  }
}
