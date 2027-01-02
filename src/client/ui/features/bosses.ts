// The health of the bosses after the Wartlock, their names as they wake up, and what the browser needs to know to walk near them.
import { TRY } from '../../address';
import { bossStands } from '../../boss-bodies';
import { bossGone, bossIs } from '../../boss-music';
import { kept } from '../pane';
import './toad.css';
import './bosses.css';
import { bodiesOf, BOSS, BOSS_KINDS, type BossKind, type BossNews } from '../../../rules/features/bosses';
import { WATCH } from '../../../rules/features/bosses/knightshift';
import type { RoamNews } from '../../../rules/features/bosses/roams';
import { REMADE } from '../../../rules/features/kinds/remade';
import { MANTIS } from '../../../rules/features/bosses/seamantis';
import { DOLLS, DUSK } from '../../../rules/features/bosses/last';
import { stormFell } from '../../shard';
import { showVictory } from '../victory';
import { stackSymbol } from '../stack-symbols';
import { bullet } from '../effect';
import { MORE_TIPS } from '../tip';
import { side, type StartScreen } from './screen';

/** A page made for trying one of them. */
const TRYING = BOSS_KINDS.some(kind => TRY.includes(`show=${kind}`));
/** The Seamantis of the last fight has a name of her own. */
const nameOf = (kind: BossKind, last: boolean) => (last ? 'The Midnight Seamantis' : NAMES[kind]);
/** The first time that the paper dolls close around you. */
const RING = 'The paper dolls are closing in! Break one of them to get out.', RINGED = 'met-dolls';
/** Its health shows for whoever comes this near, in tiles. It goes only once they are much further away, and have been for a while: with one distance for both, the bar and the wide view came and went with every step across it (Tobias, in-game comment 1133). */
const NEAR = 14, LEAVES = { far: 27, after: 3000 };
const NAMES: Record<BossKind, string> = { seamantis: 'The Seamantis', get bellwether() { return REMADE.on ? 'The Tollstorm' : 'The Bellwether'; }, knightshift: 'Brightbeard', snufferer: 'The Pandragon' };
/** The two bosses after the Tollstorm have no songs of their own yet, so they borrow the waltz of the Seamantis. */
const songOf = (kind: BossKind) => `boss-${kind === 'knightshift' || kind === 'snufferer' ? 'seamantis' : kind}` as const;
/** Each time the Seamantis ties you, until you have jammed her scissors once. */
const TIED = 'You’re tied! Hit the red bow to break free. Or lay the thread across her dashed lines to jam her.', JAMMED = 'jammed-her';
/** The first times that she cuts your shadow loose. */
const FEASTS = 'Her shadows crawl to her from all sides! Each one that gets there heals her, so spread out and beat them all.', FED = 'met-feast';
/** The first times that the Pandragon gets hungry. */
const SNACKS = 'Small red pandas are bringing it snacks! Each snack heals it, so split up and beat them all before they get there.', SNACKED = 'met-snacks';
const SHADOW = 'That’s your own shadow! It swings whenever you swing. Hit it until it’s gone.', CLONE = 'She made a shadow clone of you! Hit it until it’s gone.', SHADOWS = 'met-shadow';

/** How much of the world shows while you fight the Pandragon, and how far the view goes up toward its head, in tiles. */
const TALL_ONE = { tall: 23, up: 4.2 };
/** What the Seamantis says when she gives up, and how high over the ground the tip of its bubble is. */
const LINE = 'Fine, you got me… for now! Next time I’ll sew tighter.', OVER = 3.75, /** Room beside it, in points. */ EDGE = 10;
/** What Brightbeard says: as he meets you, both times that he gets up again, and at the end. */
const KNIGHT = { meets: 'A visitor! At last! Come on, come on, show me!', again: ['Ha! What a fight! Again, again! And this time properly!', 'Oh, I haven’t had this much fun in two hundred years. Once more, with everything!'], ends: 'Hah… thank you. Best night of my life.', high: 3.25 };
/** "Boss defeated!" comes once she has flown out of the picture. */
const AFTER = MANTIS.farewell.flies + 2;

interface Tie { a: number; b: number; button: [number, number] | null }

