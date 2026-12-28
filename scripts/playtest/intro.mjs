// How the first trail went in a recorded playtest: when each step was done, and the stretches in which a player got nothing new.
// It only says what the game shows. Whether someone was stuck or enjoyed looking around is for whoever reads it, best beside what was said.

/** So long without anything new is a quiet stretch. */
export const QUIET_MS = 90_000;
const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** What always changes on the screen, so that it is no window somebody opened. */
const NOT_OPENED = ['worn', 'hotbar', 'satchel', 'map', 'friends', 'leaves-layer', 'cairn-buttons', 'gathered', 'punch', 'dash', 'over', 'using', 'hearts', 'goals', 'companion-says', 'body', 'recording'];
const WALKING = /^(Key[WASD]|Arrow)/;

/** What one player did, as a list of moments: { at, new: something they got for the first time, or null, ... }. steps: the trail's steps as this browser heard them. */
export function readPlayer(player) {
  const had = new Set(), known = new Set(), steps = [], news = [], acts = [];
  let you = 0, screen = {}, at = null, step = null, came = -Infinity, down = false;
  const fresh = (time, what) => news.push({ at: time, what }), act = (time, kind, what) => acts.push({ at: time, kind, what, x: at?.x, z: at?.z });
  const own = bag => { for (const [item, n] of Object.entries(bag ?? {})) if (n > 0) had.add(item); };
  for (const [time, what, more] of player.events) {
    if (what === 'start') {
      // The page may have been loaded again in between, so what they had before counts too.
      screen = {};
      if (more.now) { you = more.now.you; own(more.now.bag); for (const recipe of more.now.recipes ?? []) known.add(recipe); }
    } else if (what === 'at') { at = { x: more[0], z: more[1] }; act(time, 'at'); }
    else if (what === 'key') act(time, WALKING.test(more) ? 'walk' : 'key', more.replace(/^(Key|Digit)/, ''));
    else if (what === 'press') act(time, 'press', more.on ? more.text || more.on : null);
    else if (what === 'say') { if (more.t === 'ask' && more.feature !== 'combat') act(time, 'ask', more.feature); else if (more.t === 'use') act(time, 'use'); }
    else if (what === 'ui') for (const [name, text] of Object.entries(more)) {
      const before = screen[name];
      if (text === null) delete screen[name]; else screen[name] = text;
      if (name === 'companion-says' && text && text !== before) act(time, 'hint', text);
      else if (name === 'goals' && text && text !== before) act(time, 'goal', text);
      else if (text !== null && before === undefined && !NOT_OPENED.includes(name)) act(time, 'opened', name);
    } else if (what === 'hear') {
      if (more.t === 'welcome') { came = time; you = more.you; own(more.adventure?.bag); for (const recipe of more.adventure?.recipes ?? []) known.add(recipe); }
      else if (more.t === 'bag') for (const [item, n] of Object.entries(more.bag)) { if (n > 0 && !had.has(item)) { had.add(item); fresh(time, `got their first ${item}`); } }
      else if (more.t === 'learned') { if (!known.has(more.recipe)) { known.add(more.recipe); fresh(time, `learned ${more.recipe}`); } }
      else if (more.t === 'refused') act(time, 'refused', more.why);
      else if (more.t === 'news' && more.feature === 'guide' && more.news?.step && more.news.step !== step) {
        // One right after coming in only says where the group is.
        if (time - came > 5000) fresh(time, `the group went on to “${more.news.step}”`);
        step = more.news.step; steps.push({ at: time, step });
      } else if (more.t === 'news' && more.feature === 'combat') {
        // Their health is told again and again while they are down.
        if ('down' in (more.news ?? {})) { if (more.news.down && !down) act(time, 'down'); down = more.news.down; } else if (more.news?.bit === you) act(time, 'hurt');
      }
    }
  }
  return { label: player.label, steps, news, acts, from: player.events[0]?.[0] ?? null, to: player.events.at(-1)?.[0] ?? null };
}

/** The group goes through the trail together, so whichever browser heard of a step first says when it began. */
export function groupSteps(read) {
  const first = new Map();
  for (const { steps } of read) for (const { at, step } of steps) if (!(first.get(step) <= at)) first.set(step, at);
  return [...first].map(([step, at]) => ({ step, at })).sort((a, b) => a.at - b.at);
}

const count = list => { const n = new Map(); for (const w of list) n.set(w, (n.get(w) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1]); };
const listed = (list, most = 8) => count(list).slice(0, most).map(([w, n]) => (n > 1 ? `${w} (${n})` : w)).join(', ');

/** What someone did between two moments, in numbers. */
export function between({ acts }, from, to) {
  const some = acts.filter(a => a.at >= from && a.at < to), of = kind => some.filter(a => a.kind === kind), path = of('at').filter(a => a.x !== undefined);
  let walked = 0;
  // A jump, such as waking up elsewhere, isn't walking.
  for (let i = 1; i < path.length; i++) { const step = near(path[i - 1], path[i]); if (step < 4) walked += step; }
  const middle = path.length ? { x: path.reduce((s, p) => s + p.x, 0) / path.length, z: path.reduce((s, p) => s + p.z, 0) / path.length } : null;
  return {
    walked: Math.round(walked), middle, reach: middle ? Math.round(Math.max(...path.map(p => near(p, middle)))) : 0,
    downs: of('down').length, hurt: of('hurt').length,
    keys: listed(of('key').map(a => a.what)), opened: listed(of('opened').map(a => a.what)), pressed: listed(of('press').map(a => a.what).filter(Boolean)),
    asked: listed(of('ask').map(a => a.what)), refused: listed(of('refused').map(a => a.what)), hints: [...new Set(of('hint').map(a => a.what))], goal: of('goal').at(-1)?.what ?? null,
  };
}

