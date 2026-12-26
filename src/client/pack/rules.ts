// The build rules. No line here names a pair of items: a pendant says what an attack is made of, a core piece says its shape and moment,
// and a charm changes the same four numbers on whatever its arrow points at. Charms add up, so mixed ones do more than many of one kind. What a piece reaches is only its arrows, and what a core
// piece accepts is only a number of links.
export type Cell = readonly [x: number, y: number];
export type Element = 'fire' | 'lightning' | 'frost' | 'wind' | 'shadow' | 'radiance' | 'life';
export type Shape = 'slash' | 'stamp';
export interface Mods { size: number; quick: number; strong: number; times: number }
export type CoreSlot = 'weapon' | 'shield' | 'pendant' | 'spell' | 'hat' | 'boots';
/** What a section is for. A section without one takes anything. */
export type Area = 'weapon' | 'offhand' | 'body' | 'feet';
/** The pocket of the piece it leaves from, and where to: 0 right, 1 down, 2 left, 3 up. */
export type Arrow = readonly [pocket: number, way: number];
/** What a charm may look at around itself. */
interface Around { empty: number; charms: number; bugs: number; powered: boolean }
/** `second`: how much comes back each second, `pond`: the same beside water, `hit`: for each enemy your weapon hits, `dash`: for each dash past an enemy. */
export interface Source { max: number; second?: number; pond?: number; hit?: number; dash?: number }
export interface Spell { damage: number; hits: number; size: number; wait: number; cost: number }
export interface Piece {
  name: string; cells: readonly Cell[]; says: string; arrows: readonly Arrow[];
  /** What it is. It lies only in sections for that, or in ones that take anything. A piece without it is universal and lies anywhere. */ home?: Area; core?: CoreSlot; element?: Element; shape?: Shape; /** How many links a core piece takes. */ links?: number;
  mod?: (around: Around) => Partial<Mods>; /** What it stores to pay for spells, and what fills it. */ source?: Source; /** A spell of its own: `damage` for each of its `hits`. */ spell?: Spell; more?: number; bug?: true; carries?: true; copies?: true;
}
const R = 0, D = 1, L = 2, U = 3;
const one: readonly Cell[] = [[0, 0]], two: readonly Cell[] = [[0, 0], [1, 0]];
const piece = <T extends Record<string, Piece>>(all: T): { [K in keyof T]: Piece } => all;

