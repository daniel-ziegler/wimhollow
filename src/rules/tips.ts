// Short tips for things that somebody has never done, which come up at the top of the screen for a moment. When each is due is in features/tips.ts, how it shows in client/ui/features/tips.ts.
// Change the words here, and only as long as they stay true. Ids are saved, so never rename one.

/** touch: the same for whoever plays with their fingers, where that is another thing to do. */
interface Tip { readonly text: string; readonly touch?: string }
export const TIPS = {
  paths: { text: 'While running, your mount follows paths by itself unless you steer another way.' },
  heal: { text: 'Resting heals you slowly. Eat star berries to heal fast.' },
  cook: { text: 'You can cook with ingredients from your farm or the wild to give yourself temporary boosts.' },
  eat: { text: 'You can eat plants raw, too. Each kind helps you in its own way.' },
  mix: { text: 'Try cooking a mix of your own. If it doesn’t work, you get your ingredients back.' },
  chest: { text: 'Your inventory is almost full. Craft a Storage Chest and put it in a room that you built.' },
  backpack: { text: 'Your inventory is almost full. Ondalo can give you a backpack with more room, in return for flax.' },
  plant: { text: 'You can plant your seeds in a planter to grow more.' },
  house: { text: 'Your room can grow into a whole house. Your Builder’s Wand can add windows, more walls and a roof.' },
  furniture: { text: 'Ondalo sells packs of furniture for your home.' },
  gray: { text: 'A patch of yours does nothing where it is. It is gray in your Patchwork, which also says why.' },
  shrine: { text: 'You have enough XP to level up. Your map shows the closest shrine.' },
  waystone: { text: 'Ondalo can power waystones for you. Then click one on your map to travel there.', touch: 'Ondalo can power waystones for you. Then tap one on your map to travel there.' },
  crow: { text: 'Stuck? The crow beside a puzzle gives you your first hint there for free.' },
  hog: { text: 'Thistlehogs love Unicorn Carrots. Give one a carrot, and it digs something up for you.' },
  hideaway: { text: 'Look inside hollow logs and other odd things off the paths. Something may be hidden there.' },
  home: { text: 'Your Homeward Button takes you home from almost anywhere. Stand still and press H.', touch: 'Your Homeward Button takes you home from almost anywhere. Stand still and tap it beside your bag.' },
  requests: { text: 'Ondalo is hungry. Bring a dish that Ondalo asks for, and you get something in return.' },
} as const satisfies Record<string, Tip>;
export type TipId = keyof typeof TIPS;
export const TIP_IDS = Object.keys(TIPS) as TipId[];
export const isTipId = (id: unknown): id is TipId => typeof id === 'string' && Object.hasOwn(TIPS, id);
export const tipText = (id: TipId, touch: boolean): string => { const tip: Tip = TIPS[id]; return (touch && tip.touch) || tip.text; };
