import { meetingManagementContract } from "@wirecat/cli-core/testing"
import { expect, it, vi } from "vitest"
import { getZoomProfile } from "./recordings.js"
import {
  createZoomMeetingManagement,
  type MeetingChange,
  ZoomRemoteMeetings,
  zoomMeetingPorts,
} from "./remote-meetings.js"

const scopes = [
  "meeting:read:list_meetings",
  "meeting:read:meeting",
  "meeting:read:invitation",
  "meeting:write:meeting",
  "meeting:update:meeting",
  "meeting:delete:meeting",
  "user:read:user",
]
const tokens = {
  tokens: async () => ({ accessToken: "example-access", refreshToken: "example-refresh", expiresAt: 3600000, scopes }),
}
const response = (value: unknown, status = 200) =>
  new Response(status === 204 ? null : JSON.stringify(value), { status })
const fixture = {
  id: 123456,
  uuid: "example-uuid",
  topic: "Example planning",
  type: 2,
  start_time: "2026-10-10T15:00:00Z",
  duration: 30,
  timezone: "UTC",
  agenda: "Example agenda",
  join_url: "https://zoom.us/example-room",
  start_url: "https://zoom.us/private-example-host-token",
}
const source = (fetcher: typeof fetch) => new ZoomRemoteMeetings(tokens, fetcher, { sleep: async () => {} })

for (const { name, run } of meetingManagementContract(() => ({
  scope: { provider: "zoom", account: "Alice Example profile" },
  ports: zoomMeetingPorts(
    source(async (_url, init) => (init?.method === "POST" ? response(fixture, 201) : response(null, 204))),
  ),
  id: String(fixture.id),
})))
  it(name, run)

