// The stages of the heartbeat at low health (low-health.ts), one press each, in the section "Sounds" of ?test=feel. Only what is shown and heard changes: your real health stays, so nobody has to get hurt first.
import { pretend, STAGES } from './low-health';
import { button, row } from './try-parts';

/** The way down and up again: from and to in parts of 100, and how long it stays at each. */
const FROM = 25, TO = 1, EACH = 900;

export function lowHealthTry(): HTMLElement {
  let timer = 0;
  const all: { b: HTMLButtonElement; share: number | null }[] = [], says = document.createElement('p');
  const show = (share: number | null) => {
    pretend.share = share;
    for (const one of all) one.b.setAttribute('aria-pressed', String(one.share === share && !timer));
    says.textContent = share === null ? 'You see your real health.' : `It looks and sounds as if you had ${Math.round(share * 100)}% health.`;
  };
  const stop = () => { window.clearInterval(timer); timer = 0; };
  const pick = (name: string, share: number | null) => { const b = button(name, () => { stop(); show(share); }); all.push({ b, share }); return b; };
  const go = (name: string, from: number, to: number) => button(name, () => {
    stop();
    let at = from;
    timer = window.setInterval(() => { if (at === to) { stop(); show(to / 100); return; } at += Math.sign(to - from); show(at / 100); }, EACH);
    show(at / 100);
  });
  const { part } = row('Heartbeat at low health', pick('Real health', null), ...STAGES.map((s, i) => pick(`${i + 1}: ${Math.round(s.from * 100)}%`, s.from)), go(`Down from ${FROM}% to ${TO}%`, FROM, TO), go(`Up from ${TO}% to ${FROM}%`, TO, FROM));
  says.className = 'hint'; part.append(says); show(null);
  return part;
}
