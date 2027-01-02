// A tip about a waystone lay over the middle of a boss fight on phones. Tips are known by their words, so new words in the rules would bring that back unseen.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { CAN_WAIT, Later } from '../src/client/ui/later';

const TIP = 'There is a waystone nearby. If you fall, you wake up there.';
it('keeps tips until a fight is over, and shows one again that the fight cut short', () => {
  let shows = '';
  const later = new Later(text => { shows = text; }, text => { if (shows === text) shows = ''; }, () => 3000);
  const run = (from: number, to: number, fights: boolean) => { for (let now = from; now < to; now += 100) later.frame(now, () => fights, () => shows === ''); };
  expect(later.keep('You can’t reach it through a wall.')).toBe(false);
  expect(later.keep(TIP)).toBe(true);
  run(0, 5000, true); expect(shows).toBe('');
  run(5000, 7000, false); expect(shows).toBe(TIP);
  run(7000, 9000, true); expect(shows).toBe('');
  run(9000, 11_000, false); expect(shows).toBe(TIP);
});
it('knows the words that the rules say', () => {
  const folder = 'src/rules/features', said = readdirSync(folder).filter(f => f.endsWith('.ts')).flatMap(f => readFileSync(`${folder}/${f}`, 'utf8').split('\n').filter(line => /\.say\(|text: /.test(line)));
  // Some are said a little later, so their words are kept as `text:` first.
  for (const piece of CAN_WAIT) expect(said.some(line => line.includes(piece)), piece).toBe(true);
});
