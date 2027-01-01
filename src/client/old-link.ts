// Everything to try is in one list, at the address of the branch dev (rules/lab.ts). An old link to a test page at the prototype's address or the lab's leads to the same thing there, and what this browser has answered goes along. A comment that still waits here goes out first, because only this address knows of it. With "own" in the address the page stays.
import { listOf, showsLab } from '../rules/lab';
import { bringsMarks } from './marks';
import { hasWaiting } from './ui/note-outbox';

const there = listOf(location.hostname);
if (there && showsLab(new URLSearchParams(location.search)) && !hasWaiting()) location.replace(`https://${there}${location.pathname}${location.search}${location.hash || bringsMarks()}`);
