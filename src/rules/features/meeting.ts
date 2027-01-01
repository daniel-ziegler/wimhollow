// A blast or shot that travels hits in the moment its drawn edge touches whoever is in its way. Only the browser knows where that edge is on somebody's own screen, so the two share the work:
// the rules decide a hit a little early, so that the news of it is there in time, and send everything that one hit does between two marks. The browser keeps all of that back until the edge it draws touches the body it draws (client/view/touch.ts).
// For anything new that travels: put `meets` around what one hit does here, and tell `touchOf(game).flies` where its edge is there.
import type { Adventure } from '../adventure';
import { STEP_MS } from '../config';
import { round } from '../numbers';
import type { Player } from '../world';
import type { Foe } from './combat';
import type { Imp } from './imps';

/** Whom something is about to hit: an enemy by its number, a person, a boss, or anything else that stands there. all: what follows from hits on several at once waits for the last of them. */
export type Met = { imp: number } | { person: number } | { boss: true } | { x: number; z: number; radius: number } | { all: Met[] };
/** Everything between `meets` and `met` belongs to one hit. by: whose. shot: which of theirs, by a name that its drawing knows. */
export type MeetNews = { meets: string; by: number; who: Met } | { met: string };

export const metOf = (who: Imp | Foe): Met => ('trail' in who ? { imp: who.id } : who.left !== undefined ? { boss: true } : { x: round(who.x), z: round(who.z), radius: 'radius' in who ? who.radius : 0.3 });
/** The hits of this step, by whose they are. */
const recent = new WeakMap<Adventure, Map<Player, { at: number; shot: string; who: Met[] }>>();
export function meets(adventure: Adventure, by: Player, shot: string, who: Met, hits: () => void) {
  const all = recent.get(adventure) ?? recent.set(adventure, new Map()).get(adventure)!, own = all.get(by);
  if (own?.at === adventure.now && own.shot === shot) own.who.push(who); else all.set(by, { at: adventure.now, shot, who: [who] });
  marked(adventure, by, shot, who, hits);
}
/** For what a step works out only after all of its hits, such as what an element does to everyone it reached: it shows together with them. Without such a hit it just runs. */
export function afterMeeting(adventure: Adventure, by: Player, runs: () => void) {
  const own = recent.get(adventure)?.get(by);
  if (!own || adventure.now - own.at > STEP_MS) runs(); else marked(adventure, by, own.shot, own.who.length > 1 ? { all: own.who } : own.who[0]!, runs);
}
function marked(adventure: Adventure, by: Player, shot: string, who: Met, runs: () => void) {
  adventure.news('combat', { meets: shot, by: by.id, who } satisfies MeetNews);
  try { runs(); } finally { adventure.news('combat', { met: shot } satisfies MeetNews); }
}
