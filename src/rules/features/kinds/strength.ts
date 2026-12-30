// How much stronger an enemy is than the numbers in its own file: the Mushroom Hollow's in Alpha 1.0, where people have gear, and
// any on a higher step of the ladder (ranks.ts). Bosses aren't in this.
import type { Kind } from './kind';
import { ABOVE } from './ranks';
import { REMADE } from './remade';

/** Health and damage of every kind that lives in the Hollow, next to the numbers in its own file. */
export const HOLLOW_WITH_GEAR = { health: 2.5, damage: 1.5 } as const;
const PLAIN = { health: 1, damage: 1 } as const;
/** From this much health on, a tier adds less and less to it, and to the size: nobody wants to hit the same big one forever. EASES: how fast that goes for health. A Champion Fleecer has about four times the health of a plain one, where an imp has ten. */
const BIG = 32, EASES = 0.65;
/** No step up to Champion 1 lifts a blow over this. People begin with 100 health. */
export const MOST_BLOW = 75;
const place = (kind: Kind, gear: boolean) => (gear && kind.hollow ? HOLLOW_WITH_GEAR : PLAIN);
/** How much of what a tier adds counts for a kind with this much health, from 0 to 1. */
export const shareOf = (health: number) => Math.min(1, Math.sqrt(BIG / health));
const tougher = (kind: Kind, gear: boolean) => { const { health } = place(kind, gear); return health * (kind.power ? kind.power.health ** (shareOf(kind.hp * health) ** EASES) * (1 + ABOVE.health * kind.power.above) * (kind.sturdy ?? 1) : 1); };
/** Its health when nothing has hurt it. lasts: so many times as much, see lasting.ts. */
export const fullHealth = (kind: Kind, imp: { readonly form: number; readonly lasts?: number }, gear: boolean): number => Math.round((kind.full?.(imp) ?? kind.hp) * tougher(kind, gear) * (imp.lasts ?? 1) * 10) / 10;
/** What a blow takes that does this much by the numbers of its kind. gear: whether the world has gear. */
export function blowOf(kind: Kind, damage: number, gear: boolean): number {
  const plain = Math.round(damage * place(kind, gear).damage * (REMADE.on ? REMADE.mean : 1) * 10) / 10;
  if (!kind.power) return plain;
  // Those that hit hard already get less on top, as with health.
  const more = (kind.power.damage - 1) * (0.5 + 0.5 * shareOf(kind.hp * place(kind, gear).health));
  const all = Math.min(MOST_BLOW, plain * (1 + more));
  return Math.max(plain, Math.round(Math.max(all, Math.min(kind.heavy ?? MOST_BLOW, all * (kind.fierce ?? 1))) * (1 + ABOVE.damage * kind.power.above)));
}
/** How hard a mix is, for whoever picks enemies up to a limit: a plain imp is 1. It counts how long it lasts, how hard it hits and what else it can do. */
export function threatOf(kind: Kind, plain: number, gear: boolean): number {
  const { power } = kind;
  if (!power) return plain;
  const lasts = tougher(kind, gear) / place(kind, gear).health, hits = kind.damage ? blowOf(kind, kind.damage, gear) / blowOf({ ...kind, power: undefined }, kind.damage, gear) : power.damage;
  const tricks = 1 + 0.15 * (power.stubborn + power.together) + 0.1 * power.slips + 0.5 * power.leads + 0.02 * power.spots;
  return Math.round(plain * (lasts * hits) ** 0.8 * power.speed * power.haste / Math.sqrt(power.rest) * tricks * 10) / 10;
}
