// What this browser believes about the abilities of pendants on trial (rules/powers.ts): who is hidden, large or in the air, and which banners stand.
// Your own begin with your press (ui/features/abilities.ts), and what the server says about that press a moment later is the same one.
import type { PowerNews } from '../rules/features/powers';
import { LEAPING, POWER_INFO, VANISHING, type ClothLook, type Power } from '../rules/powers';
import type { Game } from './game';
import { hands } from './hands';

/** What an ability does, in words for a mouse or for fingers. */
export const powerSays = (power: Power): string => (hands.touch && POWER_INFO[power].touch) || POWER_INFO[power].says;

export interface Banner { id: number; by: number; x: number; z: number; cloth: ClothLook; at: number; ends: number }
type Began = Extract<PowerNews, { t: 'on' }>;
/** How long the server's word about your own press is taken for the same one, in milliseconds. */
const SAME = 1500;

export class PowerState {
  /** Since when somebody is hidden. */
  readonly hidden = new Map<number, number>();
  /** Since when somebody is large. */
  readonly giants = new Map<number, number>();
  readonly banners = new Map<number, Banner>();
  /** Until when you are in the air, where no attack begins. */
  aloft = 0;
  private readonly told = new Map<Power, number>();
  /** Your own press, before the server has heard of it. */
  foretold(power: Power, now: number) { this.told.set(power, now); if (power === 'leap') this.aloft = now + LEAPING.airs; }
  /** Whether this is news, and not what you did yourself a moment ago. */
  hear(m: Began, you: number, now: number, own = false): boolean {
    if (m.power === 'banner' && m.id !== undefined) this.banners.set(m.id, { id: m.id, by: m.by, x: m.x, z: m.z, cloth: m.cloth ?? 'plain', at: now, ends: now + m.ms });
    const since = this.told.get(m.power);
    if (!own && m.by === you && since !== undefined && now - since < SAME) { this.told.delete(m.power); return false; }
    if (m.power === 'vanish') this.hidden.set(m.by, now);
    if (m.power === 'giant') this.giants.set(m.by, now);
    return true;
  }
  /** Whether they still were. */
  over(who: number, power: Power): boolean { return power === 'vanish' ? this.hidden.delete(who) : power === 'giant' && this.giants.delete(who); }
  /** Whether your next attack comes out of hiding. Whoever only holds the button down stays hidden for a moment, or nobody would see it. null: not yet. */
  strikes(you: number, held: boolean, now: number): boolean | null { const since = this.hidden.get(you); return since === undefined ? false : held && now - since < VANISHING.shown ? null : true; }
  clear() { this.hidden.clear(); this.giants.clear(); this.banners.clear(); this.told.clear(); this.aloft = 0; }
}
const states = new WeakMap<Game, PowerState>();
export const powersOf = (game: Game): PowerState => states.get(game) ?? states.set(game, new PowerState()).get(game)!;
