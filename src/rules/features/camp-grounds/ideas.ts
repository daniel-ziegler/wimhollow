// Four camps that are each about one thing, which a group only gets through by playing differently than elsewhere:
// a wall of shields that somebody has to hold while the others go around, a place that has to stay clear of enemies, two that have to fall together, and flowers that grow back.
import { far } from '../../numbers';
import type { Imp } from '../imps';
import { FRONT, type Camp, type OnStage, type Who } from './stage';

/** HOLDS: how far a shield goes from its post, in tiles. */
const HOLDS = 1.5;
export const shields: Camp = {
  idea: 'One holds the shields in front, the others hit them from behind.',
  name: 'The Shield Wall', people: 'Three or four', size: 'medium', group: 4, level: 10, kind: 'hard',
  line: 'Three Barkguards stand shoulder to shoulder between the rocks, and blows on their shields do next to nothing. They turn to whoever is after them. So one of you holds their attention in front, and the others take the narrow ways around and hit them in the back. A healer mends them from behind, and a Bellstilt shoots petals over their heads.',
  gives: { blue_silk: 4 },
  build(s: OnStage) {
    for (const [r, u] of [[-3.2, -15.6], [3.4, -15.8]] as const) s.put('totem', r, u, FRONT);
    for (const [r, u] of [[-9.6, -9], [9.8, -3], [-6.4, 13.6], [7, 6.6], [2.4, -19.6]] as const) s.put('drygrass', r, u, r);
    s.put('deadwood', 5.8, 13, FRONT + 0.4); s.put('fire', 4.4, 9.2); s.put('hutthistle', -5.8, 10.4, FRONT); s.put('logseat', 2.4, 10.6, FRONT); s.put('crates', -8.6, 7.4, FRONT);
    // One post each, a step apart, so that nobody walks between them.
    const posts: [number, number][] = [[-1.9, -7.2], [0, -7.6], [1.9, -7.2]];
    const wall = s.squad([['barkguard', 'elite', ...posts[0]!], ['barkguard', 'master', ...posts[1]!], ['barkguard', 'elite', ...posts[2]!]], { near: 7, whole: true });
    const back = s.squad([['mender', 'veteran', 0, -1.6], ['bellstilt', 'master', -1.6, 6.4], ['whirl', 'veteran', 3, 5.6]], { near: 6 });
    // Someone on each way around, who gives them away.
    s.squad([['imp', 'veteran', -9.4, -3], ['imp', 'scrapper', -8.6, -0.8]], { near: 5 }); s.squad([['whirl', 'veteran', 9.4, -4.4], ['totter', 'veteran', 9, -2.2]], { near: 5 });
    s.says = 'Their shields stop nearly everything. Somebody has to get behind them.';
    s.lastChest(0, 12.8);
    let closed = false;
    s.each(() => {
      const up = wall.foes.filter(f => f.hp > 0);
      if (!closed && up.length < 3 && up.length) {
        // The rest close ranks around whoever mends them.
        closed = true; s.come([['imp', 'elite', -4.4, 7.6], ['netter', 'scrapper', 5.4, 8]], 'They close ranks around the healer, and call for help!');
        up.forEach((f, i) => { posts[wall.foes.indexOf(f)] = [(i - (up.length - 1) / 2) * 2.2, -2.8]; }); s.send(back);
      }
      for (const f of up) {
        const post = s.at(...posts[wall.foes.indexOf(f)]!), gap = far(f, post);
        // They never run people over, or the wall would fall apart by itself.
        f.memory.rushes = s.now + 5000;
        if (gap <= HOLDS) continue;
        const pull = Math.min(gap - HOLDS, 0.16);
        f.x += (post.x - f.x) / gap * pull; f.z += (post.z - f.z) / gap * pull;
      }
    });
  },
};

