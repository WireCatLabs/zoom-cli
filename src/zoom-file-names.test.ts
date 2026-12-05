import { mkdir, mkdtemp, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { memoryKeyring } from "@wirecat/cli-base"
import { expect, it } from "vitest"
import { useProfile } from "../scripts/testing/profile.js"
import { setConfig } from "./config.js"
import { importFile } from "./files.js"
import { type ProgramDeps, run } from "./program.js"
import { createStoreConnector } from "./store-connection.js"
import { TokenManager } from "./tokens.js"

const vtt = (...lines: string[]) =>
  `WEBVTT\n\n${lines.map((text, n) => `${n + 1}\n00:00:0${n}.000 --> 00:00:0${n + 1}.000\n${text}\n`).join("\n")}`

const setup = async () => {
  const directory = await mkdtemp(join(tmpdir(), "zm-test-zoom-names-"))
  const store = join(directory, "store.db")
  const env: NodeJS.ProcessEnv = { MESSAGING_STORE: store, HOME: directory }
  const stdout: string[] = []
  const deps: ProgramDeps = {
    configPath: join(directory, "config.json"),
    env,
    tokens: new TokenManager({ clientId: "", keyring: memoryKeyring(), service: "example", fetch }),
    fetch: async () => {
      throw new Error("unexpected network")
    },
    connectStore: createStoreConnector({ path: store, env }),
    openBrowser: async () => {},
    data: (text) => stdout.push(text),
    diagnostic: () => {},
  }
  setConfig(deps.configPath, "files.timezone", "Europe/Madrid")
  useProfile(deps.configPath, "work", env)
  const read = () => {
    const answer = JSON.parse(stdout.join(""))
    stdout.length = 0
    return answer
  }
  return { directory, deps, read }
}

it("imports Zoom's own download names and desktop folders offline, the GMT stamp as the start in UTC", async () => {
  const { directory, deps, read } = await setup()
  const downloads = join(directory, "downloads")
  const planning = join(downloads, "Example planning")
  const desktop = join(downloads, "2026-03-14 18.30.05 Example review")
  await mkdir(planning, { recursive: true })
  await mkdir(desktop)
  await writeFile(
    join(downloads, "GMT20260314-101500_Recording.transcript.vtt"),
    vtt("Alice Example: The example budget is final"),
  )
  await writeFile(join(downloads, "GMT20260314-101500_Recording.cc.vtt"), vtt("The example budget is final"))
  await writeFile(join(downloads, "GMT20260314-101500_RecordingnewChat.txt"), "10:16:02 From Alice Example: hi\n")
  await writeFile(join(planning, "GMT20260316-083000_Recording.transcript.vtt"), vtt("Bob Sample: Plan agreed"))
  await writeFile(join(desktop, "closed_caption.vtt"), vtt("Carol Test: Review done"))
  await writeFile(join(planning, "notes.vtt"), vtt("not a transcript zm can date"))

  expect(await run(["work", "meetings", "import", downloads, "--offline", "--json"], deps)).toBe(0)
  read()
  expect(await run(["work", "meetings", "list", "--json"], deps)).toBe(0)
  const meetings = read().items.map((one: { title: string; started_at: string }) => [one.title, one.started_at])
  expect(meetings).toEqual(
    expect.arrayContaining([
      ["Zoom recording", "2026-03-14T10:15:00.000Z"],
      ["Example planning", "2026-03-16T08:30:00.000Z"],
      ["Example review", "2026-03-14T17:30:05.000Z"],
    ]),
  )
  expect(meetings).toHaveLength(3)

  expect(await run(["work", "search", "meetings", "example budget", "--json"], deps)).toBe(0)
  const hits = read().items
  expect(hits.some((hit: { excerpt: string }) => /Alice Example|example budget/i.test(hit.excerpt))).toBe(true)
})

it("keeps a cut topic from an older Zoom name, and refuses an impossible stamp", () => {
  const older = importFile(
    { name: "GMT20200514-150142_Weekly-Syn.transcript.vtt", content: vtt("Hi") },
    7,
    "Asia/Tokyo",
  )
  expect(older.meeting.title).toBe("Weekly Syn")
  expect(older.meeting.startedAt).toBe(Date.parse("2020-05-14T15:01:42Z"))
  expect(older.meeting.timezone).toBe("UTC")
  expect(() => importFile({ name: "GMT20260230-101500_Recording.transcript.vtt", content: vtt("Hi") }, 7)).toThrow(
    /invalid date/,
  )
  expect(() => importFile({ name: "meeting.vtt", content: vtt("Hi") }, 7)).toThrow(/GMT20250314-101500/)
})
