import { isMine } from '../../rules/notes';

const SECRET = 'wimhollow-notes-mine';
const read = (): unknown => { try { return JSON.parse(localStorage.getItem(SECRET) ?? 'null'); } catch { return null; } };
let secret = '';
/** This browser's own secret, which shows what became of its comments and nobody else's. */
export function mine(): string {
  const had = secret || read();
  if (isMine(had)) return (secret = had);
  secret = [...crypto.getRandomValues(new Uint8Array(16))].map(n => n.toString(16).padStart(2, '0')).join('');
  try { localStorage.setItem(SECRET, JSON.stringify(secret)); } catch { /* private browsing */ }
  return secret;
}
