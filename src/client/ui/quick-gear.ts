// On test links (?test=…) one click in the bag puts gear on at once, without choosing a slot. The real game's bag never does this.
import { TEST } from '../address';
import { TOGETHER } from '../together';
import type { ItemId, WearSlot } from '../../rules/items';
import type { App } from './features/screen';

/** Whether a click puts gear on. */
export const QUICK = TEST !== null;
const WEARS = 'quick-gear';
/** An item to put on, or a slot to empty. */
export type Quick = { item: ItemId } | { off: WearSlot };
/** Asks the page's own screen, which knows the patches and the enemies that go with it. False if there is none that takes it. */
export const pageWears = (what: Quick) => QUICK && !dispatchEvent(new CustomEvent<Quick>(WEARS, { detail: what, cancelable: true }));
/** Puts it on at once. False in the real game, where that is up to the bag. */
export function wearsAtOnce(app: App, item: ItemId): boolean {
  // Where several people play, a real server answers, and it only knows the game's own way.
  if (TOGETHER) app.ask('gear', { wear: item });
  else if (QUICK && !pageWears({ item })) app.ask('testing', { wears: item });
  return QUICK;
}
/** Takes it off at once. False in the real game. */
export function offAtOnce(app: App, off: WearSlot): boolean {
  if (TOGETHER) app.ask('gear', { off });
  else if (QUICK && !pageWears({ off })) app.ask('testing', { off });
  return QUICK;
}
/** For a page with its own way to put things on. wears: false if this isn't for it. */
export const onQuickGear = (wears: (what: Quick) => boolean) => addEventListener(WEARS, e => { if (wears((e as CustomEvent<Quick>).detail)) e.preventDefault(); });
