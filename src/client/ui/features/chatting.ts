// Tells the rules while you chat, so that enemies leave you alone (rules/features/chatting.ts): in a talk with the moth or the heron, while Wim answers you,
// at Ondalo's wares, and while you write a note. A chat in which nothing happens for a while doesn't count.
import { CHAT } from '../../../rules/features/chatting';
import { companionOf } from '../../companion';
import { talkIn } from '../../folk';
import type { StartScreen } from './screen';

/** Without a letter, a press or an answer for this long you are only standing there, in milliseconds. */
const QUIET_MS = 60_000;

export const chatting: StartScreen = app => {
  const { game } = app, talk = talkIn(game), wim = companionOf(game);
  /** When the rules were last told that you chat. null: they think you don't. */
  let told: number | null = null, active = 0, was = false, heard = '';
  const isOpen = (id: string) => { const e = document.getElementById(id); return e !== null && !e.hidden; };
  for (const type of ['input', 'pointerdown'] as const) window.addEventListener(type, () => { active = performance.now(); }, true);
  return {
    welcome() { told = null; },
    frame() {
      const now = performance.now(), chats = talk.with !== null || wim.isAnswer || (isOpen('note') && !document.querySelector('#note.aside')) || isOpen('wares') || isOpen('weapon-maps') || isOpen('stump-says') || isOpen('mount-name') || isOpen('roles') || isOpen('trader-says');
      // It begins, or they say something new.
      if (chats !== was || talk.says !== heard) { was = chats; heard = talk.says; active = now; }
      if (chats && now - active < QUIET_MS) { if (told === null || now - told > CHAT.again) { told = now; app.ask('chatting', { on: true }); } }
      else if (told !== null) { told = null; app.ask('chatting', { on: false }); }
    },
  };
};
