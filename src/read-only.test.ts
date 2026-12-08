import { mkdtemp } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { memoryKeyring } from "@wirecat/cli-base"
import { checkStep, commandWords, liftProfile, loadScenarios, shellProblems } from "@wirecat/cli-core"
import { describe, expect, it, vi } from "vitest"
import { createProgram, type ProgramDeps, run } from "./program.js"
import { TokenManager } from "./tokens.js"

// A locked run writes files only inside the work folder its schedule named.
const WORK = join(tmpdir(), "zm-test-read-only-work")
const ARCHIVE = join(WORK, "archive")

const setup = async (env: NodeJS.ProcessEnv) => {
  const directory = await mkdtemp(join(tmpdir(), "zm-test-read-only-"))
  const network = vi.fn(async (): Promise<Response> => {
    throw new Error("unexpected network")
  })
  const stderr: string[] = []
  const deps: ProgramDeps = {
    configPath: join(directory, "config.json"),
    tokens: new TokenManager({
      clientId: "example-client",
      keyring: memoryKeyring(),
      service: "example",
      fetch: network,
    }),
    fetch: network,
    connectStore: vi.fn(async () => {
      throw new Error("unexpected store")
    }),
    openBrowser: async () => {
      throw new Error("unexpected browser")
    },
    data: () => {},
    diagnostic: (text) => stderr.push(text),
    env: { WCZM_WORK_FOLDER: WORK, ...env, HOME: directory },
  }
  return { deps, network, stderr }
}

describe("WCZM_READ_ONLY", () => {
  it.each([
    [["meetings", "create", "--title", "Example", "--start-time", "2026-10-10T15:30:00Z", "--yes"], "meetings create"],
    [["meetings", "cancel", "123456789", "--yes"], "meetings cancel"],
    [["session", "start"], "log in or out"],
    [["meetings", "import", "./downloaded"], "outside a sync"],
    [["meetings", "link", "1", "--participant-id", "1", "--person", "p1", "--yes"], "outside a sync"],
    [["meetings", "embeddings", "--model", "e5-small", "--yes"], "embedding service"],
    [["config", "set", "files.timezone", "UTC"], "outside a sync"],
    [["skill", "install"], "outside a sync"],
    [
      [
        ...["recordings", "schedule", "create", "--name", "daily", "--output-dir", ARCHIVE],
        ...["--since-time", "2026-01-01", "--at", "03:00", "--timezone", "Europe/Madrid", "--yes"],
      ],
      "outside a sync",
    ],
    [["search", "meetings", "budget", "--model", "e5-small"], "embedding service"],
  ])("refuses %j with exit 5 before any network or store call", async (args, what) => {
    const { deps, network, stderr } = await setup({ WCZM_READ_ONLY: "1" })
    expect(await run([...args, "--json"], deps)).toBe(5)
    expect(stderr.join("")).toContain("this process is read-only (WCZM_READ_ONLY)")
    if (what === "outside a sync") expect(stderr.join("")).toMatch(/local store|what a later run may do/)
    else expect(stderr.join("")).toContain(what)
    expect(network).not.toHaveBeenCalled()
    expect(deps.connectStore).not.toHaveBeenCalled()
  })

  it.each([
    [["meetings", "sync", "--json"]],
    [["recordings", "download", "123456789", "--output-dir", ARCHIVE, "--json"]],
    [["recordings", "download", "--since-time", "2026-01-01", "--output-dir", ARCHIVE, "--json"]],
    [["watch", "api", "--jsonl"]],
  ])("lets the mirroring sync %j run", async (args) => {
    const { deps, stderr } = await setup({ WCZM_READ_ONLY: "1" })
    expect(await run(args, deps)).not.toBe(5)
    expect(stderr.join("")).not.toContain("read-only")
  })

  it("refuses a download outside the run's work folder before any network or store call", async () => {
    const { deps, network, stderr } = await setup({ WCZM_READ_ONLY: "1" })
    const args = ["recordings", "download", "123456789", "--output-dir", "/tmp/zm-archive", "--json"]
    expect(await run(args, deps)).toBe(5)
    expect(stderr.join("")).toContain("read-only.output-outside")
    expect(network).not.toHaveBeenCalled()
    expect(deps.connectStore).not.toHaveBeenCalled()
  })

  it("lets reads through, word search and its index included", async () => {
    const { deps, stderr } = await setup({ WCZM_READ_ONLY: "1" })
    expect(await run(["doctor", "--json"], deps)).toBe(0)
    expect(await run(["search", "meetings", "budget", "--json"], deps)).not.toBe(5)
    expect(stderr.join("")).not.toContain("read-only")
  })

  it("is off when set to 0", async () => {
    const { deps, stderr } = await setup({ WCZM_READ_ONLY: "0" })
    await run(["config", "set", "files.timezone", "UTC", "--json"], deps)
    expect(stderr.join("")).not.toContain("read-only")
  })
})

it("keeps every scenario step runnable", async () => {
  const { deps } = await setup({})
  const { scenarios, problems } = await loadScenarios(fileURLToPath(new URL("../scenarios", import.meta.url)))
  expect(problems).toEqual([])
  expect(scenarios).toHaveLength(5)
  for (const scenario of scenarios) {
    for (const step of scenario.steps) {
      const program = createProgram(deps)
      const words = step.run.split(/\s+/)
      const lifted = liftProfile(words.slice(1), commandWords(program))
      expect(lifted.profile, step.run).toBe("personal")
      expect(shellProblems(step.run), step.run).toEqual([])
      expect(checkStep(program, step.run.replace(/^zm personal /, "zm ")), step.run).toEqual([])
    }
  }
})
