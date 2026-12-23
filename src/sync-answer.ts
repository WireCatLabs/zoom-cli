import type { Body } from "@wirecat/cli-core"
import type { Command } from "commander"
import { FIND_REACH } from "./api.js"

const OLDER = {
  field: "meetings",
  why: "Zoom lists the meetings of the last six months only; older ones cannot be synced",
}

/** The answer of a sync over Zoom's API, with the older meetings Zoom no longer lists said to be missing. */
export const syncBody = (
  command: Command,
  body: Body,
  { api, now = Date.now() }: { api: boolean; now?: number },
): Body => {
  if (!api || command.name() !== "sync" || command.parent?.name() !== "meetings") return body
  const { sinceTime } = command.opts<{ sinceTime?: number }>()
  if (sinceTime === undefined || sinceTime >= now - FIND_REACH) return body
  return { ...body, missing: [...(body.missing ?? []), OLDER], meta: { ...body.meta, complete: false } }
}
