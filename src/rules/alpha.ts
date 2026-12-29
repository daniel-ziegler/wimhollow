// The one switch that marks a build as the free alpha for people who don't know us. ALPHA=1 npm run build makes one, and so does Cloudflare from a branch named `alpha`.
// It is known when the page is built, so what stands behind `if (!ALPHA)` isn't even in the page. The server isn't built by Vite: it only has it with
// `wrangler … --define __ALPHA__:true`, which wrangler.alpha.jsonc does for the alpha's own server. In src/client, ask AS_ALPHA from address.ts instead where ?alpha on the prototype should show the same.
declare const __ALPHA__: boolean | undefined;
export const ALPHA: boolean = typeof __ALPHA__ !== 'undefined' && __ALPHA__ === true;
