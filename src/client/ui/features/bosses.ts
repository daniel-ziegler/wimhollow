// The health of the bosses after the Wartlock, their names as they arrive, and the buttons of the page for trying them (SHOW=bosses).
import './toad.css';
import './bosses.css';
import { BOSS, isBossKind, type BossKind, type BossNews } from '../../../rules/features/bosses';
import { RAM } from '../../../rules/features/bosses/bellwether';
import { MANTIS } from '../../../rules/features/bosses/seamantis';
import { side, type StartScreen } from './screen';

const [, asked = ''] = /show=bosses,?(\w*)/.exec(__TRY__) ?? [], TRYING = __TRY__.includes('show=bosses');
/** Its health shows for whoever is this near, in tiles. */
const NEAR = 14;
const NAMES: Record<BossKind, string> = { bellwether: 'The Bellwether', seamantis: 'The Seamantis' };
/** What to try in its fight, said when it begins. */
const HINTS: Record<BossKind, string> = {
  bellwether: 'Boulders stop its charge and its lightning. A strong blow knocks a lamb into it.',
  seamantis: 'When you are tied, lay the thread across her stitches. Gold means it will jam her.',
};

export const bosses: StartScreen = app => {
  const hud = document.getElementById('hud')!, bar = document.createElement('div'), title = document.createElement('div');
  bar.id = 'boss-bar'; bar.hidden = true; bar.innerHTML = '<strong></strong><div class="health"><b></b><i></i></div><div class="stagger"><i></i></div>';
  title.className = 'boss-title'; title.hidden = true; title.setAttribute('role', 'status'); title.innerHTML = '<span>Boss fight</span><strong></strong>';
  hud.append(bar, title);
  // The light goes dim while its storm is out.
  const storm = document.createElement('div'); storm.id = 'boss-storm'; hud.before(storm);
  const [fill, stagger] = bar.querySelectorAll('i') as unknown as [HTMLElement, HTMLElement], name = bar.querySelector('strong')!, lost = bar.querySelector('b')!;
  let kind: BossKind = 'bellwether', rising = false, named = 0, before = 0, calming = false, since = 0;
  const calm = () => { if (rising) app.look(null); rising = false; title.hidden = true; clearTimeout(named); };

  const button = (text: string, act: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', () => { act(); b.blur(); }); side().append(b); return b; };
  const call = (which: BossKind) => app.ask('testing', { boss: which });
  let started = false, players = 1;
  const sword = () => app.game.worn.weapon !== null;
  let arm: HTMLButtonElement | null = null;
  if (TRYING) {
    for (const which of ['bellwether', 'seamantis'] as const) button(`Fight ${NAMES[which].replace('The', 'the')}`, () => call(which)).className = 'call-boss';
    arm = button('', () => app.ask('gear', sword() ? { off: 'weapon' } : { wear: 'thorn_sword' }));
    arm.className = 'call-boss';
    const crowd = button('Players: 1', () => { players = players % 3 + 1; crowd.textContent = `Players: ${players}`; app.ask('testing', { helpers: players - 1 }); });
    crowd.className = 'call-boss';
  }
  const first = isBossKind(asked) ? asked : 'bellwether';
  return {
    welcome() { calm(); app.game.land.tethers.clear(); bar.hidden = true; if (TRYING && !started) { started = true; setTimeout(() => call(first), 900); } },
    changed() { if (arm) arm.textContent = sword() ? 'Weapon: Thorn Sword' : 'Weapon: fists'; },
    news(news) {
      const m = news as BossNews;
      if (m.t === 'boss') {
        kind = m.kind;
        // The browser walks you by the same rules as the server, so it has to know what is in the way.
        const rocks = ((m.more.boulders ?? []) as [number, number, number][]).map(([, x, z]) => ({ x, z, radius: RAM.boulders.radius }));
        app.game.land.setBodies('bosses', [...rocks, ...(m.act === 'beaten' || m.more.runs === true || m.more.air ? [] : [{ x: m.x, z: m.z, radius: (kind === 'bellwether' ? RAM : MANTIS).body }])]);
        // Who is tied can only go so far from the other end, here as on the server.
        const { tethers } = app.game.land, me = app.game.position, tie = m.more.thread as { a: number; b: number; button: [number, number] | null } | null | undefined, { you, people } = app.game;
        tethers.clear();
        if (tie && (tie.a === you || tie.b === you)) {
          const other = tie.b ? people.get(tie.a === you ? tie.b : tie.a)?.samples.at(-1) : { x: tie.button![0], z: tie.button![1] };
          if (other) tethers.set(me, { x: other.x, z: other.z, long: MANTIS.tie.long });
        }
        const near = Math.hypot(m.x - app.game.position.x, m.z - app.game.position.z) < NEAR;
        if (m.act === 'rise' && !rising && near && m.age < 1) {
          rising = true; since = 0;
          app.look({ x: m.x - 0.6, z: m.z - 0.6, wide: 11, deep: 9 });
          title.querySelector('strong')!.textContent = NAMES[kind];
          named = window.setTimeout(() => { title.hidden = false; named = window.setTimeout(() => { title.hidden = true; }, 2000); }, 500);
          if (TRYING) setTimeout(() => app.say(HINTS[kind]), BOSS.rise * 1000);
        } else if (rising && m.act !== 'rise') { rising = false; app.look(null); }
        bar.hidden = !near || m.act === 'beaten' || m.act === 'rise';
        storm.classList.toggle('on', m.more.dark === true && near && m.act !== 'beaten');
        fill.style.width = lost.style.width = `${(m.health / m.full) * 100}%`;
        stagger.style.width = `${m.stagger * 100}%`;
        name.textContent = m.act === 'jammed' ? 'Jammed!' : m.act === 'stuck' ? 'Stuck!' : m.stunned ? 'Stunned!' : NAMES[kind];
        // It only goes down by itself when nobody has hit it for a while.
        calming = !m.stunned && m.stagger > 0 && (m.stagger < before || (calming && m.stagger === before)); before = m.stagger;
        bar.classList.toggle('calming', calming); bar.classList.toggle('dizzy', m.stunned);
      } else if (m.t === 'hit') {
        since ||= performance.now();
        if (!m.blocked) bar.querySelector('.health')!.animate([{ transform: 'scale(1.04, 1.7)' }, { transform: 'none' }], 180);
      } else if (m.t === 'beaten' && TRYING) app.say(`You beat ${NAMES[kind].replace('The', 'the')} in ${Math.round((performance.now() - since) / 1000)} seconds!`);
      else if (m.t === 'gone') { app.game.land.setBodies('bosses', []); app.game.land.tethers.clear(); storm.classList.remove('on'); calm(); bar.hidden = true; }
    },
  };
};
