// Mixed groups to fight with one click, only on ?test=feel: enemies that make each other harder, just as they are in the game. `fight` is what `fight=` in the address takes.
export const GROUPS: readonly { readonly name: string; /** What makes it hard. */ readonly says: string; readonly fight: string }[] = [
  { name: 'One Champion alone', says: 'It stands still and never falls. Good for what builds up on one enemy.', fight: 'cub.champion,still' },
  { name: 'Honey and imps', says: 'The honey slows you, and the imps pounce while you are stuck.', fight: 'hive*2,imp*3' },
  { name: 'Net and imps', says: 'The net holds you where the imps pounce. Get the thrower first, or let its net land on them.', fight: 'netter,imp*3' },
  { name: 'Net, honey and imps', says: 'Two of them slow you from afar while the imps come close.', fight: 'netter,hive,imp*3' },
  { name: 'Horn and imps', says: 'The imps keep you busy while the horn takes aim.', fight: 'oompaw,imp*4' },
  { name: 'Honey and cubs', says: 'The cubs run after you, and honey is where you want to step.', fight: 'hive*2,cub*3' },
  { name: 'Cubs and a Thistlurk', says: 'The cubs keep you moving, and the Thistlurk whirls along where you go.', fight: 'thistlurk,cub*2' },
  { name: 'Mushroom Hollow', says: 'The tops spin through while the stack slams.', fight: 'totter,whirl*2' },
  { name: 'Poison and tops', says: 'The cloud takes your room, and the tops use what is left.', fight: 'bellstilt,whirl*3' },
  { name: 'Mountain pair', says: 'The stones close your ways out, and the horn blows its blast off them, or off the Grumpeak, to hit you from the side.', fight: 'moletain,oompaw' },
  { name: 'Rare: Clockmane', says: 'Its seeds take root all around you while the imps and the cub keep you busy.', fight: 'clockmane.veteran,cub,imp*2' },
  { name: 'Rare: Huffball', says: 'Someone has to let its air out while the tops spin through. If it bursts, it hits them too.', fight: 'huffball.veteran,whirl,imp*2' },
  { name: 'Rare: Geodeer', says: 'Two halves charge from both sides while the horn takes aim.', fight: 'geodeer.veteran,oompaw,imp*2' },
  { name: 'Strong camp', says: 'As far out in the Mushroom Hollow: a Champion in front, and one helper that is stronger too.', fight: 'totter.champion,imp.veteran,imp*2' },
  { name: 'Hard: a bit of everything', says: 'Slowed, shot at and slammed at once. Take out the honey first.', fight: 'hive*2,oompaw,totter,imp*3' },
  { name: 'Very hard: with a Champion', says: 'A Champion in front, and helpers all around.', fight: 'imp.champion,hive.veteran*2,whirl*2,oompaw' },
];
