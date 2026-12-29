// The page at /sounds: puts the sound files that can't be in the repository on the server (rules/sound-files.ts), for whoever has the family code.
import { isMp3, isSoundFile, MOST_SOUND, PACK, SOUND_FILES, SOUNDS_PATH, type SoundFile, type SoundList } from '../../rules/sound-files';
import { enter, status } from '../connection';

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '') => { const e = document.createElement(tag); e.textContent = text; return e; };
const say = (text: string) => { get('say').textContent = text; };
const LOST = 'The server doesn’t answer right now. Please try again in a moment.';
let list: SoundList = {}, playing: HTMLAudioElement | null = null;

function draw() {
  get('list').replaceChildren(...(Object.keys(SOUND_FILES) as SoundFile[]).map(id => {
    const item = make('li'), n = list[id];
    item.append(make('b', SOUND_FILES[id]), make('small', id));
    if (n === undefined) item.append(make('i', 'Not there yet'));
    else {
      const button = make('button', 'Play');
      button.type = 'button'; button.setAttribute('aria-label', `Play: ${SOUND_FILES[id]}`);
      button.addEventListener('click', () => { playing?.pause(); playing = new Audio(`${SOUNDS_PATH}?n=${n}`); void playing.play().catch(() => say(LOST)); });
      item.append(button);
    }
    return item;
  }));
}
async function look() {
  const is = await status().catch(() => 'lost');
  get('enter').hidden = is !== 'outside'; get('inside').hidden = is !== 'inside';
  if (is === 'outside') { say('Type the family code once to open this page.'); return; }
  try { const answer = await fetch(SOUNDS_PATH, { cache: 'no-store' }); if (is !== 'inside' || !answer.ok) throw new Error(String(answer.status)); list = await answer.json() as SoundList; draw(); say(''); } catch { say(LOST); }
}

/** What is in the chosen files, by name. */
async function open(file: File): Promise<[string, Uint8Array<ArrayBuffer>][]> {
  if (!file.name.endsWith('.json')) return [[file.name.replace(/\.mp3$/i, ''), new Uint8Array(await file.arrayBuffer())]];
  const all = (JSON.parse(await file.text()) as Record<string, unknown> | null)?.[PACK];
  if (typeof all !== 'object' || all === null) throw new Error('not ours');
  return Object.entries(all).map(([id, mp3]) => [id, Uint8Array.from(atob(String(mp3)), c => c.charCodeAt(0))]);
}
get<HTMLInputElement>('files').addEventListener('change', async e => {
  const box = e.currentTarget as HTMLInputElement, files = [...box.files ?? []];
  let sent = 0;
  box.disabled = true;
  try {
    const all: [string, Uint8Array<ArrayBuffer>][] = [];
    try { for (const file of files) all.push(...await open(file)); } catch { say('This file has no sounds for the game in it.'); return; }
    const wrong = all.find(([id, mp3]) => !isSoundFile(id) || !isMp3(mp3) || mp3.length > MOST_SOUND);
    if (wrong) { say(isSoundFile(wrong[0]) ? `“${wrong[0]}” is no MP3, or larger than 1.4 MB. Nothing was changed.` : `The game has no sound with the name “${wrong[0]}”. Nothing was changed.`); return; }
    for (const [id, mp3] of all) {
      say(`Sending ${sent + 1} of ${all.length}…`);
      const answer = await fetch(`${SOUNDS_PATH}?id=${id}`, { method: 'POST', body: mp3 });
      if (!answer.ok) throw new Error(String(answer.status));
      list = await answer.json() as SoundList; sent++; draw();
    }
    say(`Done. ${sent === 1 ? '1 sound is' : `${sent} sounds are`} in the game now. A page that is already open needs a reload.`);
  } catch { say(sent ? `${sent} arrived, and then the server didn’t answer. Please choose the file again.` : LOST); }
  finally { box.disabled = false; box.value = ''; }
});
get('enter').addEventListener('submit', async e => {
  e.preventDefault();
  const said = await enter(get<HTMLInputElement>('code').value).catch(() => 'lost');
  if (said === 'inside') void look(); else say(said === 'wrong-code' ? 'That isn’t the code.' : said === 'wait' ? 'Too many tries. Wait a minute.' : LOST);
});
void look();
