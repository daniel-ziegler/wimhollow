// The levels of anything as one straight path: a large bar from your level to the next, and below it one line of levels, all in the same shape, each with what it brings. Every profession and Home building use it (professions-page.ts, home-building.ts).
// How far you are of all levels is in the tooltip of the bar, so that the page itself only shows what comes next: Tobias's wish.
import './level-path.css';

export interface Step { at: number; /** Everything that gets better at this level, in a few words each. They all look alike, and only a pick stands out: Tobias's wish. */ brings: readonly string[]; /** Whether there is something to pick. */ pick?: boolean; /** Says so. */ picks?: string; /** What there is to pick. tip: its tooltip. */ choices?: readonly { picture: string; name: string; tip: string }[] }

/** part: how much of the bar is full, from 0 to 1. have: what stands on it. next: the next level, or nothing at the highest. gain: what fills it. tip: the tooltip with all levels. */
export function levelBar({ level, next, part, have, gain, tip }: { level: number; next?: number; part: number; have: string; gain: string; tip: string }): string {
  return `<button type="button" class="level-bar ${next ? '' : 'top'}" data-at="level-bar" data-tip="${tip}" aria-label="Level ${level}${next ? `, ${have} to level ${next}` : `, ${have}`}"><b class="node got">${level}</b><span><u style="width:${Math.round(part * 100)}%"></u><em>${have}</em></span>${next ? `<b class="node">${next}</b>` : ''}</button>${gain && next ? `<p class="gain">${gain}</p>` : ''}`;
}
/** The levels below it. level: the one you are at. more: what shows later, said at the end of the line where it isn't the end of the path. */
export const levelSteps = (level: number, steps: readonly Step[], more = ''): string => `<ol class="steps">${steps.map(({ at, brings, pick, picks, choices = [] }) => `<li class="${at <= level ? 'got' : at === level + 1 ? 'next' : ''} ${pick ? 'pick-level' : ''}"><b class="node" aria-label="Level ${at}">${at}</b><div>${brings.length ? `<p>${brings.map(line => `<span>${line}</span>`).join(' ')}</p>` : ''}${picks ? `<div class="to-pick"><span>${picks}</span>${choices.map(({ picture, name, tip }) => `<button type="button" data-at="see-${at}-${tip}" data-tip="${tip}">${picture}${name}</button>`).join('')}</div>` : ''}</div></li>`).join('')}${more ? `<li class="more"><i aria-hidden="true"></i><p>${more}</p></li>` : ''}</ol>`;
/** All levels in a row of dots, for the tooltip. */
export const levelDots = (level: number, top: number, isPick: (at: number) => boolean): string => `<div class="level-dots" aria-hidden="true">${Array.from({ length: top }, (_, i) => `<i class="${i < level ? 'got' : ''} ${isPick(i + 1) ? 'pick-level' : ''}"></i>`).join('')}</div>`;
