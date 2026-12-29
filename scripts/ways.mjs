// "npm run ways" finds the ways to the ruined market ahead, and writes them into src/client/ways-data.ts. Run it when everyone gets a new land. It takes about a minute.
import { runnerImport } from 'vite';

const { module } = await runnerImport('./scripts/ways.ts');
module.writeWays();