export const PIECES = piece({
  sword: { name: 'Thorn Sword', cells: [[0, 0], [0, 1], [0, 2]], arrows: [], home: 'weapon', links: 2, core: 'weapon', shape: 'slash', says: 'Slash, slash, smash. Its power flies ahead as a slash, and the smash sends it out in a line.' },
  maul: { name: 'Acorn Maul', cells: [[0, 0], [1, 0], [0, 1], [1, 1]], arrows: [], home: 'weapon', links: 3, core: 'weapon', shape: 'stamp', says: 'Two slow stamps. Its power rolls out from you as a ring.' },
  fire: { name: 'Fire Pendant', cells: one, arrows: [[0, R]], home: 'body', links: 2, core: 'pendant', element: 'fire', says: 'Hits burn for half as much again. Every third hit burns for longer. The strongest, but it has only one arrow.' },
  lightning: { name: 'Lightning Pendant', cells: one, arrows: [[0, R], [0, L]], home: 'body', links: 2, core: 'pendant', element: 'lightning', says: 'Hits jump on to 2 more enemies. Every third hit calls a bolt from the sky that stuns them. Arrows on two opposite sides.' },
  frost: { name: 'Frost Pendant', cells: one, arrows: [[0, R]], home: 'body', links: 3, core: 'pendant', element: 'frost', says: 'Hits chill enemies. Every third hit freezes them, and the next blow shatters the ice for much more. One arrow, but it takes one more link.' },
  wind: { name: 'Wind Pendant', cells: one, arrows: [[0, R], [0, D], [0, L]], home: 'body', links: 2, core: 'pendant', element: 'wind', says: 'Hits pull enemies together. Every third hit spins up a whirlwind that knocks them into each other. The weakest, but it has three arrows.' },
  shadow: { name: 'Shadow Pendant', cells: one, arrows: [[0, R], [0, L]], home: 'body', links: 2, core: 'pendant', element: 'shadow', says: 'A shadow strikes again after each hit. Every third hit bursts into darkness that clings to others. Arrows on two opposite sides.' },
  radiance: { name: 'Radiant Pendant', cells: one, arrows: [[0, R], [0, D]], home: 'body', links: 2, core: 'pendant', element: 'radiance', says: 'Hits burn a little brighter. Every third hit calls down a pillar of light that hurts enemies, and heals everyone on your side near it at once. Arrows around one corner.' },
  life: { name: 'Life Pendant', cells: one, arrows: [[0, R], [0, U]], home: 'body', links: 2, core: 'pendant', element: 'life', says: 'Beams of light tangle whoever you hit. Every third hit bursts into bloom, and lets you and a friend heal bit by bit. Arrows around one corner.' },
  shield: { name: 'Acorn Shield', cells: two, arrows: [], home: 'offhand', links: 1, core: 'shield', says: 'Blocks a hit now and then, and pushes back whoever threw it. With power, the push carries it.' },
  burst: { name: 'Thistle Burst', cells: two, arrows: [], links: 2, core: 'spell', spell: { damage: 12, hits: 1, size: 2.8, wait: 7, cost: 35 }, says: 'A spell: thorns burst out all around you. With a pendant’s power, they carry it.' },
  breath: { name: 'Snapdragon', cells: two, arrows: [], links: 2, core: 'spell', spell: { damage: 5, hits: 3, size: 3.6, wait: 6, cost: 30 }, says: 'A spell: the flower breathes out in front of you and hits 3 times, so with a pendant’s power it sets off the third hit by itself.' },
  rain: { name: 'Acorn Rain', cells: two, arrows: [], links: 2, core: 'spell', spell: { damage: 9, hits: 5, size: 0.95, wait: 9, cost: 45 }, says: 'A spell: 5 acorns fall from the sky, wherever enemies are. With a pendant’s power, each lands with it.' },
  orbit: { name: 'Dandelion Ring', cells: two, arrows: [], links: 2, core: 'spell', spell: { damage: 5, hits: 6, size: 1.75, wait: 10, cost: 40 }, says: 'A spell: 3 seeds circle you for 4 seconds and hit whoever comes close. With a pendant’s power, they carry it.' },
  boots: { name: 'Leather Boots', cells: two, arrows: [], home: 'feet', links: 1, core: 'boots', says: 'Dash. With power, the dash leaves a trail.' },
  hat: { name: 'Leaf Hood', cells: [[0, 0], [0, 1], [1, 1]], arrows: [], home: 'body', links: 1, core: 'hat', says: 'When something hurts you, a gust pushes enemies away. With power, the gust carries it.' },
  big: { name: 'Puffcap', cells: two, arrows: [[0, D], [1, R]], mod: () => ({ size: 1.4 }), says: '40% bigger.' },
  quick: { name: 'Quick Feather', cells: one, home: 'feet', arrows: [[0, R]], mod: () => ({ quick: 1.3 }), says: '30% quicker.' },
  strong: { name: 'Bramble Thorn', cells: one, home: 'weapon', arrows: [[0, R]], mod: () => ({ strong: 1.3 }), says: '30% stronger.' },
  twice: { name: 'Twin Cherry', cells: [[0, 0], [1, 0], [1, 1]], arrows: [[2, R]], mod: () => ({ times: 2 }), says: 'It all happens a second time, at half strength.' },
  stone: { name: 'Grumpy Stone', cells: two, home: 'offhand', arrows: [[0, L]], mod: () => ({ strong: 1.7, quick: 0.8 }), says: '70% stronger, but 20% slower.' },
  nest: { name: 'Magpie Nest', cells: [[0, 0], [1, 0], [0, 1], [1, 1]], arrows: [[3, R]], mod: a => ({ strong: 1 + 0.1 * a.charms, size: 1 + 0.1 * a.charms }), says: '10% stronger and bigger for every charm that touches the nest.' },
  snail: { name: 'Shy Snail', cells: one, arrows: [[0, R]], bug: true, mod: a => ({ strong: 1 + 0.16 * a.empty }), says: '16% stronger for every empty pocket beside the snail.' },
  bee: { name: 'Queen Bee', cells: two, home: 'body', arrows: [[1, R]], bug: true, mod: a => ({ quick: 1 + 0.18 * a.bugs }), says: '18% quicker for every other bug that touches the queen.' },
  ladybird: { name: 'Ladybird', cells: one, home: 'body', arrows: [[0, R], [0, L]], bug: true, mod: () => ({ strong: 1.15 }), says: '15% stronger, on two opposite sides. A bug.' },
  firefly: { name: 'Firefly', cells: one, arrows: [[0, R]], bug: true, mod: a => ({ strong: a.powered ? 1.45 : 1 }), says: '45% stronger, but only for something that has a pendant’s power. A bug.' },
  gourd: { name: 'Dew Gourd', cells: one, arrows: [[0, R], [0, L]], source: { max: 100, second: 5, pond: 22 }, says: 'Like mana: deep but slow. Holds 100. Refills 5 a second, or 22 beside water.' },
  hive: { name: 'Buzz Hive', cells: one, arrows: [[0, R]], source: { max: 40, hit: 4 }, says: 'Like energy: small but quick. Holds 40. Refills 4 for each enemy your weapon hits.' },
  pinwheel: { name: 'Breeze Pinwheel', cells: one, arrows: [[0, R]], source: { max: 50, dash: 25 }, says: 'Holds 50. Refills 25 for each dash past an enemy.' },
  dew: { name: 'Raindrop', cells: one, arrows: [[0, R]], copies: true, says: 'Does whatever the charm behind it does.' },
  knot: { name: 'Root Knot', cells: one, arrows: [[0, R]], more: 2, says: 'Room for 2 more links, and takes none itself. A pendant also gets arrows on all four sides.' },
  twine: { name: 'Twine', cells: two, arrows: [[1, R]], carries: true, says: 'Whatever points at it, it carries on to where its own arrow points. One thing at a time.' },
});
export type PieceId = keyof typeof PIECES;
export const PIECE_IDS = Object.keys(PIECES) as PieceId[];
export const info = (id: PieceId): Piece => PIECES[id];

