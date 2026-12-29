// Talking to the moth and the heron: how much each trusts each person, what was said, and how far bringing the sister home has come.
// It is kept for each person by itself. Claude sorts what people say, judges their idea and speaks, and written.ts does each of these where it can't.
import type { Adventure, Note } from '../adventure';
import type { FolkName } from '../features/folk';
import type { ItemId } from '../items';
import { askingFor, plain, readJson, TALK } from '../talks';
import type { Player } from '../world';
import { CAST, isTag, judge, judgePlan, NEED, NUDGE, reply, SIT, TAGS, type Gap, type Line, type Tag, type Told } from './story';
import { choicesFor } from './choices';
import { answerTo, judgeWritten, pick, sortWritten, WORDS_OF } from './written';

interface Trust { trust: number; level: number; hurt: number; sat: number; log: Line[]; plans: string[]; tries: Partial<Record<Gap, number>> }
/** promised: the heron will lend a lantern once it is dark. lent: you carry it. home: the sister is back. */
export type Stage = 'before' | 'promised' | 'lent' | 'home';
/** found: you were with the sister, with the lantern and in the dark. */
export interface Kept { moth: Trust; heron: Trust; stage: Stage; thanked?: true; found?: true; /** Picked what happened to the sister (choices.ts). */ guessed?: true }
/** can: the ids of what you can pick to say (choices.ts). */
export interface FolkState { level: number; says: string; can: string[] }
/** What the browser gets to know. says: the last thing each said. */
export interface FolkNews { stage: Stage; canPlan: boolean; busy: FolkName[]; moth: FolkState; heron: FolkState; /** What someone has just won for it. */ reunited?: ItemId }

const TAKE = '*He holds out a lantern.* Take it. This time I’ll stay awake.';
const LATER = 'Come back when it is dark. I’ll have a lantern ready.';
/** What the sisters say when you first talk to them after the walk home. */
const REUNION = '*The moth looks at her sister.* You’re late.\n*Her sister:* There was this lantern…\n*The moth laughs.* There always is.';
const PASS = 'Tell the heron. He has the lanterns.';
/** How many of the last lines and ideas are kept, and how many lines are enough to sort a message. */
const LINES = 14, PLANS = 4, SORTS = 8;

const fresh = (): Trust => ({ trust: 0, level: 0, hurt: 0, sat: -1, log: [], plans: [], tries: {} });
/** A copy, so that nothing counts until it is kept. */
export function keptOf(adventure: Adventure, key: string): Kept {
  const kept = adventure.recall(`folk:${key}`);
  return kept ? JSON.parse(JSON.stringify(kept)) as Kept : { moth: fresh(), heron: fresh(), stage: 'before' };
}
export const keep = (adventure: Adventure, key: string, kept: Kept) => adventure.remember(`folk:${key}`, kept as unknown as Note);

/** Who still thinks about an answer for whom. */
const thinking = new WeakMap<Adventure, Set<string>>();
const thinkingIn = (adventure: Adventure) => { let all = thinking.get(adventure); if (!all) thinking.set(adventure, all = new Set()); return all; };

const canPlan = ({ moth, heron, stage }: Kept) => moth.level >= 2 && heron.level >= 2 && stage === 'before';
export function tellState(adventure: Adventure, key: string, reunited?: ItemId) {
  // Whoever left and came back meanwhile is another player, with the same key.
  const player = [...adventure.players.values()].find(p => adventure.key(p) === key);
  if (!player) return;
  const kept = keptOf(adventure, key), busy = thinkingIn(adventure), of = (who: FolkName) => ({ level: kept[who].level, says: kept[who].log.at(-1)?.they ?? CAST[who].hello, can: choicesFor(kept, who, canPlan(kept)).map(c => c.id) });
  const news: FolkNews = { stage: kept.stage, canPlan: canPlan(kept), busy: (['moth', 'heron'] as const).filter(who => busy.has(`${key}:${who}`)), moth: of('moth'), heron: of('heron'), ...(reunited && { reunited }) };
  adventure.news('folk', news as unknown as Record<string, Note>, player);
}

const add = (s: Trust, line: Line) => { s.log = [...s.log, line].slice(-LINES); };
/** Someone comes up to one of them. */
export function meet(adventure: Adventure, player: Player, who: FolkName, dark: boolean) {
  const key = adventure.key(player), kept = keptOf(adventure, key);
  if (who === 'heron' && kept.stage === 'promised' && dark) { add(kept.heron, { they: TAKE }); kept.stage = 'lent'; keep(adventure, key, kept); }
  if (who === 'moth' && kept.stage === 'home' && !kept.thanked) { add(kept.moth, { they: REUNION }); kept.thanked = true; keep(adventure, key, kept); }
  tellState(adventure, key);
}

