// Runs once before all tests: an empty folder for the lands that this run makes, see setup.ts. It is gone at the end, so no run ever sees the lands of older code.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestProject } from 'vitest/node';

export default function setup(project: TestProject) {
  const folder = mkdtempSync(join(tmpdir(), 'wimhollow-lands-'));
  project.provide('landsMade', folder);
  return () => { rmSync(folder, { recursive: true, force: true }); };
}
declare module 'vitest' { export interface ProvidedContext { landsMade: string } }