// ---- what it lies on: sections that you wear, move around, add and take off ----
export const AREAS: Record<Area, string> = { weapon: 'weapon', offhand: 'off-hand', body: 'body', feet: 'feet' };
export interface Pouch { name: string; cells: readonly Cell[]; /** Takes only this and universal pieces. Without one it takes anything. */ area?: Area; good?: string; bad?: string }
const pouch = <T extends Record<string, Pouch>>(all: T): { [K in keyof T]: Pouch } => all;
export const POUCHES = pouch({
  sheath: { name: 'Bark Strip', area: 'weapon', cells: [[0, 0], [0, 1], [0, 2], [0, 3]] },
  sling: { name: 'Broad Patch', area: 'weapon', cells: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]] },
  grip: { name: 'Shield Patch', area: 'offhand', cells: [[0, 0], [0, 1], [1, 1]] },
  vest: { name: 'Leaf Patch', area: 'body', cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  cloak: { name: 'Long Patch', area: 'body', cells: [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]] },
  cuffs: { name: 'Boot Strip', area: 'feet', cells: [[0, 0], [1, 0], [2, 0]] },
  satchel: { name: 'Plain Patch', cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]] },
  belt: { name: 'Crooked Patch', cells: [[1, 0], [2, 0], [0, 1], [1, 1]] },
  sack: { name: 'Big Patch', cells: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2], [1, 3]], bad: 'your dash is back 40% later' },
  thorny: { name: 'Thorny Patch', cells: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], good: 'everything is 20% stronger', bad: 'you have one heart less' },
  moss: { name: 'Moss Patch', cells: [[0, 0], [1, 0], [2, 0], [1, 1]], good: 'a core piece that lies partly in it takes 1 more link' },
  silk: { name: 'Silk Patch', cells: [[0, 0], [1, 0], [1, 1]], good: 'every charm in it counts half again as much' },
});
export type PouchId = keyof typeof POUCHES;
export const POUCH_IDS = Object.keys(POUCHES) as PouchId[];
/** The space to lay sections out on, and how many one can wear. */
export const WIDE = 7, TALL = 7, STRAPS = 6;
/** How many sources one can wear. */
export const SOURCES = 2;
/** Only one of each can be worn, however much room there is. */
export const ONLY_ONE: Record<Exclude<CoreSlot, 'spell'>, string> = { weapon: 'main-hand weapon', shield: 'off-hand', pendant: 'pendant', hat: 'hood', boots: 'pair of boots' };
/** What casts each active ability, in this order. There are never more abilities than keys. A pendant is one, and so is each extra spell. */
export const KEYS = ['right', 'shift', 'r'] as const;
export type Key = (typeof KEYS)[number];
export const isActive = (id: PieceId) => PIECES[id].core === 'pendant' || PIECES[id].core === 'spell';
/** Whether two pieces do the same job, so that only one can be worn. */
export const sameJob = (a: PieceId, b: PieceId) => { const x = info(a).core; return a !== b && !!x && x !== 'spell' && x === info(b).core; };

