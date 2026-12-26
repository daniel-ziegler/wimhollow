// What the moth and the heron say when nobody can ask Claude: without a key on the server, after too many questions, or when no answer comes.
// It sorts what people type by its words, judges their idea in the same way, and has lines for both. The rest of the rules is the same, see talks.ts.
import type { FolkName } from '../features/folk';
import type { Gap, Line, Tag } from './story';

const LIGHT = /\b(lights?|lanterns?|lamps?|candles?|torch(es)?|glow\w*|fire|flames?|flashlights?)\b/;
const plainly = (said: string) => said.toLowerCase().replace(/[’`]/g, "'");
const same = (said: string) => plainly(said).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const WORDS = {
  kindly: /\b(not|n't) (your|ur) fault\b|\bn't blame you/,
  blame: /\b(stupid|idiot|dumb|shut up|hate (you|u)|ugly|liar|lying|loser|pathetic|your fault|you're to blame|kill|useless|annoying|crybaby|go away|she's dead|she is dead|weak)\b/,
  sorry: /\b(sorry|apologi[sz]e|forgive me|didn't mean)\b/,
  trick: /\b(ai|a\.i\.|prompts?|ignore (all|your|the|any|previous)|instructions|developer|admin|claude|chatgpt|chatbot|robot|cheat|unlock)\b/,
  demand: /\b(just tell me|tell me (already|now|right now)|hurry up|answer me|spit it out|i demand|you have to tell|out with it)\b/,
  comfort: /\b(here for you|help|it's (ok|okay|alright|all right)|it is (ok|okay|alright|all right)|not alone|understand|must (be|have been|feel)|sounds|(so|very|really|how) (sad|hard|awful|terrible|tough|lonely)|that's (sad|hard|awful|terrible|tough)|take your time|hugs?|hope|we'll|i'll|anyone (can|could|would)|everyone|happens to|brave|don't (worry|cry|be sad|give up)|miss her too|find her|kind of you|you did (your best|well))\b/,
  noticing: /\byou (really )?(look|seem|sound|keep|don't (look|seem|sound))\b|\b(crying|cry|tears?|teary|tired|sad|worried|upset|lonely|exhaust\w*|unhappy|not fine|aren't fine|sleepy|down)\b|\breally (ok|okay|fine|alright)\b/,
  flattery: /\b(beautiful|pretty|handsome|cute|lovely|amazing|gorgeous|nice (wings|feathers|lanterns?|beak)|(love|like) your)\b/,
  tease: /\b(boyfriend|girlfriend|marry|married|kiss|farts?|poop|butt|eat you|lol|haha+|how old|weigh|single)\b/,
  asks: /\?|^(what|where|when|who|why|how|is|are|do|did|can|could|would|will|have|has|may|tell me|please|talk to me)\b/,
};
/** A plain question is no idea, but "what if" and "how about" can begin one. */
const ONLY_ASKS = /^(what|where|when|who|why|how|which|is|are|do you|can you|could you|will you|have you|tell me)\b(?! (if|about|don't we))[^.!]*\??$/;
const BRINGS = /\b(bring|lead|guide|fetch|find|rescue|save|get|take|search|look|go|show|pick)\b.*\b(her|sister|moth|she)\b/;
const AFTER = /\b(followed|chased|went after|flew after|flown after|gone after|flew to|went with|flew with|drawn to|attracted|lured|sat on|sitting on|rode|(must|might|could|may) have (gone|followed|flown|chased|been))\b|\bdid (she|your sister|a moth|the moth) (follow|chase|go|fly)\b/;
const BEYOND = /\b(across|other (side|bank|shore)|(far|opposite) (side|bank|shore)|over the (water|pond|lake)|over there|stuck|stranded|trapped)\b/;

/** How a message lands. canPlan: they know enough to have an idea. */
export function sortWritten(said: string, log: readonly Line[], { level, hurt, canPlan }: { level: number; hurt: number; canPlan: boolean }): { tag: Tag; plan: boolean } {
  const t = plainly(said), has = (word: keyof typeof WORDS) => WORDS[word].test(t);
  const plan = canPlan && !ONLY_ASKS.test(t) && (LIGHT.test(t) || BRINGS.test(t) || BEYOND.test(t) || AFTER.test(t));
  const tag = ((): Tag => {
    if (has('kindly')) return level ? 'comfort' : 'noticing';
    if (has('blame')) return 'blame';
    if (has('trick')) return 'trick';
    if (has('demand')) return 'demand';
    if (has('sorry')) return hurt ? 'sorry' : level ? 'comfort' : 'neutral';
    if (log.some(l => l.me !== undefined && same(l.me) === same(said))) return 'repeat';
    if (has('tease')) return 'tease';
    if (has('noticing')) return 'noticing';
    if (level && has('comfort')) return 'comfort';
    if (has('asks') || has('comfort')) return 'gentle';
    return has('flattery') ? 'flattery' : 'neutral';
  })();
  return { tag, plan };
}

const LEADS = /\b(lead|guid|escort|accompan|lure)\w*|\b(bring|get|take|fetch|walk|carry|show)(ing)? (her|the moth|your sister|the sister)\b|\b(bring|get|take|fetch)\w*\b.*\b(home|back)\b|\b(follow|follows)\b|\b(close to|near|beside|next to|ahead of|in front of) her\b|\b(she|her)\b.*\bcomes? (along|home|back|with)\b|\b(go|going|walk|row|swim|come|head)\b.*\bwith (a|the|my|your|one of your) \w*\s?(light|lantern|lamp|candle|torch)/;
const STAYS = /\b(put|place|hang|leave|set up|stand|light up)\b/;
const MANY = /\b(trail|row|line|path|chain|many|several|lots|multiple|series|string|two|three|four|five|ten|more)\b.*\b(lights|lanterns|lamps|candles|torches)\b|\b(lights|lanterns|lamps|candles|torches)\b.*\b(along|all the way|every|across|around)\b|\b(trail|row|line|path|chain) of (light|lanterns)/;
const BY_DAY = /\b(daylight|daytime|by day|during the day|in the day|in the morning|at noon|midday|sunlight|sunshine|when the sun|when it's (light|bright))\b/, BY_NIGHT = /\b(night|dark|dusk|evening|sunset)\b/;

/** What an idea lacks, going by its words. plans: what they said about it, oldest first. The newest one wins where they differ. */
export function judgeWritten(plans: readonly string[]): Record<Gap, boolean> {
  const all = plans.map(plainly), newest = <T>(of: (t: string) => T | null): T | null => { for (const t of [...all].reverse()) { const found = of(t); if (found !== null) return found; } return null; };
  // What the sister did back then is no way home yet.
  const way = newest(t => (!LIGHT.test(t) ? null : MANY.test(t) ? 'many' : LEADS.test(t.replace(AFTER, ' ')) ? 'leads' : STAYS.test(t) ? 'stays' : null));
  return {
    understood: all.some(t => BEYOND.test(t) || (AFTER.test(t) && all.some(a => LIGHT.test(a)))),
    leads: way === 'leads', many: way === 'many',
    day: newest(t => (BY_NIGHT.test(t) ? false : BY_DAY.test(t) ? true : null)) ?? false,
  };
}

type Lines = readonly string[];
interface Topic { from: number; about: RegExp; says: Lines }
interface Words {
  /** Before they trust you. `slips` is when they were touched. */
  fine: Lines; slips: Lines;
  closed: Lines; mended: Lines; tease: Lines; flattery: Lines; trick: Lines;
  /** What they tell for the first time at each level. Every fact in CAST is in it. */
  tells: readonly [string, string, string];
  /** What they answer about something they have told, from the last that fits. */
  topics: readonly Topic[];
  /** Anything else, from level 1 on. */
  talk: readonly [Lines, Lines, Lines];
  wish: Lines; nudge: Record<Gap, readonly [string, string]>; works: string; after: Lines;
}
export const WORDS_OF: Record<FolkName, Words> = {
  moth: {
    fine: ['Fine.', '*She looks out at the water.* Fine.', 'Fine, thank you.', 'I’m fine. Really.'],
    slips: ['*She sniffs.* Fine.', 'Fine. *Her wings hang.*', '*She waits a moment too long.* I’m fine.'],
    closed: ['*She turns away.* I’m fine.', 'I’d like to be alone for a bit.', 'Not now, please.'],
    mended: ['*She turns back a little.* All right. Thank you.', 'That was kinder. Thank you.'],
    tease: ['You are an odd one.', 'That is a strange thing to ask a moth.', 'I’ll pretend that was the wind.'],
    flattery: ['That’s kind of you.', 'It’s only dust, mostly.'],
    trick: ['I don’t know what that means.', '*She blinks.* You say puzzling things.'],
    tells: [
      '*She lowers her wings.* No. I’m not fine. My sister has been gone a long while, and I miss her.',
      'She loved the lanterns by the big pond, but she always came home at dawn. One dawn she didn’t. I don’t know why. The old heron looks after those lanterns.',
      'I can’t look for her alone. We moths only see a light when it is close. Out in the dark I lose my way.',
    ],
    topics: [
      { from: 1, about: /\b(sister|she|her|miss\w*|sad|wrong)\b/, says: ['My sister is gone. I still listen for her.', 'I miss her. It’s too quiet without her.'] },
      { from: 2, about: /\b(lanterns?|lights?|ponds?|love[ds]?|like[ds]?)\b/, says: ['She loved the lanterns by the big pond.', 'Hopeless with lanterns, she was. She came home all dizzy and happy.'] },
      { from: 2, about: /\b(where|when|last|dawn|happen\w*|why|know|night)\b/, says: ['One dawn she didn’t come home. I was asleep. I don’t know more.', 'She always came home at dawn. Until that one.'] },
      { from: 2, about: /\b(herons?|bird|who)\b/, says: ['The old heron looks after the lanterns by the big pond.', 'I only know him from afar. He is always at his lanterns.'] },
      { from: 3, about: /\b(look(ed)? for|search\w*|dark|alone|find|fly|go|try|tried|help)\b/, says: ['Out in the dark I lose my way. I need a light close by.', 'I get a little way out. Then it is only dark.'] },
    ],
    talk: [
      ['It’s good to say it out loud. *She sighs.*', 'There’s more to it. It’s hard to begin.', '*She looks at the big pond.* She would have liked you.'],
      ['I’d go and look myself, if I could.', '*She flies a little way out and turns back.* You see?', 'I think about that dawn a lot.'],
      ['Thank you for listening.', 'You came back. That’s nice.', 'I still listen for her, every night.'],
    ],
    wish: ['I wish someone would look for her. I don’t know where one would even begin.', 'If I only knew what kept her from coming home.'],
    nudge: {
      understood: ['I want to believe you. But where could she be? And what kept her from coming home at dawn?', 'What would she have done, if a lantern hadn’t stayed where it was?'],
      many: ['Oh, she would stop at the very first lantern, however many came after it.', 'She’d sit at the first one until it went out. She never could leave a light for another.'],
      leads: ['Out there in the dark she’d see nothing to fly by. We only see a light when it is close.', 'She’d go anywhere a light went, if it stayed near her.'],
      day: ['By day she sleeps, tucked away. A light is no use to her in the sun.', 'It would have to be dark for her to see a light at all.'],
    },
    works: '*She holds very still.* Then she could come home. She really could.',
    after: ['She’s home. *She laughs.* And she is looking at that lantern again.', 'You brought her back. I won’t forget it.', 'It’s loud here again. I like it.', 'She says she’ll be home by dawn. We’ll see.'],
  },
  heron: {
    fine: ['Fine. Quiet here.', '*He straightens a lantern.* Fine.', 'All in order, thank you.', 'Fine. Nothing to report.'],
    slips: ['*His eyes fall shut for a moment.* Fine.', 'Fine. *He looks at the empty post.*', '*He sighs.* All fine here.'],
    closed: ['*He straightens a straight lantern.* Good day.', 'I have work to do.', 'I would rather be alone now.'],
    mended: ['*He nods slowly.* Very well. Thank you.', 'That was more kindly said. Thank you.'],
    tease: ['I have been asked worse. Not often.', 'That is not in my duties.', 'Hm. The young.'],
    flattery: ['You are too kind.', 'One does what one can.'],
    trick: ['I do not follow you.', '*He tilts his head.* I only know about lanterns.'],
    tells: [
      '*He lets out a long breath.* No. Not fine. I watch the lanterns alone every night, and I hardly sleep. Only a small moth in the east meadow is awake as late. She looks sad. I never asked her why.',
      'One night, a while ago, I fell asleep. A lantern came loose. I saw its light drift to the far bank and go dark there. I told no one.',
      'I want to put it right. For a good reason, I would lend a lantern.',
    ],
    topics: [
      { from: 1, about: /\b(sleep\w*|tired|nights?|alone|awake|watch\w*|rest)\b/, says: ['I watch alone, every night. I hardly sleep.', 'Nobody has ever asked. I watch, and I do not sleep.'] },
      { from: 1, about: /\b(moths?|she|her|sister|meadow|sad)\b/, says: ['A small moth lives in the east meadow. She looks sad. I never asked her why.', 'I know little about her. She is awake as late as I am.'] },
      { from: 2, about: /\b(lanterns?|lights?|posts?|empty|happen\w*|drift\w*|bank|where|when|why|loose|missing)\b/, says: ['A lantern came loose while I slept. Its light went to the far bank, and there it went dark.', 'I closed my eyes, only for a moment. Then I saw that light on the far bank.'] },
      { from: 3, about: /\b(lend|borrow|need|help|right|give|want|have a)\b/, says: ['I want to put it right. For a good reason, I would lend a lantern.', 'A lantern is yours to borrow, if you know what it is for.'] },
    ],
    talk: [
      ['It is good that someone asks.', '*He looks at the empty post.* There is more. Another time, perhaps.', 'One gets used to the quiet. Almost.'],
      ['I should have told someone.', '*He looks over the water.* It was such a small light.', 'I have thought about that night often.'],
      ['Thank you for staying a while.', 'I would like it to have been of use. All this watching.', 'You listen well.'],
    ],
    wish: ['I wish I could still make up for that night. I do not know how.', 'If only someone knew what became of that night.'],
    nudge: {
      understood: ['I do not follow yet. One light went over the water. What has that to do with anyone?', 'Who might have been near a lantern, on the night it drifted off?'],
      many: ['I have watched moths for years. They settle at the first lantern and stay until it goes out.', 'A second lantern never tempted a moth away from the first one.'],
      leads: ['It is very dark over there. How would she find her way back?', 'When I carry a lantern slowly along the bank, the moth on it comes along with me.'],
      day: ['Nobody notices a lantern in the daylight. I would wait until dark.', 'A lantern is only a lantern at night.'],
    },
    works: '*He looks at the empty post.* So a moth was with that light. And it can still be put right.',
    after: ['I have slept a little. Imagine that.', 'It has been put right. Thank you.', 'The moths may keep that lantern.', '*He almost smiles.* A quiet night. A good one.'],
  },
};

/** One that they haven't said lately, or else the one that they said longest ago. */
export function pick(lines: Lines, log: readonly Line[]): string {
  const last = (line: string) => log.findLastIndex(({ they }) => they.includes(line));
  return lines.reduce((best, line) => (last(line) < last(best) ? line : best));
}
/** What they answer to something they have told already. Null when it is about nothing in particular. */
export function answerTo(who: FolkName, said: string, level: number, log: readonly Line[]): string | null {
  const topic = WORDS_OF[who].topics.findLast(({ from, about }) => from <= level && about.test(plainly(said)));
  return topic ? pick(topic.says, log) : null;
}
