// The first room that you are guided to build (rules/features/first-room.ts), as the server told it: what is next for it, and where its outline is once you have a wand.
import { soFar, type RoomSoFar } from '../rules/features/first-room';
import type { HomeStep } from '../rules/features/first-room';
import type { Land } from '../rules/land';
import type { Spot } from '../rules/spots';

export const firstRoom: { home: HomeStep | null; outline: Spot | null } = { home: null, outline: null };
/** How far the room in the outline is, or null without one. */
export const roomNow = (land: Land): RoomSoFar | null => (firstRoom.outline ? soFar(land, firstRoom.outline) : null);
