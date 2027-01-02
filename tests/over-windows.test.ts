// "New recipe!" came up over the cooking station and couldn't be clicked away, because the open window had switched it off with everything else.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { listed } from '../src/client/ui/states';
import { switchOff } from '../src/client/ui/over-windows';

const element = (id: string) => ({ id, inert: false }) as unknown as HTMLElement;
it('leaves the card of new recipes on while a window is open', () => {
  const window = element('cook'), card = element('unlocked'), behind = element('hotbar'), hud = { children: [window, card, behind] } as unknown as Element;
  switchOff(hud, true, other => other === window);
  expect([window, card, behind].map(e => e.inert)).toEqual([false, false, true]);
  switchOff(hud, false, () => false);
  expect(behind.inert).toBe(false);
});
it('has every window switch things off this way', () => {
  const folder = 'src/client/ui/features';
  expect(readdirSync(folder).filter(file => file.endsWith('.ts') && /of hud\.children\)[^\n]*inert/.test(readFileSync(`${folder}/${file}`, 'utf8')))).toEqual([]);
});

// On phones no "Talk", "Plant", "Open" or "Place" showed any more once somebody had opened a chest: a rule hid them while the page had a chest's slots (`:has(.crate)`),
// and what was in a closed window stays in the page. So a rule that hides something has to ask whether the window is open, too.
it('hides nothing because of what is left in a closed window', () => {
  /** These are only in the page while they show, or say that they are on with a class. */
  const GONE = ['#worn .call', '#hotbar .call', '#moments > :not(.going)', '#more-gardens', '#map.big', '.dash-call', '.dash-call:not(.energy-call)', '.between-try', '#bag.with-chest .chest:not(.windowed)', '#hotbar .unfolded', '.unfold', '#gathered > p'];
  const wrong: string[] = [];
  for (const file of readdirSync('src/client', { recursive: true, encoding: 'utf8' }).filter(name => name.endsWith('.css'))) {
    const css = readFileSync(`src/client/${file}`, 'utf8').replace(/\/\*.*?\*\//gs, '');
    for (const [, on = '', does = ''] of css.matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
      if (!/(?:#hud|body|:root|\.by-touch)\S*:has\(/.test(on) || !/visibility: hidden|display: none|opacity: 0(?![.\d])|pointer-events: none/.test(does)) continue;
      for (const [, about = ''] of on.matchAll(/:has\(((?:[^()]|\((?:[^()]|\([^()]*\))*\))*)\)/g)) if (!about.includes('[hidden]') && !GONE.includes(about.trim())) wrong.push(`${file}: ${on.trim()}`);
    }
  }
  expect(wrong).toEqual([]);
});
// A list such as `:has(#goals.clear, #boss-bar:not([hidden]))` was looked up as one id, so the rule never came true in the built page, and messages lay over the fight with a boss.
it('takes the lists in :has apart, but not those in brackets', () => {
  expect(listed('#goals.clear, #boss-bar:not([hidden], .off)')).toEqual(['#goals.clear', '#boss-bar:not([hidden], .off)']);
});
