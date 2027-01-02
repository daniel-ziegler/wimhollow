// "npm run countries" works out where the homes and trails of every people's homeland are (src/rules/countries.ts), and writes them into src/rules/countries-data.ts. Only for a new land: nobody's world may stand on the old plan any more. It takes about a minute.
import { runnerImport } from 'vite';

const { module } = await runnerImport('./scripts/countries.ts');
module.writeCountries();
