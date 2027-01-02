// "npm run crowds" films fights of a full group: somebody plays along with three friends that the computer plays, and pictures are taken on the way. docs/guide/pictures.md says how to use it.
// The same fight goes the same way each time, so two versions of the game can be compared, until something in the rules changes.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { serveBuilt } from './built.mjs';
import { film } from './film.mjs';
import { SIZES } from './look.mjs';

const BEST = { sword: 'moonsliver,-,yellow_pendant,leather_boots,board.best_sword', hammer: 'bellringer,-,yellow_pendant,leather_boots,board.best_hammer', bow: 'ramhorn_bow,-,yellow_pendant,leather_boots,board.best_archer', healer: 'bloom_staff,-,yellow_pendant,leather_boots,board.best_healer' };
const feel = (fight, more = '', gear = 'sword', role = 'damage') => `test=feel&own&feel=${BEST[gear]}&fight=${fight}&party=${role}.4.good.best${more}`, camp = (isle, more = '') => `test=camps&own&isle=${isle}&party=damage.4.good.best${more}`;
const MANY = 'imp*6,cub*3,hive*2,totter*2,whirl*2';
/** What is in the address of each fight. */
const FIGHTS = {
  brightbeard: feel('knightshift'), arrows: feel('knightshift', '&his=bow'), pandragon: feel('snufferer'), midnight: 'test=mantis-last&own&time=night', wartlock: `test=feel&own&feel=thorn_sword,-,-,-&fight=wartlock&party=damage.4.good.first`, tollstorm: feel('bellwether'),
  many: feel(MANY), rain: feel(MANY, '&when=rain', 'hammer'), night: feel(MANY, '&time=night'), bow: feel(MANY, '', 'bow'), healer: feel(MANY, '', 'healer', 'healer'),
  /* Strong enough that friends fall and come back. */ falls: `test=feel&own&feel=${BEST.sword}&fight=imp.champion*3,cub.champion*2,hive.elite,whirl.elite*2&party=damage.4.good.first`,
  asked: 'test=busy-fight&own', heap: `test=feel&own&feel=${BEST.sword}&fight=totter.veteran*4,cub*6`,
  court: camp('court'), shields: camp('shields', '&time=night'), town: camp('town'), lamps: camp('lamps'), tower: camp('tower'), drill: camp('drill'),
};
/** Every weapon and element, mixed: what you hold, and then the tank's, the healer's and the archer's. The friends have little health, so they fall, and with "--leave" they go away and come back. */
const MIXED = { mix1: ['moonsliver.fire', 'nightglass_shield.shadow,moonwood_lantern.radiance,emberwood_greatbow.wind'], mix2: ['nightglass_daggers.shadow', 'silver_shield.lightning,cloud_staff.life,emberwood_crossbow.fire'], mix3: ['frostfang.lightning', 'nightglass_halberd.shadow,bloom_staff.wind,storm_staff.lightning'], mix4: ['bellringer.radiance', 'edelweiss_spear.fire,moonwood_lantern.life,ramhorn_bow.shadow'], mix5: ['harvest_sickle.life', 'greatsword.wind,cloud_staff.radiance,willow_bow.fire'], mix6: ['thorn_sword.wind', 'acorn_maul.radiance,bloom_staff.shadow,emberwood_crossbow.lightning'] };
for (const [name, [you, others]] of Object.entries(MIXED)) { const [weapon, element] = you.split('.'); FIGHTS[name] = `test=feel&own&feel=${weapon},-,yellow_pendant,leather_boots,${element}.weapon&fight=imp.veteran*4,cub.veteran*3,hive*2,totter*2,whirl*2&party=damage.4.good.best&others=${others}`; }
/** Every other camp of the lab, by its id in `ISLE_IDS`. The lab opens its first camp for an id that it doesn't know. */
for (const isle of ['watch', 'quiet', 'harbour', 'terraces', 'den', 'well', 'twins', 'beds', 'puffball']) FIGHTS[isle] = camp(isle);
/** What a new group meets first, in the gear of that time. With "--party damage.14.good.first" as many as fit in a world. */
for (const [name, fight, wears] of [['early', 'imp*4,cub*2', 'thorn_sword,-,-,leather_boots'], ['mantis', 'seamantis', 'thorn_sword,-,-,leather_boots'], ['toad', 'wartlock', 'thorn_sword,-,blue_pendant,leather_boots'], ['mend', 'wartlock', 'bloom_staff,-,blue_pendant,leather_boots']]) FIGHTS[name] = `test=feel&own&feel=${wears}&fight=${fight}&party=${name === 'mend' ? 'healer' : 'damage'}.4.good.first&time=day`;
/** The ordinary camps of the first areas with six people: a pack of Whirligills, a home in the Hollow, and one where nearly everybody heals with a beam or a harp. */
const SIX = 'test=feel&own&time=day&party=damage.6.good.first';
FIGHTS.pack = `${SIX}&feel=thorn_sword,-,blue_pendant,leather_boots&fight=whirl*7,imp*3`;
FIGHTS.caps = `${SIX}&feel=thorn_sword,-,blue_pendant,leather_boots&fight=totter*3,whirl*3,imp*5,cub*2`;
FIGHTS.beams = `${SIX}&feel=bloom_staff,-,blue_pendant,leather_boots&fight=whirl*2,imp*6,cub*3&others=bloom_staff,moonwood_lantern,bloom_staff,moonwood_lantern,bloom_staff`;
/** Each boss on the way with six people in gear of that time who do all sorts of things at once: a shield that flies, staffs, a harp, a bow, and boots with an element on you. And a camp with Bellstilts among the others. */
const SORTS = '&others=acorn_shield,bloom_staff.life,willow_bow.fire,moonwood_lantern,thorn_sword.lightning', WEARS = 'feel=thorn_sword,-,blue_pendant,leather_boots,radiance.boots';
for (const [name, fight] of [['first1', 'seamantis'], ['first2', 'wartlock'], ['first3', 'bellwether'], ['stilts', 'bellstilt*2,whirl*2,imp*5,totter*2']]) FIGHTS[name] = `${SIX}&${WEARS}&fight=${fight}${SORTS}`;
/** The late bosses with six people in the best gear, all doing different things. */
const STRONG = 'nightglass_shield,moonwood_lantern,emberwood_greatbow,cloud_staff,nightglass_halberd';
for (const [name, boss] of [['late1', 'snufferer'], ['late2', 'knightshift']]) FIGHTS[name] = `test=feel&own&time=day&feel=${BEST.sword}&fight=${boss}&party=damage.6.good.best&others=${STRONG}`;
FIGHTS.late3 = `test=mantis-last&own&time=night&party=damage.6.good.best&others=${STRONG}`;
/** The newer effects of the elements all at once, which only the lab has: Fire and Wind, Radiance, Shadow and Wind, Lightning and Fire, and the tank whose plates set off a chain. Against a camp, and against one large enemy.
 *  Each of them again as a friend sees it: "verbs-tank" is the same group from the tank's screen, and so on. */
