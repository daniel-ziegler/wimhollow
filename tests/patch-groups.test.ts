import { expect, test } from 'vitest';
import { groupOf, rolesOf } from '../src/client/ui/patch-groups';
import { isOnTrial, type ItemId } from '../src/rules/items';
import { PIECES } from '../src/rules/patchwork';

// Without this, a new kind of patch would silently stand under the wrong heading.
test('every piece of the patchwork has a heading and is for somebody', () => {
  const all = (Object.keys(PIECES) as ItemId[]).filter(item => !isOnTrial(item));
  expect(all.filter(item => !groupOf(item))).toEqual([]);
  expect(all.filter(item => !rolesOf(item).length)).toEqual([]);
});
