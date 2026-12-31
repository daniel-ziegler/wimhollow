// The Acorn Shield as it was before 31 December 2026, to compare on ?test=feel: two slashes and then the bash (&bash=before). Take this file out once one of them is chosen. It reads the address itself, because tests without a page load the fighting code too.
import { BLADE_WAYS, type BladeWay } from '../rules/features/blade-way';
import { WEAPONS, type Weapon } from '../rules/features/combat';
import { PULL_SHAPES, type PullShape } from '../rules/features/swing-pull';

const given = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
export const BASH = { before: given.has('test') && given.get('bash') === 'before' };
if (BASH.before) {
  // The rules run in this page too. This has to happen before the sliders read them.
  const put = <T>(all: readonly T[], own: readonly T[]) => { (all as T[]).splice(0, all.length, ...own); };
  put<Weapon['moves'][number]>(WEAPONS.acorn_shield.moves, [
    { time: 340, contact: 145, damage: 5, stagger: 6, push: 2, pull: 0.15 },
    { time: 340, contact: 150, damage: 5, stagger: 6, push: 2, pull: 0.15 },
    { time: 800, contact: 340, damage: 14, stagger: 30, push: 8, pull: 0.5, reach: 1.45, arc: 0.95, charges: true },
  ]);
  const [bash, first, second] = PULL_SHAPES.acorn_shield!, blades = BLADE_WAYS.acorn_shield!;
  put<PullShape>(PULL_SHAPES.acorn_shield!, [first!, { ...second! }, bash!]);
  put<BladeWay | null>(blades, [blades[1]!, blades[2]!, null]);
}
/** This page again, with the other one. */
export function bashAgain(before: boolean) {
  const to = new URL(location.href);
  if (before) to.searchParams.set('bash', 'before'); else to.searchParams.delete('bash');
  location.assign(to);
}
