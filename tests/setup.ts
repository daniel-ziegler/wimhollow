// Runs before every file of tests. Making a land takes about half a second, and nobody changes one, so each is made once for a file.
import { LANDS } from '../src/rules/lands';

const lands = LANDS as Record<string, () => unknown>;
for (const [name, make] of Object.entries(lands)) { let land: unknown; lands[name] = () => (land ??= make()); }
