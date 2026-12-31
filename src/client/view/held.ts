// Things that a scene draws by itself for a moment because they move, such as a chest that opens. Meanwhile view/things.ts leaves them out.
class Held {
  /** By their number. */
  readonly ids = new Set<number>();
  /** view/things.ts has to look again. */
  changed = false;
  hold(id: number) { if (!this.ids.has(id)) { this.ids.add(id); this.changed = true; } }
  free(id: number) { if (this.ids.delete(id)) this.changed = true; }
}
export const held = new Held();
