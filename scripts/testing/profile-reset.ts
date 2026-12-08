import { afterEach } from "vitest"

// Kept apart from profile.ts: a setup file that imports src/config.js loads cli-core before a test's vi.mock of node:fs.
afterEach(() => {
  delete process.env.WCZM_PROFILE
  delete process.env.WCZM_PROFILE_LOCK
})
