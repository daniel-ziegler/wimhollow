// The small cave that a solved puzzle opens, see features/cave.ts. Measured from the middle of its room: x goes right on the screen and z toward the camera, in tiles.

/** The room's floor is an ellipse: half its width and depth, and how far its middle lies toward the camera. */
export const INSIDE = { wide: 2.95, deep: 2.15, z: -0.35 } as const;
/** The door, half as wide as it is, and how far it lies toward the camera. */
export const MOUTH = { wide: 0.72, z: 1.95 } as const;
