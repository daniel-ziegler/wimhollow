// Whole builds in real fights, by the real rules: enemies walk, attack and get pushed, and the computer player aims a little off, reacts late, misses some attacks coming and rests now and then.
// It is for comparing builds with each other, not for saying how long a person takes. Used by builds.ts.
import { POWERS } from '../../src/rules/powers';
import { Adventure, NEW_ADVENTURE } from '../../src/rules/adventure';
import { rightOf } from '../../src/rules/clicks';
import { STEP_MS } from '../../src/rules/config';
import { FEATURES } from '../../src/rules/features';
import { boardWith, buildOf, type Row } from '../../src/rules/features/build';
import { calmDown } from '../../src/rules/features/between';
import { growHealth, healthOf, impsIn, spawnFoe, WEAPONS, type Weapon, type WeaponName } from '../../src/rules/features/combat';
import { grudgesOf } from '../../src/rules/features/grudges';
import { kindOf, type ImpKind } from '../../src/rules/features/kinds';
import { rankOf, type TierId } from '../../src/rules/features/kinds/ranks';
import { provoke } from '../../src/rules/features/offhands-try';
import { lay, liftPockets } from '../../src/rules/features/patchwork';
import type { ItemId } from '../../src/rules/items';
import { LANDS } from '../../src/rules/lands';
import { flits } from '../../src/rules/features/release';
import { refill } from '../../src/rules/features/spirit';
import { SPIRIT } from '../../src/rules/spirit';
import { World } from '../../src/rules/world';

SPIRIT.on = true;

const valley = LANDS['valley-1'](), OPEN = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [], empty: true };
const random = (seed: number) => { let n = (seed * 48271 + 11) % 2147483647; return () => (n = (n * 48271) % 2147483647) / 2147483647; };

/** right: when they right-click. dash: only out of the way, or also into enemies to strike out of it. charge: hold what can be held until it is full. */
export interface Habit { right: 'often' | 'surge' | 'never'; dash: 'away' | 'into'; charge: boolean; /** Who uses the ability of their pendant on trial (rules/powers.ts): the first of them, everyone or nobody. */ powers?: 'first' | 'all' | 'nobody' }
export interface Fight { /** Nobody's health is kept in the middle: they begin with all of it, and it ends when somebody falls. Give it a large `tough`, and see `dealt`. */ falls?: true; /** So many more hearts of health than somebody new has. */ hearts?: number; /** Their step on the ladder by its name, or by its number: 5 is a Champion 1. */ foes: readonly (readonly [ImpKind, TierId | number])[]; /** A friend with a plain sword fights beside them. */ friend?: true; /** So many people with this same build fight together. */ team?: number; /** People with different builds fight together, instead of `team`. */ mixed?: readonly (readonly Row[])[]; /** Enemies last so many times as long, without hitting any harder: a high step of the ladder would knock people out with one blow, and then heal. */ tough?: number }
/** seconds: until all enemies are gone. lost: health that was lost and not healed, as a part of all health, so 1 is a whole life. healed: the same for what came back. */
export interface Outcome { seconds: number; lost: number; healed: number; lowest: number; won: boolean; friend: number; rights: number; shifts: number; /** How often they wanted to right-click and had too little energy, in half seconds. */ short: number; /** How often each patch that acts by itself did. */ acts: Record<string, number>; /** What each of them lost and got back, as parts of their own health. */ each: readonly { lost: number; healed: number }[]; /** All that the enemies lost. */ dealt: number; /** The part of the time that the first of them attacked faster than usual. */ rushed: number }

const COMES = new Set(['wind', 'pounce', 'slash', 'bounce', 'crouch', 'spring', 'snarl', 'snap', 'slap', 'rush', 'blow', 'peek', 'brace', 'emerge']);
const FAR_KINDS = new Set<ImpKind>(['netter', 'hive', 'bellstilt']);
/** How far away people stand with these, in tiles, and what their right click is for. */
const STANDS: Partial<Record<WeaponName, number>> = { willow_bow: 5.5, ramhorn_bow: 5.5, emberwood_crossbow: 5.5, emberwood_greatbow: 6, bloom_staff: 5, cloud_staff: 4.5, moonwood_lantern: 5 };
const HELD: Partial<Record<WeaponName, ['storm' | 'spear' | 'rightClicks', number]>> = { storm_staff: ['storm', 3000], edelweiss_spear: ['spear', 850], bellringer: ['rightClicks', 800] };
const FRIEND: readonly Row[] = [['thorn_sword', 2, 1, 0], ['leather_boots', 5, 5, 0]];
const MOST = 120_000;