/** The chest takes so long to come up, in milliseconds, and sinks back so much slower. RING: how far from the winch it is wound. */
const WINDS = 46_000, SINKS = 0.35, RING = 4.6, POOLS = ['pool0', 'pool1', 'pool2', 'pool3'] as const;
export const well: Camp = {
  idea: 'Hold the ring, and keep every enemy out of it.',
  name: 'The Sunken Chest', people: 'Three or four', size: 'medium', group: 4, level: 10, kind: 'struggle', fewer: true,
  line: 'Imps have found something heavy at the bottom of the lake, and nearly have it up. Send them away and wind it up yourselves: it rises as long as one of you stands in the ring and no enemy does. More of them come over the three bridges, from another side each time. Decide who holds the ring and who meets them on the planks.',
  xp: 450,
  gives: { blue_silk: 4 }, rare: true,
  build(s: OnStage) {
    s.put('hoist', -1.9, 0.5, FRONT); s.put('windring', 0, 0, FRONT);
    const water = s.put('pool0', 0, 0, FRONT);
    s.put('crates', -5.2, 3.8, FRONT); s.put('fishbarrel', 5.4, 3, FRONT); s.put('netrack', -5.6, -3.2, FRONT + 0.2);
    s.put('boat', -4.2, -23.4, FRONT + 0.3); s.put('pierlamp', 1.8, -18.6, FRONT); s.put('logseat', 3.4, -22.6, FRONT);
    // Where they come from: a yard with nets, a camp under a sail, and a hut.
    s.put('hutpatched', -18.4, 4.4, FRONT); s.put('pierlamp', -13.4, 3.2, FRONT); s.put('boat', -20.6, -1.4, FRONT + 0.8);
    s.put('tent', 18.6, 0.6, FRONT); s.put('fire', 16, -4); s.put('pierlamp', 13.6, -3.2, FRONT);
    s.put('smokehut', 4.4, 19.6, FRONT); s.put('fishbarrel', -1.4, 20, FRONT); s.put('pierlamp', 2.6, 14.2, FRONT);
    // The last number is how much of its health each has. Two people found the fights 40% too long, and with today's builds 0.7 makes them that much shorter (`npm run balance:league`).
    const crew = s.squad([['imp', 'veteran', -2.6, 2.6, 0.7], ['imp', 'scrapper', 2.4, 2.2, 0.7], ['netter', 'scrapper', 0.4, 3.8, 0.7]], { near: 7 });
    const waves: readonly { at: number; says: string; who: readonly Who[] }[] = [
      { at: 0.04, says: 'They come from the left!', who: [['imp', 'elite', -15.6, 1.8, 0.7], ['imp', 'elite', -16.4, 0.4, 0.35], ['imp', 'veteran', -15.4, 3.2, 0.7]] },
      { at: 0.32, says: 'From the right! The Bellstilt shoots petals into the ring from far away.', who: [['bellstilt', 'elite', 16, -1.8, 0.7], ['imp', 'elite', 14.8, -1, 0.7], ['totter', 'elite', 15.4, -2.8, 0.35], ['imp', 'scrapper', 16.8, -0.6, 0.7]] },
      { at: 0.6, says: 'From behind, with nets!', who: [['totter', 'veteran', 1.6, 16.6, 0.7], ['netter', 'veteran', 0, 16.2, 0.7], ['imp', 'veteran', 3, 16, 0.7]] },
      { at: 0.86, says: 'The last ones, from all sides!', who: [['imp', 'master', 1.4, 16, 0.7], ['netter', 'elite', -15.6, 1.6, 0.7], ['imp', 'elite', 15, -1.6, 0.42]] },
    ];
    let risen = 0, next = 0, was = s.now, told = -1, up = false;
    s.says = 'Send the divers away, and then wind the chest up yourselves.';
    s.each(() => {
      const ms = s.now - was, middle = s.at(0, 0); was = s.now;
      if (up || crew.left) return;
      const holds = s.nearest(middle, RING) !== null, clear = !s.foesHere.some(f => f.hp > 0 && far(f, middle) < RING);
      if (holds && clear) risen = Math.min(1, risen + ms / WINDS); else if (!holds) risen = Math.max(0, risen - ms / WINDS * SINKS);
      const wave = waves[next];
      if (wave && risen >= wave.at) { next++; s.come(wave.who, wave.says); }
      const tenth = Math.floor(risen * 10) * 10 + (holds ? (clear ? 1 : 2) : 0);
      if (tenth !== told) { s.change(water, POOLS[risen < 0.2 ? 0 : risen < 0.5 ? 1 : risen < 0.8 ? 2 : 3]!); told = tenth; if (told % 10 !== 2 || risen > 0.02) s.says = `${Math.floor(risen * 10) * 10}% up. ${!holds ? 'Somebody has to stand in the ring.' : clear ? 'Keep the ring clear.' : 'Stuck: get them out of the ring!'}`; }
      if (risen < 1) return;
      up = true; s.change(water, 'pool0'); s.news({ t: 'burst', ...s.at(0, -2.6), radius: 2.2 }); s.news({ t: 'sound', what: 'coin' }); s.says = 'It is up! Beat whoever is left and open it.';
      s.lastChest(0, -2.6);
    });
  },
};

