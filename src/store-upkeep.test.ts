import { mkdir, mkdtemp, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { memoryKeyring } from "@wirecat/cli-base"
import { openStore } from "@wirecat/cli-core"
import { sampleMeeting } from "@wirecat/cli-core/testing"
import { expect, it } from "vitest"
import { useProfile } from "../scripts/testing/profile.js"
import { setConfig } from "./config.js"
import { type ProgramDeps, run } from "./program.js"
import { createStoreConnector } from "./store-connection.js"
import { TokenManager } from "./tokens.js"

type Upkeep = { until?: () => boolean; terms?: boolean }

const setup = async ({ indexes }: { indexes: boolean | "fails" }) => {
  const directory = await mkdtemp(join(tmpdir(), "zm-test-store-upkeep-"))
  const store = join(directory, "store.db")
  const env: NodeJS.ProcessEnv = { MESSAGING_STORE: store, HOME: directory }
  const stdout: string[] = []
  const upkeeps: Upkeep[] = []
  const deps: ProgramDeps = {
    configPath: join(directory, "config.json"),
    env,
    tokens: new TokenManager({ clientId: "", keyring: memoryKeyring(), service: "example", fetch }),
    fetch: async () => {
      throw new Error("unexpected network")
    },
    connectStore: createStoreConnector({
      path: store,
      env,
      openStore: async (options) => {
        const opened = await openStore(options)
        const upkeep = opened.searchIndex.upkeep.bind(opened.searchIndex)
        Reflect.set(opened.searchIndex, "upkeep", async (given: Upkeep = {}) => {
          upkeeps.push(given)
          if (indexes === "fails" && given.terms !== false) throw new Error("index unavailable")
          return indexes ? upkeep(given) : { done: false }
        })
        return opened
      },
    }),
    openBrowser: async () => {},
    data: (text) => stdout.push(text),
    diagnostic: () => {},
  }
  setConfig(deps.configPath, "files.timezone", "UTC")
  useProfile(deps.configPath, "work", env)
  const transcripts = join(directory, "transcripts")
  await mkdir(transcripts)
  await writeFile(
    join(transcripts, "2026-10-19_1000_example-planning.vtt"),
    "WEBVTT\n\n1\n00:00:00.000 --> 00:00:04.000\nAlice Example: Seaglass ships on Thursday\n",
  )
  expect(await run(["work", "meetings", "import", transcripts, "--json"], deps)).toBe(0)
  stdout.length = 0
  const json = async (...argv: string[]) => {
    expect(await run([...argv, "--json"], deps)).toBe(0)
    const answer = JSON.parse(stdout.join(""))
    stdout.length = 0
    return answer
  }
  return { json, upkeeps, env }
}

it("names zm store migrate for meetings not indexed yet, and store migrate indexes them", async () => {
  const { json, env } = await setup({ indexes: false })
  const store = await openStore({ env })
  const input = sampleMeeting()
  input.meeting.accountId = (await store.accounts.storedAccount({ provider: "zoom", account: "zm-profile:work" })).id
  input.transcripts[0].rows[0].text = "Harbourlight ships on Thursday"
  await store.meetings.saveMeeting(input)
  // A store closed by hand indexes what it holds; this meeting stands for one saved past that upkeep.
  Reflect.set(store.searchIndex, "upkeep", async () => ({ done: false }))
  await store.close()
  const migrate = expect.objectContaining({ step: "store.migrate", command: "store migrate" })

  const before = await json("work", "search", "meetings", "Harbourlight")
  expect(before.items).toEqual([])
  expect(before.next).toEqual([migrate])
  expect(before.missing).toEqual([expect.objectContaining({ step: "store.migrate" })])
  expect(before.next[0].line).toMatch(/^zm (work )?store migrate$/)
  const all = await json("work", "search", "all", "Harbourlight")
  expect(all.items).toEqual([])
  expect(all.next).toContainEqual(migrate)

  const migrated = await json("store", "migrate")
  expect(migrated.item.upkeep.meetings).toBeGreaterThan(0)

  const after = await json("work", "search", "meetings", "Harbourlight")
  expect(after.items).toEqual([expect.objectContaining({ excerpt: "Harbourlight ships on Thursday" })])
  expect(after).not.toHaveProperty("next")
})

it("builds every search index to the end after an import, not only for the second a store's close allows", async () => {
  const { json, upkeeps } = await setup({ indexes: true })
  const full = upkeeps.filter(({ terms }) => terms !== false)
  expect(full).toHaveLength(1)
  expect(full[0]?.until?.()).toBe(false)

  const found = await json("work", "search", "meetings", "Seaglass")
  expect(found.items).toHaveLength(1)
  expect(upkeeps.filter(({ terms }) => terms !== false)).toHaveLength(1)
})

it("an import whose indexing fails still saves, closes the store and answers", async () => {
  const { json, upkeeps } = await setup({ indexes: "fails" })
  expect(upkeeps.filter(({ terms }) => terms !== false)).toHaveLength(1)
  const found = await json("work", "search", "meetings", "Seaglass")
  expect(found.items).toHaveLength(1)
})
