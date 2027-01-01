// One address for trying things: the prototype's own, where people are logged in. Its test pages show the lab, the build of a branch with things that aren't in the normal game yet (docs/guide/test-links.md).

/** The branch whose newest build they show. Cloudflare keeps an address for it, and every push to it is there about a minute later. */
export const LAB = 'claude-project-thread-vykzc4';
/** In the address of a test page: the prototype's own version instead of the lab's. For checking a merge. */
export const OWN = 'own';
/** The lab's address for the prototype's, or null anywhere else. */
export const labOf = (host: string): string | null => { const main = /^prototype-(wimhollow\.[a-z0-9-]+\.workers\.dev)$/.exec(host)?.[1]; return main ? `${LAB}-${main}` : null; };
/** Test pages of things that are only worked on at the prototype, so they always show its own version: the lab can be hours behind it. */
const OWN_PAGES: readonly string[] = ['tray'];
/** Whether a page with this address shows the lab. The version file is asked for in the same way. */
export const showsLab = (search: { has(name: string): boolean; get(name: string): string | null }) => search.has('test') && !search.has(OWN) && !OWN_PAGES.includes(search.get('test') ?? '');
/** The other way round: the prototype's address for the lab's own, or null anywhere else. */
export const homeOf = (host: string): string | null => host.startsWith(`${LAB}-wimhollow.`) ? `prototype-${host.slice(LAB.length + 1)}` : null;
