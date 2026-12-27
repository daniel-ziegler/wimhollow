// Links that open the game right in the thing to test: ?test=knives. Each is a name for what could also stand in the address.
// docs/guide/test-links.md says what can be asked for. Add a line here when a link is used more than once.
export const TEST_LINKS: Readonly<Record<string, string>> = {
  knives: 'wear=moonsliver,silver_knives,leather_boots&foes=imp*5&say=PRESS throws a knife. It sticks in the enemy until the enemy dies.',
  wartlock: 'wear=moonsliver,silver_knives,leather_boots&foes=wartlock',
  feel: 'show=feel&foes=cub,imp*3,hive',
  mining: 'world=gear&show=mining',
  farm: 'world=gear&show=farm',
  mountain: 'world=gear&show=mountain',
  seamantis: 'world=gear&show=seamantis',
  bellwether: 'world=gear&show=bellwether',
  chopping: 'world=wide&show=chopping',
  canoe: 'world=wide&show=canoe',
  patchwork: 'world=wide&show=between',
  offhands: 'world=gear&show=offhands',
};
