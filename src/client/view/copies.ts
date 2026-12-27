// Sends the graphics chip only the copies that are drawn. A mesh of many copies has room for all there could ever be, often hundreds,
// and Three.js sends that whole room again whenever one of them moves, which is in every picture for most, also while there are none at all.
import type { InstancedBufferAttribute, InstancedMesh } from 'three';

/** version: the last one seen here. good: how many of its copies the chip knows. range: what we asked to send. */
interface Known { version: number; good: number; range: { start: number; count: number } | null }
const known = new WeakMap<InstancedBufferAttribute, Known>();
/** Those passed over here, so that a mesh which others took out of the picture stays out. */
const passed = new WeakSet<InstancedMesh>();

function only(list: InstancedBufferAttribute, count: number) {
  const k = known.get(list), { version, updateRanges } = list;
  // The first time all of it goes there.
  if (!k) { known.set(list, { version, good: Infinity, range: null }); return; }
  const grown = count > k.good;
  if (version === k.version && !grown) return;
  // Whoever says by themselves what changed knows better.
  if (updateRanges.length && !(updateRanges.length === 1 && updateRanges[0] === k.range)) { k.version = version; k.good = Infinity; k.range = null; return; }
  list.clearUpdateRanges(); list.addUpdateRange(0, count * list.itemSize);
  if (version === k.version) list.needsUpdate = true;
  k.version = list.version; k.good = count; k.range = list.updateRanges[0]!;
}

/** Call before each picture, with all meshes of many copies that aren't hidden. Those without any copy are passed over altogether. */
export function sendShown(meshes: readonly InstancedMesh[]) {
  for (const mesh of meshes) {
    const { count, layers, instanceMatrix, instanceColor } = mesh;
    if (!count) { if (layers.isEnabled(0)) { layers.disable(0); passed.add(mesh); } continue; }
    if (passed.has(mesh)) layers.enable(0); // in every picture, because loading (`rehearse` in shaders.ts) may put back that it was passed over
    only(instanceMatrix, count);
    if (instanceColor) only(instanceColor, count);
  }
}
