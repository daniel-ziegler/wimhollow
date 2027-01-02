// What happens in the room that people might wake up in (rules/wake-room.ts), as its drawing (view/wake-room/scene.ts) and its screens (ui/wake-room.ts) share it. Only on the page /?test=wake-room.
export const ROOM = {
  /** Milliseconds since the device came on, or null while it still sleeps. */
  on: null as number | null,
  /** From 0 to 1: how far its glass is open, and how far each door is. */
  glass: 0, niche: 0, side: 0,
  /** Milliseconds since the crystal behind the little door began to whirl, or null. */
  whirls: null as number | null,
  /** Wim bumps against the desk: how bright that flashes, from 0 to 1. */
  flash: 0,
};
