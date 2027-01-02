// One address for trying things: that of the branch dev, which has everything new (docs/guide/test-links.md). Test pages at the prototype's address lead there. The prototype's server gives them the page of the lab, the build of another branch, and that page sends people on (client/old-link.ts).

/** The branch whose newest build they show. Cloudflare keeps an address for it, and every push to it is there about a minute later. */
export const LAB = 'claude-project-thread-vykzc4';
/** In the address of a test page: the prototype's own version instead of the lab's. For checking a merge. */
export const OWN = 'own';
/** The lab's address for the prototype's, or null anywhere else. */
export const labOf = (host: string): string | null => { const main = /^prototype-(wimhollow\.[a-z0-9-]+\.workers\.dev)$/.exec(host)?.[1]; return main ? `${LAB}-${main}` : null; };
/** Test pages of things that are only worked on at the prototype, so they always show its own version: the lab can be hours behind it. */
const OWN_PAGES: readonly string[] = ['tray', 'wake-room'];
/** Whether a page with this address shows the lab. The version file is asked for in the same way. */
export const showsLab = (search: { has(name: string): boolean; get(name: string): string | null }) => search.has('test') && !search.has(OWN) && !OWN_PAGES.includes(search.get('test') ?? '');
/** The branch whose address has the one list of things to try. */
const LIST = 'dev';
/** That address, for the prototype's and the lab's own, or null anywhere else, also there. */
export const listOf = (host: string): string | null => { const main = new RegExp(`^(?:prototype|${LAB})-(wimhollow\\.[a-z0-9-]+\\.workers\\.dev)$`).exec(host)?.[1]; return main ? `${LIST}-${main}` : null; };
