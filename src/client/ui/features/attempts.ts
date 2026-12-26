// Test tools: how everyone went about the puzzles, in a few numbers for each attempt, and a file with every move.
import { ATTEMPTS_PATH, type AttemptExport } from '../../../rules/attempts';
import { ALL_GARDENS } from '../../../rules/features/puzzle-places';
import { HOME } from '../../../rules/lands';
import './attempts.css';

/** Gardens go by their order, like the steps of the cairns. An older one keeps its own name. */
const nameOf = (puzzle: string, board: string) => (puzzle === 'fence' ? `Fence ${ALL_GARDENS.findIndex(g => g.id === board) + 1 || board}` : puzzle === 'cairns' ? (/^cairns/.test(board) ? board.replace('cairns', 'Cairns ') : `Cairns ${board}`) : `${puzzle} ${board}`);
const ENDINGS = { solved: 'Solved', left: 'Walked away', reset: 'Was reset' };
const HEADS = ['Puzzle', 'Who', 'When', 'How it ended', 'Time', 'First move', 'Longest pause', 'Moves', 'Undos', 'Starts over', 'Wrong', 'Not allowed', 'Hints', 'Same again'];
const MOST = 200;
const time = (seconds: number | null) => (seconds === null ? '–' : `${Math.floor(Math.round(seconds) / 60)}:${String(Math.round(seconds) % 60).padStart(2, '0')}`);

function row({ puzzle, board, began, ending, summary: s }: AttemptExport['attempts'][number]) {
  const line = document.createElement('tr');
  for (const text of [nameOf(puzzle, board), s.people.join(', '), new Date(began).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }), ending ? ENDINGS[ending] : 'Going on, or cut off',
    time(s.seconds), time(s.secondsToFirstMove), time(s.longestPauseSeconds), s.moves, s.undos, s.startedAgain, s.wrong, s.notAllowed, s.hints, s.sameAgain])
    line.insertCell().textContent = String(text);
  return line;
}

/** Makes the window, and returns what opens it. */
export function attemptsList() {
  const box = document.createElement('dialog');
  box.id = 'attempts';
  box.innerHTML = `<h2>Puzzle attempts</h2><p></p><div class="list"><table><thead><tr>${HEADS.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody></tbody></table></div>
    <div class="answers"><button type="button">Close</button><button type="button" disabled>Download every move</button></div>`;
  const words = box.querySelector('p')!, rows = box.querySelector('tbody')!, list = box.querySelector<HTMLElement>('.list')!, [close, save] = box.querySelectorAll('button') as unknown as [HTMLButtonElement, HTMLButtonElement];
  let text = '', world = '';
  close.addEventListener('click', () => box.close());
  save.addEventListener('click', () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    link.download = `wimhollow-attempts-${world}-${new Date().toISOString().slice(0, 16).replace(':', '')}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  });
  box.addEventListener('keydown', e => e.stopPropagation());
  document.getElementById('hud')!.append(box);
  return async () => {
    rows.replaceChildren(); save.disabled = true; list.hidden = true; words.textContent = 'Fetching everyone’s attempts…';
    box.showModal();
    try {
      const answer = await fetch(`${ATTEMPTS_PATH}?name=${new URLSearchParams(location.search).get('world') ?? HOME}`, { signal: AbortSignal.timeout(20_000) });
      if (!answer.ok) throw new Error(String(answer.status));
      text = await answer.text();
      const all = JSON.parse(text) as AttemptExport | null;
      if (!all) throw new Error('None are written down here');
      world = all.world;
      rows.append(...all.attempts.slice(-MOST).reverse().map(row));
      list.hidden = !all.attempts.length; save.disabled = !all.attempts.length;
      words.textContent = !all.attempts.length ? 'Nobody has tried a puzzle here yet.'
        : `${all.attempts.length} from everyone who played here${all.attempts.length > MOST ? `, with the last ${MOST} below` : ''}. The file has every move.${all.letGo ? ` ${all.letGo} older ones were let go to make room.` : ''}`;
    } catch { words.textContent = 'The attempts didn’t come through. Close this and try again.'; }
  };
}
