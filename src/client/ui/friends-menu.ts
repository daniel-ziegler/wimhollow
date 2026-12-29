// The part of the menu behind Escape about a world for friends: who has a character in it and who is there now. Its host also finds the invite code, and looks after who comes in.
import type { FriendsState } from '../../rules/friends';
import { showCode } from '../../rules/friends';
import { copy, friends, inviteLink, type Friend } from '../friends';
import './friends-menu.css';

const button = (text: string, label: string, go: () => void) => { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text }); if (label) b.setAttribute('aria-label', label); b.addEventListener('click', go); return b; };
const line = (tag: 'p' | 'span' | 'b' | 'small', text: string) => Object.assign(document.createElement(tag), { textContent: text });

export class FriendsMenu {
  readonly box = document.createElement('div');
  private state: FriendsState | null = null;
  /** What was last asked. An answer that something newer overtook is dropped. */
  private asked = 0;

  constructor(private readonly friend: Friend, private readonly deleted: () => void) { this.box.className = 'friends'; }

  private link = '';

  /** Call whenever it opens. */
  open() {
    this.draw(); void this.ask('state');
    // Before it is pressed, because some browsers only copy right at the press.
    if (this.friend.host && !this.link) void friends.hostLink(this.friend.id).then(link => { this.link = link; this.draw(); }, () => { /* there is no button then */ });
  }

  private async ask(what: Parameters<typeof friends.look>[1], name?: string) {
    const mine = ++this.asked;
    try { const state = await friends.look(this.friend.id, what, { name }); if (mine === this.asked) { this.state = state; this.draw(); } }
    catch (error) { if (mine === this.asked) this.draw(error instanceof Error ? error.message : 'That didn’t work.'); }
  }

  private draw(says = '') {
    const { box, state } = this, status = line('p', says || (state ? '' : 'One moment…'));
    status.setAttribute('role', 'status');
    if (!state) { box.replaceChildren(status); return; }
    const people = document.createElement('ul');
    for (const person of state.people) {
      const row = document.createElement('li'), who = document.createElement('span');
      who.append(line('b', person.name), line('small', [person.host && 'host', person.here ? 'here now' : 'away'].filter(Boolean).join(', ')));
      row.classList.toggle('here', person.here);
      row.append(who);
      if (state.host && !person.host) row.append(
        button('New device', `${person.name} has a new device`, () => this.sure(row, `Let ${person.name} back in from another device? Whoever next joins with the code and this name gets the character.`, 'Yes', () => void this.ask('again', person.name))),
        button('Remove', `Remove ${person.name}`, () => this.sure(row, `Remove ${person.name}? The invite code changes too.`, 'Remove', () => void this.ask('remove', person.name))));
      people.append(row);
    }
    box.replaceChildren(line('b', state.title), people, status);
    if (!state.host || !state.code) return;
    const { code } = state, card = document.createElement('div'), more = document.createElement('div');
    card.className = 'code'; more.className = 'more';
    const copied = button('Copy invite', '', () => void copy(inviteLink(code)).then(ok => { copied.textContent = ok ? 'Copied' : 'Please type the code'; }));
    card.append(line('small', 'Invite code'), line('b', showCode(code)), copied);
    people.before(card);
    if (this.link) {
      const mine = document.createElement('div'), take = button('Copy host link', '', () => void copy(this.link).then(ok => { take.textContent = ok ? 'Copied' : 'It didn’t copy'; }));
      mine.className = 'mine'; mine.append(line('small', 'Keep your host link somewhere safe. It makes you the host again if this browser forgets you. Don’t share it.'), take);
      box.append(mine);
    }
    more.append(button('New code', '', () => this.sure(more, 'Make a new code? The old one stops working. Whoever is in already stays in.', 'New code', () => void this.ask('renew'))),
      button('Delete world', '', () => this.sure(more, `Delete “${state.title}” for good, for everyone?`, 'Delete', () => void friends.delete(this.friend.id).then(this.deleted, (error: Error) => this.draw(error.message)))));
    box.append(more);
  }
  /** In place of what was pressed. */
  private sure(at: HTMLElement, text: string, yes: string, go: () => void) {
    const no = button('No', '', () => this.draw());
    at.className = 'sure';
    at.replaceChildren(line('p', text), no, button(yes, '', go));
    no.focus();
  }
}
