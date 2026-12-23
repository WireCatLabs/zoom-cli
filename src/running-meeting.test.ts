import { mkdtemp } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { CliError, memoryKeyring } from "@wirecat/cli-base"
import { memoryMeetingStore } from "@wirecat/cli-core/testing"
import { expect, it } from "vitest"
import { fakeConnection } from "../scripts/testing/connection.js"
import { useProfile } from "../scripts/testing/profile.js"
import { setConfig } from "./config.js"
import { type ProgramDeps, run } from "./program.js"
import { TokenManager } from "./tokens.js"

const at = (time: string) => Date.parse(`2026-10-10T${time}:00Z`)
const response = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status })

/** A meeting from 10:00 to 11:00 that, as at Zoom, is listed and has an instance only once it has ended. */
const setup = async () => {
  const controller = new AbortController()
  const clock = { now: at("09:55") }
  const store = memoryMeetingStore()
  await store.setCursor(1, "2026-10-10T09:00:00Z", 0)
  const deps: ProgramDeps = {
    configPath: join(await mkdtemp(join(tmpdir(), "zm-test-running-")), "config.json"),
    signal: controller.signal,
    tokens: new TokenManager({
      clientId: "example-client",
      keyring: memoryKeyring(),
      service: "example-running",
      fetch: async () => {
        throw new Error("unexpected grant")
      },
    }),
    now: () => clock.now,
    openBrowser: async () => {
      throw new Error("unexpected browser")
    },
    data: () => {},
    diagnostic: () => {},
    streamData: async () => {},
    connectStore: async () => fakeConnection({ store, accountId: 1, close: async () => {} }),
    fetch: async (input) => {
      const path = new URL(String(input)).pathname
      const ended = clock.now >= at("11:00")
      const row = { id: 123456789, uuid: "example-series", topic: "Example long call", type: 2, duration: 60 }
      const instance = { uuid: "example-instance", start_time: "2026-10-10T10:00:00Z" }
      if (path === "/v2/users/me/meetings") return response({ meetings: ended ? [row] : [] })
      if (path.endsWith("/instances")) return response({ meetings: ended ? [instance] : [] })
      if (path.endsWith("/participants")) return response({ participants: [] })
      if (path.endsWith("/transcript")) return response({ code: 3322 }, 404)
      if (path.endsWith("/meeting_summary")) return response({ code: 3001 }, 404)
      throw new Error("unexpected scripted endpoint")
    },
  }
  setConfig(deps.configPath, "zoom.client_id", "example-client")
  setConfig(deps.configPath, "source", "api")
  useProfile(deps.configPath, "example")
  deps.tokens.forProfile("example").save({
    accessToken: "example-token",
    refreshToken: "example-refresh",
    expiresAt: Date.UTC(2040, 0, 1),
    scopes: [
      "meeting:read:list_meetings",
      "meeting:read:list_past_instances",
      "meeting:read:list_past_participants",
      "cloud_recording:read:meeting_transcript",
      "meeting:read:summary",
    ],
  })
  const stored = async () => (await store.meetings({ accountId: 1 })).map((meeting) => meeting.externalId)
  return { deps, clock, controller, stored }
}

it("a meeting that runs during one sync is kept by the next plain sync", async () => {
  const { deps, clock, stored } = await setup()
  clock.now = at("10:30")
  expect(await run(["meetings", "sync", "--json"], deps)).toBe(0)
  expect(await stored()).toEqual([])
  clock.now = at("12:00")
  expect(await run(["meetings", "sync", "--json"], deps)).toBe(0)
  expect(await stored()).toEqual(["example-instance"])
})

it("a transcript file added after a sync is kept by the next plain sync", async () => {
  const { deps, clock, stored } = await setup()
  setConfig(deps.configPath, "source", "files")
  setConfig(deps.configPath, "files.folder", "example-folder")
  const file = {
    name: "GMT20261010-100000_Recording.transcript.vtt",
    content: "WEBVTT\n\n1\n00:00:01.000 --> 00:00:02.000\nAnna: hello\n",
  }
  deps.readFiles = async () => (clock.now < at("12:00") ? [] : [file])
  clock.now = at("11:30")
  expect(await run(["meetings", "sync", "--json"], deps)).toBe(0)
  expect(await stored()).toEqual([])
  clock.now = at("13:00")
  expect(await run(["meetings", "sync", "--json"], deps)).toBe(0)
  expect(await stored()).toHaveLength(1)
})

