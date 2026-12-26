// Puts lines of a concept into the game's files while they are built. The files themselves stay as they are.
import { fileURLToPath } from 'node:url';
export const here = fileURLToPath(new URL('.', import.meta.url));
export const swap = (code, from, to) => { if (!code.includes(from)) throw new Error(`The game no longer has ${from}`); return code.replace(from, () => to); };
/** The hood and skirt that move, see cloth.js. */
export const cloth = { name: 'cloth', enforce: 'pre', transform(code, id) {
  if (!id.endsWith('src/client/view/people.ts')) return;
  code = swap(code, 'this.paint(joint, shapes[name]);', 'const shape = loosen(shapes[name], name) as THREE.BufferGeometry; this.paint(joint, shape);');
  code = swap(code, 'new THREE.Mesh(shapes[name], flash)', 'new THREE.Mesh(shape, flash)');
  code = swap(code, 'Math.cos(go), Math.sin(go));', 'Math.cos(go), Math.sin(go));\n      swing(figure, seconds, Math.cos(go), Math.sin(go), turn);');
  code = swap(code, 'figure.label.remove(); this.group.remove(figure.group);', "figure.label.remove(); this.group.remove(figure.group); for (const name of ['head', 'body', 'tail'] as const) (figure.parts[name].children[0] as THREE.Mesh).geometry.dispose();");
  return `import { loosen, swing } from '${here}cloth.js';\n${code}`;
} };