const NEWER = { '': ['damage', 'verbs_sword', 'chained,bloom_staff.radiance,clones_sword,bolts_sword,verbs_fire'], '-tank': ['tank', 'chained', 'bloom_staff.radiance,verbs_sword,clones_sword,bolts_sword,verbs_fire'], '-shadow': ['damage', 'clones_sword', 'chained,bloom_staff.radiance,verbs_sword,bolts_sword,verbs_fire'], '-light': ['healer', 'only_radiance', 'chained,verbs_sword,clones_sword,bolts_sword,verbs_fire'] };
for (const [as, [role, mine, others]] of Object.entries(NEWER)) for (const [name, fight] of [['verbs', 'imp.elite*4,cub.elite*3,whirl.elite*2,hive.elite*2,totter.elite'], ['large', 'moletain.champion'], ['strong', 'cub.champion']]) FIGHTS[`${name}${as}`] = `test=feel&own&time=day&tank=radiant&bodies=on&feel=moonsliver,-,yellow_pendant,leather_boots,board.verbs_sword&fight=${fight}&party=${role}.6.good.first&mine=${mine}&others=${others}`;
/** Those that only stand in the world itself, which takes longer to open. */
for (const at of ['barracks', 'larder', 'frozen', 'band', 'flock', 'pass', 'quarry']) FIGHTS[at] = `stage=camp-${at}&party=damage.4.good.best&time=day`;
/** A home in a homeland, with six people. Another one with `--at 484,245`. */
for (const [at, x, z] of [['bees', 448.5, 264], ['nets', 228.8, 600], ['dancers', 473.8, 648]]) FIGHTS[`home-${at}`] = `stage=home-${at}&party=damage.6.good.first&time=day&at=${x},${z}`;
/** The bosses where they live, so that their prizes come out too. With "--ends" each blow after the first picture nearly beats them, so they go through their stages and fall. */
for (const [at, id] of Object.entries({ seamantis: 'seamantis', shell: 'wartlock', tollstorm: 'bellwether', tides: 'midnight', panda: 'snufferer', beard: 'knightshift' })) FIGHTS[at] = `stage=${id}&party=damage.4.good.best&time=day`;
const given = process.argv.slice(2), take = (name, or) => { const at = given.indexOf(`--${name}`); return at < 0 ? or : given.splice(at, 2)[1]; };
const size = take('on', 'desk'), out = take('out', '/tmp/crowds'), after = Number(take('after', 6000)), count = Number(take('count', 8)), gap = Number(take('gap', 700)), more = take('more', ''), party = take('party', ''), at = take('at', ''), steps = Number(take('steps', 0)), leaves = given.includes('--leave') && !!given.splice(given.indexOf('--leave'), 1), hurts = given.includes('--hurts') && !!given.splice(given.indexOf('--hurts'), 1), ends = given.includes('--ends') && !!given.splice(given.indexOf('--ends'), 1), stands = given.includes('--stands') && !!given.splice(given.indexOf('--stands'), 1), names = given;
if (!names.length || names.some(n => !FIGHTS[n]) || !SIZES[size]) { console.log(`npm run crowds -- <${Object.keys(FIGHTS).join('|')}> ... [--on desk|phone|wide] [--after ms] [--count pictures] [--gap ms] [--steps n: measure so many steps in place of pictures] [--stands: nobody plays you] [--leave: the friends go and come back] [--hurts: a blow lands on you at every sixth picture] [--party damage.14.good.first] [--at x,z: begin there, for the homelands] [--more "&fights=before"] [--out folder]`); process.exit(2); }
mkdirSync(out, { recursive: true });
const server = await serveBuilt(), screen = SIZES[size], KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];

