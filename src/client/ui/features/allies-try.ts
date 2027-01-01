// Who fights beside you on the pages for trying fights: your own role, how many you are, how well they play and what all of you wear. Allies are played by the computer (client/allies/).
import { FIRST_GROUP, FULL_GROUP, GEARS, groupOf, groupText, ROLES, SIZES, SKILLS, type GearStep, type Group, type Role, type Skill } from '../../allies/roles';
import { button, inside, marking, row } from './try-parts';

const ROLE_NAMES: Readonly<Record<Role, string>> = { tank: 'Tank', healer: 'Healer', damage: 'Damage' }, SKILL_NAMES: Readonly<Record<Skill, string>> = { average: 'Average', good: 'Good' }, GEAR_NAMES: Readonly<Record<GearStep, string>> = { first: 'No patches', later: 'With patches', best: 'Level 10' };

/** changed: brings this group, or sends it away. dresses: whether you need other gear for it too. suits: what fits the fight that is there, for when a group comes. full: whether that fight is only for the full group in the best gear. Then there is only your role to choose. */
export function alliesTry(first: Group | null, changed: (group: Group | null, dresses: boolean) => void, suits: () => GearStep = () => 'later', full: () => boolean = () => false) {
  const { marks, mark, pressed } = marking();
  let on = first !== null, group: Group = { ...FIRST_GROUP, ...first };
  const put = (next: Partial<Group>, dresses = false) => { const was = on; on = true; group = { ...group, ...(!was && { gear: suits() }), ...next }; if (full()) group = { ...FULL_GROUP, mine: group.mine }; mark(); changed(group, dresses || !was); };
  const choose = <T extends string | number>(title: string, all: readonly T[], name: (one: T) => string, now: () => T, act: (one: T) => void) => row(title, ...all.map(one => pressed(button(name(one), () => act(one)), () => on && now() === one)));
  const roles = choose('Your role', ROLES, r => ROLE_NAMES[r], () => group.mine, mine => put({ mine }, true));
  const alone = pressed(button('Alone', () => { on = false; mark(); changed(null, false); }), () => !on);
  roles.picks.prepend(alone);
  const rest = inside(choose('Group of', SIZES, String, () => group.size, size => put({ size })).part, choose('Allies play', SKILLS, s => SKILL_NAMES[s], () => group.skill, skill => put({ skill })).part, choose('Gear', GEARS, g => GEAR_NAMES[g], () => group.gear, gear => put({ gear }, true)).part);
  marks.push(() => { rest.hidden = !on || full(); alone.hidden = full(); });
  mark();
  return {
    element: inside(roles.part, rest),
    get now(): Group | null { return on ? group : null; },
    /** Shows another one, without bringing it. What was chosen before is kept for the next time. */
    show(next: Group | null) { on = next !== null; if (next) group = { ...next }; mark(); },
  };
}
/** For links. */
export { groupOf, groupText };
