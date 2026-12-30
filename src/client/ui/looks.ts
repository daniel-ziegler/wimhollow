// The look of the menus and the bars, on trial with the page of gear-top.ts (/?test=gear-on-top): the Satchel, which Tobias and Becca picked. Wim's light and Night cloth are still in the css, for whoever wants them back.
import { gearTop } from './gear-top-on';
import './looks.css';
import './looks-more.css';

/** Marks the page with the look, or with none while the pages of before are on. */
export const showLook = () => { if (gearTop.on) document.documentElement.dataset.look = 'linen'; else delete document.documentElement.dataset.look; };
export const hasLook = () => gearTop.on;
