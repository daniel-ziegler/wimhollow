// Makes files that the build makes ahead, one after the other, in a process of its own (scripts/lands-ahead.ts).
import { gzipSync } from 'node:zlib';
import { runnerImport } from 'vite';

process.on('message', async ({ kind, name, define }) => {
  try {
    const { module, dependencies } = await runnerImport(kind === 'land' ? './src/server/land-file.ts' : './src/server/new-world.ts', { define });
    process.send({ file: gzipSync(kind === 'land' ? module.writeLand(name) : JSON.stringify(module.makeNewWorld(name))), dependencies });
  } catch (error) { process.send({ error: String(error?.stack ?? error) }); }
});