/** One that fell comes back after this long, in milliseconds, with that part of its health, unless the other one has fallen too. */
const TURNS_BACK = 12_000, BACK_WITH = 0.6;
/** Who helps them, where: in the valley, where the two Grumpeaks were guests, and on the mountain, where they live now (countries.ts). Otherwise it is the same fight. */
const HELP = { valley: { first: 'totter', elite: 'totter', last: 'whirl' }, mountain: { first: 'fleecer', elite: 'fleecer', last: 'oompaw' } } as const;
const twoBrothers = (help: (typeof HELP)[keyof typeof HELP], up = false): Camp => ({
  idea: 'Both have to fall together. Split up, or bring both low first.',
  name: 'The Two Brothers', people: 'Four', size: 'medium', group: 4, level: 15, kind: 'hard',
  line: `Two old Grumpeaks, each on ${up ? 'his own side of the ledge' : 'a rock of his own'}, and neither goes without the other. When one falls, a circle fills around him, and once it is full he gets up again, unless his brother has fallen too by then. Split up and beat both at the same time, or bring both low before you finish the first.${up ? '' : ' A bridge joins the rocks for whoever is needed on the other side.'}`,
  gives: { violet_silk: 1 }, rare: true,
  build(s: OnStage) {
    if (!up) for (const [r, u] of [[-3.8, -14], [4, -13.6], [-16.6, 0.6], [17, 0], [-9.8, 11.4], [10.2, 11]] as const) s.put('drygrass', r, u, r);
    if (!up) s.put('deadwood', -4.8, -7.4, FRONT + 0.3); s.put('totem', -5, -1.8, FRONT); s.put('totem', 5.2, up ? 0.4 : -2, FRONT);
    s.squad([[help.first, 'veteran', -1.6, -9.6], ['imp', 'veteran', 2.4, -8.8]], { near: 6 });
    const homes: [number, number][] = [[-14, 6], [14, 5.6]];
    const both = homes.map((at, i) => s.squad([['moletain', 'champion', ...at, 0.42], ...(i ? [[help.elite, 'elite', 16.6, 7.8], ['imp', 'elite', 12.4, 8.6], [help.last, 'veteran', 17, 4]] : [[help.elite, 'elite', -16.4, 7.6], ['imp', 'elite', -12.2, 8.8], ['netter', 'veteran', -17, 4]]) as Who[]], { near: 7 }));
    const now: (Imp | undefined)[] = both.map(q => q.foes[0]), back = [0, 0], fell: { x: number; z: number }[] = [];
    s.says = 'Neither goes without the other. Bring both down at the same time.';
    let over = false, called = false;
    s.lastChest(0, 16.4);
    s.each(() => {
      if (over) return;
      const down = now.map(f => !f || f.hp <= 0);
      if (down[0] && down[1]) { over = true; s.says = 'Both brothers are down!'; s.news({ t: 'sound', what: 'gate' }); return; }
      now.forEach((f, i) => {
        if (!down[i]) return;
        if (!back[i]) {
          back[i] = s.now + TURNS_BACK * s.slower; fell[i] = f ? { x: f.x, z: f.z } : s.at(...homes[i]!);
          s.says = 'One is down. He gets up again when the circle is full, so get the other one!';
          s.news({ t: 'mark', mark: { shape: 'spot', ...fell[i]!, radius: 1.9 }, ms: TURNS_BACK * s.slower });
          s.send(both[1 - i]!);
          // The first time, the one who still stands calls others to keep people away from him.
          if (!called) { called = true; const [r, u] = homes[1 - i]!; s.come([[help.elite, 'elite', r * 0.62, u - 6.4], ['imp', 'elite', r * 0.8, u + 5]], 'One is down, and his brother calls for help! Get him before the circle is full.'); }
        }
        if (s.now < back[i]!) return;
        back[i] = 0; now[i] = s.again(both[i]!, 'moletain', 'champion', fell[i]!, 0.42 * BACK_WITH) ?? f;
        s.says = 'He is up again. Neither goes without the other!'; s.news({ t: 'burst', ...fell[i]!, radius: 2.2 }); s.news({ t: 'sound', what: 'horn' });
      });
    });
  },
});
export const brothers = twoBrothers(HELP.valley), twins = twoBrothers(HELP.mountain, true);

