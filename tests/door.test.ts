import { expect, it } from 'vitest';
import { codeIsSet, codeMatches, hasPass, makePassCookie } from '../src/server/door';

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
