// Names that people type. In a file of its own, because protocol.ts loads every feature, and a feature that needs a name would then be loaded before it is ready.
import { MAX_NAME_LENGTH } from './config';

/** A tidy name, or null if it can't be one. */
export function cleanName(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 200) return null;
  const name = value.normalize('NFKC').replace(/[^\p{L}\p{M}\p{N} '._-]/gu, '').replace(/\s+/g, ' ').trim();
  return /[\p{L}\p{N}]/u.test(name) && [...name].length <= MAX_NAME_LENGTH ? name : null;
}
