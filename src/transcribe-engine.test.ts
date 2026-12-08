import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { memoryKeyring } from "@wirecat/cli-base"
import { cloudSpeech, openStore } from "@wirecat/cli-core"
import { sampleMeeting } from "@wirecat/cli-core/testing"
import { afterEach, expect, it } from "vitest"
import { useProfile } from "../scripts/testing/profile.js"
import { readConfig, setConfig, unsetConfig } from "./config.js"
import { type ProgramDeps, run } from "./program.js"
import { createStoreConnector } from "./store-connection.js"
import { TokenManager } from "./tokens.js"

const INVENTED_KEY = "invented-zoom-test-key"
const PROFILE = "AliceExample"

let server: Server | undefined
afterEach(() => {
  server?.close()
  delete process.env.WCZM_PROFILE
})

/** A fake OpenAI-compatible transcription service on this computer; OpenAI's address is sent to it. */
const fakeService = async (answers: { status: number; body: unknown }[] = []) => {
  const heard: { authorization: string | undefined; model: string | undefined }[] = []
  const listening = createServer((request, response) => {
    let body = ""
    request.on("data", (chunk: Buffer) => {
      body += chunk.toString("latin1")
    })
    request.on("end", () => {
      heard.push({
        authorization: request.headers.authorization,
        model: /name="model"\r\n\r\n([^\r]+)/.exec(body)?.[1],
      })
      const answer = answers.shift() ?? { status: 200, body: { text: `invented words ${heard.length}` } }
      response.writeHead(answer.status, { "content-type": "application/json" })
      response.end(JSON.stringify(answer.body))
    })
  })
  server = listening
  await new Promise<void>((resolve) => listening.listen(0, "127.0.0.1", resolve))
  return { heard, address: `http://127.0.0.1:${(listening.address() as AddressInfo).port}` }
}

