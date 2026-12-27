// Links that open the game right in the thing to test: ?test=knives. Each is a name for what could also stand in the address.
// docs/guide/test-links.md says what can be asked for. Add a line here when a link is used more than once.
export const TEST_LINKS: Readonly<Record<string, string>> = {
  knives: 'wear=moonsliver,silver_knives,leather_boots&foes=imp*5&say=PRESS throws a knife. It sticks in the enemy until the enemy dies.',
  greatsword: 'wear=frostfang,leather_boots&foes=imp*5&still&say=Keep attacking for the whole combo. The smash is now the last hit.',
  spear: 'wear=edelweiss_spear,leather_boots&foes=imp*5&say=PRESS and hold to charge a dash with up to three stabs. Let go early for a shorter one.',
  wand: 'wear=cloud_staff,silver_knives,leather_boots&foes=imp*5&friends=1&say=Hold left click for both waves of the Silver Wand. PRESS throws a knife.',
  wartlock: 'wear=moonsliver,silver_knives,leather_boots&foes=wartlock',
  feel: 'show=feel&foes=cub,imp*3,hive',
  numbers: 'show=numbers&foes=imp*4&still&space=1.5',
  mining: 'world=gear&show=mining',
  farm: 'world=gear&show=farm',
  mountain: 'world=gear&show=mountain',
  seamantis: 'world=gear&show=seamantis',
  bellwether: 'world=gear&show=bellwether',
  chopping: 'world=wide&show=chopping&quiet',
  canoe: 'world=wide&show=canoe&quiet',
  patchwork: 'show=between',
  offhands: 'show=offhands',
  slot: 'bag=branch*60,stone*20,builders_wand&put=workbench&lies=glowcap*3,thistle_tuft*4,glow_gem*2&say=Pick something up, and craft at the workbench.',
  moves: 'wear=thorn_sword,leather_boots&show=moves',
  recipes: 'put=workbench&new=ramhorn_bow,pail&bag=branch*20,stone*20,thistle_tuft*8,reed*10,glow_gem*8,glowcap*5,amber*4,birch_wood*8,bark_curl*2,soft_fur*2,beeswax*3,thorn_sword,dawnsilver*6,moonstone',
  'recipes-few': 'put=workbench&knows=builders_wand,thorn_sword,leather_boots&new=leather_boots&bag=branch*9,stone*4,thistle_tuft*3,reed*2,glow_gem*3',
};
