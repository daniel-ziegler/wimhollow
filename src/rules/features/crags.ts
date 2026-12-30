// The mountain's stones and blasts at work: how they come up, fly, break and hurt. How the three enemies walk and when
// they attack is in kinds/fleecer.ts, oompaw.ts and moletain.ts.
import type { Adventure } from '../adventure';
import { STEP_MS } from '../config';
import { addFoe, canBeHurt, impsIn, isDown, hurtPlayer, removeFoe } from './combat';
import { CRAGS, cragsIn, stoneAt, tell, wakeUp, type Blast, type Stone } from './crag-stones';
import type { Feature } from './feature';
import { STUNNED } from './stopped';
import { BLAST, besideLine } from './horn-blast';
import { kindOf } from './kinds';
import { digNow } from './kinds/grumpeak';
import { isUnder } from './kinds/moletain';
import { HORN, hornOf, hornOpen } from './kinds/oompaw';
import { far, round as tidy } from '../numbers';

const { stone: STONE } = CRAGS;

/** How wide a Moletain is out of the ground, for people and for blasts. */
export const PEAK_WIDE = 0.75;
/** What nobody can walk into: the stones that are up, and a Moletain out of the ground. */
export const bodiesOf = (stones: Iterable<{ x: number; z: number }>, foes: Iterable<{ readonly kind: string; readonly state: Parameters<typeof isUnder>[0]; x: number; z: number }>) =>
  [...[...stones].map(({ x, z }) => ({ x, z, radius: STONE.radius })), ...[...foes].filter(o => o.kind === 'moletain' && !isUnder(o.state) && o.state !== 'dead').map(({ x, z }) => ({ x, z, radius: PEAK_WIDE }))];

function rise(adventure: Adventure, stone: Stone) {
  stone.up = true;
  stone.foe = { x: stone.x, z: stone.z, radius: STONE.target, hit: (player, damage) => { stone.hp -= damage; stone.hitBy = player.id; if (stone.hp > 0) tell(adventure, { t: 'chip', id: stone.id, by: player.id }); else shake(adventure, stone); } };
  addFoe(adventure, stone.foe);
  for (const p of adventure.players.values()) if (far(p, stone) < stone.hits && canBeHurt(adventure, p)) hurtPlayer(adventure, p, stone.damage, far(p, stone) > 0.05 ? Math.atan2(p.x - stone.x, p.z - stone.z) : 0, STONE.push);
}
/** People broke it. A Moletain next to it flinches. */
function shake(adventure: Adventure, stone: Stone) { for (const o of impsIn(adventure).values()) if (o.kind === 'moletain' && o.state !== 'dead' && o.state !== 'sprout' && far(o, stone) < digNow().flinch) o.memory.shaken = 1; }

/** Moves a blast on, and returns whether it is still under way. */
function fly(adventure: Adventure, blast: Blast): boolean {
  const from = blast.gone, to = blast.gone += BLAST.speed * STEP_MS / 1000;
  let start = 0; const reach = BLAST.hits * (kindOf(blast.by).power?.reach ?? 1);
  for (const [i, a] of blast.way.entries()) {
    const b = blast.way[i + 1];
    if (!b) break;
    const wide = reach * (1 + blast.grows) ** i, long = far(a, b), dir = Math.atan2(b.x - a.x, b.z - a.z), at = (along: number) => ({ x: a.x + Math.sin(dir) * along, z: a.z + Math.cos(dir) * along });
    if (to > start && from < start + long) {
      // At first it also hits whoever stands beside the horn.
      const p = at(from ? Math.max(0, from - start) : -1), q = at(Math.min(long, to - start));
      if (i > 0) for (const o of impsIn(adventure).values()) if (o.kind === 'oompaw' && hornOpen(o) && besideLine(hornOf(o), p, q) < HORN.mouth && Math.cos(dir - o.facing) < 0) { o.memory.plugged = 1; return false; }
      for (const who of adventure.players.values()) if (!blast.hit.has(who) && besideLine(who, p, q) < wide && canBeHurt(adventure, who)) { blast.hit.add(who); hurtPlayer(adventure, who, blast.blow(i ? BLAST.bounced : BLAST.damage, i), dir, BLAST.push); }
    }
    start += long;
  }
  // By now `start` is how long the whole way is.
  return to < start;
}

// Stones that are still under the ground stay there, and are gone with the next step.
STUNNED.push((adventure, { id }) => { for (const s of cragsIn(adventure).stones) if (!s.up && s.by === id) { s.rises = Infinity; s.hp = 0; } });

export const crags: Feature = {
  joined(adventure, player) {
    const here = cragsIn(adventure), { now } = adventure;
    for (const s of here.stones) tell(adventure, { t: 'stone', id: s.id, x: s.x, z: s.z, in: s.rises - now, left: s.ends - now }, player);
    for (const [by, { x, z }] of here.coats) tell(adventure, { t: 'coat', by, at: [tidy(x), tidy(z)] }, player);
    for (const [who, { until, pace }] of here.numb) tell(adventure, { t: 'numb', who: who.id, left: until - now, pace }, player);
  },
  left(adventure, player) { wakeUp(adventure, player); },
  step(adventure) {
    const here = cragsIn(adventure), { now } = adventure, { land } = adventure;
    for (const [who, { until }] of [...here.numb]) if (now >= until || isDown(adventure, who)) wakeUp(adventure, who);
    if (here.coats.size) { const all = new Set(impsIn(adventure).values()); for (const [id, coat] of here.coats) if (!all.has(coat.by)) { here.coats.delete(id); tell(adventure, { t: 'coat', by: id, at: null }); } }
    here.peaks = [...impsIn(adventure).values()].filter(o => o.kind === 'moletain' && !isUnder(o.state) && o.state !== 'dead').map(({ x, z, state }) => ({ x, z, radius: PEAK_WIDE, raises: state === 'emerge' || state === 'wind' || state === 'slap' }));
    here.blasts = here.blasts.filter(blast => fly(adventure, blast));
    here.stones = here.stones.filter(s => {
      if (!s.up && now >= s.rises) rise(adventure, s);
      if (s.hp > 0 && now < s.ends) return true;
      if (s.foe) removeFoe(adventure, s.foe);
      tell(adventure, { t: 'crumble', id: s.id, by: s.hp > 0 ? 0 : s.hitBy });
      return false;
    });
    const bodies = bodiesOf(here.stones.filter(s => s.up), impsIn(adventure).values());
    land.setBodies('crags', bodies);
    if (!bodies.length) return;
    for (const p of adventure.players.values()) { const at = { x: p.x, z: p.z }; if (land.keepOut(at)) adventure.moveTo(p, at.x, at.z); }
    // Enemies go around stones too, except one that digs under them or flies.
    for (const o of impsIn(adventure).values()) {
      if (o.kind === 'moletain' || o.state === 'pounce' || o.state === 'spring' || o.state === 'dead') continue;
      const stone = stoneAt(adventure, o, kindOf(o).radius);
      if (!stone) continue;
      const gap = far(o, stone) || 0.01, need = STONE.radius + kindOf(o).radius, x = stone.x + (o.x - stone.x) / gap * need, z = stone.z + (o.z - stone.z) / gap * need;
      if (land.isFree(x, z)) { o.x = x; o.z = z; }
    }
  },
};