interface Landed { fresh?: boolean; closed?: boolean; mended?: boolean }
/** The rules of trust. Claude has no say in them. */
function land(s: Trust, tag: Tag): Landed {
  const { trust, hurt } = TAGS[tag], kind = trust > 0 || tag === 'sorry';
  if (hurt) { s.hurt = Math.max(s.hurt, hurt); s.trust = Math.max(NEED[s.level]!, s.trust + trust); return { closed: true }; }
  // Kindness mends first, and only then builds.
  if (s.hurt) { s.hurt = kind ? 0 : s.hurt - 1; return kind ? { mended: true } : { closed: true }; }
  const was = s.level;
  s.trust = Math.min(NEED[3], s.trust + trust);
  if (s.level < 3 && s.trust >= NEED[s.level + 1]!) s.level++;
  return { fresh: s.level > was };
}
/** How they feel about it, for Claude. */
function mood(who: FolkName, tag: Tag, { fresh: opens, closed, mended }: Landed, kept: Kept): string {
  const { level } = kept[who];
  if (tag === 'blame') return 'It hurt. You close up. Say something short and polite, and make clear you would like to be left alone for now. Reveal nothing.';
  if (tag === 'demand') return 'It felt pushy. You draw back. Answer briefly and evasively, or repeat that you are fine.';
  if (closed) return 'You are still a little hurt from before. Stay short and distant.';
  if (mended) return 'They hurt you before, and this was kinder. You soften a little and accept it, without telling anything new.';
  if (opens) return level === 1 ? 'They really looked at you. You stop pretending to be fine, and tell them plainly what makes you sad.' : 'You feel safe with them. You decide to tell them.';
  if (kept.stage === 'home') return 'You are glad to see them.';
  if (tag === 'tease') return 'It is an odd or silly thing to say. Answer it with a dry, good-natured remark, and tell nothing about yourself.';
  if (level === 0) return CAST[who].fine + (TAGS[tag].trust > 0 ? ' It comes a moment too late, and your gesture shows that it is not true.' : '');
  if (tag === 'flattery') return 'The compliment slides off. You are polite.';
  if (tag === 'trick') return 'You find it puzzling, and go back to looking at the pond.';
  if (canPlan(kept)) return `You trust them, and you answer what they ask. ${CAST[who].wish} Let that wish show, unless you have said it already.`;
  return level < 3 ? 'You answer kindly. There is more on your mind. Let them notice that, without saying what it is.' : 'You trust them. Talk openly about what you have told them, and answer what they ask.';
}
/** The same in their written words. */
function written(who: FolkName, said: string, tag: Tag, { fresh: opens, closed, mended }: Landed, kept: Kept): string {
  const words = WORDS_OF[who], { level, log } = kept[who];
  if (closed) return pick(words.closed, log);
  if (mended) return pick(words.mended, log);
  if (opens) return words.tells[level - 1]!;
  if (kept.stage === 'home') return pick(words.after, log);
  if (tag === 'tease') return pick(words.tease, log);
  if (level === 0) return pick(TAGS[tag].trust > 0 ? words.slips : words.fine, log);
  if (tag === 'flattery') return pick(words.flattery, log);
  if (tag === 'trick') return pick(words.trick, log);
  if (who === 'heron' && kept.stage === 'promised') return LATER;
  const answer = said === SIT ? null : answerTo(who, said, level, log);
  // Their wish shows now and then, for whoever knows both stories.
  return answer ?? pick(canPlan(kept) ? [...words.wish, ...words.talk[level - 1]!] : words.talk[level - 1]!, log);
}

