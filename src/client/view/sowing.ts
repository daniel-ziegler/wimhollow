// Whoever fills a planter bends over it and strews the seeds along the strip that is being sown. Only the person at this screen: nobody else's browser knows of it (filling.ts).
import { clamp } from '../../rules/numbers';
import { sweepsOf, type Sweep } from '../filling';
import { gardenSounds } from '../garden-sounds';
import type { Game } from '../game';
import type { Fight } from '../fight';

/** How fast they bend down and stand up again, in milliseconds, and how long they wait for the other half before they do. */
const BENDS = 90, WAITS = 260;
/** The strewing: how often the hand goes from side to side over one strip, and how far the chest turns along, in radians. */
const STREWS = 2, TURNS = 0.2;

export class Sowing {
  private down = 0; private seen = -Infinity; private way = 0; private strewn = 0; private before = 0;
  /** The last throw that was heard: which strip it fell on, and which one on that strip it was. */
  private thrown: { strip: Sweep; nth: number } | null = null;
  constructor(private readonly game: Game, private readonly fight: Fight) {}

  /** Whether the strewing was heard just now, so that the seeds that come up don't sound again. */
  strewed(now: number): boolean { return now - this.seen < 1200; }

  frame(now: number): void {
    const { game } = this, person = game.people.get(game.you), ms = Math.min(100, now - this.before); this.before = now;
    if (!person) { this.down = 0; return; }
    const strip = sweepsOf(game).find(s => s.k > 0 && s.k < 1 && s.shows === 1), { shown } = person;
    if (strip) {
      // The middle of the soil's front, which moves along the strip.
      const along = (strip.back ? -1 : 1) * (strip.k - 0.5), x = strip.x + (strip.wide >= strip.deep ? along * strip.wide : 0), z = strip.z + (strip.wide >= strip.deep ? 0 : along * strip.deep);
      const to = Math.atan2(x - shown.x, z - shown.z), from = this.down > 0.02 ? this.way : shown.facing, gap = Math.atan2(Math.sin(to - from), Math.cos(to - from));
      this.way = from + gap * (1 - Math.exp(-ms / BENDS)); const nth = Math.floor(strip.k * STREWS);
      if (strip !== this.thrown?.strip || nth !== this.thrown.nth) { gardenSounds.play('sow', game, { x, z }); this.thrown = { strip, nth }; }
      this.strewn += ms; this.seen = now;
    }
    const busy = person.walking || this.fight.busy(person.id, now);
    this.down += ((!busy && now - this.seen < WAITS ? 1 : 0) - this.down) * (1 - Math.exp(-ms / BENDS));
    if (this.down < 0.01) { this.down = 0; this.strewn = 0; return; }
    if (this.fight.busy(person.id, now)) return;
    const k = this.down, wrap = Math.atan2(Math.sin(this.way - shown.facing), Math.cos(this.way - shown.facing)), side = Math.sin(this.strewn / 560 * STREWS * Math.PI);
    person.drawn = Math.min(person.drawn, 1 - k);
    person.pose = { ...person.pose, turn: shown.facing + wrap * k, lean: 0.42 * k, drop: 2.6 * k, twist: TURNS * side * k, stride: 0.3 * k, arms: [{ up: 0.15 * k, out: 0 }, { up: clamp(0.8 + 0.16 * side) * k, out: 0.9 * k }] };
  }
}
