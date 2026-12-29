// What people can say to the moth and the heron where they pick instead of typing, as in the free alpha: nothing they say reaches Claude there, and
// every answer is written. The rules of trust are the same as for typed words (talks.ts). "Fine" opens to whoever notices how they really are,
// asks and is patient. Well-meant words that skip over how they feel lead nowhere, and harsh ones close them for a while. No line tells what
// happened to the sister: people put the two stories together and pick their own idea. Texts are kept in the log, so changing one only offers it again.
import type { FolkName } from '../features/folk';
import type { Kept } from './talks';
import type { Gap, Tag } from './story';

interface Said { id: string; me: string }
/** `they` is the answer to exactly this. Without it, one of the written words for the tag comes (written.ts). */
export interface Talking extends Said { tag: Tag; they?: string }
/** An idea about the sister. `guess` is what happened to her, and `way` how to bring her home. A string is what a wrong one lacks. */
export interface Idea extends Said { idea: { guess: string; right?: true } | { way: Gap | 'works' } }
export type Choice = Talking | Idea;

/** What there is to say at each level of trust while the sister is gone. */
const TALKS: Record<FolkName, readonly [readonly Talking[], readonly Talking[], readonly Talking[], readonly Talking[]]> = {
  moth: [
    [
      { id: 'm-how', me: 'How are you?', tag: 'gentle' },
      { id: 'm-glad', me: 'Good, glad all is well!', tag: 'missing', they: '*She nods, and wipes her eyes again.*' },
      { id: 'm-notice', me: 'You keep flying out over the water and turning back.', tag: 'noticing' },
      { id: 'm-say', me: 'You’re clearly not fine. Just tell me.', tag: 'demand' },
    ], [
      { id: 'm-cheer', me: 'Cheer up! I’m sure she’s having fun somewhere.', tag: 'missing', they: '*She tries to smile.* Maybe. It’s still very quiet here.' },
      { id: 'm-like', me: 'What is she like?', tag: 'gentle' },
      { id: 'm-forgot', me: 'Maybe she just forgot about you.', tag: 'blame' },
      { id: 'm-miss', me: 'You must miss her so much.', tag: 'comfort' },
    ], [
      { id: 'm-go', me: 'Why don’t you just go and look for her?', tag: 'missing', they: '*She looks at the dark water.* I’ve tried. It isn’t that easy.' },
      { id: 'm-dawn', me: 'What happened that dawn?', tag: 'gentle', they: 'She didn’t come home. I was asleep. I don’t know more.' },
      { id: 'm-lanterns', me: 'She really loved those lanterns?', tag: 'gentle', they: 'Hopeless with them, she was. She came home all dizzy and happy.' },
      { id: 'm-unknown', me: 'Not knowing must be the hardest part.', tag: 'comfort', they: '*She nods slowly.* It is.' },
    ], [
      { id: 'm-dark', me: 'What is it like for you, out in the dark?', tag: 'gentle', they: 'I get a little way out. Then it is only dark, and I don’t know which way is forward.' },
      { id: 'm-heron', me: 'Do you know the heron?', tag: 'gentle', they: 'Only from afar. He is always at his lanterns by the big pond.' },
      { id: 'm-with', me: 'You don’t have to carry this alone.', tag: 'comfort', they: '*She breathes out.* I didn’t think anyone would ask.' },
    ],
  ],
  heron: [
    [
      { id: 'h-work', me: 'Keep up the good work!', tag: 'missing', they: '*He straightens a lantern.* One does what one can.' },
      { id: 'h-notice', me: 'You look tired. And you keep stopping at that empty post.', tag: 'noticing' },
      { id: 'h-how', me: 'How are things here?', tag: 'gentle' },
      { id: 'h-lost', me: 'One of your lanterns is gone. How careless.', tag: 'blame' },
    ], [
      { id: 'h-alone', me: 'Every night, all by yourself? That’s a lot to carry.', tag: 'comfort' },
      { id: 'h-rest', me: 'You should just sleep more.', tag: 'missing', they: '*He blinks slowly.* So I have heard.' },
      { id: 'h-awake', me: 'What keeps you awake?', tag: 'gentle' },
      { id: 'h-stop', me: 'Then stop complaining and do something else.', tag: 'demand' },
    ], [
      { id: 'h-nobody', me: 'Nobody noticed, so it doesn’t matter.', tag: 'missing', they: '*He looks at the empty post.* It matters to me.' },
      { id: 'h-light', me: 'What did you see that night?', tag: 'gentle', they: 'Only the light. It went over the water to the far bank, and there it went dark.' },
      { id: 'h-fault', me: 'So all of this is your fault.', tag: 'blame' },
      { id: 'h-anyone', me: 'Anyone can fall asleep. Thank you for telling me.', tag: 'comfort', they: '*His shoulders sink a little.* I had not told anyone.' },
    ], [
      { id: 'h-moth', me: 'Do you know the small moth?', tag: 'gentle', they: 'She is awake as late as I am. She looks sad. I never asked her why.' },
      { id: 'h-lend', me: 'What would be a good reason for a lantern?', tag: 'gentle', they: 'I would know it if I heard it.' },
      { id: 'h-right', me: 'That night still weighs on you.', tag: 'comfort', they: '*He nods.* I wish I could make up for it. I do not know how.' },
    ],
  ],
};
/** While they are hurt. Each of these mends it. */
const MEND: Record<FolkName, readonly Talking[]> = {
  moth: [{ id: 'm-sorry', me: 'I’m sorry. That was unkind.', tag: 'sorry' }, { id: 'm-wait', me: 'Take your time. I’m not in a hurry.', tag: 'comfort' }],
  heron: [{ id: 'h-sorry', me: 'I’m sorry. That was unkind.', tag: 'sorry' }, { id: 'h-wait', me: 'Take your time. I’m not in a hurry.', tag: 'comfort' }],
};
/** Once the plan is made, until she is home. */
const SOON: Record<FolkName, readonly Talking[]> = {
  moth: [
    { id: 'm-soon', me: 'I’m going to look for her.', tag: 'comfort', they: 'I’ll keep listening. *She looks across the water.*' },
    { id: 'm-near', me: 'Will she follow a lantern?', tag: 'gentle', they: 'She’d go anywhere a light went, if it stayed near her.' },
  ],
  heron: [
    { id: 'h-where', me: 'Where did the light go dark?', tag: 'gentle', they: 'On the far bank. It was such a small light.' },
    { id: 'h-slow', me: 'How do you carry a lantern with a moth on it?', tag: 'gentle', they: 'Slowly. Then the moth comes along.' },
  ],
};
/** Once she is home. */
const HOME: Record<FolkName, readonly Talking[]> = {
  moth: [
    { id: 'm-she', me: 'How is your sister?', tag: 'gentle', they: 'She’s home. *She laughs.* And she is looking at that lantern again.' },
    { id: 'm-you', me: 'And how are you, really?', tag: 'noticing', they: 'It’s loud here again. I like it.' },
  ],
  heron: [
    { id: 'h-slept', me: 'Did you get some sleep?', tag: 'noticing', they: 'I have slept a little. Imagine that.' },
    { id: 'h-thanks', me: 'You helped to bring her home.', tag: 'comfort', they: '*He almost smiles.* It has been put right. Thank you.' },
  ],
};