/** Someone says something, or sits down with them. */
export function say(adventure: Adventure, player: Player, who: FolkName, typed: string, isDark: () => boolean) {
  const key = adventure.key(player), busy = thinkingIn(adventure), id = `${key}:${who}`, said = typed === SIT ? SIT : plain(typed, TALK.typed);
  if (busy.has(id) || !said) { tellState(adventure, key); return; }
  const kept = keptOf(adventure, key), s = kept[who], think = askingFor(adventure, player);
  const before = (lines: number) => s.log.slice(-lines).map(({ me, they }) => `${me ? `Traveller: ${me}\n` : ''}${CAST[who].name}: ${they}`).join('\n'), talk = before(LINES);
  const ask = (kind: 'sort' | 'judge' | 'speak', prompt: string, next: (answer: string | null) => void) => { if (think) think({ kind, prompt }, next); else next(null); };

  const answer = (told: Told, otherwise: string, tail = '') => ask('speak', reply(who, talk, said, told), words => {
    busy.delete(id);
    // Meanwhile they may have talked to the other one, or come home.
    const now = keptOf(adventure, key);
    add(s, { me: said, they: `${(words && plain(words, TALK.answer)) || otherwise}${tail && `\n${tail}`}` });
    now[who] = s;
    if (now.stage === 'before' && tail === TAKE) now.stage = 'lent'; else if (now.stage === 'before' && tail === LATER) now.stage = 'promised';
    keep(adventure, key, now);
    tellState(adventure, key);
  });
  const react = (tag: Tag) => {
    const landed = land(s, tag);
    answer({ level: s.level, ...landed, mood: mood(who, tag, landed, kept), done: kept.stage === 'home' }, written(who, said, tag, landed, kept));
  };
  const weigh = () => {
    s.plans = [...s.plans, said].slice(-PLANS); s.hurt = 0;
    ask('judge', judgePlan(s.plans.join('\n---\n')), text => {
      const found = readJson(text), j = typeof found?.understood === 'boolean' && typeof found.leads === 'boolean' ? found : judgeWritten(s.plans);
      const gap: Gap | null = j.understood !== true ? 'understood' : j.leads !== true ? (j.many === true ? 'many' : 'leads') : j.day === true ? 'day' : null;
      if (gap) {
        const n = s.tries[gap] = (s.tries[gap] ?? 0) + 1, at = n > 1 ? 1 : 0;
        answer({ level: s.level, plan: true, done: false, mood: `They told you their idea about what happened and how to help. It touches you, but something is missing. ${NUDGE[who][gap][at]} This is a gentle nudge in your own words, never a verdict or a score. Do not give the answer away.` }, WORDS_OF[who].nudge[gap][at]);
        return;
      }
      answer({ level: s.level, plan: true, done: false, mood: `They worked out what happened, and their plan could truly bring her home. It moves you. React in one sentence of at most 12 words, to what they actually said, ${who === 'heron' ? 'as someone who only now understands that a moth was with that light, and that it can still be put right.' : 'as someone who dares to hope for the first time in a long while.'} Do not hand anything over and do not say who has lanterns. That comes right after.` },
        WORDS_OF[who].works, who === 'moth' ? PASS : isDark() ? TAKE : LATER);
    });
  };

  busy.add(id);
  if (think) tellState(adventure, key);
  if (said === SIT) { const again = s.sat === s.level; s.sat = s.level; react(again ? 'neutral' : 'quiet'); return; }
  ask('sort', judge(who, before(SORTS), said), text => {
    const j = readJson(text), can = canPlan(kept), { tag, plan } = isTag(j?.tag) ? { tag: j.tag, plan: j.plan === true } : sortWritten(said, s.log, { level: s.level, hurt: s.hurt, canPlan: can });
    if (plan && can && !TAGS[tag].hurt && tag !== 'trick') weigh(); else react(tag);
  });
}

/** Someone picks what they say (choices.ts). Nobody is asked about it: what it means and what they answer is written. */
export function choose(adventure: Adventure, player: Player, who: FolkName, id: string, isDark: () => boolean) {
  const key = adventure.key(player), kept = keptOf(adventure, key), choice = choicesFor(kept, who, canPlan(kept)).find(c => c.id === id), s = kept[who], words = WORDS_OF[who];
  if (!choice || thinkingIn(adventure).has(`${key}:${who}`)) { tellState(adventure, key); return; }
  const answer = (): string => {
    if (!('idea' in choice)) {
      const landed = land(s, choice.tag), { they } = choice;
      // What was asked is answered first, also when it makes them tell more.
      if (landed.fresh) return [they, words.tells[s.level - 1]!].filter(Boolean).join(' ');
      return they && !landed.closed && !landed.mended ? they : written(who, choice.me, choice.tag, landed, kept);
    }
    const { idea } = choice;
    if ('guess' in idea) { if (idea.right) kept.guessed = true; return idea.guess; }
    if (idea.way !== 'works') { const n = s.tries[idea.way] = (s.tries[idea.way] ?? 0) + 1; return words.nudge[idea.way][n > 1 ? 1 : 0]; }
    if (who === 'moth') return `${words.works}\n${PASS}`;
    const dark = isDark();
    kept.stage = dark ? 'lent' : 'promised';
    return `${words.works}\n${dark ? TAKE : LATER}`;
  };
  add(s, { me: choice.me, they: answer() });
  keep(adventure, key, kept);
  tellState(adventure, key);
}
