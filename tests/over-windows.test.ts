// "New recipe!" came up over the cooking station and couldn't be clicked away, because the open window had switched it off with everything else.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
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
