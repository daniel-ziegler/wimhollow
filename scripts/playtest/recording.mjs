// Reads a recording's file from /playtest, and says in words what each player did, saw and stood next to.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

export function readRecording(file) {
  const lines = readFileSync(file, 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line)), head = lines.shift();
  if (head?.format !== 'wimhollow-playtest-1') throw new Error('This isn’t a recording from /playtest');
  const runs = new Map(), warnings = [];
  for (const part of lines) { const key = `${part.number} ${part.run}`; if (!runs.has(key)) runs.set(key, []); runs.get(key).push(part); }
  const players = new Map(head.playtest.devices.map(d => [d.number, { ...d, events: [] }]));
  for (const parts of runs.values()) {
    parts.sort((a, b) => a.part - b.part);
    const { number } = parts[0], missing = parts.at(-1).part + 1 - parts.length;
    if (missing) warnings.push(`${missing} parts of player ${number} never arrived, so there are gaps of about 10 seconds each.`);
    for (const { content } of parts) {
      const text = content.startsWith('gz:') ? gunzipSync(Buffer.from(content.slice(3), 'base64')).toString() : content;
      for (const line of text.split('\n')) players.get(number)?.events.push(JSON.parse(line));
    }
  }
  const marks = [...head.playtest.marks];
  for (const player of players.values()) {
    player.events.sort((a, b) => a[0] - b[0]);
    player.name ||= player.events.find(e => e[1] === 'start')?.[2].name ?? '';
    player.label = `P${player.number}${player.name ? ` ${player.name}` : ''}`;
    marks.push(...player.events.filter(e => e[1] === 'mark').map(e => e[0]));
  }
  return { playtest: head.playtest, players: [...players.values()], marks: marks.sort((a, b) => a - b), warnings };
}

const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** What the screen always shows, so that it says nothing. */
const ALWAYS = ['worn', 'hotbar', 'satchel', 'map', 'friends', 'leaves-layer', 'cairn-buttons', 'gathered', 'punch', 'dash', 'over'];

