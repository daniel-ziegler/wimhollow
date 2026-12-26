// Things people can put in the world. To add one: add it here, then give it a model in src/client/view/objects.ts.
export const OBJECTS = {
  lantern: { name: 'Lantern', radius: 0.26 },
  flowers: { name: 'Flowers', radius: 0.36 },
  crate: { name: 'Crate', radius: 0.42 },
} as const;

export type ObjectKind = keyof typeof OBJECTS;
export const OBJECT_KINDS = Object.keys(OBJECTS) as ObjectKind[];
export const isObjectKind = (value: unknown): value is ObjectKind =>
  typeof value === 'string' && Object.hasOwn(OBJECTS, value);

/** x and z are whole tiles. The thing stands in the middle of its tile. */
export interface PlacedObject { id: number; kind: ObjectKind; x: number; z: number; by: string }
