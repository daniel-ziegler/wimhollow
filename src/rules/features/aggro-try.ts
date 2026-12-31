// The buttons in the lab that bring on one kind of aggro at a time (?test=aggro), for real: the enemies go for whoever this says, until it is taken back.
import type { Adventure } from '../adventure';
import type { Player } from '../world';
import { impsIn, isDown, mindsIn } from './combat';
import { grudgesOf, type Staged } from './grudges';
import { fullHealth, kindOf } from './kinds';

/** each: the enemies take turns, so that all four are there at once. */
export const STAGES = ['mine', 'losing', 'gaining', 'others', 'each'] as const;
export type Stage = (typeof STAGES)[number];
export const isStage = (value: unknown): value is Stage => STAGES.includes(value as Stage);
/** Everyone keeps about this part of their health meanwhile, so that all health bars show and nobody falls. */
const LEAST = 0.5, MOST = 0.75;
/** In milliseconds: how long nothing happens, how long somebody is near, how long the enemy takes to turn, and how long it then stays with them before it begins again. */
const CALM = 1500, COMES = 1000, TURNS = 1000, STAYS = 1500;
const ORDER = ['mine', 'losing', 'gaining', 'others'] as const;

export function stageAggro(adventure: Adventure, you: Player, stage: Stage | null) {
  const grudges = grudgesOf(adventure), began = adventure.now;
  if (!stage) { grudges.stage = null; return; }
  grudges.stage = () => {
    const all = new Map<number, Staged>(), friend = [...adventure.players.values()].find(p => p !== you && !isDown(adventure, p));
    if (!friend || !adventure.players.has(you.id) || isDown(adventure, you)) return all;
    const foes = [...[...impsIn(adventure).values()].filter(imp => imp.state !== 'dead' && imp.state !== 'sprout').map(imp => imp.id), ...mindsIn(adventure).filter(({ mind }) => mind.fights).map(({ mind }) => mind.id)].sort((a, b) => a - b);
    for (const imp of impsIn(adventure).values()) if (imp.hp > 0 && imp.state !== 'dead') { const full = fullHealth(kindOf(imp), imp, adventure.gear); imp.hp = Math.min(full * MOST, Math.max(imp.hp, full * LEAST)); }
    const t = (adventure.now - began) % (CALM + COMES + TURNS + STAYS) - CALM, turned = t >= COMES + TURNS, turns = !turned && t >= COMES;
    foes.forEach((foe, i) => {
      const now = stage === 'each' ? ORDER[i % ORDER.length]! : stage;
      if (now === 'mine' || now === 'others') { all.set(foe, { on: now === 'mine' ? you.id : friend.id, next: 0, near: null, close: 0 }); return; }
      const [from, to] = now === 'losing' ? [you.id, friend.id] : [friend.id, you.id];
      all.set(foe, turned ? { on: to, next: 0, near: null, close: 0 } : { on: from, next: turns ? to : 0, near: t < 0 ? null : to, close: Math.max(0, Math.min(1, t / COMES)) });
    });
    return all;
  };
}
