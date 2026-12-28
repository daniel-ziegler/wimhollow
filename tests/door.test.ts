import { copyFrom, prototypeOf } from '../src/rules/notes';
import { expect, it } from 'vitest';
import { codeIsSet, codeMatches, hasNotePass, hasPass, makeNotePass, makePassCookie } from '../src/server/door';

const code = 'maple otter lantern creek', now = Date.UTC(2027, 0, 1), day = 86_400_000;

it('stays shut without a long enough code', () => {
  expect(codeIsSet(undefined)).toBe(false);
  expect(codeIsSet('short')).toBe(false);
  expect(codeIsSet(' '.repeat(20))).toBe(false);
  expect(codeIsSet(code)).toBe(true);
});
it('forgives capitals and spaces, nothing else', async () => {
  expect(await codeMatches(code, ' Maple-Otter  Lantern creek')).toBe(true);
  expect(await codeMatches(code, 'maple otter lantern')).toBe(false);
  expect(await codeMatches(code, '')).toBe(false);
});
it('accepts only its own unexpired passes', async () => {
  const cookie = (await makePassCookie(code, now, true)).split(';')[0]!;
  expect(await hasPass(code, `other=1; ${cookie}`, now)).toBe(true);
  expect(await hasPass(code, cookie, now + 181 * day)).toBe(false);
  expect(await hasPass('another long code', cookie, now)).toBe(false);
  expect(await hasPass(code, cookie.replace(/=\d/, '=9'), now)).toBe(false);
  expect(await hasPass(code, null, now)).toBe(false);
});

// Whatever this lets through may send comments with the pass of whoever has the prototype open.
it('only test copies of the same game may pass comments on to the prototype', () => {
  const home = 'wimhollow.someone.workers.dev';
  expect(prototypeOf(`claude-lab-x1-${home}`)).toBe(`prototype-${home}`);
  for (const host of [home, `prototype-${home}`, 'evil.example', `x-${home}.evil.example`, 'x-wimhollow.evil.example', `x.y-${home}`, 'localhost']) expect(prototypeOf(host)).toBeNull();
  expect(prototypeOf('x-wimhollow.other.workers.dev')).not.toBe(`prototype-${home}`);
});
it('a note pass opens nothing but notes, and only for the copy it was made for', async () => {
  const home = 'wimhollow.someone.workers.dev', copy = `lab-${home}`, pass = await makeNotePass(code, copy, now), header = `Bearer ${pass}`;
  expect(await hasNotePass(code, copy, header, now)).toBe(true);
  expect(await hasNotePass(code, `other-${home}`, header, now)).toBe(false);
  expect(await hasNotePass(code, copy, header, now + 61 * day)).toBe(false);
  expect(await hasNotePass('another long code', copy, header, now)).toBe(false);
  expect(await hasNotePass(code, copy, header.replace(/ \d/, ' 9'), now)).toBe(false);
  expect(await hasPass(code, `wimhollow_pass=${pass}`, now)).toBe(false);
  expect(copyFrom(`https://${copy}`, `prototype-${home}`)).toBe(copy);
  for (const origin of [null, '', 'https://evil.example', `http://${copy}`, `https://${copy}.evil.example`, `https://${copy}:444`]) expect(copyFrom(origin, `prototype-${home}`)).toBeNull();
  expect(copyFrom(`https://${copy}`, home)).toBeNull();
});