export const bosses: StartScreen = app => {
  const hud = document.getElementById('hud')!, bar = document.createElement('div'), title = document.createElement('div');
  bar.id = 'boss-bar'; bar.hidden = true; bar.innerHTML = '<strong></strong><div class="health"><b></b><i></i></div><div class="stagger"><i></i></div>';
  title.className = 'boss-title'; title.hidden = true; title.setAttribute('role', 'status'); title.innerHTML = '<span>Boss fight</span><strong></strong>';
  const says = document.createElement('div'); says.id = 'boss-says'; says.hidden = true; says.setAttribute('role', 'status'); says.textContent = LINE;
  hud.append(bar, title, says);
  /** Where she kneels, and when she was beaten. */
  let yields: { x: number; z: number; at: number } | null = null;
  /** Where Brightbeard is while he says something, and until when. */
  let speaks: { x: number; z: number; text: string; until: number; /** Out in the world people may not know who he is. */ named?: true } | null = null;
  // The light goes dim while the Bellwether's storm is out.
  const storm = document.createElement('div'); storm.id = 'boss-storm'; hud.before(storm);
  const [fill, stagger] = bar.querySelectorAll('i') as unknown as [HTMLElement, HTMLElement], name = bar.querySelector('strong')!, lost = bar.querySelector('b')!;
  /** Whether you are tied right now. */
  let bound = false, shadowed = false, ringed = false, isLast = false;
  /** Whose health the bar shows. */
  let shown: BossKind | null = null, rising = false, named = 0, before = 0, calming = false, since = 0, /** When you were last anywhere near it. */ close = 0;
  const hide = (kind: BossKind) => { if (shown !== kind) return; shown = null; bar.hidden = true; storm.classList.remove('on'); if (kind === 'snufferer') app.room(null); calm(); };
  /** While a boss comes and the picture shows it, the signs over your buttons would stand on it or on you (bosses.css). */
  const rises = (now: boolean) => { rising = now; document.body.classList.toggle('boss-rises', now); };
  const calm = () => { if (rising) app.look(null); rises(false); title.hidden = true; clearTimeout(named); };

  // Who is tied can only go so far from the other end, here as on the server.
  const tied = (tie: Tie | null | undefined, ring: { x: number; z: number; r: number; who: number[] } | null | undefined) => {
    const { land: { tethers }, position: me, you, people } = app.game;
    tethers.clear();
    const was = bound;
    bound = !!tie && (tie.a === you || tie.b === you);
    const closed = !!ring?.who.includes(you);
    // Free again, or down: what was said about it isn't true any more.
    if (was && !bound) app.unsay(TIED);
    if (ringed && !closed) app.unsay(RING);
    if (closed) { tethers.set(me, { x: ring!.x, z: ring!.z, long: ring!.r - DOLLS.room }); if (!ringed && (kept.read<number>(RINGED) ?? 0) < 3) { kept.write(RINGED, (kept.read<number>(RINGED) ?? 0) + 1); app.say(RING); } }
    ringed = closed;
    if (!tie || !bound || closed) return;
    if (!was && !kept.read<boolean>(JAMMED)) app.say(TIED);
    const other = tie.b ? people.get(tie.a === you ? tie.b : tie.a)?.samples.at(-1) : { x: tie.button![0], z: tie.button![1] };
    if (other) tethers.set(me, { x: other.x, z: other.z, long: MANTIS.tie.long });
  };

  // The Shadow that the last Seamantis put on you: its moon at the rim of your face, fuller with every stack.
  let dusk = 0, moon: HTMLElement | null = null;
  MORE_TIPS.set('dusk', () => `<div class="tip-text"><h2>${dusk} Shadow</h2>${bullet(`The Midnight Seamantis’s hits do <span class="num">+${Math.round(dusk * DUSK.part * 100)}%</span> damage to you.`)}${bullet(`Fades after ${DUSK.lasts} seconds without a hit from her.`)}</div>`);
  const darken = (many: number) => {
    if (many === dusk) return;
    dusk = many; moon?.remove(); moon = null;
    if (!many) return;
    moon = document.createElement('div'); moon.className = 'dusk'; moon.tabIndex = 0; moon.dataset.tip = moon.dataset.at = 'dusk'; moon.setAttribute('role', 'img');
    moon.setAttribute('aria-label', `${many} Shadow: hits of the Midnight Seamantis do ${Math.round(many * DUSK.part * 100)}% more damage to you`);
    moon.innerHTML = stackSymbol('shadow', many, DUSK.most, '#c9405e', '#ee9aa4'); document.getElementById('hearts')?.append(moon);
  };

  if (TRYING) {
    let players = 1;
    const crowd = document.createElement('button');
    crowd.type = 'button'; crowd.className = 'call-boss'; crowd.textContent = 'Players: 1';
    crowd.addEventListener('click', () => { players = players % 3 + 1; crowd.textContent = `Players: ${players}`; app.ask('testing', { helpers: players - 1 }); crowd.blur(); });
    side().append(crowd);
  }
  return {
    welcome() { darken(0); bossGone(); calm(); yields = speaks = null; app.pin(says, null); tied(null, null); if (shown) hide(shown); },
    news(news) {
      const m = news as BossNews, { kind } = m;
      if (m.t === 'boss') {
        bossIs(songOf(kind), m.act !== 'home' && m.act !== 'beaten', m, app.game.position);
        bossStands(app.game.land, m);
        if (kind === 'knightshift' && m.act === 'home') {
          // His bubble goes along with him, for as long as the rules say that he speaks.
          const roams = m.more.roams as RoamNews | undefined;
          if (roams?.says && roams.age > 0.2) speaks = { x: m.x, z: m.z, text: roams.says, until: performance.now() + 400, named: true }; else if (speaks?.named) speaks.until = 0;
          if (roams?.out) { hide(kind); return; }
        }
        if (kind === 'seamantis' && m.act === 'beaten') yields ??= { x: m.x, z: m.z, at: performance.now() - m.age * 1000 };
        if (kind === 'seamantis') { isLast = m.more.last === true; const mine = ((m.more.shades ?? []) as { of: number }[]).some(s => s.of === app.game.you), met = kept.read<number>(SHADOWS) ?? 0; if (mine && !shadowed && met < 3 && m.act !== 'feast') { kept.write(SHADOWS, met + 1); app.say(isLast ? CLONE : SHADOW); } shadowed = mine; }
        if (kind === 'seamantis') darken(((m.more.dusk ?? []) as [number, number][]).find(([id]) => id === app.game.you)?.[1] ?? 0);
        if (kind === 'seamantis') tied(m.more.thread as Tie | null | undefined, m.more.ring as Parameters<typeof tied>[1]);
        const away = Math.hypot(m.x - app.game.position.x, m.z - app.game.position.z); if (away < LEAVES.far) close = performance.now();
        const near = away < NEAR || (shown === kind && performance.now() - close < LEAVES.after);
        if (!near) { hide(kind); return; }
        shown = kind;
        if (m.act === 'rise' && !rising && m.age < 1) {
          rises(true); since = 0;
          title.querySelector('strong')!.textContent = nameOf(kind, m.more.last === true);
          app.look({ x: m.x - 0.6, z: m.z - 0.6, ...(kind === 'snufferer' ? { x: m.x - 0.6, z: m.z - 0.6, wide: 19, deep: 19 } : { wide: 11, deep: 9 }) });
          named = window.setTimeout(() => { title.hidden = false; named = window.setTimeout(() => { title.hidden = true; }, 2000); }, 500);
        } else if (rising && m.act !== 'rise') { rises(false); app.look(null); }
        if (kind === 'knightshift') {
          const { back } = WATCH, stage = Number(m.more.stage), text = m.act === 'rise' && m.age > 0.6 ? KNIGHT.meets : m.act === 'kneels' && m.age > back.lies ? KNIGHT.again[stage - 1] : m.act === 'beaten' && m.age > 1 ? KNIGHT.ends : undefined;
          if (text && speaks?.text !== text) speaks = { x: m.x, z: m.z, text, until: performance.now() + 3400 };
          // What he does next counts more than what he said.
          if (speaks && !speaks.named && !['rise', 'wait', 'kneels', 'rises', 'beaten'].includes(m.act)) speaks.until = 0;
        }
        bar.hidden = m.act === 'beaten' || m.act === 'rise' || m.act === 'home';
        // It is so tall that its head and wings would be out of the picture.
        if (kind === 'snufferer') app.room(m.act === 'home' || m.act === 'beaten' ? null : TALL_ONE);
        storm.classList.toggle('on', m.more.dark === true && !bar.hidden);
        fill.style.width = lost.style.width = `${(m.health / m.full) * 100}%`;
        // Where the next stages of the last fight and the Pandragon's begin.
        bar.classList.toggle('thirds', m.more.last === true || kind === 'snufferer');
        stagger.style.width = `${m.stagger * 100}%`;
        name.textContent = m.act === 'jammed' ? 'Jammed!' : m.act === 'stuck' ? 'Stuck!' : m.act === 'kneels' && m.age > WATCH.back.lies ? 'He wants to go again!' : m.act === 'feast' ? 'She drinks shadows! Beat them' : m.act === 'hungry' ? 'Hungry! Stop its snacks!' : m.act === 'blooms' ? 'Stand on a flower!' : m.act === 'sulks' ? 'Sulking!' : m.stunned ? 'Stunned!' : nameOf(kind, m.more.last === true);
        // It only goes down by itself when nobody has hit it for a while.
        calming = !m.stunned && m.stagger > 0 && (m.stagger < before || (calming && m.stagger === before)); before = m.stagger;
        bar.classList.toggle('calming', calming); bar.classList.toggle('dizzy', m.stunned);
      } else if (m.t === 'hit') {
        if (kind !== shown) return;
        since ||= performance.now();
        if (!m.blocked) bar.querySelector('.health')!.animate([{ transform: 'scale(1.04, 1.7)' }, { transform: 'none' }], 180);
      } else if (m.t === 'did') {
        if (m.what === 'jam' && bound) kept.write(JAMMED, true);
        if (m.what === 'calls' && kind === shown) { const key = kind === 'snufferer' ? SNACKED : FED, met = kept.read<number>(key) ?? 0; if (met < 3) { kept.write(key, met + 1); app.say(kind === 'snufferer' ? SNACKS : FEASTS); } }
      } else if (m.t === 'beaten') {
        if (kind === 'bellwether') stormFell(app.game, m);
        // Everyone this near gets a share.
        if (Math.hypot(m.x - app.game.position.x, m.z - app.game.position.z) < BOSS.shares) showVictory(nameOf(kind, kind === 'seamantis' && isLast), kind === 'seamantis' ? AFTER : undefined);
        if (TRYING && kind !== 'seamantis') app.say(`You beat ${NAMES[kind].replace('The', 'the')} in ${Math.round((performance.now() - since) / 1000)} seconds!`);
      } else if (m.t === 'gone') { bossGone(songOf(kind)); app.game.land.setBodies(bodiesOf(kind), []); if (kind === 'seamantis') { darken(0); tied(null, null); yields = null; app.pin(says, null); } hide(kind); }
    },
    frame(now) {
      if (!speaks && bar.classList.contains('spoken')) bar.classList.remove('spoken');
      let over: { x: number; y: number; z: number };
      if (speaks) {
        if (now > speaks.until || Math.hypot(speaks.x - app.game.position.x, speaks.z - app.game.position.z) > BOSS.shares) { speaks = null; app.pin(says, null); return; }
        over = { x: speaks.x, y: KNIGHT.high, z: speaks.z }; if (says.textContent !== speaks.text) says.textContent = speaks.text; says.classList.toggle('named', !!speaks.named);
      } else {
        if (!yields) return;
        const { farewell } = MANTIS, age = (now - yields.at) / 1000; over = { x: yields.x, y: OVER, z: yields.z };
        if (age < farewell.says || age > farewell.quiet || Math.hypot(yields.x - app.game.position.x, yields.z - app.game.position.z) > BOSS.shares) { if (!says.hidden) app.pin(says, null); return; }
        if (says.textContent !== LINE) says.textContent = LINE; says.classList.remove('named');
      }
      app.pin(says, over);
      // On a small screen it moves in from the edges, and its tip stays over her.
      const { x, y } = app.onScreen(over), half = says.offsetWidth / 2, aside = Math.max(0, EDGE + half - x) - Math.max(0, x + half + EDGE - innerWidth);
      says.style.marginTop = `${Math.max(0, EDGE + says.offsetHeight - y).toFixed(1)}px`; says.style.marginLeft = `${aside.toFixed(1)}px`; says.style.setProperty('--tip', `${(-aside).toFixed(1)}px`);
      // High up on the screen the two would lie on top of each other.
      if (!bar.hidden) { const a = says.getBoundingClientRect(), b = bar.getBoundingClientRect(); bar.classList.toggle('spoken', a.top < b.bottom && a.bottom > b.top && a.left < b.right && a.right > b.left); }
    },
  };
};
