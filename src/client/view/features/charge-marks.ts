// How far the right click of the Silver Staff is charged, to be seen without a look at the bar below: five steps, on the staff itself, over the head or around the body. Each lights up at once and flashes. Which of them the game gets is still open, so /?test=feel has a switch for them.
import * as THREE from 'three';
import { chargeOf, jumpsOf, STORM } from '../../../rules/features/storm-staff';
import { clamp } from '../../../rules/numbers';
import { TEST } from '../../address';
import type { Person } from '../../game';
import { tuned } from '../../tune';
import { stepAgo } from '../moves/storm-charge';
import { onBlade } from '../people';
import { FACING } from './combat';
import { fades } from '../../others';

export const CHARGE_LOOKS = { bar: 'A bar over the head', staff: 'Lights along the staff', orbit: 'Lights around you', none: 'None, as before' } as const;
export type ChargeLook = keyof typeof CHARGE_LOOKS;
const asked = TEST === null ? null : new URLSearchParams(location.search).get('charge');
/** Which one is shown. */
export const chargeLook: { now: ChargeLook } = { now: asked && asked in CHARGE_LOOKS ? asked as ChargeLook : 'bar' };

const SHOWN = tuned('storm_staff', 'Showing the charge', { size: 1, high: 2.3, round: 0.72, spin: 0.9 }, { size: ['Size', 0.4, 2.5], high: ['How high the bar is, tiles', 1, 4], round: ['How far around you the lights go, tiles', 0.4, 1.5], spin: ['How fast they go around', 0, 3] });
/** When it begins to show, so that a quick press never does, how long that takes, and how long a step flashes, in milliseconds. */
const SHOWS = { from: 180, takes: 140, flash: 240 }, STEPS = STORM.jumps, DARK = 0x2c2a3c, WHITE = new THREE.Color(0xffffff);
/** Where the lights on the staff sit, from the crystal to the end that shoots, in tiles from the grip. */
const ALONG = [0.5, 0.17, -0.16, -0.49, -0.82];

/** Brighter than the element itself where that is dark, because they must be read at a glance. */
const TINTS: { readonly [name: string]: number } = { fire: 0xff9430, lightning: 0x8ccbff, life: 0x5fdc7a, wind: 0x7be8d6, shadow: 0xb680ff, radiance: 0xffd447 }, PLAIN = 0xe6f1ff;

function slanted(wide: number, high: number) {
  const s = new THREE.Shape(), lean = high * 0.25, w = wide / 2, h = high / 2;
  s.moveTo(-w - lean, -h); s.lineTo(w - lean, -h); s.lineTo(w + lean, h); s.lineTo(-w + lean, h); return new THREE.ShapeGeometry(s);
}
function diamond(high: number, wide: number) { const s = new THREE.Shape(); s.moveTo(0, high); s.lineTo(wide, 0); s.lineTo(0, -high); s.lineTo(-wide, 0); return new THREE.ShapeGeometry(s); }

/** One step: a dark place for it, and its light. */
interface Mark { back: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; light: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> }

export class ChargeMarks {
  private readonly shapes = { bar: [slanted(0.235, 0.17), slanted(0.185, 0.115)], gem: [diamond(0.15, 0.105), diamond(0.115, 0.075)] } as const;
  private readonly rows = new Map<number, { marks: Mark[]; seen: boolean }>(); private readonly aside = new THREE.Vector3(1, 0, 0).applyQuaternion(FACING); private readonly spot = new THREE.Vector3(); private readonly tint = new THREE.Color();
  constructor(private readonly group: THREE.Group, private readonly calm: () => boolean) {}

  private row(who: number) {
    let row = this.rows.get(who); if (row) return row;
    const made = (color: number, order: number) => { const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>(this.shapes.bar[0], fades(new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }))); mesh.renderOrder = order; mesh.quaternion.copy(FACING); this.group.add(mesh); return mesh; };
    row = { marks: Array.from({ length: STEPS }, () => ({ back: made(DARK, 7), light: made(0xffffff, 8) })), seen: true }; this.rows.set(who, row); return row;
  }
  /** Call it in each picture for whoever is charging. ms: for how long. elements: those on the staff, which take turns. */
  show(person: Person, ms: number, elements: readonly string[]) {
    const look = chargeLook.now, there = clamp((ms - SHOWS.from) / SHOWS.takes); if (look === 'none' || !there) return;
    const row = this.row(person.id), much = chargeOf(ms) * STEPS, lit = jumpsOf(chargeOf(ms)), ago = stepAgo(ms), { x, z } = person.shown, bar = look === 'bar', full = lit === STEPS; row.seen = true;
    row.marks.forEach(({ back, light }, i) => {
      const flash = ago !== null && (i === lit - 1 || full) ? 1 - clamp(ago / SHOWS.flash) : 0, on = i < lit, fills = bar && i === lit ? clamp(much - lit) : 0, pop = this.calm() ? 1 : 1 + 0.75 * flash ** 1.5;
      const [outer, inner] = bar ? this.shapes.bar : this.shapes.gem; back.geometry = outer; light.geometry = inner;
      let shift = 0;
      if (bar) { shift = (i - (STEPS - 1) / 2) * 0.225 * SHOWN.size; back.position.set(x, SHOWN.high, z).addScaledVector(this.aside, shift); }
      else if (look === 'staff') back.position.copy(onBlade(person.shown, person.pose!, ALONG[i]!, this.spot));
      else { const a = i / STEPS * Math.PI * 2 + (this.calm() ? 0 : ms / 1000 * SHOWN.spin * (1 + chargeOf(ms))); back.position.set(x + Math.sin(a) * SHOWN.round, 0.62 + 0.05 * Math.sin(ms / 260 + i * 2), z + Math.cos(a) * SHOWN.round); }
      // On the staff they shine through whoever stands before it. Around the body half of them are behind it, as they would be.
      back.material.depthTest = light.material.depthTest = look === 'orbit';
      const size = SHOWN.size * there * pop; back.scale.setScalar(size); light.position.copy(back.position); light.scale.setScalar(size);
      // The next one of the bar fills from the left.
      if (fills) { light.scale.x = size * fills; light.position.addScaledVector(this.aside, -0.0925 * size * (1 - fills)); }
      light.visible = on || fills > 0.02; back.visible = bar || on || look === 'orbit';
      back.material.opacity = (on || bar ? 0.85 : 0.35) * there; light.material.opacity = (on ? 1 : 0.55) * there;
      light.material.color.copy(this.tint.set(TINTS[elements[i % elements.length] ?? ''] ?? PLAIN)).lerp(WHITE, Math.max(flash, full && !this.calm() ? 0.25 + 0.25 * Math.sin(ms / 70) : 0));
    });
  }
  /** Call it after all of them. Whoever doesn't charge any more loses theirs. */
  frame() { for (const [who, row] of this.rows) { if (!row.seen) this.drop(who); row.seen = false; } }
  clear() { for (const who of [...this.rows.keys()]) this.drop(who); }
  private drop(who: number) { for (const { back, light } of this.rows.get(who)!.marks) for (const mesh of [back, light]) { this.group.remove(mesh); mesh.material.dispose(); } this.rows.delete(who); }
}
