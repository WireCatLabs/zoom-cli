import { CliError, type SleepLike } from "@wirecat/cli-base"
import {
  type BaseEnvironment,
  type MeetingSource,
  type MeetingStore,
  createProgram as sharedProgram,
  type TranscriptionSpeech,
} from "@wirecat/cli-core"
import type { Command } from "commander"
import type { ArchiveService, ArchiveTranscriptService, RecordingsService } from "./archive-commands.js"
import type { ContactsService } from "./contacts-commands.js"
import type { readDownloadedFiles } from "./files.js"
import type { RecordingScheduleService } from "./recording-schedule.js"
import type { RemoteMeetingsService } from "./remote-meetings.js"
import { runCommand, zoomDefinition } from "./run.js"
import type { StoreConnection, StoreConnectRequest } from "./store-connection.js"
import type { TokenManager } from "./tokens.js"
import type { ZoomSearchService } from "./zoom-search-commands.js"

export interface ProgramDeps {
  agent?: BaseEnvironment["agent"]
  configPath: string
  tokens: TokenManager
  fetch: typeof fetch
  store?: MeetingStore
  accountId?: number
  connectStore?: (request: StoreConnectRequest) => Promise<StoreConnection>
  source?: MeetingSource
  recordings?: RecordingsService
  recordingSchedule?: RecordingScheduleService
  recordingScheduleTarget?: { runtime: string; cliPath: string }
  remoteMeetings?: RemoteMeetingsService
  contacts?: ContactsService
  zoomSearch?: ZoomSearchService
  archive?: ArchiveService
  archiveTranscripts?: ArchiveTranscriptService
  readFiles?: typeof readDownloadedFiles
  writeFile?: (path: string, content: string, options?: { signal?: AbortSignal }) => Promise<void>
  openBrowser: (url: string, browser?: string, command?: Command) => Promise<void>
  /** Zoom's sign-in host for `session start` and refreshes in `session status --check`; a test hands a fake one. */
  signInFetch?: typeof fetch
  /** Where `session start --answer-stdin` reads its answers; process.stdin when left out. */
  stdin?: NodeJS.ReadableStream
  /** Where `mcp serve` writes the protocol; process.stdout when left out. */
  stdout?: NodeJS.WritableStream
  /** A y/N question, default no; only at a terminal. */
  confirm?: (question: string) => Promise<boolean>
  /** The WireCat first-run questions, before a command; only the real binary passes it. */
  atStart?: (command: Command) => Promise<void>
  readBatchInput?: (path: string, signal?: AbortSignal) => Promise<string>
  data: (text: string) => void
  diagnostic: (text: string) => void
  now?: () => number
  outputIsTTY?: boolean
  env?: NodeJS.ProcessEnv
  signal?: AbortSignal
  sleep?: SleepLike
  streamData?: (text: string, signal: AbortSignal) => Promise<void>
  /** A test's speech functions in place of cli-core's, for transcription by the profile's own service. */
  speech?: Partial<TranscriptionSpeech>
}
export const run = runCommand

export const createProgram = (deps: ProgramDeps): Command => {
  const program = sharedProgram(zoomDefinition(deps))
  program.parse = () => {
    throw new CliError("validation_error", "use parseAsync so command guards and cleanup run before returning")
  }
  let parsing = false
  program.parseAsync = async (argv = process.argv, options) => {
    if (parsing) throw new CliError("validation_error", "concurrent command parsing is unavailable")
    parsing = true
    let failure: unknown
    try {
      const args = options?.from === "user" ? argv : argv.slice(2)
      await runCommand([...args], deps, (error) => {
        failure = error
      })
      if (failure) throw failure
      return program
    } finally {
      parsing = false
    }
  }
  return program
}
