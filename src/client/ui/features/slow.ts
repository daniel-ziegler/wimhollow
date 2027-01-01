// Buttons and keys for slow motion (client/pace.ts): four speeds, a pause, and one picture at a time.
import './slow.css';
import { slow } from '../../pace';
import { LAB, signOf } from '../../keys';

const SPEEDS = [1, 0.5, 0.25, 0.1], SLOWER = LAB.slow, PAUSE = LAB.pause, ONE = LAB.step;

export function slowButtons(): HTMLElement {
  const all = document.createElement('div'); all.className = 'slow'; all.setAttribute('role', 'toolbar'); all.setAttribute('aria-label', 'Slow motion');
  /** What the key goes back to. */
  let last = 0.25;
  const button = (label: string, title: string, key: string, act: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.append(label); b.title = title; b.setAttribute('aria-label', title); if (key) { const k = document.createElement('kbd'); k.textContent = key; b.append(k); } b.addEventListener('click', () => { b.blur(); act(); }); all.append(b); return b; };
  const set = (speed: number) => { if (speed !== 1) last = speed; slow.set(speed); mark(); };
  const speeds = SPEEDS.map(speed => ({ speed, b: button(`${speed * 100}%`, speed === 1 ? 'Full speed' : `Everything at ${speed * 100}% of its speed`, '', () => set(speed)) }));
  const swap = () => set(slow.speed === 1 || slow.paused ? last : 1), key = document.createElement('kbd'); key.textContent = signOf(SLOWER); key.title = 'Between full speed and slow';
  all.append(key);
  const pause = button('Pause', 'Stop and go on', signOf(PAUSE), () => { slow.pause(!slow.paused); mark(); });
  button('Step', 'One picture further. Hold the key to go on.', signOf(ONE), () => { slow.one(); mark(); });
  function mark() { for (const { speed, b } of speeds) b.setAttribute('aria-pressed', String(!slow.paused && speed === slow.speed)); pause.setAttribute('aria-pressed', String(slow.paused)); }
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target instanceof HTMLElement && e.target.matches('input:not([type="range"], [type="checkbox"]), textarea, select, [contenteditable]'))) return;
    if (e.code === ONE) { slow.one(); mark(); } else if (e.repeat) return; else if (e.code === SLOWER) swap(); else if (e.code === PAUSE) { slow.pause(!slow.paused); mark(); }
  });
  // Something else can end a pause too, such as the next thing to try.
  slow.changed = mark;
  mark();
  return all;
}
