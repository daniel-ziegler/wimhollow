// Links that open the game right in the thing to test: ?test=knives. Each is a name for what could also stand in the address.
// docs/guide/test-links.md says what can be asked for. Add a line here when a link is used more than once.
import { FRESH } from './fresh';

const COMBAT = 'show=feel&foes=cub,imp*3,hive';
export const TEST_LINKS: Readonly<Record<string, string>> = {
  // Everything about combat is on this one page. Its lines, such as ?test=spear, are in fresh.ts.
  ...Object.fromEntries(FRESH.map(({ id }) => [id, `${COMBAT}&about=${id}`])),
  feel: COMBAT,
  mining: 'world=gear&show=mining',
  farm: 'world=gear&show=farm',
  cooking: 'world=gear&show=cooking&at=55.4,65.9',
  crops: 'world=gear&show=crops',
  mountain: 'world=gear&show=mountain',
  seamantis: 'world=gear&show=seamantis',
  bellwether: 'world=gear&show=bellwether',
  chopping: 'world=wide&show=chopping&quiet',
  canoe: 'world=wide&show=canoe&quiet',
  trader: 'world=wide&show=trader&quiet',
  house: 'show=house&quiet',
  slot: 'bag=branch*60,stone*20,builders_wand&put=workbench&lies=glowcap*3,thistle_tuft*4,glow_gem*2&say=Pick something up, and craft at the workbench.',
  chest: 'bag=branch*28,stone*9,glowcap*6,thistle_tuft*3,reed*4&put=wim_lantern,storage_chest,workbench&lies=glow_gem*2,gem_seed*2&say=Craft a storage chest at the workbench, or open the one that stands here.',
  'number-looks': 'show=numbers&foes=imp*4&still&space=1.5',
  boards: 'show=between',
  moves: 'wear=thorn_sword,leather_boots&show=moves',
  recipes: 'put=workbench&new=ramhorn_bow,pail&bag=branch*20,stone*20,thistle_tuft*8,reed*10,glow_gem*8,glowcap*5,amber*4,birch_wood*8,bark_curl*2,soft_fur*2,beeswax*3,thorn_sword,dawnsilver*6,moonstone',
  'recipes-few': 'put=workbench&knows=builders_wand,thorn_sword,leather_boots&new=leather_boots&bag=branch*9,stone*4,thistle_tuft*3,reed*2,glow_gem*3',
};
