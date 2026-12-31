import { defineConfig } from 'vitest/config';

// Making and walking a whole land takes half a minute on GitHub's slower machines.
export default defineConfig({ test: { globalSetup: ['tests/lands-dir.ts'], setupFiles: ['tests/setup.ts'], include: ['tests/**/*.test.ts'], testTimeout: 60_000, hookTimeout: 60_000 } });
