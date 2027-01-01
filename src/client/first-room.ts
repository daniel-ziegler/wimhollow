// The first room that you are guided to build (rules/features/first-room.ts), as the server told it: where its outline is while you need one, and the middle of a room that you have.
import { soFar, type RoomSoFar } from '../rules/features/first-room';
import type { Land } from '../rules/land';
import type { Spot } from '../rules/spots';

export const firstRoom: { outline: Spot | null; room: Spot | null } = { outline: null, room: null };
/** How far the room in the outline is, or null without one. */
export const roomNow = (land: Land): RoomSoFar | null => (firstRoom.outline ? soFar(land, firstRoom.outline) : null);