export interface Placed { x: number; y: number; turn: number }
export interface Pack { pieces: Partial<Record<PieceId, Placed>>; pouches: Partial<Record<PouchId, Placed>>; /** Which ability comes on which key, first to last. Without it the pendant comes first. */ order?: readonly PieceId[] }

export function turned(cells: readonly Cell[], turn: number): Cell[] {
  let now = cells.map(([x, y]): [number, number] => [x, y]);
  for (let i = 0; i < ((turn % 4) + 4) % 4; i++) now = now.map(([x, y]) => [-y, x]);
  const left = Math.min(...now.map(c => c[0])), top = Math.min(...now.map(c => c[1]));
  return now.map(([x, y]) => [x - left, y - top]);
}
const at = (cells: readonly Cell[], to: Placed): Cell[] => turned(cells, to.turn).map(([x, y]) => [x + to.x, y + to.y]);
export const cellsOf = (id: PieceId, to: Placed) => at(PIECES[id].cells, to);
export const pouchCells = (id: PouchId, to: Placed) => at(POUCHES[id].cells, to);
const key = (x: number, y: number) => `${x},${y}`;
const names = <K extends string>(o: Partial<Record<K, unknown>>) => Object.keys(o) as K[];

export interface Pocket { pouch: PouchId; area: Area | null }
/** Every pocket, and what it belongs to. */
export function pockets(pack: Pack): Map<string, Pocket> {
  const all = new Map<string, Pocket>();
  for (const id of names(pack.pouches)) for (const c of pouchCells(id, pack.pouches[id]!)) all.set(key(...c), { pouch: id, area: POUCHES[id].area ?? null });
  return all;
}
/** Whether a piece lies all in sections made for it, where it works better. */
export function atHome(id: PieceId, to: Placed, room: Map<string, Pocket>): boolean {
  const { home, core } = info(id);
  return cellsOf(id, to).every(c => { const p = room.get(key(...c)); return (!!home && p?.area === home) || (!core && p?.pouch === 'silk'); });
}
export const inField = (cells: Cell[]) => cells.every(([x, y]) => x >= 0 && y >= 0 && x < WIDE && y < TALL);
export const fits = (id: PieceId, to: Placed, room: Map<string, Pocket>) => cellsOf(id, to).every(([x, y]) => { const p = room.get(key(x, y)); return !!p && (!p.area || !info(id).home || p.area === info(id).home); });
export function inWay(pieces: Pack['pieces'], id: PieceId, to: Placed) {
  const mine = new Set(cellsOf(id, to).map(c => key(...c)));
  return names(pieces).filter(o => o !== id && cellsOf(o, pieces[o]!).some(c => mine.has(key(...c))));
}
/** Whether a section can lie there: inside the space, and on no other section. */
export function sews(pack: Pack, id: PouchId, to: Placed): boolean {
  const { [id]: _, ...pouches } = pack.pouches; void _;
  const cells = pouchCells(id, to), room = pockets({ pieces: {}, pouches });
  return inField(cells) && !cells.some(c => room.has(key(...c)));
}
/** Leaves out sections that can't lie where they are, and pieces without the right pockets under them. */
export function tidy(pack: Pack): Pack {
  const pouches: Pack['pouches'] = {}, pieces: Pack['pieces'] = {};
  for (const id of names(pack.pouches)) if (names(pouches).length < STRAPS && sews({ pieces: {}, pouches }, id, pack.pouches[id]!)) pouches[id] = pack.pouches[id]!;
  const room = pockets({ pieces: {}, pouches });
  for (const id of names(pack.pieces)) { const { source } = info(id); if (fits(id, pack.pieces[id]!, room) && !(source && names(pieces).filter(o => info(o).source).length >= SOURCES) && !inWay(pieces, id, pack.pieces[id]!).length && !names(pieces).some(o => sameJob(o, id)) && !(isActive(id) && names(pieces).filter(isActive).length >= KEYS.length)) pieces[id] = pack.pieces[id]!; }
  return { ...pack, pieces, pouches };
}
/** The abilities one wears, in the order of their keys. */
export function abilities({ pieces, order = [] }: Pack): PieceId[] {
  const place = (id: PieceId) => { const i = order.indexOf(id); return i >= 0 ? i : info(id).core === 'pendant' ? -1 : order.length; };
  return names(pieces).filter(isActive).sort((a, b) => place(a) - place(b)).slice(0, KEYS.length);
}

