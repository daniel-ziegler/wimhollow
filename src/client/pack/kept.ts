// Three.js throws a program for the graphics card away together with the last material that uses it. An effect that ends would take its program along, and the next
// one would have to wait while the same program is made again, which can take the picture away for a moment. So one material of each kind stays.
import * as THREE from 'three';

let renderer: THREE.WebGLRenderer | null = null;
const kept = new Map<string, Set<string>>();
/** The renderer that all effects are drawn with. */
export const keepFor = (r: THREE.WebGLRenderer) => { renderer = r; kept.clear(); };
/** Call in place of `material.dispose()`. */
export function release(material: THREE.Material) {
  const { type, side, transparent, vertexColors, defines, fragmentShader = '' } = material as THREE.ShaderMaterial, known = (renderer?.properties.get(material) as { programs?: Map<string, unknown> } | undefined)?.programs;
  if (known?.size) {
    let all = kept.get(fragmentShader); if (!all) kept.set(fragmentShader, all = new Set());
    const key = [type, side, transparent, vertexColors, JSON.stringify(defines ?? {})].join();
    if (!all.has(key)) { all.add(key); return; }
  }
  material.dispose();
}
