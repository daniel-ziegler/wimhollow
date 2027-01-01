// The Mender, her broken statue and her yarn: shapes made ahead by concept/mender/ (`npm run mender`), and how she moves: she hums and sews with her eyes shut, and looks up at whoever comes near.
import * as THREE from 'three';
import { inkFill, inkGlow, inkLine, marks, PERSON, shadow, SOLID } from './ink';
import herUrl from './mender.bin?url';
import statueUrl from './mender-statue.bin?url';
import yarnUrl from './mender-yarn.bin?url';
import { unpack, type Layer } from './packed';
import { known } from './settle';

const { sin, min, max, PI } = Math;
/** How tall and how wide from her middle she is, in tiles. */
export const MENDER = { tall: 3, wide: 1.9 } as const;
/** How far her feet are turned from the camera, so that the coil of her shell shows. */
export const TURNED = 0.82;
/** How much larger she and her statue are than they were drawn. */
export const SIZE = 1.2;
const URLS = { mender: herUrl, statue: statueUrl, yarn: yarnUrl } as const;
type Part = 'body' | 'shell' | 'shawl' | 'head' | 'feelerL' | 'feelerR' | 'open' | 'shut' | 'left' | 'right';
interface Loaded { at: [number, number, number]; shape: THREE.BufferGeometry }

const files = new Map<keyof typeof URLS, { parts: Record<string, Loaded> | null }>();
/** The parts of a file, or null while it is on its way. The first call fetches it. */
function partsOf(name: keyof typeof URLS): Record<string, Loaded> | null {
  const has = files.get(name);
  if (has) return has.parts;
  const file: { parts: Record<string, Loaded> | null } = { parts: null };
  files.set(name, file);
  void (async () => {
    try {
      const answer = await fetch(URLS[name]);
      if (!answer.ok) throw new Error(String(answer.status));
      const bytes = await answer.arrayBuffer(), long = new DataView(bytes).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, long))) as Record<string, { at: [number, number, number]; solid: Layer }>;
      file.parts = Object.fromEntries(Object.entries(head).map(([part, { at, solid }]) => [part, { at, shape: unpack(bytes, 4 + long, solid) }]));
    } catch { setTimeout(() => files.delete(name), 5000); }
  })();
  return null;
}
let paints: readonly (readonly [THREE.ShaderMaterial, number])[] | null = null, glow: THREE.ShaderMaterial | null = null;
function meshes(shape: THREE.BufferGeometry, falls = true, shines = false): THREE.Mesh[] {
  const what = marks(PERSON | SOLID);
  paints ??= [[shadow, 0], [inkFill(what), 1], [inkLine(what, true), 1]];
  if (shines) glow ??= inkGlow(what);
  return (falls ? paints : paints.slice(1)).map(([paint, order]) => { const mesh = new THREE.Mesh(shape, shines && paint === paints![1]![0] ? glow! : paint); mesh.renderOrder = order; mesh.frustumCulled = false; return mesh; });
}
/** One thing out of a file, once it is there. */
export function pieceOf(file: 'statue' | 'yarn', part: 'statue' | 'yarn' | 'light'): THREE.Group | null {
  const all = partsOf(file);
  if (!all) return null;
  const group = new THREE.Group(); group.add(...meshes(all[part]!.shape, true, part === 'light'));
  return group;
}

/** Goes after what it is pulled to, a little late. */
class Soft { x = 0; private v = 0; constructor(private readonly firm: number, private readonly calm: number) {} go(to: number, dt: number) { this.v += ((to - this.x) * this.firm ** 2 - 2 * this.calm * this.firm * this.v) * dt; return this.x += this.v * dt; } }
/** One stitch, in milliseconds. */
const STITCH = 2900;
/** Her face is turned up a little, because the camera looks down at her, and toward it. */
const RAISED = 0.34, ASIDE = -0.3;
const bump = (t: number, from: number, to: number) => { const k = (t - from) / (to - from); return k > 0 && k < 1 ? sin(k * PI) ** 2 : 0; };

