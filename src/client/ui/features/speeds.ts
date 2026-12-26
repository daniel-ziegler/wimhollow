// Test tools: how smoothly the game runs for everyone who plays, in words to copy, and a file with every report.
import { SPEEDS_PATH } from '../../../rules/speeds';
import { copyButton, speedButton } from '../speed';
import './speeds.css';

/** Makes the window, and returns what opens it. */
export function speedsList() {
  const box = document.createElement('dialog'), title = document.createElement('h2'), text = document.createElement('pre'), answers = document.createElement('div');
  box.id = 'speeds'; title.textContent = 'Everyone’s frame rates'; answers.className = 'answers';
  const copy = copyButton('Copy all this', () => text.textContent ?? ''), save = speedButton('Download every report', () => location.assign(`${SPEEDS_PATH}?all`));
  answers.append(speedButton('Close', () => box.close()), save, copy);
  box.append(title, text, answers);
  box.addEventListener('keydown', e => e.stopPropagation());
  document.getElementById('hud')!.append(box);
  return async () => {
    copy.disabled = save.disabled = true; text.textContent = 'Fetching them…';
    box.showModal();
    try {
      const answer = await fetch(SPEEDS_PATH, { signal: AbortSignal.timeout(20_000) });
      if (!answer.ok) throw new Error(String(answer.status));
      text.textContent = await answer.text();
      copy.disabled = save.disabled = false;
    } catch { text.textContent = 'They didn’t come through. Close this and try again.'; }
  };
}