for (const name of names) {
  const fight = at ? FIGHTS[name].replace(/&at=[^&]*/, '') + `&at=${at}` : FIGHTS[name], asks = party ? fight.replace(/&party=[^&]*/, '') + `&party=${party}` : fight, began = Date.now(), it = await film(`${server.url}/?${asks}${more}`, { size: screen, warm: 90, same: true }), { page, tick } = it;
  let holds = false, turn = 0, walks = '', leads = null;
  /** One moment of somebody who goes to whoever is nearest, swings, and now and then uses the right button, Shift or a dash. */
  /* Whoever is nearest, or else a block of ice with an enemy in it. With "--ends" only the boss counts. */
  await page.evaluate(ends => { window.nearestOf = w => { if (ends && w.boss) return { at: w.boss, far: Math.hypot(w.boss.wx - w.me.wx, w.boss.wz - w.me.wz) }; const far = b => Math.hypot(b.wx - w.me.wx, b.wz - w.me.wz), first = all => all.sort((a, b) => far(a) - far(b))[0], foe = first([...w.foes, ...(w.boss ? [w.boss] : [])]), at = foe && far(foe) < 15 ? foe : first(w.ices) ?? foe; return at && { at, far: far(at) }; }; }, ends);
  const play = async (ms, draw = false) => {
    if (stands) return tick(ms, draw);
    // The outfit after the Wartlock, which would stand over the next fight.
    if (turn % 10 === 0) await page.evaluate(() => { const box = document.querySelector('#reward:not([hidden])'); if (box) { box.querySelector('button:not(.go)')?.click(); box.querySelector('.go')?.click(); } });
    const at = await page.evaluate(() => { const w = window.fightWatch?.(), to = w && nearestOf(w); return to ? { dx: to.at.x - w.me.x, dy: to.at.y - w.me.y, x: to.at.x, y: to.at.y, far: to.far, boss: to.at === w.boss } : null; });
    const aim = at ?? { x: screen.width / 2, y: screen.height / 2 - 100, dx: 0, dy: 0, far: 99 }, near = aim.far < (/^(bow|healer|mend)$/.test(name) ? 6 : aim.boss ? 2.6 : 1.5);
    let long = Math.hypot(aim.dx, aim.dy) || 1;
    await page.mouse.move(Math.min(screen.width - 6, Math.max(6, aim.x)), Math.min(screen.height - 6, Math.max(6, aim.y)));
    // Around whatever is in the way, such as rocks and cliffs. Looked up twice a second.
    if (!near && turn % 5 === 0) leads = await page.evaluate(() => { const w = window.fightWatch?.(), to = w && nearestOf(w), at = w && ((to && to.far < 15 ? w.way(to.at) : null) ?? w.way() ?? (to ? w.way(to.at) : null)); return at && { dx: at.x - w.me.x, dy: at.y - w.me.y }; });
    if (!near && leads) { aim.dx = leads.dx; aim.dy = leads.dy; long = Math.hypot(aim.dx, aim.dy) || 1; }
    const go = near ? '' : `${aim.dy < -0.38 * long ? 'W' : aim.dy > 0.38 * long ? 'S' : ''}${aim.dx < -0.38 * long ? 'A' : aim.dx > 0.38 * long ? 'D' : ''}`;
    if (go !== walks) { for (const key of KEYS) await page.keyboard[go.includes(key[3]) ? 'down' : 'up'](key); walks = go; }
    if (!holds) { await page.mouse.down(); holds = true; }
    if (turn % 30 === 22) { await page.mouse.up(); holds = false; await page.mouse.click(Math.max(6, Math.min(screen.width - 6, aim.x)), Math.max(6, Math.min(screen.height - 6, aim.y)), { button: 'right' }); }
    if (turn % 400 === 35) await page.keyboard.press('ShiftLeft');
    if (turn % 40 === 30) await page.keyboard.press('Space');
    turn++; await tick(ms, draw);
  };
  await page.addStyleTag({ content: '.newer, #side, .side, .sides { visibility: hidden !important; } #goals, #goals * { pointer-events: none !important; }' });
  await page.keyboard.press('l');
  for (let t = 0; t < after; t += 100) await play(100);
  const seen = [];
  if (steps) for (let i = 0; i < steps; i++) { if (i % 6 === 0) await play(1000 / 60); else await tick(1000 / 60); seen.push(await page.evaluate(() => window.fightWatch())); }
  else for (let i = 0; i < count; i++) {
    // The three friends go, and are back two pictures later.
    if (leaves && (i === 2 || i === 4)) await page.evaluate(back => window.fightFriends(back), i === 4 ? party || 'damage.4.good.best' : null);
    if (ends && i) await page.evaluate(() => window.fightEnds());
    if (hurts && i % 6 === 0) await page.evaluate(dir => window.fightHurts({ share: 0.15, dir }), i);
    for (let t = gap; t > 100; t -= 100) await play(100);
    await play(Math.min(gap, 100), true);
    await page.screenshot({ path: `${out}/${name}-${size}-${String(i).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 90, timeout: 90_000 });
    seen.push(await page.evaluate(() => window.fightWatch()));
  }
  writeFileSync(`${out}/${name}-${size}.json`, JSON.stringify(seen));
  for (const line of it.unpainted) console.log(line);
  await it.close(); console.log(`${resolve(out)}/${name}-${size}: ${Math.round((Date.now() - began) / 1000)} seconds`);
}
server.close(); process.exit(0);