// ---- what a pack does ----
export const WAYS: readonly Cell[] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
/** An arrow as it lies in the pack. 'on' works, 'full' points at a piece with no link left, 'off' points at nothing that it can help. */
export interface Link { from: PieceId; x: number; y: number; way: number; to: PieceId | null; state: 'on' | 'full' | 'off'; power: boolean }
export interface Core { id: PieceId; powered: boolean; home: boolean; mods: Mods; used: number; links: number; /** What pays for it, if it is a spell. */ sources: PieceId[] }
export interface Build { element: Element | null; cores: Partial<Record<Exclude<CoreSlot, 'spell'>, Core>>; /** The pendant's spell and the extra ones, one for each key. */ actives: Core[]; arrows: Link[]; /** What each charm gives now. */ gives: Partial<Record<PieceId, Partial<Mods>>>; home: PieceId[]; pouches: PouchId[]; pockets: number }

export function work(pack: Pack): Build {
  const { pieces } = pack, here = names(pieces), room = pockets(pack), owner = new Map<string, PieceId>(), cells = new Map(here.map(id => [id, cellsOf(id, pieces[id]!)]));
  for (const id of here) for (const c of cells.get(id)!) owner.set(key(...c), id);
  const beside = (id: PieceId) => { const mine = new Set(cells.get(id)!.map(c => key(...c))), out = new Set<string>(); for (const [x, y] of cells.get(id)!) for (const [dx, dy] of WAYS) { const k = key(x + dx, y + dy); if (!mine.has(k)) out.add(k); } return [...out]; };
  const pointsAt = (id: PieceId, [pocket, way]: Arrow) => { const w = (way + pieces[id]!.turn) % 4, [x, y] = cells.get(id)![pocket]!; return { x, y, way: w, to: owner.get(key(x + WAYS[w]![0], y + WAYS[w]![1])) ?? null }; };
  /** A dewdrop does what the charm behind it does. */
  const doing = (id: PieceId): Piece | null => {
    const seen = new Set<PieceId>();
    while (info(id).copies) { if (seen.has(id)) return null; seen.add(id); const behind = pointsAt(id, [0, 2]).to; if (!behind || info(behind).core || info(behind).carries) return null; id = behind; }
    return info(id);
  };
  // Every arrow, from the top left on, because a full piece keeps the first ones. Twine carries one thing.
  const pendant = here.find(id => info(id).core === 'pendant') ?? null, busy = new Set<PieceId>(), extra = new Map<PieceId, number>();
  const follow = (to: PieceId | null): { to: PieceId | null; via: PieceId[] } => { const via: PieceId[] = []; while (to && info(to).carries && !via.includes(to)) { via.push(to); to = pointsAt(to, info(to).arrows[0]!).to; } return { to: to && info(to).core ? to : null, via }; };
  const arrows: (Link & { via: PieceId[]; does: Piece | null })[] = [];
  const list = (ids: PieceId[], ways: (id: PieceId) => readonly Arrow[]) => {
    const all = ids.flatMap(id => ways(id).map(a => { const p = pointsAt(id, a), { to, via } = follow(p.to); return { from: id, x: p.x, y: p.y, way: p.way, to, via, does: doing(id), state: 'off' as Link['state'], power: id === pendant }; }));
    return all.sort((a, b) => a.y - b.y || a.x - b.x || a.way - b.way);
  };
  const home = (id: PieceId) => atHome(id, pieces[id]!, room);
  const all = new Map<PieceId, Core>(), gives: Build['gives'] = {};
  for (const id of here) { const p = info(id); if (p.core) all.set(id, { id, powered: false, mods: { size: 1, quick: 1, strong: 1, times: 1 }, used: 0, sources: [], home: home(id), links: p.links! + Number(home(id)) + Number(cells.get(id)!.some(c => room.get(key(...c))?.pouch === 'moss')) }); }
  const run = (batch: typeof arrows, then: (a: (typeof arrows)[number], core: Core) => boolean | void) => {
    for (const a of batch) {
      arrows.push(a);
      const core = a.to && all.get(a.to);
      if (!core || a.to === a.from) continue;
      if (a.via.some(v => busy.has(v)) || (!a.does?.more && core.used >= core.links)) { a.state = 'full'; continue; }
      if (then(a, core) === false) continue;
      a.state = 'on'; a.via.forEach(v => busy.add(v)); if (!a.does?.more) core.used++;
    }
  };
  const others = here.filter(id => id !== pendant && !info(id).core && !info(id).carries && !info(id).source);
  run(list(others.filter(id => doing(id)?.more), id => info(id).arrows), (a, core) => { core.links += a.does!.more!; extra.set(core.id, 1); });
  if (pendant) run(list([pendant], id => (extra.has(id) ? [0, 1, 2, 3].map((w): Arrow => [0, w]) : info(id).arrows)), (_, core) => { if (core.powered || core.id === pendant) return false; core.powered = true; });
  // Sources come before charms, so that a full spell keeps what pays for it.
  run(list(here.filter(id => info(id).source), id => info(id).arrows), (a, core) => { const { core: slot } = info(core.id); if ((slot !== 'pendant' && slot !== 'spell') || core.sources.includes(a.from)) return false; core.sources.push(a.from); });
  run(list(others.filter(id => !doing(id)?.more), id => info(id).arrows), (a, core) => {
    const { from, does } = a;
    if (!does?.mod) return false;
    const near = beside(from), touching = new Set(near.map(k => owner.get(k)).filter(o => o !== undefined));
    const m = does.mod({ empty: near.filter(k => room.has(k) && !owner.has(k)).length, charms: [...touching].filter(o => !info(o).core && !info(o).source).length, bugs: [...touching].filter(o => info(o).bug).length, powered: core.powered || core.id === pendant });
    const more = home(from) ? 1.5 : 1, given: Partial<Mods> = {};
    for (const k of names(m)) { given[k] = k === 'times' ? m[k]! : 1 + (m[k]! - 1) * (m[k]! > 1 ? more : 1); if (k === 'times') core.mods[k] = m[k]!; else core.mods[k] += given[k]! - 1; }
    gives[from] = given;
  });
  // Twine's own arrow shows whether something came through.
  for (const id of here.filter(id => info(id).carries)) { const p = pointsAt(id, info(id).arrows[0]!), through = arrows.find(a => a.state === 'on' && a.via.includes(id)); arrows.push({ from: id, ...p, state: through ? 'on' : 'off', power: through?.power ?? false, via: [], does: null }); }
  const pouches = names(pack.pouches);
  if (pouches.includes('thorny')) for (const c of all.values()) c.mods.strong += 0.2;
  const cores: Build['cores'] = {}; for (const [id, c] of all) { const { core } = info(id); if (core && core !== 'spell') cores[core] = c; }
  return { element: pendant ? info(pendant).element! : null, cores, actives: abilities(pack).map(id => all.get(id)!), arrows, gives, home: here.filter(home), pouches, pockets: room.size };
}

