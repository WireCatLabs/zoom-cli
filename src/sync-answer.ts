import type { Body } from "@wirecat/cli-core"
import type { Command } from "commander"
import { FIND_REACH } from "./api.js"

const OLDER = {
  field: "meetings",
  why: "Zoom lists the meetings of the last six months only; older ones cannot be synced",
}

/** What a sync that stopped at its deadline did not reach, and how to go on. */
const stoppedBody = (body: Body, saved: unknown, timeout?: string): Body => ({
  ...body,
  meta: { ...body.meta, complete: false },
  missing: [
    ...(body.missing ?? []),
    {
      field: "meetings",
      why:
        saved === 0
          ? "the sync stopped before it saved a meeting: raise --timeout, then run meetings sync again"
          : "the sync stopped before it reached every meeting; the next one goes on from there",
    },
  ],
  ...(saved === 0
    ? {}
    : {
        next: [
          {
            kind: "command",
            step: "meetings.sync",
            command: "meetings sync",
            args: timeout ? { timeout } : {},
            why: "the sync stopped before it reached every meeting",
            safe_to_auto_execute: true,
          },
        ],
      }),
})

/** Meetings that were not saved whole; each is named in `warnings`, and the next sync asks for it again. */
export const failedBody = (body: Body, source: string): Body => ({
  ...body,
  meta: {
    ...body.meta,
    complete: false,
    issues: [...(body.meta?.issues ?? []), { code: source === "zoom" ? "provider_error" : "invalid_response", source }],
  },
})

/** The answer of a sync or an import with what it lacks: failed meetings, those left by a stop, those Zoom no longer lists. */
export const syncBody = (
  command: Command,
  body: Body,
  { api, now = Date.now() }: { api: boolean; now?: number },
): Body => {
  if (!["sync", "import"].includes(command.name()) || command.parent?.name() !== "meetings") return body
  const item = "item" in body ? (body.item as { failed?: number; stopped?: unknown; meetings?: unknown }) : undefined
  const live = api && command.name() === "sync"
  const whole = item?.failed ? failedBody(body, live ? "zoom" : "files") : body
  if (!live) return whole
  const { sinceTime, timeout } = command.optsWithGlobals<{ sinceTime?: number; timeout?: string }>()
  const said = item?.stopped ? stoppedBody(whole, item.meetings, timeout) : whole
  if (sinceTime === undefined || sinceTime >= now - FIND_REACH) return said
  return { ...said, missing: [...(said.missing ?? []), OLDER], meta: { ...said.meta, complete: false } }
}