/** Follows one player through the recording. rules: what read.mjs loaded from src/rules. */
export class Follow {
  constructor(player, rules) {
    this.rules = rules; this.player = player; this.next = 0; this.log = [];
    this.at = null; this.screen = {}; this.using = null; this.things = new Map(); this.objects = new Map(); this.bag = {}; this.people = new Map(); this.others = new Map(); this.creatures = new Map(); this.map = null; this.you = 0; this.froze = -Infinity;
  }
  /** Goes on up to this moment, and writes down in words what happened on the way. */
  until(time) {
    const { events } = this.player;
    for (; this.next < events.length && events[this.next][0] <= time; this.next++) {
      const [at, what, more] = events[this.next], words = this.take(at, what, more);
      if (words) this.log.push({ at, words, x: this.at?.x, z: this.at?.z });
    }
    return this;
  }
  take(at, what, more) {
    switch (what) {
      case 'start': {
        const { rules: { LANDS } } = this;
        this.screen = {}; this.using = null; this.map = LANDS[more.land]?.() ?? null;
        if (more.now) { this.you = more.now.you; this.arrive(more.now.things, more.now.people, more.now.bag); }
        return `began to be recorded: ${more.alone ? 'playing alone' : 'in the shared world'}, ${more.touch ? 'touch' : 'mouse or keyboard'}, window ${more.screen.join(' x ')}, version ${more.build}`;
      }
      case 'at': this.at = { x: more[0], z: more[1], facing: more[2], tall: more[3], mouse: more.length > 4 ? { x: more[4], z: more[5] } : null }; return null;
      case 'others': this.others = new Map(more.map(([id, x, z]) => [id, { x, z }])); return null;
      case 'using': this.using = more; return more && `could press E: ${more}`;
      case 'key': return /^(Key[WASD]|Arrow|Shift)/.test(more) ? null : `pressed ${more.replace(/^(Key|Digit)/, '')}`;
      case 'press': return more.on ? `pressed the button “${more.text || more.on}”` : more.ground ? `clicked the ground at ${more.ground.join(', ')}${this.atSpot(...more.ground)}` : null;
      case 'ui': {
        const said = [];
        for (const [name, text] of Object.entries(more)) {
          const before = this.screen[name];
          if (text === null) delete this.screen[name]; else this.screen[name] = text;
          if (ALWAYS.includes(name) || name === 'using' || (name === 'hearts' && before === undefined)) continue;
          if (name === 'hearts') said.push(`health ${text}`);
          else if (text === null) { if (before) said.push(`“${name}” went away`); } else if (text !== before) said.push(text ? `screen shows ${name}: “${text}”` : `“${name}” appeared`);
        }
        return said.join('; ') || null;
      }
      case 'pace': return more.over50 > 5 || more.pictures / more.seconds < 25 ? `slow: ${Math.round(more.pictures / more.seconds)} pictures a second, ${more.over50} stutters, the worst ${more.worst} ms` : null;
      case 'slow': {
        // One line for a bad stretch. `pace` says how bad all of it was.
        const again = at - this.froze < 5000;
        this.froze = at;
        return again ? null : `the picture froze for ${more} ms`;
      }
      case 'error': return `ERROR ${more}`;
      case 'page': return more === 'hidden' ? 'left the page or locked the screen' : 'came back to the page';
      case 'link': return more === 'lost' ? 'lost the connection' : 'the connection ended';
      case 'mark': return 'the lining-up sound played on this device';
      case 'full': return 'too much was waiting, so moves and messages are left out from here on';
      case 'say': return more.t === 'use' ? `used ${this.nameOf(this.things.get(more.id)) ?? `thing ${more.id}`}` : more.t === 'useItem' ? `used the item ${more.item} at ${more.x.toFixed(1)}, ${more.z.toFixed(1)}`
        : more.t === 'ask' && more.feature === 'combat' ? null : more.t === 'ask' ? `asked ${more.feature}: ${short(more.ask)}` : more.t === 'hello' ? null : `${more.t} ${short(more)}`;
      case 'hear': return this.hear(at, more);
      default: return null;
    }
  }
  arrive(things, people, bag) {
    this.things = new Map(things.map(t => [t.id, t])); this.people = new Map(people.map(([id, name]) => [id, name])); this.bag = bag ?? {};
    const me = people.find(([id]) => id === this.you);
    if (me && me[2] !== undefined) this.at ??= { x: me[2], z: me[3], facing: 0, tall: 0, mouse: null };
  }
  hear(at, m) {
    const who = id => (id === this.you ? 'they' : this.people.get(id) ?? `person ${id}`);
    switch (m.t) {
      case 'welcome':
        this.you = m.you; this.map = this.rules.LANDS[m.wild?.land]?.() ?? this.map;
        this.arrive(m.adventure?.things ?? [], m.players.map(p => [p.id, p.name, p.x, p.z]), m.adventure?.bag); this.objects = new Map(m.objects.map(o => [o.id, o]));
        return `came into the world, with ${m.players.length} there`;
      case 'joined': this.people.set(m.player.id, m.player.name); return `${m.player.name} joined`;
      case 'left': { const name = who(m.id); this.people.delete(m.id); return `${name} left`; }
      case 'thing': {
        const old = this.things.get(m.thing.id), here = this.at && near(this.at, m.thing) < 12;
        this.things.set(m.thing.id, m.thing);
        const news = Object.entries(m.thing.state).filter(([k, v]) => old?.state[k] !== v);
        return here && !['bramble'].includes(m.thing.kind) ? `${old ? 'changed' : 'new'}: ${this.nameOf(m.thing)}${old && news.length ? ` (${news.map(([k, v]) => `${k} ${v}`).join(', ')})` : ''} ${this.where(m.thing)}` : null;
      }
      case 'thingGone': { const thing = this.things.get(m.id); this.things.delete(m.id); return thing && this.at && near(this.at, thing) < 12 ? `gone: ${this.nameOf(thing)} ${this.where(thing)}` : null; }
      case 'placed': this.objects.set(m.object.id, m.object); return null;
      case 'removed': this.objects.delete(m.id); return null;
      case 'bag': {
        const old = this.bag, changed = [...new Set([...Object.keys(old), ...Object.keys(m.bag)])].map(k => [k, (m.bag[k] ?? 0) - (old[k] ?? 0)]).filter(([, n]) => n);
        this.bag = m.bag;
        return changed.length ? `bag: ${changed.map(([k, n]) => `${n > 0 ? '+' : ''}${n} ${k}`).join(', ')}` : null;
      }
      case 'learned': return `learned the recipe ${m.recipe}`;
      case 'say': return `was told: “${m.text}”`;
      case 'refused': return `was refused: ${m.why}`;
      case 'news': return this.news(at, m.feature, m.news, who);
      default: return null;
    }
  }
  news(at, feature, n, who) {
    const { IMP_KINDS, IMP_KIND_IDS } = this.rules, seen = (key, name, x, z, extra = '') => this.creatures.set(key, { name, x, z, at, extra });
    if (feature === 'combat') {
      if (n.imps) { for (const i of n.imps) seen(`imp ${i[0]}`, IMP_KINDS[IMP_KIND_IDS[i[8]]]?.name ?? IMP_KIND_IDS[i[8]] ?? 'enemy', i[1], i[2], `health ${i[6]}${i[7] ? ', angry' : ''}`); return null; }
      if ('health' in n && 'most' in n) return n.down ? 'WAS KNOCKED OUT' : null;
      if ('bit' in n) return n.bit === this.you ? `was hurt, health ${n.health}` : `${who(n.bit)} was hurt`;
      if ('drained' in n) return n.drained === this.you ? `lost health slowly, health ${n.health}` : null;
      if ('swing' in n) return `${who(n.swing)} attacked with ${n.weapon}`;
      if ('hit' in n) return `${who(n.by)} hit ${this.creatures.get(`imp ${n.hit}`)?.name ?? 'an enemy'}, health left ${n.hp}`;
      if ('woke' in n) return `${who(n.woke)} got up again`;
    }
    if (feature === 'hogs' && n.hogs) { for (const h of n.hogs) seen(`hog ${h[0]}`, 'Thistlehog', h[1], h[2]); return null; }
    if (feature === 'toad') {
      if (n.t === 'toad') { seen('toad', 'Wartlock', n.x, n.z, `health ${n.health} of ${n.full}`); return null; }
      if (n.t === 'hit') return `${who(n.by)} hit the Wartlock${n.blocked ? ', mostly blocked' : ''}`;
    }
    if (feature === 'bag' && 'hand' in n) return n.who === this.you ? `took ${n.hand ?? 'nothing'} in hand` : null;
    // Where a boss stands comes all the time.
    if ((feature === 'bag' && 'bar' in n) || feature === 'map' || (feature === 'bosses' && n.t === 'boss')) return null;
    return `${feature}: ${short(n)}`;
  }
  nameOf(thing) {
    if (!thing) return null;
    const { THINGS } = this.rules, { item, board, count } = thing.state;
    return `${THINGS[thing.kind]?.name ?? thing.kind}${item ? ` (${count > 1 ? `${count} ` : ''}${item})` : board ? ` (${board})` : ''}`;
  }
  /** Which way on the screen and how far. */
  where(spot) {
    if (!this.at) return '';
    const [right, up] = this.rules.seenFrom(this.at, spot.x, spot.z), far = Math.hypot(right, up);
    if (far < 0.8) return 'right there';
    const side = Math.abs(right) > far * 0.38 ? (right > 0 ? 'right' : 'left') : '', way = Math.abs(up) > far * 0.38 ? (up > 0 ? 'up' : 'down') : '';
    return `${far.toFixed(1)} tiles ${[way, side].filter(Boolean).join(' and ')}`;
  }
  /** Everything known to stand or walk near a spot, the closest first. */
  around(spot, reach, time) {
    const all = [];
    for (const thing of this.things.values()) if (!thing.state.gone && thing.kind !== 'ruin_stone') all.push({ name: this.nameOf(thing), x: thing.x, z: thing.z });
    for (const o of this.objects.values()) all.push({ name: o.kind, x: o.x + 0.5, z: o.z + 0.5 });
    for (const c of this.creatures.values()) if (time - c.at < 3000) all.push({ name: `${c.name}${c.extra ? ` (${c.extra})` : ''}`, x: c.x, z: c.z });
    for (const [id, p] of this.others) all.push({ name: this.people.get(id) ?? 'someone', ...p });
    for (const s of this.map?.scenery ?? []) all.push({ name: this.sceneryName(s), x: s.x, z: s.z });
    const boss = this.map?.boss;
    if (boss) all.push({ name: 'the Wartlock’s home', x: boss.x, z: boss.z });
    return all.map(a => ({ ...a, far: near(a, spot) })).filter(a => a.far <= reach).sort((a, b) => a.far - b.far);
  }
  sceneryName({ kind, look }) { return kind === 'odd' ? `strange plant ${this.rules.ODD[look ?? 0] ?? ''}`.trim() : kind; }
  atSpot(x, z) { const [first] = this.around({ x, z }, 1.2, Infinity); return first ? `, on ${first.name}` : ''; }
  /** What was in front of this player right now, in a few lines. */
  scene(time) {
    if (!this.at) return ['not in the world yet'];
    const { x, z, mouse } = this.at, lines = [], seen = new Map();
    lines.push(`at ${x.toFixed(1)}, ${z.toFixed(1)}. See it: /?alone&at=${x.toFixed(1)},${z.toFixed(1)}`);
    for (const a of this.around(this.at, 9, time)) { const same = seen.get(a.name); if (same) same.more++; else seen.set(a.name, { ...a, more: 0 }); }
    lines.push(`around: ${[...seen.values()].slice(0, 12).map(a => `${a.name} ${this.where(a)}${a.more ? ` (+${a.more} more)` : ''}`).join('; ') || 'nothing that the rules know'}`);
    if (mouse) lines.push(`mouse at ${mouse.x.toFixed(1)}, ${mouse.z.toFixed(1)}${this.atSpot(mouse.x, mouse.z)}`);
    const shows = Object.entries(this.screen).filter(([k, v]) => v && !ALWAYS.includes(k));
    if (shows.length) lines.push(`screen: ${shows.map(([k, v]) => `${k} “${v}”`).join('; ')}`);
    if (this.using) lines.push(`E would: ${this.using}`);
    return lines;
  }
}
const short = value => { const text = JSON.stringify(value); return text.length > 160 ? `${text.slice(0, 160)}…` : text; };
