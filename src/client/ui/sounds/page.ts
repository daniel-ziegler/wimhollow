// The sound lab (?test=sound): every sound of a fight one by one. Hear it in the real fight or by itself, change it, pick another version, approve it or leave a comment, and go on to the next.
// What the sounds are is in list.ts, what is saved in store.ts. What was approved goes into TUNES (makings/tunes.ts) by hand, with a pull request.
import { PLAIN, shippedOf, trying, tuneOf, type Piece, type Tune } from '../../makings/tunes';
import { takesOf } from '../../makings/sound-takes';
import type { App } from '../features/screen';
import { desk } from '../features/combat-sounds';
import { crowdOf } from '../../../rules/features/feel-try';
import { signOf, SOUND_KEYS } from '../../keys';
import { slow } from '../../pace';
import { ENTRIES, roundOf, ROUNDS, type Entry } from './list';
import { isClose } from './heard';
import { measure, type Measured } from './measure';
import { pressedByLab, Stage } from './scene';
import { Store, type Said } from './store';
import './sounds.css';

type Way = 'fight' | 'alone';
type Shows = 'first' | 'todo' | 'comment' | 'ok' | 'all';
const PIECES: Record<Piece, string> = { plate: 'Metal plate', chink: 'Chink', nick: 'Metal nick', clang: 'Clang', plank: 'Plank', knock: 'Wooden knock', clack: 'Clack', whump: 'Dull blow', rustle: 'Rustle', crash: 'Crash', crackle: 'Crackle', rumble: 'Rumble', string: 'Bowstring', glimmer: 'Glimmer', taut: 'Tight thread', warmth: 'Warm chord', growl: 'Growl', croak: 'Croak', burble: 'Burble', snuffle: 'Snuffle', yap: 'Yap', chatter: 'Chatter', bleat: 'Bleat', squish: 'Squish', clatter: 'Clatter', boing: 'Boing', twang: 'Twang', buzz: 'Buzz', gust: 'Gust', twig: 'Twig', scrape: 'Scrape', glug: 'Glug', toot: 'Toot', snarl: 'Snarl', moan: 'Moan', tweet: 'Tweet', fizz: 'Fizz', plop: 'Plop', pound: 'Pound', chime: 'Chime', gasp: 'Gasp', flame: 'Flame', whoof: 'Whoof', roar: 'Roar', pant: 'Breath', flap: 'Wing beat', creak: 'Creak', snip: 'Scissors', sever: 'The whole cut', hew: 'The whole heavy cut', ouch: 'The whole grunt', impwarn: 'The whole snarl', impbite: 'The whole bark', imppeek: 'The whole snuffle', impyelp: 'A small cry', fallimp: 'The whole fall', fallcub: 'The whole fall', fallnetter: 'The whole fall', fallmender: 'The whole fall', falldrizzlepot: 'The whole fall', fallthistlurk: 'The whole fall', fallhuffball: 'The whole fall', fallbarkguard: 'The whole fall', fallprismhorn: 'The whole fall', fallhive: 'The whole fall', falltotter: 'The whole fall', fallwhirl: 'The whole fall', fallbellstilt: 'The whole fall', fallfleecer: 'The whole fall', falloompaw: 'The whole fall', fallmoletain: 'The whole fall', air: 'Air', ring: 'Ring of the metal', silver: 'Ring of silver', slice: 'Slice', blade: 'Blade', swish: 'Swish', thump: 'Thump', deep: 'Deep boom', chop: 'Cut', punch: 'Punch', poof: 'Puff', tick: 'Knock', leaf: 'Leaves', cloth: 'Cloth', drop: 'Drops', fire: 'Fire', lightning: 'Lightning', frost: 'Frost', wind: 'Wind', shadow: 'Shadow', radiance: 'Radiance', life: 'Life', tone: 'Tones', noise: 'Noise' };
const CROWDS = [['A few', 'imp*3'], ['Many', 'imp*4,cub*2,hive,totter'], ['Hard ones', 'fleecer,oompaw,moletain']] as const;
const same = (a: Tune, b: Tune) => JSON.stringify({ ...a, middle: 0, parts: Object.entries(a.parts).filter(([, v]) => v !== 1).sort() }) === JSON.stringify({ ...b, middle: 0, parts: Object.entries(b.parts).filter(([, v]) => v !== 1).sort() });
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', kind = '') => { const e = document.createElement(tag); e.textContent = text; if (kind) e.className = kind; return e; };
const signed = (v: number, unit: string, digits = 0) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)} ${unit}`;

export function soundPage(app: App): { welcome(): void; frame(now: number): void } {
  document.body.classList.add('sound-lab');
  const stage = new Stage(app), store = new Store(() => { if (built) { load(); draw(); } }), marks: (() => void)[] = [];
  let built = false, entry: Entry = ENTRIES[0]!, way: Way = 'fight', shows: Shows = 'first', others = false, again = false, before = false, free = false, busy = false, told = '', timer = 0;
  /** The versions that were measured, by what they were made of. */
  let pieces: ReadonlySet<Piece> = new Set(), drawn = 0, usual: number | null = null;

  /** Still to do, and where the listening before left a choice. */
  const isFirst = (e: Entry) => stands(e) === 'todo' && isClose(e.key);
  const saidOf = (e: Entry): Said | null => store.said.get(e.key) ?? null;
  const stands = (e: Entry): 'todo' | 'comment' | 'ok' => { const s = saidOf(e); return !s || s.round < roundOf(e.key) || s.status === 'open' ? 'todo' : s.status; };
  /** Where the middle of each sound is by itself, for bass and brightness. */
  const middles = new Map<string, number>();
  /** What was said about how it is now, and not about how it was before Claude changed it. */
  const fresh = (e: Entry) => { const s = saidOf(e); return s && s.round >= roundOf(e.key) ? s : null; };
  /** What was approved last of how it is now. */
  const approvedOf = (e: Entry): Tune | null => { const s = fresh(e); return s?.approved ?? (s?.status === 'ok' ? s.tune : null); };
  /** What was said last in an earlier round. */
  const older = (e: Entry) => { const s = saidOf(e); return s && s.round < roundOf(e.key) ? s : s?.past?.at(-1) ?? null; };
  const mine = (e: Entry): Tune => { const t = { ...shippedOf(e.key), ...(ROUNDS[e.key]?.take && { take: ROUNDS[e.key]!.take! }), ...fresh(e)?.tune }, middle = middles.get(`${e.key} ${t.take}`) ?? t.middle; return middle ? { ...t, middle } : t; };
  /** What everything sounds like right now: as somebody left it here, and as in the game while they compare. */
  const load = () => { trying.clear(); for (const e of ENTRIES) if (saidOf(e) || ROUNDS[e.key]) trying.set(e.key, before && e === entry ? shippedOf(e.key) : mine(e)); };
  const keep = (change: Partial<Said>, soon = false) => { const s = fresh(entry), was = saidOf(entry), past = was && !s ? [...was.past ?? [], { status: was.status, comment: was.comment, tune: was.tune, round: was.round }] : s?.past, approved = approvedOf(entry);
    store.put({ key: entry.key, status: 'open', comment: s?.comment ?? '', tune: mine(entry), round: roundOf(entry.key), ...(past && { past }), ...(approved && { approved }), ...change }, soon);
  };
  const tune = (change: Partial<Tune>) => { before = false; keep({ tune: { ...mine(entry), ...change } }); };

  // ---- hearing ----
  const sounds = () => desk.sounds;
  const alone = () => {
    stage.stop(); const s = sounds(); if (!s) return; s.wake();
    const was = s.only; s.only = new Set([entry.key]); s.play(entry.happens(app.game), app.game, entry.alone); s.only = was; note('');
  };
  const note = (text: string) => { if (text !== told) { told = text; says.textContent = text; } };
  const next = () => { clearTimeout(timer); if (again && !busy) timer = window.setTimeout(hear, way === 'alone' ? 1100 : 250); };
  function hear() {
    clearTimeout(timer); busy = false; sounds()?.wake();
    if (way === 'alone' || !entry.scene) { alone(); next(); return; }
    note('');
    const about = entry; stage.play(entry.scene, entry.key, heard => { if (!heard && about === entry) { alone(); note('It didn’t come up in the fight this time, so you heard it alone.'); } next(); });
  }
  /** One after the other, alone, to hear how different they are. */
  const several = (times: number) => { alone(); clearTimeout(timer); if (times > 1) timer = window.setTimeout(() => several(times - 1), 750); else next(); };
  const start = (how: Way) => { way = how; draw(); hear(); };
  const compare = () => { before = !before; load(); draw(); hear(); };

  // ---- the panel ----
  const root = make('section', '', 'sounds'), top = make('header'), list = make('nav', '', 'list'), card = make('div', '', 'card');
  root.id = 'sounds'; root.setAttribute('aria-label', 'Sound lab');
  const press = (text: string, act: () => void, kind = '', on?: () => boolean, key = '') => { const b = make('button', text, kind); b.type = 'button'; if (key) b.append(make('kbd', key)); b.addEventListener('click', () => { act(); b.blur(); }); if (on) marks.push(() => b.setAttribute('aria-pressed', String(on()))); return b; };
  const row = (kind: string, ...all: HTMLElement[]) => { const r = make('div', '', kind); r.append(...all); return r; };

  const count = make('strong'), bar = make('i'), track = make('div', '', 'track'), saved = make('span', '', 'saved'); track.append(bar);
  const tell = press('Send my comments to Claude', () => {
    const now = ENTRIES.filter(e => stands(e) === 'comment'), ok = ENTRIES.filter(e => stands(e) === 'ok').length;
    const words = `Sound lab: ${now.length} ${now.length === 1 ? 'comment' : 'comments'}, ${ok} of ${ENTRIES.length} approved. It is all saved in this page’s database (collection "sounds").${now.slice(0, 25).map(e => `\n- ${e.group}, ${e.name}: ${saidOf(e)!.comment}`).join('')}`;
    void store.tell(words.slice(0, 3500), tell).then(went => { sent.textContent = went ? 'Sent. Claude starts on it now.' : 'It is saved, but Claude wasn’t reached from here. Write “look at the sounds” in the chat.'; });
  }, 'tell'), sent = make('small');
  top.append(row('sum', count, saved), track, row('filters', ...([['first', 'Hear first'], ['todo', 'To do'], ['comment', 'Commented'], ['ok', 'Approved'], ['all', 'All']] as const).map(([id, name]) => press(name, () => { shows = id; draw(); }, '', () => shows === id))));

  const title = make('h2'), says0 = make('p', '', 'about'), news = make('p', '', 'news'), says = make('p', '', 'hint'), chosen = make('span', '', 'state');
  const wave = make('canvas'), figures = make('p', '', 'figures');
  const inFight = press('In the fight', () => start('fight'), 'play', () => way === 'fight', signOf(SOUND_KEYS.fight)), byItself = press('Alone', () => start('alone'), 'play', () => way === 'alone', signOf(SOUND_KEYS.alone));
  const toggle = press('', compare, 'compare', () => before, signOf(SOUND_KEYS.compare)); marks.push(() => { toggle.firstChild!.textContent = before ? 'Hearing: before' : 'Hearing: now'; toggle.disabled = same(mine(entry), shippedOf(entry.key)); });
  const takes = make('div', '', 'takes'), sliders = make('div', '', 'sliders'), more = make('details'), parts = make('div', '', 'sliders'); more.append(make('summary', 'What it is made of'), parts);
  const slide = (name: string, least: number, most: number, step: number, words: (v: number) => string, get: () => number, set: (v: number) => void, times = 1) => {
    const label = make('label', '', 'slide'), much = make('b'), input = make('input'); input.type = 'range'; input.min = `${least}`; input.max = `${most}`; input.step = `${step}`; input.setAttribute('aria-label', name);
    const usually = get;
    input.addEventListener('input', () => { set(Number(input.value)); draw(); }); input.addEventListener('change', () => { input.blur(); if (times > 1) several(times); else hear(); });
    label.append(make('span', name), much, input);
    return { label, mark: () => { const v = usually(); much.textContent = words(v); input.value = `${v}`; input.setAttribute('aria-valuetext', words(v)); } };
  };
  const semis = (v: number) => 12 * Math.log2(v), db = (v: number) => 20 * Math.log10(v), percent = (v: number) => `${Math.round(v * 100)}%`, now = () => mine(entry);
  const late = slide('When it comes', 0, 300, 5, v => (v ? signed(v, 'ms') : 'On the hit'), () => now().late, v => tune({ late: v }));
  const all = [
    slide('Loudness', -24, 12, 0.5, v => signed(v, 'dB', 1), () => db(now().loud), v => tune({ loud: 10 ** (v / 20) })),
    slide('Pitch', -18, 18, 0.5, v => signed(v, 'semitones', 1), () => semis(now().pitch), v => tune({ pitch: 2 ** (v / 12) })),
    slide('Length', 0.25, 4, 0.05, percent, () => now().long, v => tune({ long: v })),
    slide('Bass', -24, 18, 1, v => signed(v, 'dB'), () => now().bass, v => tune({ bass: v })),
    slide('Brightness', -24, 18, 1, v => signed(v, 'dB'), () => now().bright, v => tune({ bright: v })),
    slide('Different each time', 0, 8, 0.1, percent, () => now().vary, v => tune({ vary: v }), 3), late,
  ];
  sliders.append(...all.map(s => s.label)); marks.push(() => { for (const s of all) s.mark(); late.label.hidden = way === 'alone' || !entry.scene; });
  const reset = press('Back to the original', () => { before = false; keep({ tune: shippedOf(entry.key) }); hear(); }, 'plain'); marks.push(() => { reset.disabled = same(mine(entry), shippedOf(entry.key)); });

  const comment = make('textarea'); comment.rows = 2; comment.placeholder = 'What should change? For example: too harsh, more like a bell'; comment.setAttribute('aria-label', 'Comment'); comment.maxLength = 1500;
  const leave = press('Save comment, next', () => finish('comment'), 'comment'), approve = press('Approve, next', () => finish('ok'), 'approve', undefined, 'Enter');
  comment.addEventListener('input', () => { leave.disabled = !comment.value.trim(); store.draft(entry.key, comment.value); });
  // Nothing in the game hears what is typed here.
  comment.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (comment.value.trim()) { comment.blur(); finish('comment'); } } else if (e.key === 'Escape') comment.blur(); });
  // ---- in words, right above the button: what it saves ----
  /** Which version it is, and every slider that isn't where it began. */
  const inWords = (e: Entry, t: Tune) => {
    const version = takesOf(e.key).find(one => one.id === t.take)?.name ?? 'As in the game', some = (name: string, words: string, is: boolean) => (is ? [`${name} ${words}`] : []);
    const moved = [
      ...some('loudness', signed(db(t.loud), 'dB', 1), Math.abs(db(t.loud)) > 0.05), ...some('pitch', signed(semis(t.pitch), 'semitones', 1), Math.abs(semis(t.pitch)) > 0.05), ...some('length', percent(t.long), t.long !== 1),
      ...some('bass', signed(t.bass, 'dB'), t.bass !== 0), ...some('brightness', signed(t.bright, 'dB'), t.bright !== 0), ...some('different each time', percent(t.vary), t.vary !== 1), ...some('comes', signed(t.late, 'ms'), t.late !== 0),
      ...Object.entries(t.parts).flatMap(([p, v]) => some(PIECES[p as Piece].toLowerCase(), percent(v), v !== 1)),
    ];
    return `${version}, ${moved.length ? moved.join(', ') : 'no sliders moved'}`;
  };
  let last: Entry | null = null;
  const choice = make('div', '', 'choice'), saves = make('p'), lately = make('p', '', 'lately'), goBack = press('Go back to it', () => { if (last) go(last, true); }, 'plain');
  const restore = press('Back to what I approved', () => { const t = approvedOf(entry); if (!t) return; before = false; keep({ status: 'ok', tune: t }, true); hear(); }, 'plain');
  choice.append(saves, restore, row('late', lately, goBack));
  marks.push(() => {
    const t = mine(entry), had = approvedOf(entry), is = stands(entry), changed = !!had && is !== 'ok' && !same(had, t), words = inWords(entry, t);
    saves.replaceChildren(make('span', before ? 'You’re hearing the original. Yours is: ' : is === 'ok' ? 'You approved: ' : changed ? 'Changed since you approved it. Approve now saves: ' : 'Approve saves: '), make('b', words));
    restore.hidden = !changed; approve.firstChild!.textContent = before ? 'Back to mine' : 'Approve, next';
    const was = last && approvedOf(last); goBack.parentElement!.hidden = !was || last === entry; if (last && was) lately.textContent = `Just approved: ${last.group}, ${last.name} (${inWords(last, was)})`;
  });
  function finish(status: 'ok' | 'comment') {
    if (before) { before = false; if (status === 'ok') { load(); draw(); hear(); note('Back to your version. Approve saves it as it is written above the button.'); return; } }
    if (shows === 'first' && !ENTRIES.some(e => e !== entry && isFirst(e))) shows = 'todo';
    const todo = ENTRIES.filter(e => e === entry || (shows === 'first' ? isFirst(e) : stands(e) === 'todo')), i = todo.indexOf(entry); if (status === 'ok') last = entry; keep({ status, comment: comment.value.trim(), ...(status === 'ok' && { approved: mine(entry) }) }, true); store.draft(entry.key, '');
    go(todo[i + 1] ?? todo.find(e => e !== entry) ?? entry, stands(todo[i + 1] ?? todo[0]!) === 'todo');
  }
  /** Back is always the one before it, also if it is done. On is the next one that the list shows. */
  const step = (by: number) => { const i = ENTRIES.indexOf(entry), seen = listed(); go((by < 0 ? ENTRIES[i - 1] : ENTRIES.find((e, n) => n > i && seen.includes(e)) ?? seen[0]) ?? entry, true); };
  function go(to: Entry, plays: boolean) {
    stage.stop(); clearTimeout(timer); before = false; entry = to; comment.value = store.draft(to.key) || (stands(to) === 'comment' ? saidOf(to)?.comment ?? '' : ''); leave.disabled = !comment.value; pieces = new Set(); card.scrollTop = 0;
    load(); draw(); if (plays) hear(); else note(ENTRIES.every(e => stands(e) !== 'todo') ? 'That was the last one. Send your comments to Claude, and the changed sounds come back here.' : '');
  }
  const crowd = row('crowd', make('span', 'Play yourself, with every sound'), ...CROWDS.map(([name, meet]) => press(name, () => { free = true; stage.stop(); again = false; clearTimeout(timer); app.ask('testing', { feel: entry.scene?.feel ?? ENTRIES[0]!.scene!.feel, bare: [] }); app.ask('testing', { meet: crowdOf(meet) ? meet : 'imp*3' }); sounds()?.wake(); draw(); })), press('Back to single sounds', () => { free = false; hear(); draw(); }, 'plain', undefined));
  const nav = row('nav', press('Previous', () => step(-1), 'plain', undefined, signOf(SOUND_KEYS.before)), chosen, press('Next', () => step(1), 'plain', undefined, signOf(SOUND_KEYS.next)));
  card.append(nav, title, says0, news, row('plays', inFight, byItself, press('Repeat', () => { again = !again; if (again) hear(); else clearTimeout(timer); draw(); }, 'small', () => again), press('With all other sounds', () => { others = !others; draw(); hear(); }, 'small', () => others)), says, wave, figures,
    make('h3', 'Versions'), takes, make('h3', 'Change it'), sliders, more, row('two', toggle, reset), comment);
  const ends = row('ends', choice, leave, approve), bottom = row('bottom', crowd, row('done', tell, sent));
  const main = make('div', '', 'main'); main.append(card, ends); root.append(row('side', top, list, bottom), main);
  for (const type of ['pointerdown', 'wheel', 'contextmenu'] as const) root.addEventListener(type, e => e.stopPropagation());

  const listed = () => ENTRIES.filter(e => e === entry || shows === 'all' || (shows === 'first' ? isFirst(e) : stands(e) === shows));
  let listShown = '';
  function drawList() {
    const seen = listed(), key = `${shows} ${entry.key} ${seen.map(e => e.key + stands(e)).join()}`; if (key === listShown) return; listShown = key;
    const groups = [...new Set(seen.map(e => e.group))], open = entry.group, had = list.scrollTop;
    list.replaceChildren(...groups.map(group => {
      const box = make('details'), sum = make('summary', group), every = ENTRIES.filter(e => e.group === group); box.open = group === open;
      sum.append(make('small', `${every.filter(e => stands(e) !== 'todo').length} of ${every.length}`)); box.append(sum);
      for (const e of seen) if (e.group === group) { const b = press(e.name, () => go(e, true)); b.dataset.is = stands(e); if (e === entry) b.setAttribute('aria-current', 'true'); box.append(b); }
      return box;
    }));
    list.scrollTop = had; const at = list.querySelector<HTMLElement>('[aria-current]'); if (at) { const r = at.getBoundingClientRect(), l = list.getBoundingClientRect(); if (r.top < l.top || r.bottom > l.bottom) list.scrollTop += r.top - l.top - l.height / 3; }
  }
  function draw() {
    const is = stands(entry), done = ENTRIES.filter(e => stands(e) !== 'todo').length, ok = ENTRIES.filter(e => stands(e) === 'ok').length, notes = ENTRIES.filter(e => stands(e) === 'comment').length;
    count.textContent = `${ok} of ${ENTRIES.length} approved${notes ? `, ${notes} commented` : ''}`; bar.style.width = `${done / ENTRIES.length * 100}%`; tell.disabled = !notes && !ok;
    saved.textContent = { waits: 'Loading …', saved: 'Saved', saving: 'Saving …', here: 'Saved in this browser only', failed: 'Not saved, trying again' }[store.state]; saved.dataset.is = store.state;
    title.textContent = `${entry.group}: ${entry.name}`; says0.textContent = entry.says; chosen.textContent = { todo: 'To do', ok: 'Approved', comment: 'Commented' }[is]; chosen.dataset.is = is;
    const new_ = ROUNDS[entry.key]; news.hidden = !new_ || is !== 'todo'; news.textContent = new_ ? `${new_.round > 1 ? `New: ${new_.says}` : new_.says[0]!.toUpperCase() + new_.says.slice(1)}${older(entry)?.comment ? ` You said: “${older(entry)!.comment}”` : ''}` : '';
    inFight.disabled = !entry.scene; root.classList.toggle('free', free);
    const t = mine(entry); takes.replaceChildren(...[{ id: '', name: 'As in the game' }, ...takesOf(entry.key)].map(({ id, name }) => { const b = press(name, () => { tune({ take: id }); draw(); hear(); }); b.setAttribute('aria-pressed', String(t.take === id)); return b; }));
    takes.hidden = (takes.previousElementSibling as HTMLElement).hidden = takesOf(entry.key).length === 0;
    for (const m of marks) m();
    if (stands(entry) === 'comment' && document.activeElement !== comment && !comment.value) comment.value = saidOf(entry)?.comment ?? '';
    drawList(); clearTimeout(drawn); drawn = window.setTimeout(() => void look(), 120);
  }

  // ---- what it looks like, and how loud it is ----
  let looked = '';
  const shape = async (e: Entry, t: Tune): Promise<{ m: Measured; pieces: ReadonlySet<Piece> } | null> => {
    const s = sounds(); if (!s) return null;
    const r = await s.render(e.happens(app.game), app.game, e.alone, e.key, t); return { m: await measure(r.wave), pieces: r.pieces };
  };
  async function look() {
    const e = entry, t = { ...mine(e) }, key = e.key + JSON.stringify(t); if (key === looked || !sounds()) return; looked = key;
    const sword = ENTRIES.find(e => e.key === 'hit.moonsliver.0')!; usual ??= (await shape(sword, shippedOf(sword.key)))?.m.loud ?? null;
    const was = await shape(e, shippedOf(e.key)), is = same(t, shippedOf(e.key)) ? was : await shape(e, t); if (looked !== key || !was || !is) return;
    const by = `${e.key} ${t.take}`, bare = middles.has(by) ? null : t.take === shippedOf(e.key).take ? was : await shape(e, { ...shippedOf(e.key), take: t.take }); if (looked !== key) return;
    if (bare?.m.middle) { middles.set(by, bare.m.middle); if (t.bass || t.bright) { load(); void look(); return; } }
    if (is.pieces.size && [...is.pieces].join() !== [...pieces].join()) {
      pieces = is.pieces;
      parts.replaceChildren(...[...pieces].map(p => { const s = slide(PIECES[p], 0, 3, 0.05, percent, () => now().parts[p] ?? 1, v => tune({ parts: { ...now().parts, [p]: v } })); s.mark(); s.label.addEventListener('input', () => s.mark()); return s.label; }));
    }
    more.hidden = pieces.size < 2;
    paint(was.m, is.m);
    const than = usual === null ? 0 : is.m.loud - usual, change = is.m.loud - was.m.loud, words = Math.abs(than) < 0.75 ? 'As loud as' : `${Math.abs(than).toFixed(0)} dB ${than > 0 ? 'louder' : 'softer'} than`;
    figures.textContent = Number.isFinite(is.m.loud) ? `${words} hit 1 of the Silver Sword in the game, and ${is.m.long.toFixed(2)} seconds long.${is === was ? '' : ` Next to the original: ${signed(change, 'dB', 1)} and ${signed(is.m.long - was.m.long, 's', 2)}.`}` : 'Nothing is heard of it.';
  }
  function paint(was: Measured, is: Measured) {
    const scale = Math.min(3, devicePixelRatio || 1), w = Math.round(wave.clientWidth * scale), h = Math.round(wave.clientHeight * scale), g = wave.getContext('2d'); if (!g || !w) return; wave.width = w; wave.height = h;
    const long = Math.max(0.4, was.from + was.long, is.from + is.long) * 1.05, peak = Math.max(0.05, ...[was, is].map(m => m.wave.reduce((a, v) => Math.max(a, Math.abs(v)), 0)));
    const line = (m: Measured, color: string) => { g.fillStyle = color; for (let x = 0; x < w; x++) { const a = Math.floor(x / w * long * m.rate), b = Math.floor((x + 1) / w * long * m.rate); let top = 0; for (let i = a; i < b; i += 4) top = Math.max(top, Math.abs(m.wave[i] ?? 0)); const y = Math.max(scale / 2, Math.sqrt(top / peak) * h / 2 * 0.95); g.fillRect(x, h / 2 - y, 1, y * 2); } };
    if (was !== is) line(was, '#fff3c040'); line(is, before ? '#fff3c090' : '#8fd8c4');
  }

  // ---- keys: everything else still goes to the game ----
  const KEYS: Record<string, () => void> = { [SOUND_KEYS.hear]: hear, [SOUND_KEYS.fight]: () => start('fight'), [SOUND_KEYS.alone]: () => start('alone'), [SOUND_KEYS.compare]: compare, [SOUND_KEYS.before]: () => step(-1), [SOUND_KEYS.next]: () => step(1), Enter: () => finish('ok'), NumpadEnter: () => finish('ok') };
  window.addEventListener('keydown', e => {
    if (pressedByLab.has(e) || !built || e.target instanceof HTMLTextAreaElement || e.ctrlKey || e.metaKey || e.altKey || free) return;
    const act = Object.hasOwn(KEYS, e.code) ? KEYS[e.code] : undefined; if (!act || (e.code === SOUND_KEYS.compare && toggle.disabled)) return;
    e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) act();
  }, true);

  return {
    welcome() {
      if (built) return; built = true; document.getElementById('hud')!.append(root); load();
      const s = sounds(); if (s) s.heard = key => stage.heard(key);
      const first = ENTRIES.find(isFirst) ?? ENTRIES.find(e => stands(e) === 'todo') ?? ENTRIES[0]!; entry = first; comment.value = store.draft(first.key); leave.disabled = !comment.value; draw(); note(`Press “In the fight” or ${signOf(SOUND_KEYS.hear)} to hear it.`);
      setTimeout(() => { app.ask('testing', { feel: first.scene!.feel, bare: [] }); app.ask('testing', { meet: first.scene!.meet }); }, 300);
      // For checks from outside.
      Object.assign(window, { soundLab: { takesOf, game: () => app.game, entries: ENTRIES, go: (key: string) => { const e = ENTRIES.find(one => one.key === key); if (e) go(e, false); }, shape: (key: string) => { const e = ENTRIES.find(one => one.key === key)!; return shape(e, tuneOf(key)); }, shapeOf: (key: string, change: Partial<Tune>) => { const e = ENTRIES.find(one => one.key === key)!; return shape(e, { ...PLAIN, ...change }); }, desk, trying, hear, stage, store, plain: PLAIN } });
    },
    frame(at) {
      stage.frame(at); const s = sounds(); if (!s) return;
      s.heard ??= key => stage.heard(key);
      // Before the hit it is about, and whatever else sounds with it, are left out unless somebody wants them.
      s.only = free || !stage.busy || others ? null : stage.there ? new Set([entry.key]) : new Set();
      if (slow.paused) slow.goOn();
    },
  };
}
