// After an update the world sends things that a page still open doesn't know. Drawing one used to fail on every picture, so the page froze and never got to the new version.
import { expect, it } from 'vitest';
import { understood } from '../src/client/newer';
import type { ServerMessage } from '../src/rules/protocol';

it('leaves out what an older page does not know', () => {
  const thing = { id: 1, kind: 'chest', x: 1, z: 1, state: {} }, newer = { ...thing, id: 2, kind: 'not_there_yet' };
  const welcome = { t: 'welcome', you: 1, tick: 0, players: [], objects: [], adventure: { things: [thing, newer], bag: { branch: 2, not_there_yet: 1 }, recipes: ['workbench', 'not_there_yet'] } } as unknown as ServerMessage;
  expect(understood(welcome)).toMatchObject({ adventure: { things: [thing], bag: { branch: 2 }, recipes: ['workbench'] } });
  expect(understood({ t: 'thing', thing: newer } as unknown as ServerMessage)).toBeNull();
  expect(understood({ t: 'thing', thing } as unknown as ServerMessage)).toEqual({ t: 'thing', thing });
});
