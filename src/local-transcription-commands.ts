import { CliError, isCliError } from "@wirecat/cli-base"
import { annotate } from "@wirecat/cli-base/commands"
import {
  type Body,
  itemOf,
  LOCAL_WRITE,
  processesElsewhere,
  refuseOffline,
  sharedTranscribeEngine,
  speechModel,
  type TranscriptionEngine,
  transcriptionEngine,
} from "@wirecat/cli-core"
import type { Command } from "commander"
import type { ZoomConfig } from "./config.js"
import { bytes, duration, runsLong } from "./execution.js"
import {
  compactLocalTranscriptionReceipt,
  type LocalTranscriptionCapabilities,
  type LocalTranscriptionOptions,
  validateLocalTranscriptionOptions,
} from "./local-transcription.js"
import type { ProgramDeps } from "./program.js"
import { ZM } from "./read-only.js"

/**
 * The transcription service, or `undefined` for the local model: the profile's own `transcribe_engine`, else the one
 * `wcat models speech set` chose for every tool. Zoom's 30-second windows are each one request.
 */
export const profileTranscriptionEngine =
  (given: {
    deps: Pick<ProgramDeps, "env" | "tokens" | "diagnostic" | "speech">
    profile: () => string
    getConfig: () => Pick<ZoomConfig, "transcription">
    signal: () => AbortSignal | undefined
  }) =>
  async (model?: string): Promise<TranscriptionEngine | undefined> => {
    const { deps } = given
    const profile = given.profile()
    const configured = given.getConfig().transcription[profile] ?? {}
    const env = deps.env ?? process.env
    if ((configured.transcribe_engine ?? (await sharedTranscribeEngine(env))) === "local") return undefined
    return transcriptionEngine({
      app: ZM,
      profile,
      env,
      keyring: deps.tokens.options.keyring,
      configured,
      model,
      bundle: true,
      notify: (line) => deps.diagnostic(`${line}\n`),
      signal: given.signal(),
      speech: deps.speech,
    })
  }

/** A word the shell reads back as it is: a path with a space or a quote stays one argument. */
const shellWord = (word: string): string =>
  /^[\w./:@%+=,-]+$/.test(word) ? word : `'${word.replaceAll("'", "'\\''")}'`

export const addLocalTranscriptionCommands = (
  program: Command,
  deps: {
    capabilities: () => Promise<LocalTranscriptionCapabilities>
    signal: () => AbortSignal | undefined
    output: (body: Body) => void
    receipt: (body: Body) => Promise<void>
    /** The transcription service, when the profile or the shared speech setting chose `openai`. */
    engine: (model?: string) => Promise<TranscriptionEngine | undefined>
  },
): void => {
  const meetings = program.commands.find((command) => command.name() === "meetings")
  if (!meetings) throw new CliError("configuration_error", "meeting command group is unavailable")
  annotate(
    processesElsewhere(runsLong(meetings.command("transcribe")))
      .summary("preview a transcript of a recording, or add it with --yes")
      .description(
        "preview transcribing a recording, on this machine or, with transcribe_engine openai (the profile's or " +
          "wcat models speech), by your own service; --yes adds the transcript",
      )
      .argument("<meeting>", "stored meeting id or meeting reference")
      .argument("<file>", "a recording: WAV as it is, MP4, M4A or other audio and video through an installed ffmpeg")
      .option("--model <model>", "installed speech model; needed when the profile transcribes locally")
      .option("--models-dir <dir>", "shared installed speech-model directory")
      .option("--max-bytes <bytes>", "largest audio file to read, in bytes (default 1 GiB)", bytes)
      .option("--max-duration <duration>", "longest audio to transcribe (default 4h)", (text) =>
        duration(text, "--max-duration"),
      )
      .option("--max-segments <n>", "most recognized segments (default 10000)", bytes)
      .option("--max-text-bytes <bytes>", "most transcript text, in bytes (default 4 MiB)", bytes)
      .option("--yes", "recognize locally and append to the existing meeting")
      .option("--dry-run", "preview even when --yes is present")
      .action(async function (
        this: Command,
        reference: string,
        file: string,
        options: Omit<LocalTranscriptionOptions, "model" | "modelsDirectory" | "maxDurationMs" | "apply"> & {
          model?: string
          modelsDir?: string
          maxDuration?: number
          yes?: boolean
        },
      ) {
        const engine = await deps.engine(options.model)
        if (engine) refuseOffline(this, engine.label)
        const request = validateLocalTranscriptionOptions({
          model: engine ? engine.recognition.model : (options.model as string),
          modelsDirectory: options.modelsDir,
          maxBytes: options.maxBytes,
          maxDurationMs: options.maxDuration,
          maxSegments: options.maxSegments,
          maxTextBytes: options.maxTextBytes,
          apply: options.yes,
          dryRun: options.dryRun,
          signal: deps.signal(),
        })
        if (!engine) speechModel(request.model)
        if (typeof file !== "string" || !file.trim() || file.includes("\0"))
          throw new CliError("validation_error", "local audio file is required")
        const capabilities = await deps.capabilities()
        const receipt = await capabilities
          .transcribe(reference, file, engine ? { ...request, engine } : request)
          .catch((error: unknown) => {
            const known = engine?.failure(error, `meetings transcribe ${shellWord(reference)} ${shellWord(file)} --yes`)
            if (!known) throw error
            throw new CliError(isCliError(error) ? error.code : "provider_error", `${reference}: ${known.message}`, {
              reason: known.reason,
            })
          })
        if (receipt.applied) await deps.receipt(itemOf(compactLocalTranscriptionReceipt(receipt)))
        else deps.output(itemOf(receipt))
      }),
    {
      origin: "handwritten",
      effects: LOCAL_WRITE,
      examples: ["zm personal meetings transcribe meeting:3/12 ./AliceExample.m4a --model parakeet-v3 --json"],
    },
  )
}
