// The lights of things come up and go out softly: a lantern that is set down, a glowcap that is picked, a waystone that turns blue. Only for looks.
import type { Lamp } from './sky';

/** How long a light takes to come up and to go out, in milliseconds. */
const COMES = 340, GOES = 260;
interface One { lamp: Lamp; /** How wide it is now, was when it last changed, and will be, in tiles. */ wide: number; from: number; to: number; /** How long ago it changed, in milliseconds. */ since: number }
const keyOf = ({ x, y, z, color }: Lamp) => `${x},${y},${z},${color.join()}`;
const smooth = (k: number) => k * k * (3 - 2 * k);

export class LampFades {
  /** The lights to show in this picture. */
  lamps: Lamp[] = [];
  private readonly all = new Map<string, One>();
  /** Those on their way, by their key. */
  private readonly moving = new Set<string>();
  private begun = false;
  /** What shines from now on. The first time everything does so at once, because you have only just arrived. */
  set(lamps: readonly Lamp[]) {
    const there = new Set<string>();
    for (const lamp of lamps) {
      const key = keyOf(lamp), one = this.all.get(key);
      there.add(key);
      if (!one) { const wide = this.begun ? 0 : lamp.wide; this.all.set(key, { lamp, wide, from: wide, to: lamp.wide, since: 0 }); if (this.begun) this.moving.add(key); continue; }
      one.lamp = lamp;
      if (one.to !== lamp.wide) this.goes(key, one, lamp.wide);
    }
    for (const [key, one] of this.all) if (!there.has(key) && one.to) this.goes(key, one, 0);
    this.begun = true;
    this.list();
  }
  private goes(key: string, one: One, to: number) { one.from = one.wide; one.to = to; one.since = 0; this.moving.add(key); }
  frame(elapsedMs: number) {
    if (!this.moving.size) return;
    for (const key of this.moving) {
      const one = this.all.get(key)!, k = Math.min(1, (one.since += elapsedMs) / (one.to > one.from ? COMES : GOES));
      one.wide = one.from + (one.to - one.from) * smooth(k);
      if (k < 1) continue;
      this.moving.delete(key);
      if (!one.to) this.all.delete(key);
    }
    this.list();
  }
  private list() { this.lamps = [...this.all.values()].filter(o => o.wide > 0.01).map(o => (o.wide === o.lamp.wide ? o.lamp : { ...o.lamp, wide: o.wide })); }
}