/** What a build comes to, in numbers. The screen and the picture both read this. */
/** What an element does. `share`: what each hit adds, of its own damage. `third`: what the third hit on the same enemy does, to it alone for fire, lightning and life, and else to those around it. */
export const ELEMENTS: Record<Element, { word: string; share: number; third: number; hit: string; then: string; left: string }> = {
  fire: { word: 'fire', share: 0.5, third: 8, hit: 'Burns for a moment longer.', then: 'Hits harder and burns for longer.', left: 'Flames that keep burning.' },
  lightning: { word: 'lightning', share: 0.35, third: 10, hit: 'Each blow jumps on to 2 more enemies.', then: 'Calls a bolt from the sky, which stuns them.', left: 'Sparks that crackle on the ground.' },
  frost: { word: 'frost', share: 0, third: 0, hit: 'Chills them.', then: 'Freezes them. The next blow shatters the ice for much more.', left: 'Ice and sharp crystals.' },
  wind: { word: 'wind', share: 0, third: 5, hit: 'Pulls others closer.', then: 'A whirlwind knocks them into each other.', left: 'Whirls that wander on.' },
  shadow: { word: 'shadow', share: 0.4, third: 6, hit: 'A shadow strikes them again a moment later.', then: 'Bursts into darkness that clings to others.', left: 'Dark flames and pools.' },
  radiance: { word: 'radiance', share: 0.15, third: 8, hit: 'Burns a little brighter, for more damage.', then: 'Calls down a pillar of light. Its wave heals everyone near at once.', left: 'Glints that hang in the air.' },
  life: { word: 'life', share: 0, third: 5, hit: 'Tangles them for a moment.', then: 'Bursts into bloom. Beams from it let you and a friend heal bit by bit.', left: 'Small sprouts of light.' },
};
const WEAPON = { slash: { hits: [6, 6, 12], ms: 1270, line: 6 }, stamp: { hits: [14, 14], ms: 1520, line: 3 } } as const;
/** An extra spell in numbers. */
export interface Extra { id: PieceId; powered: boolean; damage: number; hits: number; size: number; wait: number; cost: number; times: number }
export interface Sums {
  hits: number[]; combo: number; extra: number; line: { damage: number; far: number } | null;
  spell: { shape: Shape | 'ball'; damage: number; size: number; wait: number; cost: number; times: number } | null;
  /** The element itself: what a hit adds, the third hit's own damage, and how much harder a blow on ice is. */
  power: { extra: number; third: number; shatter: number };
  /** One for each active ability, in the order of their keys. The pendant's has no `extra`. */
  actives: { id: PieceId; extra: Extra | null; wait: number; cost: number }[];
  dash: { wait: number; charges: number; trail: number; size: number } | null;
  gust: { size: number; damage: number; wait: number; times: number } | null;
  guard: { wait: number; size: number; damage: number; times: number } | null;
  health: number;
}
export function sums({ element, cores, actives, pouches }: Build): Sums {
  const { weapon, shield, pendant, boots, hat } = cores, shape = weapon && info(weapon.id).shape, share = element ? ELEMENTS[element].share : 0, soul = pendant?.mods.strong ?? 1;
  const base = shape ? WEAPON[shape] : { hits: [2, 2, 2], ms: 1080, line: 0 }, w = weapon?.mods ?? { size: 1, quick: 1, strong: 1, times: 1 }, on = weapon?.powered ?? false;
  const hits = base.hits.map(h => h * w.strong);
  const extra = ({ id, powered, mods }: Core): Extra => { const own = info(id).spell!; return { id, powered, damage: own.damage * mods.strong, hits: own.hits, size: own.size * mods.size, wait: own.wait / mods.quick, cost: own.cost / mods.quick, times: mods.times }; };
  const spell: Sums['spell'] = pendant && element ? { shape: on ? shape! : 'ball', damage: 14 * soul * (on ? w.strong : 1), size: pendant.mods.size * (on ? w.size : 1), wait: 4 / pendant.mods.quick, cost: 20 / pendant.mods.quick, times: pendant.mods.times } : null;
  return {
    hits, combo: base.ms / w.quick / 1000, extra: on ? share * soul : 0,
    line: on ? { damage: hits.at(-1)! * 0.5 * soul, far: base.line * w.size } : null,
    spell, power: { extra: share * soul, third: element ? ELEMENTS[element].third * soul : 0, shatter: 1 + 1.5 * soul },
    actives: actives.map(c => { const x = info(c.id).spell ? extra(c) : null, { wait, cost } = x ?? spell!; return { id: c.id, extra: x, wait, cost }; }),
    dash: boots ? { wait: 4 / boots.mods.quick * (pouches.includes('sack') ? 1.4 : 1), charges: boots.mods.times, trail: boots.powered ? 6 * boots.mods.strong * soul : 0, size: boots.mods.size } : null,
    gust: hat ? { size: 2.2 * hat.mods.size, damage: hat.powered ? 10 * hat.mods.strong * soul : 0, wait: 8 / hat.mods.quick, times: hat.mods.times } : null,
    guard: shield ? { wait: 6 / shield.mods.quick, size: 1.6 * shield.mods.size, damage: 4 * shield.mods.strong + (shield.powered ? 8 * shield.mods.strong * soul : 0), times: shield.mods.times } : null,
    health: pouches.includes('thorny') ? 80 : 100,
  };
}
