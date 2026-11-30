import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * Route-level integration tests: real handlers against a real Postgres with
 * every migration applied. Run with `npm run test:integration`; `npm test`
 * (vitest.config.mts) never picks these up. See test/integration/README.md.
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["test/integration/**/*.int.test.ts"],
    globalSetup: ["test/integration/setup/global-setup.ts"],
    setupFiles: ["test/integration/setup/per-file.ts"],
    restoreMocks: true,
    pool: "forks",
    // Two files at a time: each opens up to 25 connections for its parallel tests.
    maxWorkers: 2,
    testTimeout: 60_000,
    hookTimeout: 120_000,
  },
});