export class Mender {
  readonly group = known(new THREE.Group(), 'Mender');
  private at: Record<Part, THREE.Group> | null = null;
  private last = 0;
  private readonly looks = new Soft(5, 0.9); private readonly nod = new Soft(5, 0.8); private readonly lag = new Soft(9, 0.25); private readonly lean = new Soft(4, 0.8);
  /** Fetches her shapes. True once she can be drawn. */
  load(): boolean {
    if (this.at) return true;
    const all = partsOf('mender');
    if (!all) return false;
    const at = this.at = {} as Record<Part, THREE.Group>;
    for (const part of ['body', 'shell', 'shawl', 'head', 'left', 'right', 'feelerL', 'feelerR', 'open', 'shut'] as const) {
      const { at: [x, y, z], shape } = all[part]!, g = at[part] = new THREE.Group(), on = part === 'feelerL' || part === 'feelerR' || part === 'open' || part === 'shut', from = on ? all.head!.at : [0, 0, 0];
      g.position.set(x - from[0]!, y - from[1]!, z - from[2]!); g.add(...meshes(shape, !['open', 'shut'].includes(part))); (on ? at.head : this.group).add(g);
    }
    return true;
  }
  /** near: the way to whoever she looks at, as a turn from where her feet look, or null while nobody is there. talks: she is talking to them. */
  frame(now: number, near: number | null, talks: boolean) {
    const { at } = this;
    if (!at) return;
    const s = now / 1000, dt = min(0.04, max(0.001, (now - this.last) / 1000)), awake = near !== null; this.last = now;
    // Her whole body sways with the tune that she hums.
    const tune = sin(s * 1.45), breath = sin(s * 1.9), stitch = talks ? 0 : now % STITCH / STITCH;
    const tall = 1 + 0.01 * breath, up = (tall - 1) * 1.1;
    at.body.scale.set(1 / Math.sqrt(tall), tall, 1 / Math.sqrt(tall)); at.shawl.position.y = 1 + up; at.shawl.scale.set(1 + 0.008 * breath, 1, 1 + 0.008 * breath);
    at.shell.rotation.set(0.008 * sin(s * 1.45 - 0.5), 0, 0.014 * sin(s * 1.45 - 0.7));
    const turn = this.looks.go(awake ? max(-0.75, min(0.75, near)) : ASIDE, dt), side = this.lean.go((awake ? 0.035 : 0.085) * tune, dt), nod = this.nod.go((talks ? 0.05 * sin(s * 3.1) * sin(s * 1.3) : awake ? 0 : 0.14 + 0.03 * sin(s * 2.9)) - RAISED, dt);
    at.head.position.y = 1.32 + up; at.head.rotation.set(nod, turn, -side, 'YXZ');
    const lag = this.lag.go(side * 2.2 + turn * 0.15, dt);
    at.feelerL.rotation.set(0.07 * sin(s * 1.1 + 1), 0, lag + 0.06 * sin(s * 0.9)); at.feelerR.rotation.set(0.07 * sin(s * 1.3), 0, lag - 0.06 * sin(s * 0.8 + 2));
    // Eyes shut while she hums by herself. She blinks slowly when somebody is there.
    at.shut.visible = !awake || s % 4.3 < 0.13; at.open.visible = !at.shut.visible;
    // The needle goes down into the cloth, comes out again, and pulls the thread up.
    const pull = bump(stitch, 0.42, 1), dips = bump(stitch, 0.08, 0.34);
    at.right.rotation.set(-0.3 * pull + 0.07 * dips, 0.16 * pull, -0.14 * pull); at.right.position.y = at.left.position.y = 1 + up;
    at.left.rotation.set(-0.03 * pull + 0.012 * tune, 0, 0);
  }
}
