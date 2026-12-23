import { CliError } from "@wirecat/cli-base"
import { annotate } from "@wirecat/cli-base/commands"
import { type Body, FETCH, itemOf, type RunReport, type WatchSleep, watchMeetingIngestion } from "@wirecat/cli-core"
import { Argument, type Command } from "commander"
import { duration } from "./execution.js"
import { failedBody } from "./sync-answer.js"

export type WatchTarget = "api" | "files"
export interface WatchFlags {
  sinceTime?: string
  lookbackDays?: number
  pause: number
}
export interface WatchPlan {
  source: "api" | "files"
  folder?: string
  since?: string
  lookbackDays: number
  intervalMs: number
}
export interface WatchCommandDeps {
  signal: () => AbortSignal
  prepare: (target: WatchTarget | undefined, folder: string | undefined, flags: WatchFlags) => WatchPlan
  ingest: (plan: WatchPlan, signal: AbortSignal) => Promise<RunReport>
  receipt: (body: Body) => Promise<void>
  sleep?: WatchSleep
  outputIsTTY?: boolean
}
const days = (value: string): number => {
  if (!/^\d+$/.test(value) || Number(value) > 31)
    throw new CliError("validation_error", "lookback days must be an integer from 0 through 31")
  return Number(value)
}
const since = (value: string): string => {
  const day = value.slice(0, 10)
  const dayTime = Date.parse(`${day}T00:00:00Z`)
  if (
    !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    !Number.isFinite(dayTime) ||
    new Date(dayTime).toISOString().slice(0, 10) !== day
  )
    throw new CliError("validation_error", "--since-time must be a real ISO 8601 time with a time zone")
  return value
}
export const addWatchCommand = (program: Command, deps: WatchCommandDeps): void => {
  const command = program
    .command("watch")
    .description("keep fetching new meetings from Zoom, or rescanning a folder, until stopped")
    .addArgument(new Argument("[target]", "api or files; otherwise the configured source").choices(["api", "files"]))
    .argument("[folder]", "with files: folder of downloaded transcripts; otherwise files.folder")
    .option("--since-time <time>", "on the first run, fetch meetings from this ISO 8601 time", since)
    .option("--lookback-days <days>", "API cursor overlap for late transcripts (0 through 31)", days)
    .option(
      "--pause <duration>",
      "delay after each completed receipt (1s through 24h)",
      (text) => duration(text, "--pause"),
      10000,
    )
    .action(async (target: WatchTarget | undefined, folder: string | undefined, options: WatchFlags) => {
      if (!program.opts().jsonl && !deps.outputIsTTY)
        throw new CliError("validation_error", "headless watch requires --jsonl")
      if (program.opts().json) throw new CliError("validation_error", "watch streams receipts; use --jsonl")
      if (options.pause < 1000 || options.pause > 86400000)
        throw new CliError("validation_error", "--pause must be from 1s through 24h")
      const plan = deps.prepare(target, folder, options)
      for await (const report of watchMeetingIngestion((signal) => deps.ingest(plan, signal), {
        signal: deps.signal(),
        intervalMs: plan.intervalMs,
        sleep: deps.sleep,
      }))
        await deps.receipt(
          report.failed ? failedBody(itemOf(report), plan.source === "api" ? "zoom" : "files") : itemOf(report),
        )
    })
  annotate(command, {
    origin: "handwritten",
    effects: FETCH,
    examples: [
      "zm personal watch files ./downloads --pause 10s --jsonl",
      "zm personal watch api --lookback-days 2 --dry-run --jsonl",
    ],
    lifetime: "persistent",
  })
}