it("a sync from before Zoom's six months says that older meetings are missing", async () => {
  const { deps, clock } = await setup()
  const output: string[] = []
  deps.data = (text) => output.push(text)
  clock.now = at("12:00")
  const sync = async (since: string) => {
    expect(await run(["meetings", "sync", "--since-time", since, "--json"], deps)).toBe(0)
    return JSON.parse(output.pop() ?? "{}")
  }
  expect(await sync("2026-01-01")).toMatchObject({
    missing: [{ field: "meetings", why: expect.stringContaining("six months") }],
    meta: { complete: false },
  })
  const recent = await sync("2026-08-01")
  expect(recent).not.toHaveProperty("missing")
  expect(recent.meta.complete).toBe(true)
  deps.readFiles = async () => []
  setConfig(deps.configPath, "source", "files")
  setConfig(deps.configPath, "files.folder", "example-folder")
  expect(await sync("2026-01-01")).not.toHaveProperty("missing")
})

it("a sync that stops gives a valid answer that says it is not whole", async () => {
  const { deps, clock } = await setup()
  clock.now = at("12:00")
  const output: string[] = []
  deps.data = (text) => output.push(text)
  const times = ["2026-10-10T08:00:00Z", "2026-10-10T10:00:00Z"]
  const single = deps.fetch
  deps.fetch = async (input, init) => {
    if (!new URL(String(input)).pathname.endsWith("/instances")) return single?.(input, init) as Promise<Response>
    return response({ meetings: times.map((start_time, i) => ({ uuid: `example-instance-${i}`, start_time })) })
  }
  const sync = async (timeout: string) => {
    expect(await run(["meetings", "sync", "--timeout", timeout, "--json"], deps)).toBe(0)
    return JSON.parse(output.pop() ?? "{}")
  }
  const none = await sync("2s")
  expect(none).toMatchObject({
    item: { meetings: 0, remaining: 2 },
    meta: { complete: false },
    missing: [{ why: expect.stringContaining("raise --timeout") }],
  })
  expect(none).not.toHaveProperty("next")
  expect(await sync("8s")).toMatchObject({
    item: { meetings: 1, remaining: 1 },
    meta: { complete: false },
    next: [{ command: "meetings sync", args: { timeout: expect.anything() } }],
  })
})

it("a sync with a meeting that was not saved whole is not complete", async () => {
  const { deps, clock } = await setup()
  clock.now = at("12:00")
  const output: string[] = []
  deps.data = (text) => output.push(text)
  const single = deps.fetch
  deps.fetch = async (input, init) =>
    new URL(String(input)).pathname.endsWith("/participants")
      ? response({ code: 200, message: "example refusal" }, 400)
      : (single?.(input, init) as Promise<Response>)
  expect(await run(["meetings", "sync", "--json"], deps)).toBe(0)
  expect(JSON.parse(output.pop() ?? "{}")).toMatchObject({
    item: { failed: 1 },
    meta: { complete: false, issues: [{ code: "provider_error", source: "zoom" }] },
  })
})

it("an import and a watch cycle with a meeting that was not saved are not complete", async () => {
  const { deps, controller } = await setup()
  const output: string[] = []
  deps.data = (text) => output.push(text)
  deps.streamData = async (text) => {
    output.push(text)
    controller.abort(new CliError("cancelled", "example done"))
  }
  const store = memoryMeetingStore()
  store.saveMeeting = async () => {
    throw new Error("example refusal")
  }
  deps.connectStore = async () => fakeConnection({ store, accountId: 1, close: async () => {} })
  deps.readFiles = async () => [
    {
      name: "GMT20261010-080000_Recording.transcript.vtt",
      content: "WEBVTT\n\n1\n00:00:01.000 --> 00:00:02.000\nAnna: hello\n",
    },
  ]
  const incomplete = { complete: false, issues: [{ code: "invalid_response", source: "files" }] }
  // Import declares no `partial`, so the exit code is that of the first issue (WC-OUT-8).
  expect(await run(["meetings", "import", "example-folder", "--json"], deps)).toBe(13)
  expect(JSON.parse(output.pop() ?? "{}")).toMatchObject({ item: { meetings: 0, failed: 1 }, meta: incomplete })
  expect(await run(["watch", "files", "example-folder", "--jsonl"], deps)).toBe(130)
  const [item, end] = (output.pop() ?? "")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line))
  expect(item).toMatchObject({ data: { meetings: 0, failed: 1 } })
  expect(end).toMatchObject(incomplete)
})

it("a watch with cycles before, during and after a meeting keeps it", async () => {
  const { deps, clock, controller, stored } = await setup()
  deps.sleep = async () => {
    clock.now += 600_000
    if (clock.now > at("11:30")) controller.abort(new CliError("cancelled", "example done"))
  }
  expect(await run(["watch", "api", "--jsonl"], deps)).toBe(130)
  expect(await stored()).toEqual(["example-instance"])
})