export interface Skill { /** The part of attacks they see coming. */ sees: number; /** How far off they aim, in radians. */ aims: number; /** The part of the time they do nothing. */ rests: number }
export const PERSON: Skill = { sees: 0.6, aims: 0.12, rests: 0.12 };

export function arena(rows: readonly Row[], { foes, friend, team = 1, mixed, tough = 1, falls, hearts = 0 }: Fight, habit: Habit, seed = 1, skill: Skill = PERSON): Outcome {
  let now = 1e12;
  const luck = random(seed * 7919 + 13), will = random(seed * 104729 + 7), skip = () => {}, world = new World(OPEN as never), { spawn } = OPEN, acts: Record<string, number> = {};
  const ready = new Map<number, Record<string, number>>();
  const adventure: Adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: luck, cleared: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip },
    tell(message: { t: string; feature?: string; news?: unknown }, to?: { id: number }) {
      if (message.t !== 'news') return;
      if (message.feature === 'abilities') { const { slot, ready: left } = message.news as { slot?: string; ready?: number }; const id = to?.id ?? bots[0]?.p.id; if (slot && id !== undefined) (ready.get(id) ?? ready.set(id, {}).get(id)!)[slot] = now + (left ?? 0); }
      else if (message.feature === 'between') { const n = message.news as { chain?: { item: string }; moment?: { item: string } }, item = n.chain?.item ?? n.moment?.item; if (item) acts[item] = (acts[item] ?? 0) + 1; }
      else if (message.feature === 'newBoard') for (const at of (message.news as { went: number[] }).went) acts[`went ${at}`] = (acts[`went ${at}`] ?? 0) + 1;
      else if (message.feature === 'stacks') { const { t } = message.news as { t: string }; if (t !== 'on') acts[t] = (acts[t] ?? 0) + 1; }
    },
  } as never, true, true);
  const bots = (friend ? [rows, FRIEND] : mixed ?? Array.from({ length: team }, () => rows)).map((mine, i) => {
    const p = world.join(`P${i}`, 0 as never);
    adventure.joined(p);
    const count: Partial<Record<ItemId, number>> = { needle: 1 };
    for (const [item] of mine) count[item] = (count[item] ?? 0) + 1;
    adventure.give(p, count); liftPockets(adventure, p, 40); lay(adventure, p, boardWith(mine)); calmDown(p); if (hearts) growHealth(adventure, p, hearts);
    adventure.moveTo(p, spawn.x + i * 1.5, spawn.z);
    const weapon = mine[0]![0] as WeaponName;
    return { p, weapon, info: WEAPONS[weapon] as Weapon, habit: i && friend ? { right: 'never', dash: 'away', charge: false } as Habit : habit, seq: 0, had: 0, left: 1, lowest: 1, healed: 0, lost: 0, states: new Map<number, string>(), sees: new Map<number, boolean>(), dash: 0, dashAt: 0, away: 0, off: 0, rests: false, held: 0, rights: 0, shifts: 0, short: 0, side: i % 2 ? 1 : -1, rightAt: 0 };
  });
  for (let i = 0; i < 24; i++) { now += STEP_MS; world.step(STEP_MS); adventure.step(); }
  // Everyone begins with all the energy that their pendant holds.
  for (const b of bots) refill(adventure, b.p, 1000);
  const PIN = falls ? 1 : 0.72;
  for (const b of bots) { const hero = healthOf(adventure, b.p) as { health: number; most: number }; b.had = hero.health = Math.round(hero.most * PIN); }
  foes.forEach(([kind, tier], i) => {
    const far = FAR_KINDS.has(kind), a = 0.6 + i * 2.4 + seed, away = far ? 7 : 4 + (i % 3) * 1.6, foe = spawnFoe(adventure, kind, spawn.x + Math.sin(a) * away, spawn.z + Math.cos(a) * away, null, typeof tier === 'number' ? tier : rankOf(tier));
    if (foe) { foe.hp *= tough; const who = bots[i % bots.length]!.p; foe.hitBy.add(adventure.key(who)); grudgesOf(adventure).add(who, foe.id, 1); }
  });
  const full = [...impsIn(adventure).values()].reduce((sum, f) => sum + f.hp, 0), usual = buildOf(adventure, bots[0]!.p).slots.weapon?.quicker ?? 1; let rushed = 0, ticks = 0;
  let seconds = MOST / 1000, won = false;
  for (let t = 0, i = 0; t < MOST; t += STEP_MS, i++) {
    now += STEP_MS;
    const left = [...impsIn(adventure).values()].filter(f => f.state !== 'dead');
    if (!left.length) { seconds = t / 1000; won = true; break; }
    ticks++; if (POWERS.on && (buildOf(adventure, bots[0]!.p).slots.weapon?.quicker ?? 1) > usual * 1.2) rushed++;
    for (const bot of bots) {
      const { p, info, weapon } = bot, build = buildOf(adventure, p), big = build.slots.weapon?.bigger ?? 1, gapTo = (f: { x: number; z: number }) => Math.hypot(f.x - p.x, f.z - p.z), near = left.reduce((a, b) => (gapTo(b) < gapTo(a) ? b : a)), gap = gapTo(near), body = kindOf(near).target, stands = STANDS[weapon], hero = healthOf(adventure, p) as { blow?: unknown; move: number; finale?: number; finales?: number };
      for (const f of left) if (f.state === 'idle') provoke(adventure, p, f);
      if (i % 20 === 0) { bot.rests = will() < skill.rests; bot.off = will() + will() - 1; }
      let danger: typeof near | null = null;
      for (const f of left) {
        if (bot.states.get(f.id) !== f.state) { bot.states.set(f.id, f.state); if (COMES.has(f.state)) bot.sees.set(f.id, will() < skill.sees); }
        if (!danger && COMES.has(f.state) && !(f.kind === 'whirl' && f.state === 'rush') && bot.sees.get(f.id) && now - f.since > 200 && f.target === p.id && gapTo(f) < (FAR_KINDS.has(f.kind) ? 11 : f.kind === 'totter' || f.kind === 'moletain' ? 4.5 : 3.4)) danger = f;
      }
      const at = { x: near.x, z: near.z }, dir = Math.atan2(at.x - p.x, at.z - p.z), off = bot.off * Math.min(2 * skill.aims, 0.55 / Math.max(1, gap)), aim = dir + off;
      const right = rightOf(weapon as ItemId), waits = ready.get(p.id) ?? {}, pendant = build.slots.pendant?.item;
      if (danger && !bot.dash && p.charge >= 1 && now > bot.dashAt && now - danger.since > 250 && gapTo(danger) < 4.5) { bot.dash = 1; bot.dashAt = now + 900; bot.away = 1; bot.side = will() < 0.5 ? 1 : -1; }
      // In a Flit whose dashes have an element, they go through the nearest enemy, between the swings.
      else if (build.slots.pendant?.elements.length && p.charge >= 1 && flits(adventure, p) && !bot.dash && now > bot.dashAt && gap < 2) { bot.dash = 1; bot.dashAt = now + 650; bot.away = 0; }
      // Into the nearest enemy, to strike out of it. They keep a dash for later only if they have two.
      else if (!danger && !bot.dash && bot.habit.dash === 'into' && p.charge >= 1 && now > bot.dashAt && gap > 1 && gap < 4 && !stands) { bot.dash = 1; bot.dashAt = now + 900; bot.away = 0; }
      const dash = bot.dash;
      if (dash) bot.dash = dash < 4 ? dash + 1 : 0;
      const reach = Math.max(0.9, info.reach * big * (info.tip ? 0.9 : 0.82) + (info.ahead ?? 0) * 0.8);
      let go: number | null = null;
      if (danger) go = Math.atan2(danger.x - p.x, danger.z - p.z) + 1.75 * bot.side; else if (dash) go = dir;
      else if (stands) { if (gap < stands - 1.7) go = dir + Math.PI - 0.5 * bot.side; else if (gap > stands + 1) go = dir; } else if (gap > reach + body * 0.5) go = dir;
      if (go !== null) world.receive(p, ++bot.seq, [{ dx: Math.sin(go), dz: Math.cos(go), ...(dash && { dash }) }], aim); else world.look(p, aim);
      if (bot.rests) continue;
      const reaches = gap < (stands ? info.reach * big : reach + body + 0.5), into = !!dash && !bot.away;
      if (POWERS.on) {
        const who = bot.habit.powers ?? 'nobody', power = POWERS.now, last = info.moves.length - 1, close = gap < (stands ?? reach + 1);
        // They press it where it does the most: a giant blow as the last of a combo, and a pull once somebody is out of reach.
        const wants = power === 'giant' ? close && (last < 1 || hero.move === last - 1 || now - (waits.pendant ?? 0) > 2000) : power === 'leap' ? gap < 6 : power === 'gather' ? left.some(f => gapTo(f) > reach + 0.5 && gapTo(f) < 6.5) || (left.length === 1 && gap < 6.5) : close;
        if (!dash && !danger && wants && (who === 'all' || (who === 'first' && bot === bots[0])) && (waits.pendant ?? 0) <= now) { FEATURES.abilities.ask!(adventure, p, { press: 'pendant', dir: aim, x: at.x, z: at.z }); if ((ready.get(p.id)?.pendant ?? 0) > now) bot.shifts++; }
      } else if (pendant && !dash) {
        if ((waits.pendant ?? 0) <= now && bot.habit.right !== 'never' && gap < (stands ?? reach + 1)) { FEATURES.abilities.ask!(adventure, p, { press: 'pendant', dir: aim }); if ((ready.get(p.id)?.pendant ?? 0) > now) bot.shifts++; }
        else if ((pendant === 'yellow_pendant' || pendant === 'white_pendant') && (waits.pendant ?? 0) <= now && gap < reach + 1) { FEATURES.abilities.ask!(adventure, p, { press: 'pendant', dir: aim }); if ((ready.get(p.id)?.pendant ?? 0) > now) bot.shifts++; }
      }
      // A right click, best after the last blow of a combo.
      const last = info.moves.length - 1, free = !hero.blow && (hero.move !== last || (hero.finale ?? 0) >= (hero.finales ?? 0)) && (bot.habit.right === 'often' || last < 1 || hero.move === last || hero.move < 0 || hero.move > last);
      const surges = pendant !== 'blue_pendant' || (ready.get(p.id)?.pendant ?? 0) > now - 6000;
      if (right && pendant && !dash && !danger && (bot.habit.right === 'often' || (bot.habit.right === 'surge' && surges)) && (waits.offhand ?? 0) <= now && now > bot.rightAt && gap < (stands ?? Math.max(reach + 0.8, 3)) && (free || bot.held)) {
        const held = bot.habit.charge ? HELD[weapon] : undefined;
        if (held && !bot.held) { FEATURES[held[0]].ask!(adventure, p, { hold: true }); bot.held = now; continue; }
        if (held && now - bot.held < held[1]) continue;
        FEATURES.abilities.ask!(adventure, p, { press: 'offhand', dir: aim, x: at.x, z: at.z });
        bot.held = 0;
        if ((ready.get(p.id)?.offhand ?? 0) > now) bot.rights++; else { bot.rightAt = now + 500; bot.short++; }
        continue;
      }
      // Something comes, so they let go early, which is weaker, or drop it if it has only just begun.
      if (bot.held && (danger || dash) && now - bot.held > 500) { FEATURES.abilities.ask!(adventure, p, { press: 'offhand', dir: aim, x: at.x, z: at.z }); bot.held = 0; if ((ready.get(p.id)?.offhand ?? 0) > now) bot.rights++; continue; }
      if (bot.held && (danger || dash)) { FEATURES[HELD[weapon]![0]].ask!(adventure, p, { hold: false }); bot.held = 0; }
      if (bot.held) continue;
      if ((reaches || into) && !(danger && !stands && dash)) {
        // A staff that heals goes over to a friend who is worse off.
        const other = bots.find(o => o !== bot), mends = other && (weapon === 'bloom_staff' || weapon === 'cloud_staff') && other.left < 0.5 && other.left < bot.left + 0.2;
        FEATURES.combat.ask!(adventure, p, { punch: mends ? Math.atan2(other.p.x - p.x, other.p.z - p.z) : aim, seen: now - 100, at: mends ? [other.p.x, other.p.z] : [at.x + off * gap, at.z], ...(into && { leaps: true, first: true }) } as never);
      }
    }
    world.step(STEP_MS); adventure.step();
    // Their health is kept in the middle, so that nobody falls and healing always has something to do. What they would have is counted here.
    for (const bot of bots) {
      const hero = healthOf(adventure, bot.p) as { health: number; most: number }, change = (hero.health - bot.had) / hero.most;
      if (change < 0) bot.lost -= change; else if (change > 0) { const got = Math.min(change, 1 - bot.left); bot.healed += Math.max(0, got); }
      bot.left = Math.min(1, bot.left + change); bot.lowest = Math.min(bot.lowest, bot.left);
      bot.had = falls ? hero.health : hero.health = Math.round(hero.most * PIN);
    }
    if (falls && bots.some(b => healthOf(adventure, b.p).health <= 0)) { seconds = t / 1000; break; }
  }
  const [me, other] = bots, dealt = full - [...impsIn(adventure).values()].filter(f => f.state !== 'dead').reduce((sum, f) => sum + f.hp, 0);
  return { seconds, lost: me!.lost, healed: me!.healed, lowest: me!.lowest, won, friend: other?.lost ? other.lost - other.healed : 0, rights: me!.rights, shifts: me!.shifts, short: me!.short, acts, each: bots.map(({ lost, healed }) => ({ lost, healed })), dealt, rushed: rushed / Math.max(1, ticks) };
}
