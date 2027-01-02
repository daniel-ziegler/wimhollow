// The page to play the three paths of patch-ladders.ts from level 1 to 10 in a few minutes (`&ladders=supporter`, client/alone.ts): pick one of three patches, sew it on, win a fight, and the next level comes at once.
// Only for one person in a world of their own. Nothing here runs anywhere else.
import type { Adventure, Note } from '../adventure';
import type { Role } from '../first-role';
import type { ItemId } from '../items';
import { nextSteps, PATHS } from '../patch-ladders';
import type { Player } from '../world';
import { heal, healthOf, isDown, removeImp, impsIn, spawnFoe } from './combat';
import type { Feature } from './feature';
import { hidden } from './gathering';
import { wearAll } from './gear';
import { comerOf } from './feel-try';
import { levelOf, lift } from './levels';
import { boardOf } from './patchwork';

/** pick: three patches to choose from. ready: waits until they start the fight. won: the last fight is over too. */
export type LadderState = 'pick' | 'ready' | 'fight' | 'won';
export interface LadderNews { state: LadderState; path: Role; level: number; most: number; offer: { path: Role; patch: ItemId; nth: number }[]; /** What they picked last, and whether it is on their board. */ last: ItemId | null; sewn: boolean; left: number; fell: boolean }
interface Trial { state: LadderState; readonly path: Role; readonly took: ItemId[]; readonly foes: Set<number>; fell: boolean; told: string; clearAt: number }
const trials = new WeakMap<Adventure, Trial>();

/** Who comes at each level, for one person. The page ends with the last of them, also where the game goes on. Each friend brings one more imp, and from `tough` on one more cub. */
const WAVES: readonly string[] = ['imp*2', 'imp*3', 'imp*2,cub', 'cub*2,imp*2', 'totter,imp*3', 'cub*3,imp*2', 'imp.veteran,imp*3', 'cub.veteran,cub,imp*2', 'totter.veteran,cub*2,imp*2', 'imp.elite,cub*2,imp*3'];
const LAST = WAVES.length;
const COMES = { tough: 5, far: 7, /** How long after the last one fell the next level comes. */ rests: 1200 } as const;
const comers = (level: number, friends: number) => [WAVES[level - 1]!, friends ? `${level >= COMES.tough ? 'cub' : 'imp'}*${friends}` : ''].filter(Boolean).join(',').split(',').flatMap(part => { const [name = '', many = '1'] = part.split('*'), comer = comerOf(name); return comer ? Array.from({ length: Number(many) }, () => comer) : []; });

/** Call it once they wear their weapon, with two empty pockets. */
export function prepareLadders(adventure: Adventure, path: Role) { trials.set(adventure, { state: 'pick', path, took: [], foes: new Set(), fell: false, told: '', clearAt: 0 }); }
/** What the computer's friends hold: whoever heals or protects needs somebody to do it for. */
export function dressFriend(adventure: Adventure, friend: Player) {
  adventure.joined(friend); adventure.give(friend, { thorn_sword: 1, leather_boots: 1 }); wearAll(adventure, friend, { weapon: 'thorn_sword', boots: 'leather_boots' });
}
const isLadder = (path: unknown): path is Role => PATHS.includes(path as Role);
export const ladderOf = (text: string | null): Role => (isLadder(text) ? text : 'supporter');

function send(adventure: Adventure, trial: Trial, player: Player) {
  const all = comers(levelOf(adventure, player), adventure.players.size - 1);
  for (const who of adventure.players.values()) { const { health, most } = healthOf(adventure, who); if (health < most) heal(adventure, who, most - health); }
  trial.foes.clear(); trial.fell = false; trial.state = 'fight'; trial.clearAt = 0;
  all.forEach(({ kind, rank }, i) => {
    // Up the screen, side by side.
    for (let nth = 0; nth < 12; nth++) {
      const way = -2.356 + (i - (all.length - 1) / 2) * Math.min(0.34, 3 / all.length) + nth * 0.5, out = COMES.far + (i % 2), x = player.x + Math.sin(way) * out, z = player.z + Math.cos(way) * out;
      if (hidden(adventure.land, x, z) || !adventure.land.isFree(x, z, 0.8)) continue;
      const foe = spawnFoe(adventure, kind, x, z, null, rank);
      if (foe) { trial.foes.add(foe.id); return; }
    }
  });
}
function tell(adventure: Adventure, trial: Trial, player: Player) {
  const last = trial.took.at(-1) ?? null, { state, path, foes, fell } = trial;
  const news: LadderNews = { state, path, level: levelOf(adventure, player), most: LAST, offer: state === 'pick' ? nextSteps(p => trial.took.includes(p)) : [], last, sewn: !!last && boardOf(adventure, player).pieces.some(p => p.item === last), left: foes.size, fell };
  const all = JSON.stringify(news);
  if (all === trial.told) return;
  trial.told = all; adventure.news('ladders', news as unknown as Note, player);
}
const first = (adventure: Adventure) => [...adventure.players.values()][0];

export const ladders: Feature = {
  gear: true,
  joined(adventure, player) { const trial = trials.get(adventure); if (trial && player === first(adventure)) trial.told = ''; },
  step(adventure) {
    const trial = trials.get(adventure), player = first(adventure);
    if (!trial || !player) return;
    if (trial.state === 'fight') {
      const foes = impsIn(adventure);
      for (const id of trial.foes) { const foe = foes.get(id); if (!foe || foe.state === 'dead') trial.foes.delete(id); }
      if (isDown(adventure, player)) {
        for (const id of trial.foes) { const foe = foes.get(id); if (foe) removeImp(adventure, foe); }
        trial.foes.clear(); trial.fell = true; trial.state = 'ready';
      } else if (!trial.foes.size) {
        trial.clearAt ||= adventure.now + COMES.rests;
        if (adventure.now >= trial.clearAt) { const level = levelOf(adventure, player); if (level >= LAST) trial.state = 'won'; else { lift(adventure, player, level + 1); trial.state = 'pick'; } }
      }
    }
    tell(adventure, trial, player);
  },
  /** { pick }: one of the three. { go }: the enemies may come. */
  ask(adventure, player, { pick, go }) {
    const trial = trials.get(adventure);
    if (!trial || player !== first(adventure)) return;
    if (trial.state === 'pick' && nextSteps(p => trial.took.includes(p)).some(s => s.patch === pick)) { trial.took.push(pick as ItemId); adventure.give(player, { [pick as ItemId]: 1 }); trial.state = 'ready'; }
    else if (trial.state === 'ready' && go === true && !isDown(adventure, player)) send(adventure, trial, player);
    tell(adventure, trial, player);
  },
};
