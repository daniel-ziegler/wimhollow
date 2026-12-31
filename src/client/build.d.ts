declare const __BUILD__: string;
/** When this version was built, in milliseconds. */
declare const __MADE__: number;
/** The newest pull request in this version, if the build found one. */
declare const __PULL__: { number: number; title: string } | null;
/** What to use as the page's address when it was built with "npm run try", and otherwise empty. */
declare const __TRY__: string;
/** What a page takes as its address when it has files beside it but can't have one of its own, built with LINK=. Otherwise empty. */
declare const __LINK__: string;
/** Only where the page is published as a Claude artifact: carries things over when a new version replaces the page. */
interface Window { claude?: { use?(name: string): Promise<unknown>; hot?: { snapshot(keep: () => unknown): void; ready?(start: (kept: unknown) => void): void } } }
declare module '*.css';
declare module '*.webp' { const url: string; export default url; }
declare module '*.png' { const url: string; export default url; }
declare module '*.mp3' { const url: string; export default url; }
interface ImportMeta { glob(files: string | string[], how: { eager: true; import: 'default'; query?: string }): Record<string, string> }
/** What was merged lately, the newest first (scripts/merged.ts). */
declare const __MERGED__: readonly { n: number; title: string; by: string; at: number; brings: string[]; raises: string[]; betters: string | null; pages: ('feel' | 'craft')[] }[];
declare module '*?url' { const url: string; export default url; }