it("reads invitations by Zoom's meeting number, and keeps host start URLs out of a created meeting", async () => {
  expect(await source(async () => response({ invitation: "Example invitation" })).invitation("123456")).toEqual({
    id: "123456",
    invitation: "Example invitation",
  })
  await expect(source(async () => response({})).invitation("123456")).rejects.toThrow(/required/)
  for (const id of ["0", "/example//uuid", "-1", " ", "123\n", "123\r\n", 123 as never])
    await expect(source(async () => response({})).invitation(id)).rejects.toThrow(/positive numeric/)
  const change = { topic: "Example planning", startTime: "2026-10-11T12:00:00Z" }
  const created = await source(async () => response(fixture)).create(change, { apply: true })
  expect(created.meeting).toMatchObject({ id: "123456", title: "Example planning", durationMinutes: 30 })
  expect(JSON.stringify(created)).not.toMatch(/start_url|host-token/)
  const odd = await source(async () => response({ id: "123456", duration: -1 })).create(change, { apply: true })
  expect(odd.meeting).toMatchObject({ type: null, durationMinutes: null, agenda: null })
})
it("previews every mutation without reading tokens or making requests", async () => {
  const meetings = new ZoomRemoteMeetings(
    {
      tokens: async () => {
        throw new Error("unexpected token access")
      },
    },
    async () => {
      throw new Error("unexpected request")
    },
  )
  expect(
    await meetings.create({
      topic: "Example planning",
      startTime: "2026-10-10T15:00:00+02:00",
      durationMinutes: 30,
      timezone: "Europe/Madrid",
      agenda: "",
    }),
  ).toMatchObject({
    action: "create",
    applied: false,
    request: {
      method: "POST",
      path: "/users/me/meetings",
      body: { type: 2, start_time: "2026-10-10T13:00:00.000Z", duration: 30 },
    },
  })
  expect(await meetings.create({ topic: "Example now", type: 1 }, { apply: true, dryRun: true })).toMatchObject({
    applied: false,
    request: { body: { type: 1 } },
  })
  expect(await meetings.update("123456", { topic: "Edited example", type: 2 })).toMatchObject({
    action: "update",
    applied: false,
    request: { method: "PATCH" },
  })
  expect(await meetings.cancel("123456", { occurrenceId: "example occurrence" })).toMatchObject({
    action: "cancel",
    applied: false,
    request: { method: "DELETE", path: "/meetings/123456?occurrence_id=example+occurrence" },
  })
  expect(await meetings.cancel("123456")).toMatchObject({ request: { path: "/meetings/123456" } })
})
it("applies typed changes once and never retries management requests", async () => {
  const requests: { method: string | undefined; body: string | undefined }[] = []
  const meetings = source(async (_input, init) => {
    requests.push({ method: init?.method, body: init?.body?.toString() })
    return init?.method === "POST" ? response(fixture, 201) : response(null, 204)
  })
  expect(await meetings.create({ topic: "Example", type: 1 }, { apply: true })).toMatchObject({
    applied: true,
    meeting: { id: "123456" },
  })
  expect(await meetings.update("123456", { durationMinutes: 20 }, { apply: true })).toMatchObject({ applied: true })
  expect(await meetings.cancel("123456", { apply: true })).toMatchObject({ applied: true })
  expect(requests.map((request) => request.method)).toEqual(["POST", "PATCH", "DELETE"])
  expect(requests[2]?.body).toBeUndefined()
  let calls = 0
  const failed = source(async () => {
    calls++
    throw new Error("Private example request URL")
  })
  await expect(failed.create({ topic: "Example", type: 1 }, { apply: true })).rejects.toThrow(/verify remote state/)
  expect(calls).toBe(1)
})
it.each([500, 502, 503, 504])("a change Zoom answers with HTTP %i is an unknown outcome, sent once", async (status) => {
  let calls = 0
  const meetings = source(async () => {
    calls++
    return response({ message: "Private example" }, status)
  })
  const unknown = { code: "outcome_unknown", message: expect.stringContaining(`HTTP ${status}`) }
  await expect(meetings.create({ topic: "Example", type: 1 }, { apply: true })).rejects.toMatchObject(unknown)
  await expect(meetings.update("123456", { topic: "Example" }, { apply: true })).rejects.toMatchObject(unknown)
  await expect(meetings.cancel("123456", { apply: true })).rejects.toMatchObject(unknown)
  expect(calls).toBe(3)
})
it("a change Zoom refuses is a refusal, not an unknown outcome", async () => {
  const refused = source(async () => response({ code: 300, message: "Private example" }, 400))
  await expect(refused.create({ topic: "Example", type: 1 }, { apply: true })).rejects.toMatchObject({
    code: "validation_error",
  })
})
it("rejects unsupported, empty and malformed mutation data before network access", () => {
  const meetings = source(async () => {
    throw new Error("unexpected request")
  })
  for (const change of [
    {},
    { topic: " " },
    { topic: "Example" },
    { topic: "Example", type: 8 },
    { topic: "Example", type: 1, settings: {} },
    { topic: "Example", type: 1, startTime: "bad" },
    { topic: "Example", type: 1, startTime: "2026-02-30T15:00:00Z" },
    { topic: "Example", type: 1, startTime: "2026-02-30T15:00:00+23:59" },
    { topic: "Example", type: 1, startTime: "2026-10-10T15:00:00" },
    { topic: "Example", type: 1, durationMinutes: 0 },
    { topic: "Example", type: 1, durationMinutes: 1.5 },
    { topic: "Example", type: 1, timezone: "Invalid/Example" },
    { topic: "Example", type: 1, agenda: 3 },
  ])
    expect(() => meetings.create(change as MeetingChange)).toThrow()
  expect(() => meetings.update("123456", {})).toThrow(/at least one/)
  expect(() => meetings.cancel("123456", { occurrenceId: " " })).toThrow(/nonempty/)
})
it("fetches only the supported profile fields under the user scope and command signal", async () => {
  const signal = new AbortController().signal
  const profile = await getZoomProfile(
    tokens,
    async (input, init) => {
      expect(String(input)).toBe("https://api.zoom.us/v2/users/me")
      expect(init?.signal).toBe(signal)
      return response({
        id: "example-user",
        email: "alice@example.com",
        display_name: "Alice Example",
        zak: "example-private-token",
      })
    },
    { signal },
  )
  expect(profile).toEqual({ id: "example-user", email: "alice@example.com", displayName: "Alice Example" })
  expect(await getZoomProfile(tokens, async () => response({ id: "example-user" }))).toEqual({
    id: "example-user",
    email: null,
    displayName: null,
  })
})

it("distinguishes pre-dispatch cancellation from uncertain applied mutation results", async () => {
  const abort = new AbortController()
  let calls = 0
  const cancelled = new ZoomRemoteMeetings(
    {
      tokens: async () => {
        abort.abort(new Error("Private example abort"))
        return tokens.tokens()
      },
    },
    async () => {
      calls++
      return response(fixture)
    },
  )
  await expect(
    cancelled.create({ topic: "Example", type: 1 }, { apply: true, signal: abort.signal }),
  ).rejects.toThrowError(expect.objectContaining({ code: "cancelled" }))
  expect(calls).toBe(0)
  for (const reply of [new Response("Private example"), response([]), response({}), response({ id: "bad" })])
    await expect(source(async () => reply).create({ topic: "Example", type: 1 }, { apply: true })).rejects.toThrowError(
      expect.objectContaining({ code: "outcome_unknown" }),
    )
  const during = new AbortController()
  await expect(
    source(async () => {
      during.abort()
      throw new Error("Private example connection")
    }).create({ topic: "Example", type: 1 }, { apply: true, signal: during.signal }),
  ).rejects.toThrowError(expect.objectContaining({ code: "outcome_unknown" }))
  expect(() =>
    source(async () => response(fixture)).create({ topic: "Example", type: 1, durationMinutes: 1441 }),
  ).toThrow(/1440/)
  expect(
    (await source(async () => response(fixture)).create({ topic: "Example", type: 1, durationMinutes: 1440 })).request
      .body?.duration,
  ).toBe(1440)
})

