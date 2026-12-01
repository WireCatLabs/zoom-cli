import { createHash } from "node:crypto"
import { copyFileSync, readFileSync, rmSync } from "node:fs"
import { mkdir, mkdtemp, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { DatabaseSync } from "node:sqlite"
import { memoryKeyring } from "@wirecat/cli-base"
import { openStore } from "@wirecat/cli-core"
import { beforeAll, expect, it } from "vitest"
import { useProfile } from "../scripts/testing/profile.js"
import { setConfig } from "./config.js"
import { type ProgramDeps, run } from "./program.js"
import { createStoreConnector } from "./store-connection.js"
import { TokenManager } from "./tokens.js"

let file = ""
let pristine = ""
let target = 0
let deps: ProgramDeps
const stdout: string[] = []
const opens: boolean[] = []

const restore = () => {
  for (const extra of ["-wal", "-shm"]) rmSync(`${file}${extra}`, { force: true })
  copyFileSync(pristine, file)
}
const hash = () => createHash("sha256").update(readFileSync(file)).digest("hex")
const version = () => {
  const db = new DatabaseSync(file, { readOnly: true })
  try {
    return (db.prepare("SELECT max(version) AS version FROM schema_migrations").get() as { version: number }).version
  } finally {
    db.close()
  }
}
const json = async (...argv: string[]) => {
  stdout.length = 0
  const code = await run([...argv, "--json"], deps)
  return { code, answer: stdout.length ? JSON.parse(stdout.join("")) : undefined }
}

beforeAll(async () => {
  const directory = await mkdtemp(join(tmpdir(), "zm-test-read-only-"))
  file = join(directory, "store.db")
  pristine = `${file}.pristine`
  const env: NodeJS.ProcessEnv = { MESSAGING_STORE: file, HOME: directory, AI_AGENT: "", CLAUDECODE: "" }
  deps = {
    configPath: join(directory, "config.json"),
    env,
    tokens: new TokenManager({ clientId: "", keyring: memoryKeyring(), service: "example", fetch }),
    fetch: async () => {
      throw new Error("unexpected network")
    },
    connectStore: createStoreConnector({
      path: file,
      env,
      openStore: (options) => {
        opens.push(options.readOnly === true)
        return openStore(options)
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
  expect((await json("work", "meetings", "import", transcripts, "--offline")).code).toBe(0)
  target = version()
  copyFileSync(file, pristine)
})

it.each([
  [["search", "meetings", "Seaglass"]],
  [["search", "all", "Seaglass"]],
  [["meetings", "list"]],
  [["meetings", "show", "$meeting"]],
  [["meetings", "transcript", "$id"]],
  [["meetings", "summary", "$id"]],
  [["meetings", "people", "Alice"]],
  [["meetings", "status"]],
  [["meetings", "passage", "$cue"]],
  [["events", "list"]],
  [["stats", "meetings", "show"]],
  [["stats", "meetings", "top"]],
  [["mentions", "list"]],
  [["searches", "list"]],
  [["review"]],
])("zm work %j answers and leaves the store as it was", async (args) => {
  restore()
  const before = hash()
  const listed = (await json("work", "meetings", "list", "--offline")).answer.items[0]
  const cue = (await json("work", "search", "meetings", "Seaglass", "--offline")).answer.items[0].ref
  expect(hash()).toBe(before)
  const given = { $meeting: String(listed.ref), $id: String(listed.id), $cue: String(cue) }
  opens.length = 0
  const { code } = await json(
    "work",
    ...args.map((arg) => (arg in given ? given[arg as keyof typeof given] : arg)),
    "--offline",
  )
  expect(code).toBe(0)
  expect(opens).not.toContain(false)
  expect(version()).toBe(target)
  expect(hash()).toBe(before)
})

it("a command that writes still opens the store writable", async () => {
  restore()
  const before = hash()
  opens.length = 0
  expect((await json("work", "searches", "create", "weekly", "Seaglass", "--offline")).code).toBe(0)
  expect(opens).toEqual([false])
  expect(version()).toBe(target)
  expect(hash()).not.toBe(before)
})
