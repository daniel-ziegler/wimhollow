// Tells people that the game was just updated, and what came last. It has a card of its own, because after an update
// everyone comes back at once and "… is here" would take the place of any short message.
import './updated.css';

const STAYS_MS = 10_000;

export function showUpdate() {
  const card = document.createElement('div'), title = document.createElement('b');
  card.id = 'updated'; card.setAttribute('role', 'status');
  title.textContent = 'The game was updated';
  card.append(title);
  if (__PULL__) {
    const last = document.createElement('p');
    last.textContent = `#${__PULL__.number} ${__PULL__.title}`; // only ever as text: anyone can word a title
    card.append(last);
  }
  // Under the map and the buttons at the left, where nothing else can lie on top of it.
  (document.getElementById('side') ?? document.getElementById('hud')!).append(card);
  setTimeout(() => card.classList.add('gone'), STAYS_MS);
  setTimeout(() => card.remove(), STAYS_MS + 400);
}