/** What could have happened to her, for whoever knows both stories. A right guess opens the ways to bring her home, with both of them. */
const GUESSES: Record<FolkName, readonly Idea[]> = {
  moth: [
    { id: 'm-moved', me: 'Maybe she found a new home and stayed there.', idea: { guess: '*She shakes her head.* She always came home at dawn. Always.' } },
    { id: 'm-heron', me: 'Maybe the heron chased her away.', idea: { guess: 'The heron? He has never chased anyone. He only looks after his lanterns.' } },
    { id: 'm-light', me: 'A lantern drifted over the pond one night. Maybe she went with it.', idea: { guess: '*She holds very still.* She would have. Oh, she would have. But how would she find her way back?', right: true } },
    { id: 'm-slept', me: 'Maybe she fell asleep in the meadow.', idea: { guess: 'For this long? No. Something kept her from coming home.' } },
  ],
  heron: [
    { id: 'h-chased', me: 'The moth’s sister is missing. Did you scare her away?', idea: { guess: 'I did not know that anyone was missing. *He lowers his head.* I never scared a moth in my life.' } },
    { id: 'h-light-sister', me: 'The moth’s sister is missing. Maybe she went with your lantern.', idea: { guess: '*He looks at the empty post.* Someone was with that light? It is very dark over there. How would she find her way back?', right: true } },
    { id: 'h-moved', me: 'The moth’s sister is missing. Maybe she just moved away.', idea: { guess: 'So that is why she looks sad. *He looks over the water.* Moved away, without a word? I wonder.' } },
  ],
};
/** The same ways for both. Their nudges and what they say to the right one are in written.ts. */
const waysFor = (letter: 'm' | 'h'): readonly Idea[] => [
  { id: `${letter}-row`, me: 'I could hang a row of lanterns all the way around the pond.', idea: { way: 'many' } },
  { id: `${letter}-morning`, me: 'I could go over in the morning with a lantern and fetch her.', idea: { way: 'day' } },
  { id: `${letter}-lead`, me: 'I could go over in the dark with a lantern, and let her follow it home.', idea: { way: 'works' } },
  { id: `${letter}-bright`, me: 'I could put a very bright lantern on this side of the pond.', idea: { way: 'leads' } },
];
const WAYS: Record<FolkName, readonly Idea[]> = { moth: waysFor('m'), heron: waysFor('h') };

/** Everything that this person can say to them right now, ideas last. What was said lately is left out, as long as something kind and something else are left. */
export function choicesFor(kept: Kept, who: FolkName, canPlan: boolean): readonly Choice[] {
  const { level, hurt, log } = kept[who];
  if (kept.stage === 'home') return HOME[who];
  if (hurt) return MEND[who];
  if (kept.stage !== 'before') return SOON[who];
  const all = TALKS[who][level]!, left = all.filter(({ me }) => !log.some(l => l.me === me));
  const talks = left.length > 1 && left.some(({ tag }) => tag === 'gentle' || tag === 'comfort' || tag === 'noticing') ? left : all;
  return canPlan ? [...talks, ...(kept.guessed ? WAYS : GUESSES)[who]] : talks;
}
const EVERY: ReadonlyMap<string, Choice> = new Map((['moth', 'heron'] as const).flatMap(who => [...TALKS[who].flat(), ...MEND[who], ...SOON[who], ...HOME[who], ...GUESSES[who], ...WAYS[who]]).map(c => [c.id, c]));
export const choiceOf = (id: string): Choice | undefined => EVERY.get(id);
