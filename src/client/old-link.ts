// An old link to the lab's own address leads to the one address for trying things, where people are logged in (rules/lab.ts). A comment that still waits here goes out first, because only this address knows of it. With "own" in the address the page stays.
import { homeOf, showsLab } from '../rules/lab';
import { hasWaiting } from './ui/note-outbox';

const home = homeOf(location.hostname);
if (home && showsLab(new URLSearchParams(location.search)) && !hasWaiting()) location.replace(`https://${home}${location.pathname}${location.search}${location.hash}`);
