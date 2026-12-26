// Reads what was said, with times, from what most transcribers make: subtitles (.srt, .vtt), or JSON with segments or single words.
import { readFileSync } from 'node:fs';

/** A pause this long, or another voice, begins a new sentence when only single words are given. */
const PAUSE = 0.9, LONGEST = 12;

export function readWords(file) {
  const text = readFileSync(file, 'utf8');
  if (!/\.json$/i.test(file)) return subtitles(text);
  const all = JSON.parse(text), list = Array.isArray(all) ? all : all.segments ?? all.words ?? [];
  const parts = list.filter(p => (p.type ?? 'word') !== 'spacing').map(p => ({ start: Number(p.start ?? p.start_time), end: Number(p.end ?? p.end_time ?? p.start), text: String(p.text ?? p.word ?? '').trim(), who: String(p.speaker ?? p.speaker_id ?? '') })).filter(p => p.text && Number.isFinite(p.start));
  return all.segments || parts.some(p => p.text.includes(' ')) ? parts : sentences(parts);
}
function sentences(words) {
  const made = [];
  for (const word of words) {
    const last = made.at(-1);
    if (last && last.who === word.who && word.start - last.end < PAUSE && word.end - last.start < LONGEST && !/[.?!]$/.test(last.text)) { last.text += ` ${word.text}`; last.end = word.end; } else made.push({ ...word });
  }
  return made;
}
function subtitles(text) {
  const seconds = time => time.replace(',', '.').split(':').reduce((sum, n) => sum * 60 + Number(n), 0);
  return text.replaceAll('\r', '').split(/\n\n+/).flatMap(block => {
    const lines = block.split('\n'), i = lines.findIndex(l => l.includes('-->'));
    if (i < 0) return [];
    const [start, end] = lines[i].split('-->').map(t => seconds(t.trim().split(' ')[0]));
    return [{ start, end, text: lines.slice(i + 1).join(' ').replace(/<[^>]+>/g, '').trim(), who: '' }];
  });
}
