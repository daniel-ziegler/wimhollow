// What shows you, without a look at the map, that something your Treasure map marks is near: a glimmer that flies off toward it once (view/features/find-glimmer.ts), and a sign at the edge of the screen that stays (ui/features/find-sign.ts).
// On trial: only where the address says `finds=both`, `finds=glimmer` or `finds=sign`, with buttons to switch between them.
import { bestAxe, cuts, WOODS, type Wood } from '../rules/chopping';
import { bestPick, breaks, ORES, type Ore } from '../rules/mining';
import { far } from '../rules/numbers';
import { query } from './address';
import { findsNear, type Find } from './finds-near';
import type { Game } from './game';
import { inFight } from './others';

export type FindLead = 'glimmer' | 'sign' | 'both' | 'off';
const asked = query.get('finds');
export const TRIES_LEADS = asked !== null;
export const findLead: { how: FindLead } = { how: asked === 'glimmer' || asked === 'sign' || asked === 'both' ? asked : 'off' };

/** In tiles: a find leads you from this far away, and until you are `more` further. One that leads stays until another is this much nearer, so that two rocks side by side don't take turns. Once it was announced, it is so again only after you have been `again` away from it. */
const LEADS = { far: 45, more: 6, nearer: 4, again: 62 } as const;
/** In milliseconds: how often it looks again, and how long a second find waits with its announcement when two come at once. */
const EVERY = 200, APART = 900;
/** Deep and pale, for its light. */
export const LEAD_TONES: Partial<Record<Find['icon'], readonly [deep: number, pale: number]>> = {
  amber: [0xe08a2a, 0xffe9a8], dawnsilver: [0x7fa6d8, 0xf2f8ff], rose_quartz: [0xe07aa4, 0xffe6ee], nightglass: [0x8a6fe0, 0xe6dcff], golden: [0xe0a020, 0xfff3b0], moon_tree: [0x7d9ff0, 0xeaf2ff], ember_pine: [0xe8683a, 0xffdfb4],
};
const WOOD_OF: Partial<Record<Find['icon'], Wood>> = { golden: 'golden', moon_tree: 'moon', ember_pine: 'ember' };
export const leadId = ({ x, z }: Find) => `${x},${z}`;
/** What bounces off your tools stays on the map alone. */
function yours(game: Game, { icon }: Find) {
  const wood = WOOD_OF[icon];
  return wood ? wood in WOODS && cuts(bestAxe(game.bag), wood) : icon in ORES && breaks(bestPick(game.bag), icon as Ore);
}

let of: Game | null = null, at = -Infinity, leads: readonly Find[] = [];
/** Which finds were announced, and when. */
const told = new Map<string, { find: Find; since: number }>();
/** How long ago a find was announced, in milliseconds. Below 0 it is about to be. */
export const toldFor = (find: Find, now: number) => now - (told.get(leadId(find))?.since ?? now);
/** For trying it: whatever is near is announced again. */
export function tellAgain() { told.clear(); leads = []; at = -Infinity; }
/** At most two: the nearest find, and the nearest rare tree if that is another one. None in a fight. */
export function findLeads(game: Game): readonly Find[] {
  const now = performance.now();
  if (of !== game) { of = game; tellAgain(); }
  if (!game.me || findLead.how === 'off' || inFight()) return leads = [];
  if (now - at < EVERY) return leads;
  at = now;
  const you = game.me.shown, led = new Set(leads.map(leadId)), away = (find: Find) => far(find, you) - (led.has(leadId(find)) ? LEADS.nearer : 0);
  const near = findsNear(game).filter(find => find.prized && yours(game, find) && far(find, you) < LEADS.far + (led.has(leadId(find)) ? LEADS.more : 0)).sort((a, b) => away(a) - away(b));
  for (const [id, { find }] of told) if (far(find, you) > LEADS.again) told.delete(id);
  const first = near[0], tree = near.find(find => WOOD_OF[find.icon]);
  leads = first ? tree && tree !== first ? [first, tree] : [first] : [];
  let since = now;
  for (const find of leads) if (!told.has(leadId(find))) { told.set(leadId(find), { find, since }); since += APART; }
  return leads;
}