/** Stretches without anything new, the longest first. Time away from the recording doesn't count: a gap in what was sent ends one. */
export function quietStretches({ news, acts, from, to }, most = QUIET_MS) {
  if (from === null) return [];
  const marks = [from, ...news.map(n => n.at), to], all = [];
  for (let i = 1; i < marks.length; i++) {
    const inside = acts.filter(a => a.at >= marks[i - 1] && a.at <= marks[i]);
    let begin = marks[i - 1], last = begin;
    for (const { at } of [...inside, { at: marks[i] }]) {
      // Someone who did nothing at all for a minute was away from the keyboard.
      if (at - last > 60_000) { if (last - begin >= most) all.push({ from: begin, to: last }); begin = at; }
      last = at;
    }
    if (last - begin >= most) all.push({ from: begin, to: last });
  }
  return all.sort((a, b) => (b.to - b.from) - (a.to - a.from));
}

const long = ms => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** All of it as text. order: the trail's steps in their order. stamp: says a moment as read.mjs does. */
export function tellIntro(players, order, stamp) {
  const read = players.map(readPlayer).filter(p => p.from !== null), text = ['# How the first trail went', '', 'Times are minutes and seconds. The group does the steps together, so a step counts for everyone who was there.', ''];
  if (!read.length) return [...text, 'Nobody was recorded.'].join('\n');
  // Whoever plays alone is a group of their own.
  const alone = players.filter(p => p.alone).map(p => p.label), groups = [{ name: 'The shared world', read: read.filter(p => !alone.includes(p.label)) }, ...read.filter(p => alone.includes(p.label)).map(p => ({ name: `${p.label}, alone`, read: [p] }))].filter(g => g.read.length);
  for (const { name, read } of groups) {
    const heard = groupSteps(read), begun = Math.min(...read.map(p => p.from)), goal = read.flatMap(p => p.acts).filter(a => a.kind === 'goal').sort((a, b) => a.at - b.at)[0]?.what;
    // Recording may begin in the middle of a step, which nobody is told of again. The goals on the screen say which it was.
    const steps = heard[0]?.at - begun < 5000 ? heard : [{ step: goal ? `as recording began, with “${goal}”` : 'as recording began', at: begun }, ...heard], end = Math.max(...read.map(p => p.to));
    text.push(`## ${name}`, '');
    text.push('| Step | Since | Took | Knocked out | Refused |', '| --- | --- | --- | --- | --- |');
    steps.forEach(({ step, at }, i) => {
      const until = steps[i + 1]?.at ?? end, during = read.map(p => between(p, at, until)), skipped = steps[i + 1] && order.includes(step) ? order.slice(order.indexOf(step) + 1, order.indexOf(steps[i + 1].step)) : [];
      const took = step === 'done' ? '' : `${i ? '' : 'at least '}${long(until - at)}${steps[i + 1] ? '' : ', not finished'}`;
      text.push(`| ${step} | ${stamp(at)} | ${took}${skipped.length ? `, then skipped ${skipped.join(', ')}` : ''} | ${during.reduce((n, d) => n + d.downs, 0)} | ${during.map(d => d.refused).filter(Boolean).join('; ')} |`);
    });
    text.push('');
    for (const player of read) {
      text.push(`### ${player.label}`, '', `Recorded for ${long(player.to - player.from)}.`, '');
      const lines = new Map();
      for (const n of player.news) { const when = stamp(n.at); lines.set(when, [...lines.get(when) ?? [], n.what]); }
      for (const [when, what] of lines) text.push(`- ${when}: ${what.join(', ')}`);
      const quiet = quietStretches(player);
      text.push('', quiet.length ? '**Stretches with nothing new, the longest first**' : 'No long stretch without something new.', '');
      for (const { from, to } of quiet) {
        const d = between(player, from, to), step = steps.findLast(s => s.at <= from)?.step;
        text.push(`- **${long(to - from)}** from ${stamp(from)}${step ? `, during “${step}”` : ''}: walked ${d.walked} tiles${d.middle ? `, within ${d.reach} of ${d.middle.x.toFixed(0)},${d.middle.z.toFixed(0)}` : ''}${d.downs ? `, knocked out ${d.downs} times` : ''}${d.hurt ? `, hurt ${d.hurt} times` : ''}`);
        for (const [what, said] of [['keys', d.keys], ['buttons', d.pressed], ['opened', d.opened], ['did things with', d.asked], ['refused', d.refused], ['Wim said', d.hints.map(h => `“${h}”`).join(', ')], ['goals changed to', d.goal && `“${d.goal}”`]]) if (said) text.push(`  - ${what}: ${said}`);
      }
      text.push('');
    }
  }
  return text.join('\n');
}