it("preserves uncertain writes when cancellation races a successful response or body", async () => {
  for (const status of [201, 204]) {
    const abort = new AbortController()
    const meetings = source(async () => {
      abort.abort()
      return response(fixture, status)
    })
    const operation =
      status === 201
        ? meetings.create({ topic: "Example", type: 1 }, { apply: true, signal: abort.signal })
        : meetings.cancel("123456", { apply: true, signal: abort.signal })
    await expect(operation).rejects.toThrowError(expect.objectContaining({ code: "outcome_unknown" }))
  }
  const abort = new AbortController()
  const reply = response(fixture, 201)
  Object.defineProperty(reply, "json", {
    value: async () => {
      abort.abort()
      return fixture
    },
  })
  await expect(
    source(async () => reply).create({ topic: "Example", type: 1 }, { apply: true, signal: abort.signal }),
  ).rejects.toThrowError(expect.objectContaining({ code: "outcome_unknown" }))
})

it("adapts Zoom management to provider-neutral SDK capabilities with preview and one write", async () => {
  const requests: { method: string | undefined; body: unknown; url: string }[] = []
  const remote = source(async (input, init) => {
    const url = String(input)
    requests.push({ method: init?.method, body: init?.body ? JSON.parse(String(init.body)) : null, url })
    if (url.includes("/invitation")) return response({ invitation: "Alice Example invitation" })
    if (url.includes("/users/me/meetings") && (init?.method ?? "GET") === "GET")
      return response({ meetings: [fixture] })
    return init?.method === "PATCH" || init?.method === "DELETE" ? response(null, 204) : response(fixture)
  })
  const sdk = createZoomMeetingManagement(remote, "Alice Example profile")
  expect(sdk.scope).toEqual({ provider: "zoom", account: "Alice Example profile" })
  await expect(sdk.create({ title: "Example", kind: "instant" })).rejects.toMatchObject({ code: "validation_error" })
  await expect(sdk.create({ title: "Example" })).rejects.toMatchObject({ code: "validation_error" })
  expect(await sdk.create({ title: "Example", startTime: "2026-10-11T12:00:00Z" })).toMatchObject({ applied: false })
  expect(await sdk.update("123456", { agenda: "Bob Sample agenda" })).toMatchObject({ applied: false })
  expect(await sdk.cancel("123456", { apply: true, dryRun: true })).toMatchObject({ applied: false })
  expect(requests).toEqual([])
  expect(await sdk.invitation("123456")).toEqual({ id: "123456", invitation: "Alice Example invitation" })
  expect(
    await sdk.create(
      {
        title: "Example",
        startTime: "2026-10-11T12:00:00+02:00",
        durationMinutes: 30,
        timezone: "Europe/Madrid",
        agenda: "",
      },
      { apply: true },
    ),
  ).toMatchObject({ applied: true, meeting: { id: "123456" } })
  expect(await sdk.update("123456", { title: "Edited" }, { apply: true })).toMatchObject({
    applied: true,
  })
  expect(await sdk.cancel("123456", { apply: true, occurrenceId: "example occurrence" })).toMatchObject({
    applied: true,
  })
  expect(requests.filter((request) => request.method === "POST")).toHaveLength(1)
  expect(requests.find((request) => request.method === "POST")?.body).toEqual({
    topic: "Example",
    type: 2,
    start_time: "2026-10-11T10:00:00.000Z",
    duration: 30,
    timezone: "Europe/Madrid",
    agenda: "",
  })
  expect(requests.filter((request) => request.method === "PATCH")).toHaveLength(1)
  expect(requests.filter((request) => request.method === "DELETE")).toHaveLength(1)
})

it("keeps unknown Zoom kinds explicit and rejects unacknowledged adapter writes", async () => {
  for (const [type, kind] of [
    [1, "instant"],
    [8, null],
  ] as const) {
    const sdk = createZoomMeetingManagement(
      source(async () => response({ ...fixture, type })),
      "Alice Example profile",
    )
    const receipt = await sdk.create({ title: "Example", startTime: "2026-10-11T12:00:00Z" }, { apply: true })
    expect(receipt.meeting).toMatchObject({ kind })
  }
  const remote = source(async () => {
    throw new Error("unexpected request")
  })
  const write = vi
    .spyOn(remote, "create")
    .mockResolvedValue({ action: "create", applied: true, request: { method: "POST", path: "/users/me/meetings" } })
  const sdk = createZoomMeetingManagement(remote, "Alice Example profile")
  await expect(
    sdk.create({ title: "Example", startTime: "2026-10-11T12:00:00Z" }, { apply: true }),
  ).rejects.toMatchObject({
    code: "outcome_unknown",
  })
  expect(write).toHaveBeenCalledTimes(1)
  expect(() => createZoomMeetingManagement(remote, " ")).toThrow(/identifiers/)
})