/** 31 seconds of synthetic 16 kHz mono tone: two of Zoom's 30-second windows. */
const audioOf = (directory: string) => {
  const path = join(directory, "AliceExample.wav")
  const frames = 16_000 * 31
  const wav = Buffer.alloc(44 + frames * 2)
  wav.write("RIFF", 0)
  wav.writeUInt32LE(wav.length - 8, 4)
  wav.write("WAVEfmt ", 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(16_000, 24)
  wav.writeUInt32LE(32_000, 28)
  wav.writeUInt16LE(2, 32)
  wav.writeUInt16LE(16, 34)
  wav.write("data", 36)
  wav.writeUInt32LE(frames * 2, 40)
  for (let frame = 0; frame < frames; frame++) wav.writeInt16LE(Math.round(8000 * Math.sin(frame / 8)), 44 + frame * 2)
  writeFileSync(path, wav)
  return path
}

const setUp = async (answers?: { status: number; body: unknown }[]) => {
  const directory = mkdtempSync(join(tmpdir(), "zm-test-transcribe-engine-"))
  const env: NodeJS.ProcessEnv = {
    MESSAGING_STORE: join(directory, "store.db"),
    HOME: directory,
    XDG_CONFIG_HOME: join(directory, "config"),
    XDG_STATE_HOME: join(directory, "state"),
    XDG_CACHE_HOME: join(directory, "cache"),
    OPENAI_API_KEY: INVENTED_KEY,
  }
  const storePath = join(directory, "store.db")
  const store = await openStore({ path: storePath, env, now: () => 3000 })
  let meeting: number
  let accountId: number
  try {
    accountId = await store.accounts.saveAccount({ provider: "zoom", account: `zm-profile:${PROFILE}` }, { name: "A" })
    const input = sampleMeeting()
    input.meeting.accountId = accountId
    meeting = (await store.meetings.saveMeeting(input)).meeting.id
  } finally {
    await store.close()
  }
  const service = await fakeService(answers)
  const out: string[] = []
  const err: string[] = []
  const denied = async () => {
    throw new Error("unexpected external access")
  }
  const deps: ProgramDeps = {
    configPath: join(directory, "config.json"),
    tokens: new TokenManager({
      clientId: "example-client",
      service: "example",
      keyring: memoryKeyring(),
      fetch: denied,
    }),
    fetch: denied,
    openBrowser: denied,
    connectStore: createStoreConnector({ path: storePath, env }),
    data: (text) => out.push(text),
    diagnostic: (text) => err.push(text),
    env,
    speech: {
      cloudSpeech: (given) =>
        cloudSpeech({
          ...given,
          fetch: (url, init) => fetch(`${service.address}${new URL(String(url)).pathname}`, init),
        }),
    },
  }
  useProfile(deps.configPath, PROFILE, env)
  const reference = `meeting:${accountId}/${meeting}`
  const zm = async (...args: string[]) => {
    out.length = 0
    err.length = 0
    const code = await run([...args, "--json"], deps)
    return { code, out: out.join(""), err: err.join("") }
  }
  return { zm, deps, reference, audio: audioOf(directory), heard: service.heard, configPath: deps.configPath }
}

it("a profile set to openai previews without sending anything, then sends each window to the service with --yes", async () => {
  const { zm, reference, audio, heard } = await setUp()
  expect((await zm("config", "set", "transcribe_engine", "openai")).code).toBe(0)

  const preview = await zm("meetings", "transcribe", reference, audio)
  expect(preview.code, preview.err).toBe(0)
  expect(JSON.parse(preview.out).item).toMatchObject({ applied: false })
  expect(heard).toHaveLength(0)

  const done = await zm("meetings", "transcribe", reference, audio, "--yes")
  expect(done.code, done.err).toBe(0)
  expect(JSON.parse(done.out).item).toMatchObject({
    applied: true,
    engine: "openai",
    model: "gpt-transcribe",
    segments: 2,
    timing: "fixed-windows",
  })
  expect(heard).toEqual([
    { authorization: `Bearer ${INVENTED_KEY}`, model: "gpt-transcribe" },
    { authorization: `Bearer ${INVENTED_KEY}`, model: "gpt-transcribe" },
  ])
  expect(done.err).toContain("the recordings' audio leaves this computer: it goes to api.openai.com (gpt-transcribe)")
  expect(`${done.out}${done.err}`).not.toContain(INVENTED_KEY)
})

it("a profile with no transcribe_engine follows wcat's shared speech setting, and says so", async () => {
  const { zm, deps, reference, audio, heard } = await setUp()
  const shared = join(deps.env?.HOME as string, "wirecat")
  mkdirSync(shared, { recursive: true })
  writeFileSync(join(shared, "config.json"), JSON.stringify({ speech: { engine: "openai", model: "whisper-1" } }))
  ;(deps.env as NodeJS.ProcessEnv).WIRECAT_CONFIG_DIR = shared

  const done = await zm("meetings", "transcribe", reference, audio, "--yes")

  expect(done.code, done.err).toBe(0)
  expect(heard.map(({ model }) => model)).toEqual(["whisper-1", "whisper-1"])
  expect(done.err).toContain("as the shared speech setting chose (`wcat models speech show`)")
})

it("a refused key says which meeting, which service, why, and the command that stores the key", async () => {
  const { zm, reference, audio } = await setUp([{ status: 401, body: { error: { code: "invalid_api_key" } } }])
  expect((await zm("config", "set", "transcribe_engine", "openai")).code).toBe(0)

  const done = await zm("meetings", "transcribe", reference, audio, "--yes")

  expect(done.code).not.toBe(0)
  const { error } = JSON.parse(done.err.slice(done.err.lastIndexOf('{"error"')))
  expect(error).toMatchObject({ code: "authentication_error", reason: "auth.failed" })
  expect(error.message).toBe(
    `${reference}: api.openai.com (gpt-transcribe) refused the key; store the right one: ` +
      "`wcat models ai keys set https://api.openai.com`",
  )
})

it("transcribe_url sends the audio to the profile's own service, which on this computer needs no key", async () => {
  const { zm, deps, reference, audio, heard } = await setUp()
  delete deps.env?.OPENAI_API_KEY
  expect((await zm("config", "set", "transcribe_engine", "openai")).code).toBe(0)
  expect((await zm("config", "set", "transcribe_url", "http://127.0.0.1:8000/v1/")).code).toBe(0)

  const done = await zm("meetings", "transcribe", reference, audio, "--yes")

  expect(done.code).toBe(0)
  expect(heard).toHaveLength(2)
  expect(heard[0]?.authorization).toBeUndefined()
  expect(done.err).toContain("goes to 127.0.0.1:8000 on this computer (gpt-transcribe)")
})

it("an agent in a terminal cannot choose where the meetings' audio goes either", async () => {
  const { deps } = await setUp()
  for (const key of ["transcribe_engine", "transcribe_url"]) {
    const err: string[] = []
    const code = await run(
      ["config", "set", key, key === "transcribe_url" ? "https://a.example" : "openai", "--json"],
      {
        ...deps,
        env: { ...deps.env, CLAUDECODE: "1" },
        diagnostic: (text) => err.push(text),
      },
    )
    expect(code).not.toBe(0)
    expect(err.join("")).toContain(`an agent cannot change ${key}`)
  }
  const err: string[] = []
  const unset = await run(["config", "unset", "transcribe_engine", "--json"], {
    ...deps,
    env: { ...deps.env, CLAUDECODE: "1" },
    diagnostic: (text) => err.push(text),
  })
  expect(unset).not.toBe(0)
  expect(err.join("")).toContain("an agent cannot change transcribe_engine")
})

it("no credit left and a piece too large each name the setting that goes back to the local model", async () => {
  const { zm, reference, audio } = await setUp([
    { status: 429, body: { error: { code: "insufficient_quota" } } },
    { status: 413, body: { error: { type: "invalid_request_error" } } },
  ])
  expect((await zm("config", "set", "transcribe_engine", "openai")).code).toBe(0)
  const errorOf = (err: string) => JSON.parse(err.slice(err.lastIndexOf('{"error"'))).error

  const quota = errorOf((await zm("meetings", "transcribe", reference, audio, "--yes")).err)
  const large = errorOf((await zm("meetings", "transcribe", reference, audio, "--yes")).err)

  expect(quota).toMatchObject({ reason: "transcription.quota-exhausted" })
  expect(large).toMatchObject({ reason: "transcription.too-large" })
  for (const error of [quota, large]) {
    expect(error.message).toMatch(new RegExp(`^${reference}: api\\.openai\\.com \\(gpt-transcribe\\)`))
    expect(error.message).toContain(`\`zm ${PROFILE} config set transcribe_engine local\``)
  }
})

it("the service is refused under --offline, before any audio goes", async () => {
  const { zm, reference, audio, heard } = await setUp()
  expect((await zm("config", "set", "transcribe_engine", "openai")).code).toBe(0)

  const done = await zm("meetings", "transcribe", reference, audio, "--yes", "--offline")

  expect(done.code).not.toBe(0)
  expect(done.err).toContain("offline.refused")
  expect(heard).toHaveLength(0)
})

it("a file that is not audio is refused before anything goes to the service", async () => {
  const { zm, reference, heard } = await setUp()
  expect((await zm("config", "set", "transcribe_engine", "openai")).code).toBe(0)
  const broken = join(mkdtempSync(join(tmpdir(), "zm-test-broken-")), "not audio.wav")
  writeFileSync(broken, "RIFF this is not audio")

  const done = await zm("meetings", "transcribe", reference, broken, "--yes")

  expect(done.code).not.toBe(0)
  expect(heard).toHaveLength(0)
})

it("an agent over MCP, even one allowed to change settings, cannot choose where the meetings' audio goes", async () => {
  const { deps } = await setUp()
  const failures: unknown[] = []
  const code = await run(["config", "set", "transcribe_engine", "openai", "--json"], {
    ...deps,
    agent: { result: () => {}, failure: (error) => failures.push(error), authority: true },
  })
  expect(code).not.toBe(0)
  expect(JSON.stringify(failures)).toContain("an agent cannot change transcribe_engine")
})

it("an empty file argument is refused before anything goes to the service", async () => {
  const { zm, reference, heard } = await setUp()
  expect((await zm("config", "set", "transcribe_engine", "openai")).code).toBe(0)
  const done = await zm("meetings", "transcribe", reference, " ", "--yes")
  expect(done.code).not.toBe(0)
  expect(done.err).toContain("local audio file is required")
  expect(heard).toHaveLength(0)
})

it("the local model is still the default, and it needs --model", async () => {
  const { zm, reference, audio, heard } = await setUp()
  const done = await zm("meetings", "transcribe", reference, audio)
  expect(done.code).not.toBe(0)
  expect(done.err).toContain("explicit speech model")
  expect(heard).toHaveLength(0)
})

it("transcribe_engine and transcribe_model belong to one profile, and take only what they can use", async () => {
  const { configPath } = await setUp()
  expect(() => setConfig(configPath, "transcribe_engine", "openai")).toThrow("name a profile")
  expect(() => setConfig(configPath, "transcribe_engine", "whisper", () => PROFILE)).toThrow("local or openai")
  expect(() => setConfig(configPath, "transcribe_model", "whisper-large-v3")).toThrow("name a profile")
  expect(() => setConfig(configPath, "transcribe_model", "two\nlines", () => PROFILE)).toThrow("one line")
  setConfig(configPath, "transcribe_engine", "openai", () => PROFILE)
  setConfig(configPath, "transcribe_model", "whisper-large-v3", () => PROFILE)
  expect(readConfig(configPath).transcription).toEqual({
    [PROFILE]: { transcribe_engine: "openai", transcribe_model: "whisper-large-v3" },
  })
  unsetConfig(configPath, "transcribe_engine", PROFILE)
  expect(readConfig(configPath).transcription).toEqual({ [PROFILE]: { transcribe_model: "whisper-large-v3" } })
  expect(() => setConfig(configPath, "transcribe_url", "https://speech.example")).toThrow("name a profile")
  expect(() => setConfig(configPath, "transcribe_url", "http://speech.example/v1", () => PROFILE)).toThrow(
    "https, or http only on this computer",
  )
  setConfig(configPath, "transcribe_url", "https://speech.example/v1/", () => PROFILE)
  expect(readConfig(configPath).transcription[PROFILE]?.transcribe_url).toBe("https://speech.example/v1")
})
