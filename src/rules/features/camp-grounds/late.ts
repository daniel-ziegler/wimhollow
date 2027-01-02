// The two camps that end at a hard boss: a door that waits for the Tollstorm, the camp, a gate that falls once nobody is left there, and behind it the boss's own ground (features/late.ts, bosses/).
import { far } from '../../numbers';
import { lateOpen } from '../late';
import { stun, standUp } from '../combat';
import { FRONT, type Camp, type HoardLook, type Squad, type Stage, type Who } from './stage';

/** A group that has to fall before the gate does: which of its five slabs has their light, and where they are, for the words at the gate. */
type Keeper = readonly [slab: number, squad: Squad, where: string];
/** The lights on the gate, as `worn` of its slabs. */
const LIGHT = { lit: 1, out: 2 } as const;
/** How near people come to the gate before they read what it waits for, how far they go before they read it again, and from how few on the map shows where the last ones are. Places of the last ones go out this often, in milliseconds. */
const GATE = { near: 5, away: 10, few: 4, every: 600 } as const;
/** The door at the start, and the gate before the boss, which has a light for each group that has to fall for it. leads: what waits behind it. */
function doors(s: Stage, inner: number, keepers: readonly Keeper[], leads: string) {
  for (const u of [-41.4, inner]) for (const r of [-3.5, 3.5]) s.put('stormpillar', r, u, FRONT);
  const door = s.gate([-2.2, -42], [2.2, -42], 'stormdoor', 'stormdooropen'), gate = s.gate([-2.2, inner], [2.2, inner], 'stormdoor', 'stormdooropen'), at = s.at(0, inner), before = s.at(0, -42);
  const squads = keepers.map(([, squad]) => squad), said = new Set<number>(), hums = new Set<number>();
  let up = squads.filter(q => q.left).length, next = 0, told = '';
  s.leads = `The gate at the top is open: ${leads}`;
  if (lateOpen(s.adventure)) door.fall();
  if (s.done || (squads[0]?.foes.length === 0 && !up)) gate.fall();
  s.each(() => {
    if (!door.open && lateOpen(s.adventure)) { door.fall(); s.says = 'The storm is over, and the door is open.'; }
    // To everyone who stands before it, because outside the camp nobody reads what the camp says.
    if (!door.open) for (const p of s.adventure.players.values()) {
      const off = far(p, before);
      if (off > GATE.away) hums.delete(p.id);
      if (off > GATE.near || hums.has(p.id)) continue;
      hums.add(p.id); s.adventure.say(p, 'The door hums like the great storm on the mountain. As long as that storm goes on, nobody gets in.');
    }
    if (!gate.open) for (const [slab, squad] of keepers) { const post = gate.posts[slab]!, worn = squad.left ? LIGHT.lit : LIGHT.out; if (post.state.worn !== worn) s.adventure.change(post, { worn }); }
    const left = keepers.filter(([, squad]) => squad.left), many = left.reduce((n, [, squad]) => n + squad.left, 0), were = up;
    up = left.length;
    if (!gate.open && !up) { gate.fall(); s.says = s.leads; } else if (up < were) s.says = up > 2 ? `A light on the gate has gone out. ${up} still burn.` : `A light on the gate has gone out. Only those ${list(left.map(([, , where]) => where))} are left.`;
    const last = many <= GATE.few ? squads.flatMap(q => q.foes).filter(f => f.hp > 0).map(({ x, z }) => ({ x: Math.round(x), z: Math.round(z) })) : [], way = JSON.stringify([gate.open, last]);
    if (way !== told && (s.now >= next || gate.open)) { told = way; next = s.now + GATE.every; s.news({ t: 'way', gate: at, open: gate.open, last }); }
    if (!gate.open) for (const p of s.here) {
      const off = far(p, at);
      if (off > GATE.away) said.delete(p.id);
      if (off > GATE.near || said.has(p.id)) continue;
      said.add(p.id); s.adventure.say(p, `The gate opens when all its lights are out. Still there: ${list(left.map(([, squad, where]) => `${squad.left} ${where}`))}.`);
    }
  });
}
const list = (all: readonly string[]) => all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`;

/** How long the drums call before the sleepers hear them, in milliseconds, and how many hits a drum takes. */
const DRUM = { calls: 14_000, hits: 4 } as const;
/** Someone who only stands there when at least so many people play: these camps are for four, but the way to the bosses has to be there for two as well. */
type For = readonly [people: number, who: Who];
const crowd = (s: Stage, who: readonly Who[], more: readonly For[]): Who[] => [...who, ...more.flatMap(([people, one]) => s.adventure.players.size >= people ? [one] : [])];
export const barracks: Camp = {
  idea: 'Two posts with a drum each. Silence it, or the whole barracks wakes.',
  name: 'Brightbeard’s Barracks', people: 'Four', size: 'large', group: 4, level: 16, kind: 'deadly',
  line: 'The watch of the old city never went home. A post on each side of the yard has a drum: once a fight there has begun, break it soon, or everybody who sleeps in the barracks comes out. When nobody is left, the gate opens to the one who still walks his rounds.',
  gives: { violet_silk: 1, blue_silk: 2 }, rare: true,
  build(s: Stage) {
    // ---- the yard ----
    for (const r of [-6, 6]) { s.put('pierlamp', r, -37.6, FRONT); s.put('banner', r * 1.2, -35.4); }
    s.put('rack', -9.6, -26.4, FRONT + 0.2); s.put('rack', 9.8, -26, FRONT - 0.2); s.put('warrug', 0, -28, FRONT); s.put('crates', 11.6, -33.4, FRONT); s.put('fire', 0, -23.6);
    const yard = s.squad(crowd(s, [['barkguard', 'elite', 0, -29], ['imp', 'elite', -4, -27], ['imp', 'veteran', 4, -27]], [[4, ['netter', 'veteran', 0, -25]]]), { near: 6 });
    // ---- a post on each side ----
    const posts = ([[-1, [['imp', 'elite', -19, -14], ['mender', 'veteran', -22, -11]], [[3, ['imp', 'veteran', -17.4, -10.6]]]], [1, [['cub', 'master', 19, -14], ['cub', 'elite', 21.4, -12.6]], [[3, ['netter', 'elite', 22, -11]], [4, ['imp', 'veteran', 17.4, -10.6]]]]] as const).map(([side, who, more]) => {
      s.put('lookout', side * 25.4, -16.6, FRONT); s.put('pierlamp', side * 15.4, -15.6, FRONT); s.put('crates', side * 26, -10.6, FRONT); s.put('logseat', side * 22.6, -7.4, FRONT); s.put('banner', side * 17.6, -6.6);
      return { drum: s.put('drum', side * 20.4, -8, FRONT), squad: s.squad(crowd(s, who, more), { near: 6 }), up: true, called: 0, over: false };
    });
    // ---- where the others sleep ----
    s.put('hutpatched', -11, 5.4, FRONT - 0.2); s.put('hut', 11, 5.4, FRONT + 0.2); s.put('laundry', -7.4, 7.8, FRONT); s.put('cookpot', 7, -3.4, FRONT); s.put('rack', 6.6, 7.8, FRONT);
    const places = crowd(s, [['imp', 'elite', -6.6, 2.6], ['imp', 'veteran', -3.4, 0.4]], [[3, ['netter', 'veteran', 3.8, 1]], [3, ['imp', 'veteran', 6.4, 3.4]], [4, ['barkguard', 'veteran', -3.6, 4.6]]]);
    for (const [, , r, u] of places) s.put('bedroll', r, u, FRONT);
    const sleepers = s.squad(places, { sleeps: true }), captain = s.squad([['imp', s.adventure.players.size > 2 ? 'champion' : 'elite', 0, 8]], { near: 5 });
    s.lastChest(3.4, 7.4);
    s.rest(-1.6, -2.6, [yard, ...posts.map(p => p.squad), sleepers, captain], 'The barracks are empty. Rest before you go through the gate.');
    s.says = 'The watch still stands here. If a drum calls for long, the barracks wake. The gate at the top has a light for each group and opens when all are out.';
    for (const post of posts) { let hits = 0; const off = s.target(post.drum, 0.9, () => { if (++hits < DRUM.hits) return; off(); post.up = false; s.change(post.drum, 'hutdown'); s.news({ t: 'sound', what: 'break' }); s.news({ t: 'burst', x: post.drum.x, z: post.drum.z, radius: 1.2 }); }); }
    s.each(() => {
      if (!sleepers.sleeps) return;
      for (const post of posts) {
        if (post.over) continue;
        if (!post.called) { if (post.squad.fights && post.up) { post.called = s.now; s.says = 'They drum! Break the drum, or the barracks wake.'; s.news({ t: 'sound', what: 'horn' }); } continue; }
        if (!post.up || !post.squad.left) { post.over = true; s.says = 'The drum is silent, and the others sleep on.'; } else if (s.now - post.called > DRUM.calls) { post.over = true; s.says = 'The drum has woken the barracks!'; s.send(sleepers); return; }
      }
      for (const one of sleepers.foes) if (one.rests && (one.hitBy.size || sleepers.foes.some(o => o !== one && !o.rests && o.hp > 0 && far(o, one) < 3.6))) s.wake(sleepers, [one]);
    });
    // Last, so that its words about the lights come before those about the drums.
    doors(s, 13, [[0, posts[0]!.squad, 'at the post on the left'], [1, yard, 'in the yard'], [2, captain, 'before the gate'], [3, sleepers, 'at the huts'], [4, posts[1]!.squad, 'at the post on the right']], 'somebody still walks his rounds behind it.');
  },
};

/** A heap of food: how many blows bring it down, how near people have to be to eat of it, and for how long the enemies around it only pick up snacks. */
const HOARD = { hits: 5, near: 9, busy: 2.6 } as const;
export const larder: Camp = {
  idea: 'Three heaps of food. Knocking one over heals you and keeps whoever guards it busy, once.',
  name: 'The Pandragon’s Pantry', people: 'Four', size: 'large', group: 4, level: 16, kind: 'deadly',
  line: 'Something enormous naps down here, and everybody brings it food so that it goes on napping. Each hollow has a heap of it: hit the heap until it falls over, and everyone near gets a bite and is healed, while the enemies dive after the snacks. That works only once, so wait for the right moment. When nobody is left, the way opens to whoever all of this is for.',
  gives: { violet_silk: 1, blue_silk: 2 }, rare: true,
  build(s: Stage) {
    for (const [r, u] of [[-5.6, -37.4], [5.6, -37.4], [-25, -18.6], [-12.6, -16], [25.4, -5], [13.4, 1.8]] as const) s.put(r > 0 ? 'bigcap' : 'smallcaps', r, u, FRONT);
    for (const [r, u] of [[7.4, -33.6], [-7, -24.4], [-26, -9.4], [26, 5.4], [-4.4, 7]] as const) s.put('deadwood', r, u, FRONT + r);
    const hollows: readonly { look: HoardLook; at: readonly [number, number]; who: readonly Who[]; more: readonly For[] }[] = [
      { look: 'hoardgold', at: [5.4, -26.4], who: [['whirl', 'elite', 0, -29], ['bellstilt', 'veteran', -4, -27.4], ['whirl', 'veteran', 3.4, -31]], more: [[4, ['whirl', 'veteran', 1, -25.4]]] },
      { look: 'hoardgreen', at: [-22.6, -8.6], who: [['prismhorn', 'elite', -19, -13], ['bellstilt', 'veteran', -20.6, -9.4]], more: [[3, ['drizzlepot', 'elite', -23, -12]], [4, ['whirl', 'veteran', -16.4, -10.6]]] },
      { look: 'hoardred', at: [23, 5], who: [['huffball', 'elite', 20, 1]], more: [[3, ['whirl', 'elite', 17, 2.6]], [4, ['bellstilt', 'veteran', 23.6, -1.4]]] },
    ];
    const squads = hollows.map(({ look, at, who, more }) => {
      const heap = s.put(look, ...at), squad = s.squad(crowd(s, who, more), { near: 6.5 });
      let hits = 0;
      const off = s.target(heap, 0.9, () => {
        if (++hits < HOARD.hits) { s.adventure.change(heap, { worn: Math.min(4, hits) }); return; }
        off(); s.change(heap, 'hoardout'); s.news({ t: 'sound', what: 'break' }); s.news({ t: 'burst', x: heap.x, z: heap.z, radius: 3.4 });
        for (const p of s.able) if (far(p, heap) < HOARD.near) standUp(s.adventure, p);
        for (const foe of s.foesHere) if (far(foe, heap) < HOARD.near) stun(s.adventure, foe, HOARD.busy);
        s.says = 'Snacks everywhere! A bite heals you, and they are busy picking them up.';
      });
      return squad;
    });
    s.lastChest(3.6, 8.8);
    s.rest(-2.6, 10.4, squads, 'Nobody is left here. Rest before you wake it.');
    s.says = 'So much food! Knock a heap over in a fight: a bite heals you and keeps them busy, once. The gate at the top has a light for each hollow and opens when all are out.';
    doors(s, 15, [[0, squads[1]!, 'in the hollow on the left'], [2, squads[0]!, 'in the first hollow'], [4, squads[2]!, 'in the hollow on the right']], 'something large snores behind it.');
  },
};