/** What falls in a bed grows back after this long, in milliseconds, with that part of its health, as long as the bed is watered. */
const REGROWS = 11_000, GROWN = 0.6;
export const beds: Camp = {
  idea: 'Everything grows back until the one with the water is gone. Get to it first.',
  name: 'The Watered Garden', people: 'Three or four', size: 'medium', group: 4, level: 10, kind: 'hard',
  line: 'Somebody planted a garden that fights back. Whatever falls in a bed grows again, as long as the Drizzlepot behind it still waters the bed. So don’t stay with the flowers in front: get through to the one with the water first, and only then clear the bed. There are three beds, each one step higher than the last.',
  gives: { blue_silk: 1 },
  build(s: OnStage) {
    s.put('flowerarch', 2, -18.4, FRONT); s.put('crates', 6.6, -20.6, FRONT); s.put('fishbarrel', -9, -12.4, FRONT); s.put('honeysign', -1.4, -18.6, FRONT);
    for (const [r, u] of [[3.4, -9.8], [7, -10.6], [5.2, -7.6], [-4.4, 4.8], [-7.6, 5.6], [-3.4, 7.8], [-6.8, 8.4], [2.4, 16.8], [-2.6, 17], [0, 19.6]] as const) s.put('flowerbed', r, u, FRONT + r * 0.02);
    for (const [r, u] of [[9.4, -6.6], [-9.8, 9.6], [4.8, 20.4], [-5, 20.6]] as const) s.put('bellflower', r, u);
    s.put('flowerarch', -6, -1.6, FRONT); s.put('flowerarch', 6, 11, FRONT); s.put('petalthrone', 0, 22.6, FRONT);
    const plot = (says: string, pots: readonly Who[], all: readonly Who[]) => {
      const flowers = s.comers(all), regrows = REGROWS * s.slower, water = s.squad(pots, { near: 7 }), bed = s.squad(flowers, { near: 6, chosen: true }), /** What was cut down before everyone left grows back too. */ grow: { at: number; who: Who }[] = bed.foes.length ? [] : flowers.map(who => ({ at: s.now + regrows, who })), seen = new Set<Imp>(), who = new Map<Imp, Who>(bed.foes.map((f, i) => [f, flowers[i]!]));
      let dry = false;
      s.each(() => {
        if (!dry && !water.left) { dry = true; grow.length = 0; s.says = `${says} is dry. Nothing grows back there any more.`; s.news({ t: 'sound', what: 'out' }); }
        if (dry) return;
        for (const [f, w] of who) if (f.hp <= 0 && !seen.has(f)) {
          seen.add(f); grow.push({ at: s.now + regrows, who: w }); s.says = 'It grows back as long as the bed is watered. Get the Drizzlepot!';
          s.news({ t: 'mark', mark: { shape: 'spot', ...s.at(w[2], w[3]), radius: 0.95 }, ms: regrows });
        }
        for (const g of [...grow]) if (s.now >= g.at) { grow.splice(grow.indexOf(g), 1); const at = s.at(g.who[2], g.who[3]), f = s.again(bed, g.who[0], g.who[1], at, GROWN * (g.who[4] ?? 1)); if (f) who.set(f, g.who); s.news({ t: 'burst', ...at, radius: 1.2 }); }
      });
      return { water, bed };
    };
    plot('The first bed', [['drizzlepot', 'scrapper', 6.4, -5]], [['thistlurk', 'scrapper', 3.6, -11.6], ['thistlurk', 'grunt', 7.4, -12], ['thistlurk', 'scrapper', 5.2, -9.4]]);
    plot('The second bed', [['drizzlepot', 'veteran', -8.6, 9.4]], [['hive', 'scrapper', -5.4, 6.8], ['thistlurk', 'scrapper', -3.2, 4.6], ['thistlurk', 'scrapper', -7.8, 3.8]]);
    plot('The last bed', [['drizzlepot', 'veteran', -4.4, 21], ['mender', 'veteran', 4.4, 20.8]], [['bellstilt', 'elite', 0, 18.4, 0.5], ['thistlurk', 'scrapper', -3, 15.8], ['thistlurk', 'scrapper', 3.2, 15.6]]);
    s.says = 'Whatever falls in a bed grows back while it is watered.';
    s.lastChest(2.6, 21.4);
  },
};
