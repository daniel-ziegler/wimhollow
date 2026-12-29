// Many of the rules import each other in a circle. In the built game a value that is read before its file has run is silently missing, and nothing says so:
// once nobody got past sewing their first patch, and so nobody earned any XP. Here the server's code is bundled so that this is an error instead.
import { expect, it } from 'vitest';
import { rolldown } from 'rolldown';

it('makes everything in the built rules before it is used', async () => {
  const made = await rolldown({ input: 'src/server/index.ts', platform: 'browser', external: /^(cloudflare|node):/, transform: { define: { __TRY__: 'false', __ALPHA__: 'false', __LINK__: 'false' } }, logLevel: 'silent' });
  const { output: [{ code }] } = await made.generate({ format: 'esm', topLevelVar: false, codeSplitting: false });
  // What only Cloudflare has stands here as empty classes.
  const alone = code.replace(/import \{([^}]*)\} from "cloudflare:[^"]*";/g, (_, names: string) => names.split(',').map(name => `class ${name.trim().split(' as ').at(-1)} {}`).join(';'));
  await expect(import(/* @vite-ignore */ `data:text/javascript;base64,${Buffer.from(alone).toString('base64')}`)).resolves.toBeTruthy();
}, 60_000);
